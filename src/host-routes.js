const actionErrors = new Map([
  ['INVALID_INPUT', 400], ['RECORD_NOT_FOUND', 404], ['INVALID_TRANSITION', 409],
  ['CAMPAIGN_UNVERIFIED', 409], ['BASELINE_ALREADY_RECORDED', 409], ['LEDGER_CORRUPT', 503], ['storage_unavailable', 503],
]);

function send(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(payload));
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

export function registerWelfareRoutes(ctx, welfare) {
  const routes = [
    { path: '/api/caileme/state', method: 'GET' },
    { path: '/api/caileme/action', method: 'POST' },
  ];
  for (const { path, method } of routes) {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact', path, auth: 'required',
      async handler(req, res, peer) {
        if (peer?.principal.kind !== 'owner') return send(res, 403, { error: 'owner_required' });
        if (req.method !== method) return send(res, 405, { error: 'method_not_allowed' });
        if (!welfare) return send(res, 503, { error: 'storage_unavailable' });
        if (method === 'POST') {
          const origin = `${ctx.webServer.protocol}//${req.headers.host}`;
          if (req.headers.origin !== origin || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
            return send(res, 403, { error: 'origin_not_allowed' });
          }
          if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) {
            return send(res, 415, { error: 'invalid_content_type' });
          }
        }
        try {
          const result = method === 'GET' ? await welfare.snapshot() : await welfare.action(await readAction(req));
          return send(res, 200, result);
        } catch (error) {
          const status = actionErrors.get(error?.code);
          return send(res, status ?? 500, { error: status ? error.code : 'operation_failed' });
        }
      },
    }));
  }
}
