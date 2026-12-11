import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, rmdir, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { applyClaimAction, createLedger, summarizeLedger } from '../src/ledger.js';

const now = () => Date.parse('2026-12-12T04:22:00+08:00');
const empty = { monitoring: false, lastScan: null, records: [], resource: null };
const start = { action: 'start_claim', accountAlias: 'Home-Lab', availableBefore: 1 };
const claim = applyClaimAction(empty, start, now());
const [{ id }] = claim.records;
const credit = { action: 'record_credit', id, availableAfter: 2, issuedOn: '2026-12-12', expiresOn: '2027-06-10' };
const credited = applyClaimAction(claim, credit, now());
const usage = { action: 'record_usage', id, remaining: '15.9888', cashPaid: '0.0000' };

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'caileme-ledger-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return { directory, file: join(directory, 'ledger.json') };
}

test('persists complete state with mode 0600 and reopens it from disk', async t => {
  const { file } = await fixture(t);
  const ledger = createLedger({ file, now });
  assert.deepEqual(await ledger.read(), empty);
  const stored = await ledger.update((state, timestamp) => ({
    ...applyClaimAction(state, start, timestamp),
    monitoring: true,
    lastScan: { observedAt: '2026-12-11T20:22:00.000Z', sources: [], opportunities: [] },
    resource: { status: 'catalog_visible', providerId: 'siliconflow-2', modelIds: ['siliconflow-2/Qwen/example'],
      observedAt: '2026-12-11T20:22:00.000Z' },
  }));
  assert.deepEqual(stored.records, claim.records);
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), stored);
  const { stdout } = await promisify(execFile)(process.execPath, ['--input-type=module', '-e', `
    import { createLedger } from ${JSON.stringify(new URL('../src/ledger.js', import.meta.url).href)};
    console.log(JSON.stringify(await createLedger({ file: process.argv[1] }).read()));
  `, file]);
  assert.deepEqual(JSON.parse(stdout), stored);
  stored.records[0].accountAlias = 'changed';
  assert.deepEqual((await createLedger({ file }).read()).records, claim.records);
});

test('serializes concurrent updates across ledger instances and recovers after rejection', async t => {
  const { file } = await fixture(t);
  const first = createLedger({ file, now });
  const second = createLedger({ file, now });
  const assigned = first.update(async (state, timestamp) => applyClaimAction(state, start, timestamp));
  const rejected = first.update(state => {
    state.records.length = 0;
    throw new Error('reducer failed');
  });
  const queued = second.update((state, timestamp) => applyClaimAction(state, credit, timestamp));
  await assert.rejects(rejected, /reducer failed/);
  assert.deepEqual(await assigned, claim);
  assert.deepEqual(await queued, credited);
  assert.deepEqual(await first.read(), credited);
});

test('preserves the original file and modification time when the reducer returns its input', async t => {
  const { file } = await fixture(t);
  const ledger = createLedger({ file, now });
  assert.deepEqual(await ledger.update(state => state), empty);
  await assert.rejects(stat(file), { code: 'ENOENT' });
  await ledger.update(() => claim);
  await utimes(file, 1_700_000_000, 1_700_000_000);
  const { ino, mtimeMs } = await stat(file);
  assert.deepEqual(await ledger.update((state, timestamp) => applyClaimAction(state, start, timestamp)), claim);
  const unchanged = await stat(file);
  assert.equal(unchanged.ino, ino);
  assert.equal(unchanged.mtimeMs, mtimeMs);
});

test('an unsuccessful rename commits no state and leaves no temporary file', async t => {
  const { directory, file } = await fixture(t);
  const ledger = createLedger({ file, now });
  await assert.rejects(ledger.update(async (state, timestamp) => {
    await mkdir(file);
    return applyClaimAction(state, start, timestamp);
  }), { code: 'EISDIR' });
  assert.deepEqual(await readdir(directory), ['ledger.json']);
  assert.equal((await stat(file)).isDirectory(), true);
  await rmdir(file);
  assert.deepEqual(await ledger.read(), empty);
  assert.deepEqual(await ledger.update((state, timestamp) => applyClaimAction(state, start, timestamp)), claim);
});

test('refuses to overwrite malformed JSON and structurally invalid state', async t => {
  const { file } = await fixture(t);
  const ledger = createLedger({ file });
  for (const text of ['{', '{}', JSON.stringify({ ...empty, records: [{ id }] })]) {
    await writeFile(file, text, { mode: 0o600 });
    await assert.rejects(ledger.read(), { code: 'LEDGER_CORRUPT' });
    await assert.rejects(ledger.update(() => assert.fail('corrupt data must not reach the reducer')), { code: 'LEDGER_CORRUPT' });
    assert.equal(await readFile(file, 'utf8'), text);
  }
});

