import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBackup, mergeBackup, mergeByNewer, readBackup } from '../src/backup.js';

const now = () => Date.parse('2026-12-19T08:00:00Z');
const record = {
  id: 'claim-1', accountAlias: 'main', status: 'credited', availableBefore: null,
  issuedOn: '2026-12-12', expiresOn: '2027-06-10', faceValueTenThousandths: 160000,
  remainingTenThousandths: 159888, cashPaidTenThousandths: 0, updatedAt: '2026-12-19T07:00:00.000Z',
};
const claim = { id: 'hub-groq', date: '2026-12-19', at: '2026-12-19T07:10:00.000Z' };
const referral = { id: 'hub-groq', code: 'AIMAN-88', label: 'Groq', updatedAt: '2026-12-19T07:11:00.000Z' };

test('backup round-trips the local data and never carries secrets or caches', () => {
  const backup = buildBackup({ version: '0.9.0', state: { records: [record] }, claims: [claim], referrals: [referral], now });
  assert.equal(backup.app, 'dsh-caileme');
  assert.equal(backup.schema, 1);
  assert.equal(backup.pluginVersion, '0.9.0');
  assert.deepEqual(backup.records, [record]);
  assert.deepEqual(backup.claims, [claim]);
  assert.deepEqual(backup.referrals, [referral]);
  assert.doesNotMatch(JSON.stringify(backup), /token|secret|password|translations/i);

  const parsed = readBackup(JSON.parse(JSON.stringify(backup)));
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.claims.length, 1);
  assert.equal(parsed.referrals.length, 1);
  assert.deepEqual(parsed.skipped, { records: 0, claims: 0, referrals: 0 });
});

test('a foreign file or a newer schema is refused instead of half-applied', () => {
  assert.throws(() => readBackup({ app: 'other', schema: 1 }), { code: 'INVALID_BACKUP' });
  assert.throws(() => readBackup(null), { code: 'INVALID_BACKUP' });
  assert.throws(() => readBackup({ app: 'dsh-caileme', schema: 99, records: [] }), { code: 'UNSUPPORTED_BACKUP_SCHEMA' });
});

test('invalid rows are skipped and counted, valid rows survive', () => {
  const parsed = readBackup({
    app: 'dsh-caileme', schema: 1,
    records: [record, { id: 'x' }, { ...record, id: 'y', status: 'weird' }, { ...record, id: 'z', remainingTenThousandths: -5 }],
    claims: [claim, { id: '../bad', date: '2026-12-19', at: claim.at }],
    referrals: [referral, { id: 'r2', code: 'has space' }, { id: 'r3', code: 'ok', urlTemplate: 'http://insecure/{code}' }],
  });
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.claims.length, 1);
  assert.equal(parsed.referrals.length, 1);
  assert.deepEqual(parsed.skipped, { records: 3, claims: 1, referrals: 2 });
});

test('import merges by id and keeps the newer copy without deleting local data', () => {
  const local = { records: [record, { ...record, id: 'local-only' }] };
  const incoming = { records: [{ ...record, updatedAt: '2026-12-19T09:00:00.000Z', remainingTenThousandths: 1 }] };
  const merged = mergeBackup(local, incoming);
  assert.equal(merged.records.length, 2, 'no deletion');
  const updated = merged.records.find(item => item.id === 'claim-1');
  assert.equal(updated.remainingTenThousandths, 1, 'newer timestamp wins');

  const older = mergeBackup({ records: [record] }, { records: [{ ...record, updatedAt: '2020-01-01T00:00:00.000Z', remainingTenThousandths: 9 }] });
  assert.equal(older.records[0].remainingTenThousandths, 159888, 'an older import does not overwrite');

  const merged2 = mergeByNewer([claim], [{ ...claim, at: '2026-12-19T09:00:00.000Z' }], 'at');
  assert.equal(merged2.length, 1);
  assert.equal(merged2[0].at, '2026-12-19T09:00:00.000Z');
});
