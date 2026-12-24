import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { validCustomChannel } from './custom-channels.js';

const campaign = 'siliconflow-cn-verified:2026-referral-program';
const faceValueMinor = 1600;
const faceValueTenThousandths = faceValueMinor * 100;
const day = 86_400_000;
const shanghaiOffset = 8 * 3_600_000;
const pendingWrites = new Map();

const requiredRecordKeys = ['id', 'accountAlias', 'status', 'availableBefore', 'updatedAt'];
const dateKeys = ['issuedOn', 'expiresOn'];
const evidenceKeys = ['availableAfter', 'voucherConfirmed', 'existing'];
const creditKeys = [...dateKeys, ...evidenceKeys];
const usageKeys = ['remainingTenThousandths', 'cashPaidTenThousandths'];
const actionFields = new Map([
  ['start_claim', ['accountAlias', 'availableBefore']],
  ['begin_handoff', ['accountAlias']],
  ['mark_submitted', ['id']],
  ['import_existing', ['accountAlias', ...dateKeys, 'confirmed']],
  ['confirm_voucher', ['id', ...dateKeys, 'confirmed']],
  ['record_credit', ['id', 'availableAfter', ...dateKeys]],
  ['record_usage', ['id', 'remaining', 'cashPaid']],
  ['confirm_provider', ['id', 'providerId']],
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

function validTimestamp(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

function validDates({ issuedOn, expiresOn }, nowMs) {
  const issueTime = calendarDay(issuedOn);
  return issueTime <= nowMs + shanghaiOffset && issuedOn.startsWith('2026-') &&
    calendarDay(expiresOn) - issueTime === 180 * day;
}

function validCount({ availableBefore, availableAfter }) {
  return nonNegativeInteger(availableBefore) && nonNegativeInteger(availableAfter) && availableAfter - availableBefore === 1;
}

function validCredit(record) {
  if (!validDates(record, Date.parse(record.updatedAt)) ||
      evidenceKeys.filter(key => Object.hasOwn(record, key)).length !== 1) return false;
  return record.voucherConfirmed === true || (record.existing === true && record.availableBefore === null) || validCount(record);
}

function validRecord(record) {
  if (!hasFields(record, requiredRecordKeys, ['submittedAt', 'providerId', ...creditKeys, ...usageKeys]) ||
      accountAlias(record.accountAlias) !== record.accountAlias || typeof record.accountAlias !== 'string' ||
      record.id !== claimId(record.accountAlias) ||
      !['manual_action_required', 'credited', 'revoked'].includes(record.status) ||
      !validTimestamp(record.updatedAt) || (Object.hasOwn(record, 'submittedAt') &&
        (!validTimestamp(record.submittedAt) || Date.parse(record.submittedAt) > Date.parse(record.updatedAt)))) return false;

  if (record.availableBefore === null) {
    if (!record.submittedAt && record.existing !== true) return false;
  } else if (!nonNegativeInteger(record.availableBefore)) return false;

  const hasCredit = creditKeys.some(key => Object.hasOwn(record, key));
  if (Object.hasOwn(record, 'providerId') && (!validProviderId(record.providerId) || record.status !== 'credited')) return false;
  const hasUsage = usageKeys.some(key => Object.hasOwn(record, key));
  if (record.status === 'manual_action_required' && hasCredit) return false;
  if ((hasCredit || record.status === 'credited') && !validCredit(record)) return false;
  return !hasUsage || (hasCredit && nonNegativeInteger(record.remainingTenThousandths) &&
    record.remainingTenThousandths <= faceValueTenThousandths && nonNegativeInteger(record.cashPaidTenThousandths));
}

export function validProviderId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(value) &&
    !/^(?:(?:sk|ak|sf|token|key|gh[pousr]|github[-_]pat)[-_]|(?:akia|asia)[a-z0-9]{16}$)/i.test(value) &&
    !/[a-z0-9]{24,}/i.test(value);
}

function validResource(resource, records) {
  if (resource === null) return true;
  if (!hasFields(resource, ['status'], ['providerId', 'modelIds', 'observedAt', 'recordId']) ||
      typeof resource.status !== 'string' || (Object.hasOwn(resource, 'providerId') && typeof resource.providerId !== 'string') ||
      (Object.hasOwn(resource, 'observedAt') && typeof resource.observedAt !== 'string') ||
      (Object.hasOwn(resource, 'modelIds') && (!Array.isArray(resource.modelIds) ||
        !resource.modelIds.every(id => typeof id === 'string')))) return false;
  if (!Object.hasOwn(resource, 'recordId')) return true;
  return validProviderId(resource.providerId) && records.some(record =>
    record.id === resource.recordId && record.status === 'credited') &&
    (!resource.modelIds || resource.modelIds.every(id => id.startsWith(`${resource.providerId}/`)));
}

function validState(state) {
  if (!hasFields(state, ['monitoring', 'lastScan', 'records', 'resource'], ['lastScanAdded', 'lastScanAddedAt', 'customChannels']) ||
      typeof state.monitoring !== 'boolean' || !Array.isArray(state.records) ||
      !state.records.every(validRecord) || new Set(state.records.map(record => record.id)).size !== state.records.length) {
    return false;
  }
  const { lastScan, resource } = state;
  if (state.lastScanAdded !== undefined &&
      (!Array.isArray(state.lastScanAdded) || state.lastScanAdded.length > 50 ||
       !state.lastScanAdded.every(id => typeof id === 'string' && id.length <= 120)) &&
      state.lastScanAdded !== null) {
    return false;
  }
  if (state.lastScanAddedAt !== undefined && (typeof state.lastScanAddedAt !== 'string' || state.lastScanAddedAt.length > 40)) return false;
  if (state.customChannels !== undefined &&
      (!Array.isArray(state.customChannels) || state.customChannels.length > 100 ||
       !state.customChannels.every(validCustomChannel) ||
       new Set(state.customChannels.map(channel => channel.id)).size !== state.customChannels.length)) {
    return false;
  }
  return (lastScan === null || (hasFields(lastScan, ['observedAt', 'sources', 'opportunities'], ['scope']) &&
    typeof lastScan.observedAt === 'string' && Array.isArray(lastScan.sources) && Array.isArray(lastScan.opportunities))) &&
    validResource(resource, state.records);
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

export function isClaimAction(action) {
  return actionFields.has(action);
}

export function requireRecord(state, id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id)) fail('INVALID_INPUT', 'Invalid record ID.');
  const record = state.records.find(item => item.id === id);
  if (!record) fail('RECORD_NOT_FOUND', 'The claim record does not exist.');
  return record;
}

function saveRecord(state, record, changes) {
  const next = { ...record, ...changes };
  if (next.status === 'revoked') delete next.providerId;
  return {
    ...state,
    records: state.records.map(item => item === record ? next : item),
    resource: changes.status === 'revoked' && state.resource?.recordId === record.id ? null : state.resource,
  };
}

function confirmCredit(state, record, credit, updatedAt) {
  if (record.status === 'credited') {
    if (creditKeys.every(key => record[key] === credit[key])) return state;
    fail('INVALID_TRANSITION', 'Credit evidence is already confirmed for this claim record.');
  }
  if (record.status === 'revoked') fail('INVALID_TRANSITION', 'The local claim record is revoked.');
  return saveRecord(state, record, { ...credit, status: 'credited', updatedAt });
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
  const { action, issuedOn, expiresOn } = input;
  if ((action === 'import_existing' || action === 'confirm_voucher') &&
      (input.confirmed !== true || !validDates(input, nowMs))) {
    fail('INVALID_INPUT', 'Confirm the ¥16 verification reward voucher and the issue and expiry dates 180 days apart.');
  }

  if (action === 'start_claim' || action === 'begin_handoff' || action === 'import_existing') {
    const alias = accountAlias(input.accountAlias);
    if (alias === null) fail('INVALID_INPUT', 'Use a short, non-sensitive account alias.');
    const id = claimId(alias);
    const existing = state.records.find(record => record.id === id);
    const base = { id, accountAlias: alias, availableBefore: null, updatedAt };
    if (action === 'import_existing') {
      const credit = { existing: true, issuedOn, expiresOn };
      if (!existing) return { ...state, records: [...state.records, { ...base, ...credit, status: 'credited' }] };
      // The user may discover a previous reward only after opening the console.
      if (existing.availableBefore === null) return confirmCredit(state, existing, credit, updatedAt);
      fail('BASELINE_ALREADY_RECORDED', 'This account already has a baseline for this campaign.');
    }
    if (action === 'start_claim' && !nonNegativeInteger(input.availableBefore)) {
      fail('INVALID_INPUT', 'Use a nonnegative whole-number baseline.');
    }
    if (existing) {
      if (action === 'start_claim' && existing.status === 'manual_action_required' &&
          existing.availableBefore === input.availableBefore) return state;
      fail('BASELINE_ALREADY_RECORDED', 'This account alias already has a record for this campaign.');
    }
    return { ...state, records: [...state.records, {
      ...base, status: 'manual_action_required',
      ...(action === 'begin_handoff' ? { submittedAt: updatedAt } : { availableBefore: input.availableBefore }),
    }] };
  }

  const record = requireRecord(state, input.id);
  let changes;
  if (action === 'revoke') {
    if (record.status === 'revoked') return state;
    changes = { status: 'revoked' };
  } else if (record.status === 'revoked') {
    fail('INVALID_TRANSITION', 'The local claim record is revoked.');
  } else if (action === 'mark_submitted') {
    if (record.status !== 'manual_action_required') fail('INVALID_TRANSITION', 'This claim is no longer pending.');
    if (record.submittedAt) return state;
    changes = { submittedAt: updatedAt };
  } else if (action === 'confirm_voucher') {
    if (record.availableBefore === null && record.submittedAt && !record.existing &&
        issuedOn < new Date(Date.parse(record.submittedAt) + shanghaiOffset).toISOString().slice(0, 10)) {
      fail('PRIOR_VOUCHER', 'Use the existing voucher flow for credit issued before this handoff.');
    }
    return confirmCredit(state, record, { voucherConfirmed: true, issuedOn, expiresOn }, updatedAt);
  } else if (action === 'confirm_provider') {
    const resource = state.resource;
    if (record.status !== 'credited' || record.remainingTenThousandths === 0 ||
        record.expiresOn < new Date(nowMs + shanghaiOffset).toISOString().slice(0, 10) ||
        !validProviderId(input.providerId) || resource?.recordId !== record.id || resource.providerId !== input.providerId ||
        resource.status !== 'catalog_visible' || !resource.modelIds?.length ||
        !resource.modelIds.every(model => model.startsWith(`${input.providerId}/`))) {
      fail('INVALID_TRANSITION', 'Check this account and provider before selecting the source.');
    }
    if (state.records.some(item => item.id !== record.id && item.providerId === input.providerId)) {
      fail('PROVIDER_IN_USE', 'This provider is already assigned to a different account.');
    }
    if (record.providerId === input.providerId) return state;
    changes = { providerId: input.providerId };
  } else if (action === 'record_credit') {
    const { availableAfter } = input;
    if (!validCount({ availableBefore: record.availableBefore, availableAfter }) || !validDates(input, nowMs)) {
      fail('INVALID_INPUT', 'Confirm one additional available voucher and valid issue and expiry dates 180 days apart.');
    }
    return confirmCredit(state, record, { availableAfter, issuedOn, expiresOn }, updatedAt);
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

  return saveRecord(state, record, { ...changes, updatedAt });
}

export function summarizeLedger(records) {
  let confirmedCreditMinor = 0;
  let existingCreditMinor = 0;
  let confirmedUsedTenThousandths = null;
  let confirmedCashPaidTenThousandths = null;
  for (const record of records) {
    if (record.existing) existingCreditMinor += faceValueMinor;
    else if (record.availableAfter !== undefined || record.voucherConfirmed) confirmedCreditMinor += faceValueMinor;
    else continue;
    if (record.remainingTenThousandths === undefined) continue;
    confirmedUsedTenThousandths = (confirmedUsedTenThousandths ?? 0) + faceValueTenThousandths - record.remainingTenThousandths;
    confirmedCashPaidTenThousandths = (confirmedCashPaidTenThousandths ?? 0) + record.cashPaidTenThousandths;
  }
  return { confirmedCreditMinor, existingCreditMinor, confirmedUsedTenThousandths, confirmedCashPaidTenThousandths, netSavingsMinor: null };
}
