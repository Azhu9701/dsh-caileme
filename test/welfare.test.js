import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { createWelfare } from '../src/welfare.js';

const now = Date.parse('2026-12-12T08:00:00+08:00');
const observedAt = new Date(now).toISOString();
const details = { issuedOn: '2026-12-12', expiresOn: '2027-06-10', confirmed: true };
const handoff = { action: 'begin_handoff', accountAlias: 'first' };
const existing = { action: 'import_existing', accountAlias: 'second', ...details };
const catalog = { action: 'check_resource', providerId: 'siliconflow-2' };

function fixture({ monitoring = false, readRadar, radarScans, planStatus = 'matched', checkResource } = {}) {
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
        const index = scans++;
        await readRadar?.();
        const opportunities = radarScans?.[Math.min(index, radarScans.length - 1)]
          ?? [{ id: 'siliconflow-cn-verified' }];
        return { observedAt, sources: [{ status: 'ok' }], opportunities };
      },
    },
    plan: async () => ({
      offerId: 'siliconflow-cn-verified', officialRuleUrl: 'https://www.siliconflow.cn/',
      ruleStatus: planStatus, generatedAt: observedAt,
      ...(planStatus === 'matched' && { status: 'manual_action_required', verifiedAt: observedAt, offer: { amountMinor: 1600 } }),
    }),
    checkResource: checkResource ?? (async ({ providerId }) => ({ providerId, status: 'catalog_visible', modelIds: [] })),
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
  await assert.rejects(welfare.action(handoff), { code: 'CAMPAIGN_UNVERIFIED' });
  const imported = await welfare.action(existing);
  assert.equal(imported.records.length, 1);
  assert.equal(imported.report.confirmedCreditMinor, 0);
  assert.equal(imported.report.existingCreditMinor, 1600);
});

test('handoff requires a verified campaign and blocks replay before and after credit', async () => {
  const { welfare } = fixture();
  const pending = await welfare.action(handoff);
  const [{ id }] = pending.records;
  assert.equal(pending.records[0].submittedAt, observedAt);
  assert.equal(pending.report.confirmedCreditMinor, 0);
  await assert.rejects(welfare.action({ ...handoff, accountAlias: ' FIRST ' }), { code: 'BASELINE_ALREADY_RECORDED' });
  const result = await welfare.action({ action: 'confirm_voucher', id, ...details });
  assert.equal(result.report.confirmedCreditMinor, 1600);
  assert.equal(result.report.existingCreditMinor, 0);
  await assert.rejects(welfare.action(handoff), { code: 'BASELINE_ALREADY_RECORDED' });
  await welfare.action({ action: 'revoke', id });
  await assert.rejects(welfare.action(handoff), { code: 'BASELINE_ALREADY_RECORDED' });
});

test('bound catalogs require valid confirmed records and cannot carry across accounts', async () => {
  const calls = [];
  const { welfare } = fixture({ checkResource: async input => {
    calls.push(input);
    return { status: 'catalog_visible', observedAt, modelIds: [`${input.providerId}/example`] };
  } });
  const pending = await welfare.action({ action: 'start_claim', accountAlias: 'first', availableBefore: 4 });
  const [{ id }] = pending.records;
  const marked = await welfare.action({ action: 'mark_submitted', id });
  assert.equal(marked.records[0].submittedAt, observedAt);
  for (const extra of [{ recordId: null }, { recordId: '' }, { recordId: undefined }, { recordId: 1 },
    { recordId: 'not-an-id' }, { providerId: 'sk-example' }, { id }, { key: 'unwanted' }]) {
    await assert.rejects(welfare.action({ ...catalog, ...extra }), { code: 'INVALID_INPUT' });
  }
  await assert.rejects(welfare.action({ ...catalog, recordId: '0'.repeat(24) }), { code: 'RECORD_NOT_FOUND' });
  await assert.rejects(welfare.action({ ...catalog, recordId: id }), { code: 'INVALID_TRANSITION' });
  assert.deepEqual(calls, []);
  await welfare.action({ action: 'confirm_voucher', id, ...details });
  const first = await welfare.action({ ...catalog, recordId: id });
  assert.deepEqual(first.resource, {
    providerId: catalog.providerId, recordId: id, status: 'catalog_visible', observedAt, modelIds: ['siliconflow-2/example'],
  });
  const imported = await welfare.action(existing);
  const secondId = imported.records[1].id;
  const second = await welfare.action({ ...catalog, providerId: 'siliconflow-3', recordId: secondId });
  assert.deepEqual(calls, [{ providerId: 'siliconflow-2' }, { providerId: 'siliconflow-3' }]);
  assert.equal(second.resource.recordId, secondId);
  assert.deepEqual(second.resource.modelIds, ['siliconflow-3/example']);
  const otherRevoked = await welfare.action({ action: 'revoke', id });
  assert.deepEqual(otherRevoked.resource, second.resource);
  await assert.rejects(welfare.action({ ...catalog, recordId: id }), { code: 'INVALID_TRANSITION' });
  const revoked = await welfare.action({ action: 'revoke', id: secondId });
  assert.equal(revoked.resource, null);
  assert.equal(calls.length, 2);
  const unbound = await welfare.action(catalog);
  assert.equal(Object.hasOwn(unbound.resource, 'recordId'), false);
});

test('catalog result cannot restore a revoked binding after an in-flight request', async () => {
  const { promise, resolve } = Promise.withResolvers();
  const started = Promise.withResolvers();
  const { welfare } = fixture({ checkResource: async () => {
    started.resolve();
    return promise;
  } });
  const { records: [{ id }] } = await welfare.action(existing);
  const checking = welfare.action({ ...catalog, recordId: id });
  await started.promise;
  await welfare.action({ action: 'revoke', id });
  resolve({ status: 'catalog_visible', modelIds: ['siliconflow-2/example'] });
  await assert.rejects(checking, { code: 'INVALID_TRANSITION' });
  assert.equal((await welfare.snapshot()).resource, null);
});

