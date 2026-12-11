import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const campaign = 'siliconflow-cn-verified:2026-referral-program';
const faceValueMinor = 1600;
const faceValueTenThousandths = faceValueMinor * 100;
const day = 86_400_000;
const shanghaiOffset = 8 * 3_600_000;
const pendingWrites = new Map();

const requiredRecordKeys = ['id', 'accountAlias', 'status', 'availableBefore', 'updatedAt'];
const creditKeys = ['availableAfter', 'issuedOn', 'expiresOn'];
const usageKeys = ['remainingTenThousandths', 'cashPaidTenThousandths'];
const actionFields = new Map([
  ['start_claim', ['accountAlias', 'availableBefore']],
  ['record_credit', ['id', ...creditKeys]],
  ['record_usage', ['id', 'remaining', 'cashPaid']],
  ['revoke', ['id']],
]);

function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}

function hasFields(value, required, optional = []) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    required.every(key => Object.hasOwn(value, key)) &&
    Object.keys(value).every(key => required.includes(key) || optional.includes(key));
}

function accountAlias(value) {
  if (typeof value !== 'string' || value.length > 64) return null;
  const alias = value.normalize('NFKC').trim().toLowerCase();
  if (!/^[a-z\p{Script=Han}][a-z0-9_\p{Script=Han}-]{0,23}$/u.test(alias) ||
      /^(?:sk|pk|gh[pousr]|github[_-]pat|xox[baprs]|token|bearer|secret|password|api[_-]?key)[_-]/.test(alias) ||
      /^(?:akia|asia)[a-z0-9]{16}$/.test(alias) || /[a-f0-9]{16,}|[a-z0-9]{20,}|\d{7,}/.test(alias)) {
    return null;
  }
  return alias;
}

function claimId(alias) {
  return createHash('sha256').update(`${campaign}:${alias}`).digest('hex').slice(0, 24);
}

function nonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function calendarDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
}

function validCredit(record) {
  return nonNegativeInteger(record.availableAfter) &&
    record.availableAfter - record.availableBefore === 1 &&
    typeof record.issuedOn === 'string' && record.issuedOn.startsWith('2026-') &&
    calendarDay(record.expiresOn) - calendarDay(record.issuedOn) === 180 * day;
}

function validRecord(record) {
  if (!hasFields(record, requiredRecordKeys, [...creditKeys, ...usageKeys]) ||
      accountAlias(record.accountAlias) !== record.accountAlias || typeof record.accountAlias !== 'string' ||
      record.id !== claimId(record.accountAlias) || !nonNegativeInteger(record.availableBefore) ||
      !['manual_action_required', 'credited', 'revoked'].includes(record.status) ||
      typeof record.updatedAt !== 'string' || !Number.isFinite(Date.parse(record.updatedAt)) ||
      new Date(record.updatedAt).toISOString() !== record.updatedAt) return false;

  const hasCredit = creditKeys.some(key => Object.hasOwn(record, key));
  const hasUsage = usageKeys.some(key => Object.hasOwn(record, key));
  if (record.status === 'manual_action_required' && hasCredit) return false;
  if ((hasCredit || record.status === 'credited') && !validCredit(record)) return false;
  return !hasUsage || (hasCredit && nonNegativeInteger(record.remainingTenThousandths) &&
    record.remainingTenThousandths <= faceValueTenThousandths && nonNegativeInteger(record.cashPaidTenThousandths));
}

function validState(state) {
  if (!hasFields(state, ['monitoring', 'lastScan', 'records', 'resource']) ||
      typeof state.monitoring !== 'boolean' || !Array.isArray(state.records) ||
      !state.records.every(validRecord) || new Set(state.records.map(record => record.id)).size !== state.records.length) {
    return false;
  }
  const { lastScan, resource } = state;
  return (lastScan === null || (hasFields(lastScan, ['observedAt', 'sources', 'opportunities'], ['scope']) &&
    typeof lastScan.observedAt === 'string' && Array.isArray(lastScan.sources) && Array.isArray(lastScan.opportunities))) &&
    (resource === null || (hasFields(resource, ['status'], ['providerId', 'modelIds', 'observedAt']) &&
      typeof resource.status === 'string' && (!Object.hasOwn(resource, 'providerId') || typeof resource.providerId === 'string') &&
      (!Object.hasOwn(resource, 'observedAt') || typeof resource.observedAt === 'string') &&
      (!Object.hasOwn(resource, 'modelIds') || (Array.isArray(resource.modelIds) &&
        resource.modelIds.every(id => typeof id === 'string')))));
}

function emptyState() {
  return { monitoring: false, lastScan: null, records: [], resource: null };
}

function parseMoney(value) {
  if (typeof value !== 'string' || !/^\d{1,12}(?:\.\d{1,4})?$/.test(value)) {
    fail('INVALID_INPUT', 'Amounts must be decimal strings with up to four fractional digits.');
  }
  const [whole, fraction = ''] = value.split('.');
  const units = Number(whole + fraction.padEnd(4, '0'));
  if (!nonNegativeInteger(units)) fail('INVALID_INPUT', 'Amount exceeds the supported range.');
  return units;
}

