import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { createWelfare } from '../src/welfare.js';

const now = Date.parse('2026-12-12T08:00:00+08:00');
const observedAt = new Date(now).toISOString();

function fixture({ monitoring = false, readRadar, planStatus = 'matched' } = {}) {
  let state = { monitoring, lastScan: null, records: [], resource: null };
  let activeTimer;
  let scans = 0;
  const welfare = createWelfare({
    now: () => now,
    clock: {
      setTimeout(fn, wait) { activeTimer = { fn, wait }; return activeTimer; },
      clearTimeout(timer) { if (timer === activeTimer) activeTimer = undefined; },
    },
    ledger: {
      read: async () => state,
      async update(reducer) { state = reducer(state); return state; },
    },
    radar: {
      async scan() {
        scans++;
        await readRadar?.();
        return { observedAt, sources: [{ status: 'ok' }], opportunities: [{ id: 'siliconflow-cn-verified' }] };
      },
    },
    plan: async () => ({
      offerId: 'siliconflow-cn-verified', officialRuleUrl: 'https://www.siliconflow.cn/',
      ruleStatus: planStatus, generatedAt: observedAt,
      ...(planStatus === 'matched' && { status: 'manual_action_required', verifiedAt: observedAt, offer: { amountMinor: 1600 } }),
    }),
    checkResource: async ({ providerId }) => ({ providerId, status: 'catalog_visible', modelIds: [] }),
  });
  return { welfare, timer: () => activeTimer, scans: () => scans };
}

test('monitor starts only on opt in, saves verified results and schedules the next day', async () => {
  const { welfare, timer, scans } = fixture();
  const stop = welfare.start();
  await setImmediate();
  assert.equal(timer(), undefined);
  assert.equal(scans(), 0);
  await welfare.action({ action: 'set_monitoring', enabled: true });
  assert.equal(timer().wait, 0);
  await timer().fn();
  assert.equal(timer().wait, 24 * 60 * 60_000);
  const snapshot = await welfare.snapshot();
  assert.deepEqual(snapshot.lastScan.opportunities.map(item => item.id), ['siliconflow-cn-verified']);
  assert.equal(snapshot.lastScan.opportunities[0].verificationStatus, 'verified');
  assert.equal(snapshot.report.netSavingsMinor, null);
  stop();
  assert.equal(timer(), undefined);
});

test('pausing ignores an in-flight scheduled result and does not arm another timer', async () => {
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  const { welfare, timer } = fixture({ monitoring: true, readRadar: () => waiting });
  const stop = welfare.start();
  await setImmediate();
  const running = timer().fn();
  await welfare.action({ action: 'set_monitoring', enabled: false });
  release();
  await running;
  assert.equal(timer(), undefined);
  assert.equal((await welfare.snapshot()).lastScan, null);
  stop();
});

test('unverified campaign cannot start a claim and cannot be promoted by the catalog', async () => {
  const { welfare } = fixture({ planStatus: 'rules_changed' });
  await assert.rejects(welfare.action({ action: 'start_claim', accountAlias: 'first', availableBefore: 0 }), {
    code: 'CAMPAIGN_UNVERIFIED',
  });
  const scan = await welfare.scan();
  assert.equal(scan.opportunities[0].verificationStatus, 'unverified');
  assert.equal(scan.opportunities[0].offer, undefined);
  const result = await welfare.action({ action: 'check_resource', providerId: 'siliconflow-2' });
  assert.equal(result.resource.providerId, 'siliconflow-2');
  assert.equal(result.records.length, 0);
});