test('normalizes an account alias and keeps the original baseline on replay', () => {
  assert.equal(claim.records[0].accountAlias, 'home-lab');
  assert.equal(claim.records[0].status, 'manual_action_required');
  const duplicate = { ...start, accountAlias: '  HOME-LAB ' };
  assert.equal(applyClaimAction(claim, duplicate, now() + 3_600_000), claim);
  assert.throws(() => applyClaimAction(claim, { ...duplicate, availableBefore: 9 }, now()), { code: 'BASELINE_ALREADY_RECORDED' });
  assert.deepEqual(applyClaimAction(empty, { ...start, accountAlias: '主账号-2' }, now()).records[0].accountAlias, '主账号-2');
  assert.deepEqual(empty.records, []);
});

test('rejects credential-like aliases and unexpected input without copying them to errors', () => {
  const aliases = ['https://example.com', 'user@example.com', 'sk-abc123', 'token_example', 'AKIA' + '0'.repeat(16), 'a1b2'.repeat(5)];
  for (const alias of aliases) {
    assert.throws(() => applyClaimAction(empty, { ...start, accountAlias: alias }, now()),
      error => error.code === 'INVALID_INPUT' && !error.message.includes(alias));
  }
  assert.throws(() => applyClaimAction(empty, { ...start, apiKey: 'example' }, now()), { code: 'INVALID_INPUT' });
  assert.throws(() => applyClaimAction(empty, { ...start, availableBefore: '1' }, now()), { code: 'INVALID_INPUT' });
  assert.throws(() => applyClaimAction(claim, { ...credit, id: '0'.repeat(24) }, now()), { code: 'RECORD_NOT_FOUND' });
});

test('requires exactly one new voucher and dates 180 calendar days apart', () => {
  assert.equal(credited.records[0].status, 'credited');
  assert.equal(applyClaimAction(credited, credit, now()), credited);
  for (const invalid of [
    { availableAfter: 1 }, { availableAfter: 3 }, { availableAfter: 2.5 },
    { expiresOn: '2027-06-11' }, { issuedOn: '2026-02-30', expiresOn: '2026-08-29' },
    { issuedOn: '2026-12-13', expiresOn: '2027-06-11' },
  ]) {
    assert.throws(() => applyClaimAction(claim, { ...credit, ...invalid }, now()), { code: 'INVALID_INPUT' });
  }
  assert.throws(() => applyClaimAction(credited, { ...credit, issuedOn: '2026-12-11', expiresOn: '2027-06-09' }, now()),
    { code: 'INVALID_TRANSITION' });
});

test('keeps exact cumulative use and prior evidence after local revocation', () => {
  assert.throws(() => applyClaimAction(claim, usage, now()), { code: 'INVALID_TRANSITION' });
  assert.equal(summarizeLedger(credited.records).confirmedUsedTenThousandths, null);
  const confirmedZero = applyClaimAction(credited, { ...usage, remaining: '16', cashPaid: '0' }, now());
  assert.equal(summarizeLedger(confirmedZero.records).confirmedUsedTenThousandths, 0);
  assert.equal(summarizeLedger(confirmedZero.records).confirmedCashPaidTenThousandths, 0);
  const used = applyClaimAction(credited, usage, now());
  assert.equal(used.records[0].remainingTenThousandths, 159888);
  assert.equal(used.records[0].cashPaidTenThousandths, 0);
  assert.deepEqual(summarizeLedger(used.records), {
    confirmedCreditMinor: 1600, confirmedUsedTenThousandths: 112, confirmedCashPaidTenThousandths: 0, netSavingsMinor: null,
  });
  for (const remaining of [15, '1e-4', '15.98880', '16.0001', '15.9889', '-1']) {
    assert.throws(() => applyClaimAction(used, { ...usage, remaining }, now()), { code: 'INVALID_INPUT' });
  }
  const updated = applyClaimAction(used, { ...usage, remaining: '15.9887', cashPaid: '0.0002' }, now());
  assert.equal(updated.records[0].cashPaidTenThousandths, 2);
  assert.equal(summarizeLedger(updated.records).confirmedCashPaidTenThousandths, 2);
  assert.throws(() => applyClaimAction(updated, { ...usage, remaining: '15.9886', cashPaid: '0.0001' }, now()),
    { code: 'INVALID_INPUT' });
  const revoked = applyClaimAction(updated, { action: 'revoke', id }, now());
  assert.deepEqual(revoked.records[0], { ...updated.records[0], status: 'revoked' });
  assert.deepEqual(summarizeLedger(revoked.records), summarizeLedger(updated.records));
  assert.throws(() => applyClaimAction(revoked, usage, now()), { code: 'INVALID_TRANSITION' });
  assert.throws(() => applyClaimAction(revoked, start, now()), { code: 'BASELINE_ALREADY_RECORDED' });
  assert.deepEqual(summarizeLedger(applyClaimAction(claim, { action: 'revoke', id }, now()).records), {
    confirmedCreditMinor: 0, confirmedUsedTenThousandths: null, confirmedCashPaidTenThousandths: null, netSavingsMinor: null,
  });
});
