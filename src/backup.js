// 本地数据备份：导出/导入台账、领取打卡、邀请码。
// 只包含本机个人数据，不含翻译缓存；导入逐条校验，坏条目跳过并计数，绝不半截覆盖。

const SCHEMA = 1;
const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const STATUS = new Set(['manual_action_required', 'credited', 'revoked']);
const CODE = /^[\w.-]{1,64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

const isText = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max;
const isAmount = value => value === null || (Number.isInteger(value) && value >= 0);

function validRecord(record) {
  if (!record || typeof record !== 'object') return false;
  if (!isText(record.id, 120) || !isText(record.accountAlias, 48)) return false;
  if (!STATUS.has(record.status)) return false;
  if (!isText(record.updatedAt, 40) || !ISO.test(record.updatedAt)) return false;
  if (!(record.availableBefore === null || Number.isInteger(record.availableBefore))) return false;
  for (const key of ['issuedOn', 'expiresOn']) {
    if (record[key] !== undefined && !DATE.test(record[key])) return false;
  }
  for (const key of ['faceValueTenThousandths', 'remainingTenThousandths', 'cashPaidTenThousandths']) {
    if (record[key] !== undefined && !isAmount(record[key])) return false;
  }
  return true;
}

function validClaim(claim) {
  return claim && typeof claim === 'object' && ID.test(claim.id ?? '') && DATE.test(claim.date ?? '')
    && isText(claim.at, 40) && ISO.test(claim.at);
}

function validReferral(referral) {
  if (!referral || typeof referral !== 'object' || !ID.test(referral.id ?? '') || !CODE.test(referral.code ?? '')) return false;
  if (referral.urlTemplate !== undefined) {
    if (typeof referral.urlTemplate !== 'string' || referral.urlTemplate.length > 300) return false;
    if (!referral.urlTemplate.includes('{code}') || !/^https:\/\//.test(referral.urlTemplate)) return false;
  }
  return true;
}

export function buildBackup({ version, state, claims = [], referrals = [], now = Date.now }) {
  return {
    app: 'dsh-caileme',
    schema: SCHEMA,
    exportedAt: new Date(now()).toISOString(),
    pluginVersion: typeof version === 'string' ? version : null,
    records: Array.isArray(state?.records) ? state.records : [],
    claims: claims.map(({ id, date, at }) => ({ id, date, at })),
    referrals: referrals.map(({ id, label, code, urlTemplate, updatedAt }) => ({
      id, ...(label ? { label } : {}), code, ...(urlTemplate ? { urlTemplate } : {}), ...(updatedAt ? { updatedAt } : {}),
    })),
  };
}

// 返回需要写入的三份数据与跳过数；schema 不匹配直接拒绝。
export function readBackup(input) {
  if (!input || typeof input !== 'object' || input.app !== 'dsh-caileme') throw Object.assign(new Error('INVALID_BACKUP'), { code: 'INVALID_BACKUP' });
  if (input.schema !== SCHEMA) throw Object.assign(new Error('UNSUPPORTED_BACKUP_SCHEMA'), { code: 'UNSUPPORTED_BACKUP_SCHEMA' });
  const skipped = { records: 0, claims: 0, referrals: 0 };
  const keep = (list, validate, bucket) => {
    const out = [];
    for (const item of Array.isArray(list) ? list : []) {
      if (validate(item)) out.push(item);
      else skipped[bucket] += 1;
    }
    return out;
  };
  return {
    records: keep(input.records, validRecord, 'records'),
    claims: keep(input.claims, validClaim, 'claims'),
    referrals: keep(input.referrals, validReferral, 'referrals'),
    skipped,
  };
}

// 合并：同 id 保留 updatedAt 更新的一条；导入不会删除本机已有数据。
export function mergeBackup(state, incoming) {
  const records = Array.isArray(state?.records) ? [...state.records] : [];
  for (const record of incoming.records) {
    const index = records.findIndex(item => item.id === record.id);
    if (index < 0) records.push(record);
    else if (String(record.updatedAt) > String(records[index].updatedAt)) records[index] = record;
  }
  return { ...state, records };
}

export function mergeByNewer(current, incoming, stamp) {
  const map = new Map((Array.isArray(current) ? current : []).map(item => [item.id, item]));
  for (const item of incoming) {
    const existing = map.get(item.id);
    if (!existing || String(item[stamp] ?? '') >= String(existing[stamp] ?? '')) map.set(item.id, item);
  }
  return [...map.values()];
}

export { SCHEMA as backupSchema };