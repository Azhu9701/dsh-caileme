import { openSiliconFlowPreset } from './magpie.js';

const actionErrors = new Map([
  ['INVALID_INPUT', 400], ['INVALID_BACKUP', 400], ['UNSUPPORTED_BACKUP_SCHEMA', 400], ['INVALID_TEMPLATE', 400], ['RECORD_NOT_FOUND', 404], ['INVALID_TRANSITION', 409],
  ['PRIOR_VOUCHER', 409], ['PROVIDER_IN_USE', 409],
  ['CAMPAIGN_UNVERIFIED', 409], ['BASELINE_ALREADY_RECORDED', 409], ['LEDGER_CORRUPT', 503], ['storage_unavailable', 503],
]);

function send(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(payload));
}

// The desktop shell serves this panel from its own scheme (`dsh-app://app`), while the
// web profile serves it from the loopback origin. Both are the same trusted UI.
function sourceOf(req, protocol) {
  const origin = req.headers.origin;
  // The host's own fence already rejects foreign hosts and cross-site fetches.
  // A forwarded request from the desktop shell may carry no Origin at all.
  if (origin === undefined) return 'absent';
  if (typeof origin !== 'string') return null;
  let source;
  try { source = new URL(origin); } catch { return null; }
  if ((source.protocol === 'dsh-app:' || source.protocol === 'app:') && source.hostname === 'app') return 'shell';
  const host = String(req.headers.host ?? '');
  return source.host === host && source.protocol === protocol ? 'web' : null;
}

async function readAction(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8192) throw Object.assign(new Error('INVALID_INPUT'), { code: 'INVALID_INPUT' });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('INVALID_INPUT'), { code: 'INVALID_INPUT' });
  }
}

export function registerWelfareRoutes(ctx, welfare, openPreset = openSiliconFlowPreset) {
  const routes = [
    { path: '/api/caileme/mobile/offers', method: 'GET', mobile: true },
    { path: '/api/caileme/state', method: 'GET' },
    { path: '/api/caileme/action', method: 'POST' },
  ];
  for (const { path, method, mobile } of routes) {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact', path, auth: 'required',
      async handler(req, res, peer) {
        if (peer?.principal?.kind !== 'owner') return send(res, 403, { error: 'owner_required' });
        if (req.method !== method) return send(res, 405, { error: 'method_not_allowed' });
        if (!welfare) return send(res, 503, { error: 'storage_unavailable' });
        if (method === 'POST') {
          const source = sourceOf(req, ctx.webServer.protocol);
          if (!source || (source === 'web' && req.headers['sec-fetch-site'] === 'cross-site')) {
            return send(res, 403, { error: 'origin_not_allowed' });
          }
          if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) {
            return send(res, 415, { error: 'invalid_content_type' });
          }
        }
        try {
          // Never read the private ledger or expose the desktop action endpoint to the phone.
          if (mobile) {
            const { observedAt, sources, opportunities } = await welfare.publicOffers();
            return send(res, 200, { observedAt, sources, opportunities });
          }
          if (method === 'GET') return send(res, 200, await welfare.snapshot());
          const input = await readAction(req);
          if (input?.action === 'open_preset') {
            const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket?.remoteAddress);
            if (!local || !/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(req.headers.host)) {
              return send(res, 403, { error: 'local_only' });
            }
            if (typeof input.recordId !== 'string' || Object.keys(input).length !== 2) {
              return send(res, 400, { error: 'INVALID_INPUT' });
            }
            const state = await welfare.snapshot();
            const record = state.records.find(item => item.id === input.recordId);
            const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
            if (record?.status !== 'credited' || record.expiresOn < today || record.remainingTenThousandths === 0) {
              return send(res, 409, { error: 'INVALID_TRANSITION' });
            }
            return send(res, 200, { preset: await openPreset() });
          }
          return send(res, 200, await welfare.action(input));
        } catch (error) {
          const status = actionErrors.get(error?.code);
          return send(res, status ?? 500, { error: status ? error.code : 'operation_failed' });
        }
      },
    }));
  }
}

// 共享定时任务的可视化与暂停/立即执行。只覆盖调度器里的任务（当前是技术雷达刷新）；
// 福利监测的开关仍走福利自己的 set_monitoring，二者共用同一个底层调度器。
export function registerSchedulerRoutes(ctx, scheduler) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/api/caileme/scheduler', auth: 'required',
    async handler(req, res, peer) {
      if (peer?.principal?.kind !== 'owner') return send(res, 403, { error: 'owner_required' });
      if (req.method === 'GET') return send(res, 200, scheduler.snapshot());
      if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
      const source = sourceOf(req, ctx.webServer.protocol);
      if (!source || (source === 'web' && req.headers['sec-fetch-site'] === 'cross-site')) {
        return send(res, 403, { error: 'origin_not_allowed' });
      }
      if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) {
        return send(res, 415, { error: 'invalid_content_type' });
      }
      try {
        const input = await readAction(req);
        const id = typeof input?.id === 'string' ? input.id : '';
        if (!id || !scheduler.snapshot().jobs.some(job => job.id === id)) return send(res, 400, { error: 'INVALID_INPUT' });
        if (input.action === 'pause') scheduler.setEnabled(id, false);
        else if (input.action === 'resume') scheduler.setEnabled(id, true);
        else if (input.action === 'run') {
          const ok = await scheduler.runNow(id);
          return send(res, 200, { ok, ...scheduler.snapshot() });
        } else return send(res, 400, { error: 'INVALID_INPUT' });
        return send(res, 200, scheduler.snapshot());
      } catch {
        return send(res, 400, { error: 'INVALID_INPUT' });
      }
    },
  }));
}
