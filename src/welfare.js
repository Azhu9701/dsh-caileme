import { applyClaimAction, isClaimAction, requireRecord, summarizeLedger, validProviderId } from './ledger.js';
import { buildBackup, mergeBackup, readBackup } from './backup.js';
import { usesFor } from './use-map.js';
import { buildCustomChannel, isCustomChannelId } from './custom-channels.js';
import { randomBytes } from 'node:crypto';
import { buildProviderPrompt } from './checkin-scan.js';

const daily = 24 * 60 * 60_000;
const retryDelay = 60 * 60_000;

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

function requireCreditedRecord(state, id) {
  if (requireRecord(state, id).status !== 'credited') fail('INVALID_TRANSITION');
}

export function createWelfare({ ledger, radar, plan, checkResource, referrals, claims, checkin, selfCheckin, checkinScan, xSources, updateCheck, version, sharedBackup, now = Date.now, clock = globalThis }) {
  let active = false;
  let generation = 0;
  let timer;
  let nextScanAt;
  let monitorError;
  let scanning;
  let latestCatalogCheck = 0;
  let lastCheckinScan;
  let lastCheckinRequest;

  async function snapshot() {
    const state = await ledger.read();
    return {
      ...state,
      ...(nextScanAt === undefined ? {} : { nextScanAt }),
      ...(monitorError === undefined ? {} : { monitorError }),
      ...(referrals ? { referrals: await referrals.list() } : {}),
      ...(claims ? { claims: await claims.list() } : {}),
      ...(checkin ? { checkin: await checkin() } : {}),
      ...(selfCheckin ? { selfCheckin: await selfCheckin.snapshot() } : {}),
      ...(lastCheckinScan ? { checkinScan: lastCheckinScan } : {}),
      ...(lastCheckinRequest ? { checkinRequest: lastCheckinRequest } : {}),
      ...(xSources ? { xSources: await xSources() } : {}),
      ...(updateCheck ? { update: await updateCheck() } : {}),
      added: Array.isArray(state.lastScanAdded) ? state.lastScanAdded : [],
      ...(state.lastScanAddedAt ? { addedAt: state.lastScanAddedAt } : {}),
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
      claimUrl: 'https://cloud.siliconflow.cn/me/campaigns/real-name',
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
      // 「用在哪」是纯指路信息：只加不删，渠道自己没有就不显示。
      opportunities: [opportunity, ...publicScan.opportunities.filter(item => item.id !== recipe.offerId)]
        .map(item => { const uses = usesFor(item); return uses.length ? { ...item, uses } : item; }),
    };
  }

  function publicOffers() {
    scanning ??= collectOffers().finally(() => { scanning = undefined; });
    return scanning;
  }

  async function scan(scheduledRun) {
    const result = await publicOffers();
    await ledger.update(state => {
      if (scheduledRun !== undefined && (!active || generation !== scheduledRun || !state.monitoring)) return state;
      // 增量提醒：只比"可领取"的渠道，且首次扫描（没有上次结果）不算"新增"。
      const claimableOf = item => Boolean(item.claimUrl || item.catalog?.claimUrl);
      const previous = state.lastScan?.opportunities;
      const added = Array.isArray(previous)
        ? result.opportunities.filter(item => claimableOf(item) && !previous.some(old => old.id === item.id)).map(item => item.id).slice(0, 50)
        : [];
      return { ...state, lastScan: result, lastScanAdded: added, lastScanAddedAt: new Date(now()).toISOString() };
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
    publicOffers,
    scan: scanNow,
    async action(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) fail('INVALID_INPUT');
      const { action } = input;
      if (action === 'plan') return { plan: await plan() };
      if (action === 'export_backup') {
        const state = await ledger.read();
        const backup = buildBackup({
          version, state, now,
          claims: claims ? await claims.list() : [],
          referrals: referrals ? await referrals.list() : [],
        });
        // 共享封套：福利自己的 records/claims/referrals 不动，技术雷达域另挂 compass / radar 两块（互不覆盖）。
        if (sharedBackup?.export) Object.assign(backup, await sharedBackup.export());
        return { backup };
      }
      if (action === 'import_backup') {
        const parsed = readBackup(input.backup);
        await ledger.update(state => mergeBackup(state, parsed));
        if (claims) await claims.merge(parsed.claims);
        if (referrals) await referrals.merge(parsed.referrals);
        const next = await snapshot();
        let domains;
        if (sharedBackup?.import) {
          try { domains = await sharedBackup.import(input.backup); }
          catch { domains = { error: 'unavailable' }; }
        }
        return {
          ...next,
          imported: {
            records: parsed.records.length, claims: parsed.claims.length,
            referrals: parsed.referrals.length, skipped: parsed.skipped,
            ...(domains ? { radar: domains } : {}),
          },
        };
      }
      if (action === 'scan') {
        await scanNow();
      } else if (action === 'set_monitoring') {
        if (typeof input.enabled !== 'boolean') fail('INVALID_INPUT');
        await ledger.update(state => ({ ...state, monitoring: input.enabled }));
        monitorError = undefined;
        await arm();
      } else if (action === 'check_resource') {
        const { providerId, recordId } = input;
        const bound = Object.hasOwn(input, 'recordId');
        if (Object.keys(input).some(key => !['action', 'providerId', 'recordId'].includes(key)) ||
            !validProviderId(providerId)) fail('INVALID_INPUT');
        if (bound) requireCreditedRecord(await ledger.read(), recordId);
        const check = ++latestCatalogCheck;
        const { status, observedAt, modelIds } = await checkResource({ providerId });
        const resource = {
          status, providerId,
          ...(bound ? { recordId } : {}),
          ...(observedAt === undefined ? {} : { observedAt }),
          ...(modelIds === undefined ? {} : { modelIds }),
        };
        await ledger.update(state => {
          // The user may revoke this record or check a different account mid-request.
          if (bound) requireCreditedRecord(state, recordId);
          if (check !== latestCatalogCheck) return state;
          return { ...state, resource };
        });
      } else if (action === 'add_channel') {
        if (!Array.isArray(input?.vendor) && typeof input?.vendor !== 'string') fail('INVALID_INPUT');
        const channel = buildCustomChannel(input, { id: `custom-${randomBytes(4).toString('hex')}`, now });
        await ledger.update(state => {
          const current = Array.isArray(state.customChannels) ? state.customChannels : [];
          if (current.length >= 100) fail('INVALID_INPUT');
          return { ...state, customChannels: [...current, channel] };
        });
      } else if (action === 'remove_channel') {
        if (!isCustomChannelId(input?.id)) fail('INVALID_INPUT');
        await ledger.update(state => {
          const current = Array.isArray(state.customChannels) ? state.customChannels : [];
          return { ...state, customChannels: current.filter(channel => channel.id !== input.id) };
        });
      } else if (action === 'checkin_scan') {
        if (!checkinScan) fail('INVALID_INPUT');
        lastCheckinScan = await checkinScan();
        lastCheckinRequest = undefined;
      } else if (action === 'checkin_generate') {
        if (!lastCheckinScan) fail('INVALID_INPUT');
        const ids = Array.isArray(input?.ids) ? [...new Set(input.ids.filter(id => typeof id === 'string'))] : [];
        const chosen = lastCheckinScan.candidates.filter(item => ids.includes(item.id));
        if (!chosen.length) fail('INVALID_INPUT');
        lastCheckinRequest = { ids: chosen.map(item => item.id), names: chosen.map(item => item.name), prompt: buildProviderPrompt(chosen), at: new Date(now()).toISOString() };
      } else if (action === 'checkin_run') {
        if (!selfCheckin) fail('INVALID_INPUT');
        await selfCheckin.run({ id: typeof input?.id === 'string' ? input.id : undefined, trigger: 'manual' });
      } else if (action === 'checkin_pause') {
        if (!selfCheckin) fail('INVALID_INPUT');
        await selfCheckin.setPaused({ paused: input?.paused !== false });
      } else if (action === 'mark_claimed' || action === 'unmark_claimed') {
        if (!claims) fail('INVALID_INPUT');
        if (action === 'mark_claimed') await claims.mark(input);
        else await claims.unmark(input);
      } else if (action === 'save_referral' || action === 'remove_referral') {
        if (!referrals) fail('INVALID_INPUT');
        if (action === 'save_referral') await referrals.save(input);
        else await referrals.remove(input);
      } else if (isClaimAction(action)) {
        if (action === 'start_claim' || action === 'begin_handoff') {
          if (action === 'begin_handoff') applyClaimAction(await ledger.read(), input, now());
          if ((await plan()).status !== 'manual_action_required') fail('CAMPAIGN_UNVERIFIED');
        }
        await ledger.update(state => applyClaimAction(state, input, now()));
      } else {
        fail('INVALID_INPUT');
      }
      return snapshot();
    },
  };
}
