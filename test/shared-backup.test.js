import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWelfare } from '../src/welfare.js';
import { buildBackup } from '../src/backup.js';

const now = Date.parse('2027-01-02T10:00:00+08:00');
const observedAt = new Date(now).toISOString();
const record = {
  id: 'rec-1', accountAlias: 'main', status: 'credited', availableBefore: null, issuedOn: '2027-01-01',
  expiresOn: '2027-06-30', faceValueTenThousandths: 160000, remainingTenThousandths: 160000, cashPaidTenThousandths: 0, updatedAt: '2027-01-01T00:00:00.000Z',
};

function fixture(sharedBackup) {
  let state = { monitoring: false, lastScan: null, records: [], resource: null };
  const welfare = createWelfare({
    now: () => now,
    ledger: { read: async () => state, async update(reducer) { state = reducer(state); return state; } },
    radar: { async scan() { return { observedAt, sources: [{ status: 'ok' }], opportunities: [{ id: 'siliconflow-cn-verified' }] }; } },
    plan: async () => ({ offerId: 'siliconflow-cn-verified', officialRuleUrl: 'https://www.siliconflow.cn/', ruleStatus: 'matched', generatedAt: observedAt, verifiedAt: observedAt, status: 'manual_action_required', offer: { amountMinor: 1600 } }),
    checkResource: async ({ providerId }) => ({ providerId, status: 'catalog_visible', modelIds: [] }),
    sharedBackup,
  });
  return welfare;
}

test('共享备份：一个封套同时带福利与雷达两块，互不覆盖', async () => {
  const welfare = fixture({
    export: async () => ({ compass: { project: { kind: 'local', name: 'demo', path: '/tmp/demo' }, adapters: [] }, radar: { prefs: { disabledTopics: [], extraKeywords: [] }, saved: [], hidden: [] } }),
    import: async (input) => ({ adapters: 0, project: 'restored', saved: input?.radar?.saved?.length ?? 0 }),
  });
  const exported = await welfare.action({ action: 'export_backup' });
  const backup = exported.backup;
  assert.equal(backup.app, 'dsh-caileme');
  assert.equal(backup.schema, 1);
  assert.ok(Array.isArray(backup.records));
  assert.ok(Array.isArray(backup.claims));
  assert.ok(Array.isArray(backup.referrals));
  assert.equal(backup.compass.project.name, 'demo');
  assert.ok(backup.radar && backup.radar.prefs);
  // 导出的 JSON 可以直接再导入
  const imported = await welfare.action({ action: 'import_backup', backup: JSON.parse(JSON.stringify(backup)) });
  assert.ok(imported.imported.records >= 0);
  assert.equal(imported.imported.radar.project, 'restored');
  assert.ok(typeof imported.imported.radar.adapters === 'number');
});

test('旧版备份（只有福利三块）仍可导入，雷达域收到原样封套但不报错', async () => {
  let seen;
  const welfare = fixture({
    export: async () => ({}),
    import: async (input) => { seen = input; return { adapters: 0, project: 'none', saved: 0 }; },
  });
  const old = buildBackup({ version: '0.12.7', state: { records: [record] }, claims: [], referrals: [], now: () => now });
  assert.equal('compass' in old, false);
  const result = await welfare.action({ action: 'import_backup', backup: old });
  assert.equal(result.imported.records, 1);
  assert.equal(result.imported.radar.project, 'none');
  assert.equal(seen.app, 'dsh-caileme');
  assert.equal(seen.schema, 1);
});

test('雷达域导出失败时明确报错，不悄悄给一份缺块的备份；导入失败不改福利数据', async () => {
  const broken = fixture({ export: async () => { throw new Error('disk unavailable'); } });
  await assert.rejects(broken.action({ action: 'export_backup' }), /disk unavailable/);

  const welfare = fixture({
    export: async () => ({}),
    import: async () => { throw new Error('radar import exploded'); },
  });
  const backup = buildBackup({ version: '0.13.0', state: { records: [record] }, claims: [], referrals: [], now: () => now });
  const result = await welfare.action({ action: 'import_backup', backup });
  assert.equal(result.imported.records, 1);
  assert.deepEqual(result.imported.radar, { error: 'unavailable' });
  const state = await welfare.snapshot();
  assert.equal(state.records.length, 1);
});