export function createLedger({ file, now = Date.now }) {
  const path = resolve(file);

  async function read() {
    let text;
    try {
      text = await readFile(path, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return emptyState();
      throw error;
    }
    let state;
    try {
      state = JSON.parse(text);
    } catch {
      fail('LEDGER_CORRUPT', 'The ledger is not valid JSON.');
    }
    if (!validState(state)) fail('LEDGER_CORRUPT', 'The ledger has an invalid state.');
    return state;
  }

  async function update(reducer) {
    const pending = (pendingWrites.get(path) ?? Promise.resolve()).then(async () => {
      const current = await read();
      const next = await reducer(current, now());
      if (next === current) return current;
      if (!validState(next)) fail('INVALID_INPUT', 'The ledger update produced an invalid state.');
      const text = JSON.stringify(next, null, 2) + '\n';
      const committed = JSON.parse(text);
      if (!validState(committed)) fail('INVALID_INPUT', 'The ledger update cannot be serialized.');

      await mkdir(dirname(path), { recursive: true, mode: 0o700 });
      const temporaryPath = `${path}.${randomUUID()}.tmp`;
      const handle = await open(temporaryPath, 'wx', 0o600);
      try {
        try {
          await handle.chmod(0o600);
          await handle.writeFile(text, 'utf8');
          await handle.sync();
        } finally {
          await handle.close();
        }
        await rename(temporaryPath, path);
      } catch (error) {
        await unlink(temporaryPath).catch(() => {});
        throw error;
      }
      return committed;
    });
    const settled = pending.catch(() => {});
    pendingWrites.set(path, settled);
    try {
      return await pending;
    } finally {
      if (pendingWrites.get(path) === settled) pendingWrites.delete(path);
    }
  }

  return { read, update };
}

export function applyClaimAction(state, input, nowMs) {
  const fields = actionFields.get(input?.action);
  if (!fields || !hasFields(input, ['action', ...fields])) {
    fail('INVALID_INPUT', 'Use only the specified fields for a claim action.');
  }
  if (!Number.isSafeInteger(nowMs) || !Number.isFinite(new Date(nowMs).getTime())) {
    fail('INVALID_INPUT', 'Invalid timestamp.');
  }
  const updatedAt = new Date(nowMs).toISOString();

  if (input.action === 'start_claim') {
    const alias = accountAlias(input.accountAlias);
    if (alias === null || !nonNegativeInteger(input.availableBefore)) {
      fail('INVALID_INPUT', 'Use a short, non-sensitive account alias and a nonnegative whole-number baseline.');
    }
    const id = claimId(alias);
    const existing = state.records.find(record => record.id === id);
    if (existing) {
      if (existing.status === 'manual_action_required' && existing.availableBefore === input.availableBefore) return state;
      fail('BASELINE_ALREADY_RECORDED', 'This account alias already has a record for this campaign.');
    }
    return { ...state, records: [...state.records, {
      id, accountAlias: alias, status: 'manual_action_required', availableBefore: input.availableBefore, updatedAt,
    }] };
  }

  if (typeof input.id !== 'string' || !/^[a-f0-9]{24}$/.test(input.id)) fail('INVALID_INPUT', 'Invalid record ID.');
  const record = state.records.find(item => item.id === input.id);
  if (!record) fail('RECORD_NOT_FOUND', 'The claim record does not exist.');

  let changes;
  if (input.action === 'revoke') {
    if (record.status === 'revoked') return state;
    changes = { status: 'revoked' };
  } else if (record.status === 'revoked') {
    fail('INVALID_TRANSITION', 'The local claim record is revoked.');
  } else if (input.action === 'record_credit') {
    const { availableAfter, issuedOn, expiresOn } = input;
    const credit = { availableAfter, issuedOn, expiresOn };
    if (!validCredit({ ...record, ...credit }) || calendarDay(issuedOn) > nowMs + shanghaiOffset) {
      fail('INVALID_INPUT', 'Confirm one additional available voucher and valid issue and expiry dates 180 days apart.');
    }
    if (record.status === 'credited') {
      if (creditKeys.every(key => record[key] === credit[key])) return state;
      fail('INVALID_TRANSITION', 'Credit evidence is already confirmed for this claim record.');
    }
    changes = { ...credit, status: 'credited' };
  } else {
    if (record.status !== 'credited') fail('INVALID_TRANSITION', 'Confirm the voucher before recording usage.');
    const remainingTenThousandths = parseMoney(input.remaining);
    const cashPaidTenThousandths = parseMoney(input.cashPaid);
    const previousRemaining = record.remainingTenThousandths ?? faceValueTenThousandths;
    const previousCashPaid = record.cashPaidTenThousandths ?? 0;
    if (remainingTenThousandths > previousRemaining || cashPaidTenThousandths < previousCashPaid) {
      fail('INVALID_INPUT', 'Cumulative usage cannot increase voucher balance or reduce cash paid.');
    }
    if (remainingTenThousandths === record.remainingTenThousandths &&
        cashPaidTenThousandths === record.cashPaidTenThousandths) return state;
    changes = { remainingTenThousandths, cashPaidTenThousandths };
  }

  return { ...state, records: state.records.map(item => item === record ? { ...item, ...changes, updatedAt } : item) };
}

export function summarizeLedger(records) {
  let confirmedCreditMinor = 0;
  let confirmedUsedTenThousandths = null;
  let confirmedCashPaidTenThousandths = null;
  for (const record of records) {
    if (record.availableAfter === undefined) continue;
    confirmedCreditMinor += faceValueMinor;
    if (record.remainingTenThousandths === undefined) continue;
    confirmedUsedTenThousandths = (confirmedUsedTenThousandths ?? 0) + faceValueTenThousandths - record.remainingTenThousandths;
    confirmedCashPaidTenThousandths = (confirmedCashPaidTenThousandths ?? 0) + record.cashPaidTenThousandths;
  }
  return { confirmedCreditMinor, confirmedUsedTenThousandths, confirmedCashPaidTenThousandths, netSavingsMinor: null };
}
