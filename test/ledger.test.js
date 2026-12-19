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
const details = { issuedOn: credit.issuedOn, expiresOn: credit.expiresOn, confirmed: true };
const imported = { action: 'import_existing', accountAlias: start.accountAlias, ...details };
const confirm = { action: 'confirm_voucher', id, ...details };
const handoff = { action: 'begin_handoff', accountAlias: start.accountAlias };
const submitted = { action: 'mark_submitted', id };
const revoke = { action: 'revoke', id };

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

test('imports a checked existing voucher once and preserves usage and historical evidence on revocation', async t => {
  const { file } = await fixture(t);
  const ledger = createLedger({ file, now });
  const existing = await ledger.update(state => applyClaimAction(state, imported, now()));
  assert.deepEqual(existing.records, [{
    id, accountAlias: 'home-lab', status: 'credited', availableBefore: null, existing: true,
    issuedOn: details.issuedOn, expiresOn: details.expiresOn, updatedAt: new Date(now()).toISOString(),
  }]);
  const used = await ledger.update(state => applyClaimAction(state, usage, now()));
  assert.equal(applyClaimAction(used, { ...imported, accountAlias: ' HOME-LAB ' }, now() + 1000), used);
  assert.deepEqual(summarizeLedger(used.records), {
    confirmedCreditMinor: 0, existingCreditMinor: 1600, confirmedUsedTenThousandths: 112,
    confirmedCashPaidTenThousandths: 0, netSavingsMinor: null,
  });
  const changed = { ...imported, issuedOn: '2026-12-11', expiresOn: '2027-06-09' };
  for (const input of [changed, confirm, submitted]) {
    assert.throws(() => applyClaimAction(used, input, now()), { code: 'INVALID_TRANSITION' });
  }
  const revoked = await ledger.update(state => applyClaimAction(state, revoke, now()));
  assert.deepEqual(await createLedger({ file }).read(), revoked);
  assert.deepEqual(summarizeLedger(revoked.records), summarizeLedger(used.records));
  for (const input of [imported, confirm, usage, credit, submitted]) {
    assert.throws(() => applyClaimAction(revoked, input, now()), { code: 'INVALID_TRANSITION' });
  }
  for (const input of [start, handoff]) {
    assert.throws(() => applyClaimAction(revoked, input, now()), { code: 'BASELINE_ALREADY_RECORDED' });
  }
});

test('marking an old pending record submitted is idempotent and does not establish credit', async t => {
  const { file } = await fixture(t);
  const ledger = createLedger({ file, now });
  await writeFile(file, JSON.stringify(claim));
  const pending = await ledger.update(state => applyClaimAction(state, submitted, now() + 1000));
  assert.equal(pending.records[0].status, 'manual_action_required');
  assert.equal(pending.records[0].submittedAt, new Date(now() + 1000).toISOString());
  assert.equal(applyClaimAction(pending, submitted, now() + 2000), pending);
  assert.equal(applyClaimAction(pending, start, now() + 2000), pending);
  assert.deepEqual(summarizeLedger(pending.records), summarizeLedger([]));
  assert.throws(() => applyClaimAction(pending, usage, now()), { code: 'INVALID_TRANSITION' });
  assert.throws(() => applyClaimAction(pending, imported, now()), { code: 'BASELINE_ALREADY_RECORDED' });
  const legacy = applyClaimAction(pending, credit, now() + 2000);
  assert.equal(legacy.records[0].availableAfter, 2);
  const confirmed = await ledger.update(state => applyClaimAction(state, confirm, now() + 2000));
  assert.equal(confirmed.records[0].submittedAt, pending.records[0].submittedAt);
  assert.equal(confirmed.records[0].availableBefore, 1);
  assert.equal(confirmed.records[0].voucherConfirmed, true);
  assert.equal(Object.hasOwn(confirmed.records[0], 'availableAfter'), false);
  assert.equal(applyClaimAction(confirmed, confirm, now() + 3000), confirmed);
  assert.throws(() => applyClaimAction(confirmed, credit, now()), { code: 'INVALID_TRANSITION' });
  assert.throws(() => applyClaimAction(credited, confirm, now()), { code: 'INVALID_TRANSITION' });
  assert.deepEqual(summarizeLedger(confirmed.records), summarizeLedger(credited.records));
  const mixed = applyClaimAction(confirmed, { ...imported, accountAlias: 'second' }, now());
  assert.equal(summarizeLedger(mixed.records).confirmedCreditMinor, 1600);
  assert.equal(summarizeLedger(mixed.records).existingCreditMinor, 1600);
});