test('after the first scan, newly claimable channels are surfaced as a diff', async () => {
  const offers = [
    [{ id: 'a', claimUrl: 'https://a.example.dev/' }, { id: 'b', claimUrl: 'https://b.example.dev/' }],
    [{ id: 'a', claimUrl: 'https://a.example.dev/' }, { id: 'b', claimUrl: 'https://b.example.dev/' }, { id: 'c', claimUrl: 'https://c.example.dev/' }],
    [{ id: 'a', claimUrl: 'https://a.example.dev/' }],
  ];
  const { welfare } = fixture({ radarScans: offers });
  const first = await welfare.action({ action: 'scan' });
  assert.deepEqual(first.added, [], 'the first scan is not a new event');
  const second = await welfare.action({ action: 'scan' });
  assert.deepEqual(second.added, ['c']);
  const third = await welfare.action({ action: 'scan' });
  assert.deepEqual(third.added, [], 'a channel that disappeared is not new again');
});

test('export_backup returns the local ledger and import_backup merges it back', async () => {
  let state = {
    monitoring: false, lastScan: null, resource: null,
    records: [{ id: 'c1', accountAlias: 'main', status: 'credited', availableBefore: null, updatedAt: '2026-12-19T00:00:00.000Z' }],
  };
  const claims = { list: async () => [{ id: 'a', date: '2026-12-19', at: '2026-12-19T01:00:00.000Z' }], merge: async list => list.length };
  const referrals = { list: async () => [{ id: 'a', code: 'X1', updatedAt: '2026-12-19T01:00:00.000Z' }], merge: async list => list.length };
  const welfare = createWelfare({
    now: () => now, version: '0.9.0',
    ledger: { read: async () => state, update: async reducer => { state = reducer(state); return state; } },
    radar: { scan: async () => ({ observedAt, sources: [], opportunities: [] }) },
    plan: async () => ({ offerId: 'sf', officialRuleUrl: 'https://x/', ruleStatus: 'unavailable', generatedAt: observedAt }),
    claims, referrals,
  });
  const exported = await welfare.action({ action: 'export_backup' });
  assert.equal(exported.backup.pluginVersion, '0.9.0');
  assert.equal(exported.backup.records.length, 1);
  assert.equal(exported.backup.claims.length, 1);

  const incoming = { ...exported.backup, records: [{ ...exported.backup.records[0], id: 'c2' }] };
  const imported = await welfare.action({ action: 'import_backup', backup: incoming });
  assert.equal(imported.records.length, 2, 'merge keeps the existing record');
  assert.deepEqual(imported.imported, { records: 1, claims: 1, referrals: 1, skipped: { records: 0, claims: 0, referrals: 0 } });

  await assert.rejects(welfare.action({ action: 'import_backup', backup: { app: 'other' } }), { code: 'INVALID_BACKUP' });
});

test('snapshot carries the "use it in" mapping for channels that have one', async () => {
  let state = { monitoring: false, lastScan: null, records: [], resource: null };
  const welfare = createWelfare({
    now: () => now,
    ledger: { read: async () => state, update: async r => { state = r(state); return state; } },
    radar: { scan: async () => ({ observedAt, sources: [{ status: 'ok' }], opportunities: [
      { id: 'aggregator-exa', catalog: { vendor: 'Exa' }, claimUrl: 'https://exa.ai/' },
      { id: 'official-modal-free', catalog: { vendor: 'Modal' } },
    ] }) },
    plan: async () => ({ offerId: 'sf', officialRuleUrl: 'https://x/', ruleStatus: 'unavailable', generatedAt: observedAt }),
  });
  const snapshot = await welfare.action({ action: 'scan' });
  const exa = snapshot.lastScan.opportunities.find(item => item.id === 'aggregator-exa');
  assert.equal(exa.uses[0].plugin, 'free search');
  assert.equal(exa.uses[0].ref, 'EXA_API_KEY');
  const modal = snapshot.lastScan.opportunities.find(item => item.id === 'official-modal-free');
  assert.equal(modal.uses, undefined, 'no guessing when nothing matches');
});

test('custom channels can be added and removed through ledger actions', async () => {
  let state = { monitoring: false, lastScan: null, records: [], resource: null };
  const welfare = createWelfare({
    now: () => now,
    ledger: { read: async () => state, update: async r => { state = r(state); return state; } },
    radar: { scan: async () => ({ observedAt, sources: [], opportunities: [] }) },
    plan: async () => ({ offerId: 'sf', officialRuleUrl: 'https://x/', ruleStatus: 'unavailable', generatedAt: observedAt }),
  });
  const added = await welfare.action({ action: 'add_channel', vendor: '羊毛站', url: 'https://wool.example.dev/', cycle: 'day', category: 'cloud' });
  assert.equal(added.customChannels.length, 1);
  const channelId = added.customChannels[0].id;
  assert.match(channelId, /^custom-[a-f0-9]{8}$/);
  const removed = await welfare.action({ action: 'remove_channel', id: channelId });
  assert.equal(removed.customChannels.length, 0);
  await assert.rejects(welfare.action({ action: 'add_channel', vendor: 'X', url: 'javascript:alert(1)', cycle: 'day', category: 'ai' }), { code: 'INVALID_INPUT' });
  await assert.rejects(welfare.action({ action: 'remove_channel', id: '../bad' }), { code: 'INVALID_INPUT' });
});
