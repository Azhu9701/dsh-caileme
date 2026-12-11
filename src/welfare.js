import { applyClaimAction, summarizeLedger } from './ledger.js';

const daily = 24 * 60 * 60_000;
const retryDelay = 60 * 60_000;
const claimActions = new Set(['start_claim', 'record_credit', 'record_usage', 'revoke']);

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

export function createWelfare({ ledger, radar, plan, checkResource, now = Date.now, clock = globalThis }) {
  let active = false;
  let generation = 0;
  let timer;
  let nextScanAt;
  let monitorError;
  let scanning;

  async function snapshot() {
    const state = await ledger.read();
    return {
      ...state,
      ...(nextScanAt === undefined ? {} : { nextScanAt }),
      ...(monitorError === undefined ? {} : { monitorError }),
      report: summarizeLedger(state.records),
    };
  }

  async function collectOffers() {
    const [publicScan, recipe] = await Promise.all([radar.scan(), plan()]);
    const matched = recipe.ruleStatus === 'matched';
    const observedAt = recipe.verifiedAt ?? recipe.generatedAt;
    const opportunity = {
      id: recipe.offerId,
      title: 'SiliconFlow China real-name voucher',
      provider: 'SiliconFlow',
      kind: 'promotion',
      officialUrl: recipe.officialRuleUrl,
      evidenceUrls: [recipe.officialRuleUrl],
      observedAt,
      verificationStatus: matched ? 'verified' : 'unverified',
      ...(matched ? { verifiedAt: recipe.verifiedAt, offer: recipe.offer } : {}),
      eligibilityStatus: 'unknown',
      claimMethod: 'manual',
      automationAllowed: 'unknown',
    };
    return {
      ...publicScan,
      sources: [...publicScan.sources, {
        url: recipe.officialRuleUrl, status: matched ? 'ok' : recipe.ruleStatus, observedAt,
      }],
      opportunities: [opportunity, ...publicScan.opportunities.filter(item => item.id !== recipe.offerId)],
    };
  }

  async function scan(scheduledRun) {
    scanning ??= collectOffers().finally(() => { scanning = undefined; });
    const result = await scanning;
    await ledger.update(state => {
      if (scheduledRun !== undefined && (!active || generation !== scheduledRun || !state.monitoring)) return state;
      return { ...state, lastScan: result };
    });
    return result;
  }

  async function arm(delayOverride) {
    const run = ++generation;
    clock.clearTimeout(timer);
    nextScanAt = undefined;
    if (!active) return;
    try {
      const state = await ledger.read();
      if (!active || generation !== run || !state.monitoring) return;
      const observedAt = Date.parse(state.lastScan?.observedAt);
      const sources = state.lastScan?.sources;
      const interval = sources?.some(source => source.status !== 'ok') ? retryDelay : daily;
      const wait = delayOverride ?? (Number.isFinite(observedAt) ? Math.max(0, observedAt + interval - now()) : 0);
      nextScanAt = new Date(now() + wait).toISOString();
      timer = clock.setTimeout(async () => {
        if (!active || generation !== run) return;
        nextScanAt = undefined;
        let delay;
        try {
          await scan(run);
          monitorError = undefined;
        } catch {
          monitorError = 'scan_failed';
          delay = retryDelay;
        }
        if (active && generation === run) await arm(delay);
      }, wait);
      timer?.unref?.();
    } catch {
      if (active && generation === run) monitorError = 'storage_unavailable';
    }
  }

  async function scanNow() {
    const result = await scan();
    monitorError = undefined;
    await arm();
    return result;
  }

  return {
    start() {
      active = true;
      void arm();
      return () => {
        active = false;
        generation++;
        clock.clearTimeout(timer);
        nextScanAt = undefined;
      };
    },
    snapshot,
    scan: scanNow,
    async action(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) fail('INVALID_INPUT');
      const { action } = input;
      if (action === 'plan') return { plan: await plan() };
      if (action === 'scan') {
        await scanNow();
      } else if (action === 'set_monitoring') {
        if (typeof input.enabled !== 'boolean') fail('INVALID_INPUT');
        await ledger.update(state => ({ ...state, monitoring: input.enabled }));
        monitorError = undefined;
        await arm();
      } else if (action === 'check_resource') {
        if (typeof input.providerId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(input.providerId) ||
            /^(?:(?:sk|ak|sf|token|key|gh[pousr]|github[-_]pat)[-_]|(?:akia|asia)[a-z0-9]{16}$)/i.test(input.providerId) ||
            /[a-z0-9]{24,}/i.test(input.providerId)) fail('INVALID_INPUT');
        const { status, observedAt, modelIds } = await checkResource({ providerId: input.providerId });
        const resource = {
          status, providerId: input.providerId,
          ...(observedAt === undefined ? {} : { observedAt }),
          ...(modelIds === undefined ? {} : { modelIds }),
        };
        await ledger.update(state => ({ ...state, resource }));
      } else if (claimActions.has(action)) {
        if (action === 'start_claim' && (await plan()).status !== 'manual_action_required') fail('CAMPAIGN_UNVERIFIED');
        await ledger.update(state => applyClaimAction(state, input, now()));
      } else {
        fail('INVALID_INPUT');
      }
      return snapshot();
    },
  };
}