test('handoff creates a single pending record with no invented counts, then requires voucher evidence', async t => {
  const { file } = await fixture(t);
  const ledger = createLedger({ file, now });
  const begin = state => applyClaimAction(state, handoff, now());
  const first = ledger.update(begin);
  await assert.rejects(createLedger({ file, now }).update(begin), { code: 'BASELINE_ALREADY_RECORDED' });
  const pending = await first;
  assert.deepEqual(pending.records, [{
    id, accountAlias: 'home-lab', status: 'manual_action_required', availableBefore: null,
    submittedAt: new Date(now()).toISOString(), updatedAt: new Date(now()).toISOString(),
  }]);
  assert.deepEqual(summarizeLedger(pending.records), summarizeLedger([]));
  assert.equal(applyClaimAction(pending, submitted, now()), pending);
  assert.throws(() => applyClaimAction(pending, { ...credit, availableAfter: 1 }, now()), { code: 'INVALID_INPUT' });
  const earlier = applyClaimAction(pending, imported, now());
  assert.equal(earlier.records[0].existing, true);
  assert.equal(earlier.records[0].submittedAt, pending.records[0].submittedAt);
  assert.equal(summarizeLedger(earlier.records).confirmedCreditMinor, 0);
  const confirmed = await ledger.update(state => applyClaimAction(state, confirm, now()));
  assert.equal(confirmed.records[0].voucherConfirmed, true);
  assert.equal(confirmed.records[0].availableBefore, null);
  assert.equal(Object.hasOwn(confirmed.records[0], 'availableAfter'), false);
  assert.deepEqual(summarizeLedger(confirmed.records), summarizeLedger(credited.records));
  const revoked = applyClaimAction(pending, revoke, now());
  assert.deepEqual(summarizeLedger(revoked.records), summarizeLedger([]));
  for (const state of [claim, credited, earlier, confirmed, revoked]) {
    assert.throws(() => begin(state), { code: 'BASELINE_ALREADY_RECORDED' });
  }
});

test('explicit confirmation, valid campaign dates and exact action fields are required', () => {
  for (const input of [imported, confirm]) {
    const state = input === imported ? empty : claim;
    const { confirmed, ...missing } = input;
    assert.throws(() => applyClaimAction(state, missing, now()), { code: 'INVALID_INPUT' });
    for (const changes of [
      { confirmed: false }, { confirmed: 1 }, { confirmed: 'true' }, { amountMinor: 1600 }, { availableAfter: 2 },
      { expiresOn: '2027-06-09' }, { issuedOn: '2026-02-30', expiresOn: '2026-08-29' },
      { issuedOn: '2025-12-12', expiresOn: '2026-06-10' }, { issuedOn: '2026-12-13', expiresOn: '2027-06-11' },
    ]) {
      assert.throws(() => applyClaimAction(state, { ...input, ...changes }, now()), { code: 'INVALID_INPUT' });
    }
  }
  for (const input of [{ ...imported, accountAlias: 'sk-not-allowed' }, { ...handoff, accountAlias: 'bad name' },
    { ...handoff, availableBefore: null }, { ...submitted, submittedAt: '2026' }, { ...confirm, id: 1 }]) {
    assert.throws(() => applyClaimAction(claim, input, now()), { code: 'INVALID_INPUT' });
  }
});

test('rejects corrupt combinations of legacy counts, voucher confirmations and pending metadata', async t => {
  const { file } = await fixture(t);
  const ledger = createLedger({ file, now });
  for (const record of [
    { ...claim.records[0], availableBefore: null }, { ...claim.records[0], submittedAt: 'invalid' },
    { ...claim.records[0], submittedAt: new Date(now() + 1).toISOString() },
    { ...claim.records[0], voucherConfirmed: true }, { ...claim.records[0], existing: true },
    { ...credited.records[0], availableBefore: null, availableAfter: 1 }, { ...credited.records[0], existing: false },
    { ...credited.records[0], voucherConfirmed: true }, { ...applyClaimAction(empty, imported, now()).records[0], availableBefore: 0 },
    { ...applyClaimAction(claim, confirm, now()).records[0], voucherConfirmed: false },
  ]) {
    await writeFile(file, JSON.stringify({ ...empty, records: [record] }));
    await assert.rejects(ledger.read(), { code: 'LEDGER_CORRUPT' });
  }
});

test('bound catalog state reopens only with a matching credited record and clears on revocation', async t => {
  const { file } = await fixture(t);
  const ledger = createLedger({ file, now });
  const resource = { recordId: id, status: 'catalog_visible', providerId: 'siliconflow-2', modelIds: ['siliconflow-2/model'] };
  const bound = await ledger.update(() => ({ ...credited, resource }));
  assert.deepEqual((await createLedger({ file }).read()).resource, resource);
  for (const state of [empty, claim, applyClaimAction(credited, revoke, now())]) {
    await assert.rejects(ledger.update(() => ({ ...state, resource })), { code: 'INVALID_INPUT' });
  }
  assert.deepEqual(await ledger.read(), bound);
  await ledger.update(state => applyClaimAction(state, revoke, now()));
  assert.equal((await ledger.read()).resource, null);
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
    confirmedCreditMinor: 1600, existingCreditMinor: 0, confirmedUsedTenThousandths: 112,
    confirmedCashPaidTenThousandths: 0, netSavingsMinor: null,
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
    confirmedCreditMinor: 0, existingCreditMinor: 0, confirmedUsedTenThousandths: null,
    confirmedCashPaidTenThousandths: null, netSavingsMinor: null,
  });
});

test('a state carrying the scan diff fields is accepted, malformed diffs are rejected', async (t) => {
  const { file } = await fixture(t);
  const ledger = createLedger({ file, now });
  const scan = { observedAt: '2026-12-19T00:00:00.000Z', sources: [{ url: 'https://x.dev/', status: 'ok' }], opportunities: [] };
  const ok = await ledger.update(state => ({ ...state, lastScan: scan, lastScanAdded: ['hub-groq'], lastScanAddedAt: '2026-12-19T00:00:00.000Z' }));
  assert.deepEqual(ok.lastScanAdded, ['hub-groq']);
  await assert.rejects(ledger.update(state => ({ ...state, lastScanAdded: 'hub-groq' })), { code: 'INVALID_INPUT' });
  await assert.rejects(ledger.update(state => ({ ...state, lastScanAdded: [123] })), { code: 'INVALID_INPUT' });
});
