// 外部羊毛信息源网站的机器可读 feed：从 Grok Bot 找到的站点里，优先接有公开 JSON/API 的，
// 变成雷达里的「未核实候选渠道」（只取事实字段：名称、额度、领取/官网链接、来源）。
//
// 目前接入：
//   token-fbi.com/data.json                → 65 项免费 AI 额度
//   aifactbase.com/data/quota.json         → AI 免费额度追踪（offers + quota_records）
//   isaifree.cn/api/v1/isaifree/products   → isaifree 产品免费版数据集
// 都是免登录公开接口；解析失败只标 unavailable，不影响其它来源。

import { claimUrl, plainLabel } from './sanitize.js';
import { readPublicText } from './public-http.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

function safeHttp(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.href;
  } catch { return null; }
}

function dateOnly(value) {
  if (typeof value !== 'string') return null;
  const day = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) ? day : null;
}

function cleanClaim(value) {
  const href = safeHttp(value);
  if (!href) return null;
  try {
    const url = new URL(href);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'aff', 'aff_code', 'ref']) url.searchParams.delete(key);
    return claimUrl(url.href) ?? undefined;
  } catch { return undefined; }
}

function cycleOf(text, fallback = 'other') {
  const s = String(text ?? '');
  if (/每日|每天|daily/i.test(s)) return 'day';
  if (/每月|monthly/i.test(s)) return 'month';
  return fallback;
}

function baseEntry({ id, vendor, description, cycle, claim, evidence, verifiedAt }) {
  return {
    id,
    catalog: {
      vendor,
      description,
      models: [],
      cycle,
      ...(verifiedAt ? { verifiedAt } : {}),
    },
    claimUrl: claim,
    evidenceUrls: evidence.filter(Boolean),
    observedAt: null,
    verificationStatus: 'unverified',
    eligibilityStatus: 'unknown',
    automationAllowed: 'unknown',
  };
}

export function parseTokenFbi(data) {
  const items = Array.isArray(data?.items) ? data.items : [];
  const out = [];
  const verifiedAt = dateOnly(data?.last_updated);
  for (const [i, it] of items.entries()) {
    if (out.length >= 90) break;
    const name = plainLabel(String(it?.name ?? it?.vendor ?? ''), 48);
    const claim = cleanClaim(it?.entry_url);
    if (!name || !claim) continue;
    const validity = typeof it.validity === 'string' && it.validity.trim() ? `有效期至 ${it.validity.trim()}` : '';
    const description = plainLabel([it.free_type, it.quota, it.note, validity].filter(Boolean).join(' · '), 240);
    const intel = safeHttp(it.intel_url);
    out.push(baseEntry({
      id: `tfbi-${i}`, vendor: name, description,
      cycle: /有效期|限时|至 20\d\d/.test(`${it.free_type ?? ''} ${validity}`) ? 'limited' : cycleOf(`${it.free_type ?? ''} ${it.quota ?? ''}`),
      claim, evidence: ['https://token-fbi.com/', intel], verifiedAt,
    }));
  }
  return out;
}

export function parseAifactbase(data) {
  const records = new Map((Array.isArray(data?.quota_records) ? data.quota_records : []).map(r => [r?.id, r]));
  const out = [];
  const generatedAt = dateOnly(data?.generated_at);
  for (const [i, off] of (Array.isArray(data?.offers) ? data.offers : []).entries()) {
    if (out.length >= 90) break;
    const title = plainLabel(String(off?.title_i18n?.zh_hans ?? off?.title_i18n?.en ?? ''), 60);
    const claim = cleanClaim(off?.claim_url_official);
    if (!title || !claim) continue;
    const rec = records.get(off.current_quota_record_id) ?? {};
    const unit = String(rec.unit ?? '').replace(/_CREDIT$/, ' 额度').replace(/_/g, ' ');
    const quota = rec.amount !== undefined && rec.amount !== null ? `${rec.amount}${unit ? ' ' + unit : ''}` : '';
    const note = rec.validity?.reset_rule_note ? `（${rec.validity.reset_rule_note}）` : '';
    const description = plainLabel([quota, note, off.status === 'REVIEW_REQUIRED' ? '对方标注：待复核' : ''].filter(Boolean).join(' ') || title, 240);
    const verifiedAt = dateOnly(off.last_verified_at) ?? dateOnly(off.updated_at) ?? generatedAt;
    out.push(baseEntry({
      id: `afb-${off.slug ?? i}`,
      vendor: title,
      description,
      cycle: off.ends_at || off.offer_type === 'LIMITED_PROMO' ? 'limited' : cycleOf(rec.validity?.kind ?? ''),
      claim,
      evidence: ['https://aifactbase.com/free-credits/', safeHttp(off.claim_url_affiliate)],
      verifiedAt,
    }));
  }
  return out;
}

export function parseIsaifree(data) {
  const list = Array.isArray(data?.data?.list) ? data.data.list : [];
  const out = [];
  const asOf = dateOnly(data?.data?.as_of);
  for (const product of list) {
    if (!product || typeof product.display_name !== 'string' || !Array.isArray(product.entries)) continue;
    const slug = typeof product.slug === 'string' && /^[a-z0-9-]{1,40}$/i.test(product.slug) ? product.slug : null;
    if (!slug) continue;
    let index = 0;
    for (const entry of product.entries) {
      if (entry?.verdict !== 'yes') continue;
      const claim = cleanClaim(entry?.source?.url);
      if (!claim) continue;
      const h = entry.headline ?? {};
      const bits = [h.plan_name, h.pool_name].filter(Boolean).join(' · ');
      const amount = [h.quantity, h.unit].filter(v => v !== undefined && v !== null && v !== '').join(' ');
      const description = plainLabel([bits, amount].filter(Boolean).join('：'), 240);
      out.push(baseEntry({
        id: `isf-${slug}-${index}`,
        vendor: plainLabel(product.display_name, 48),
        description,
        cycle: cycleOf(`${h.window_type ?? ''} ${h.reset_anchor ?? ''}`),
        claim,
        evidence: ['https://isaifree.cn/', 'https://isaifree.cn/data', safeHttp(entry.source?.url)],
        verifiedAt: dateOnly(entry.verified_at) ?? asOf,
      }));
      index += 1;
      if (out.length >= 60) break;
    }
    if (out.length >= 60) break;
  }
  return out;
}

export const SITE_FEED_SOURCES = [
  { id: 'token-fbi', url: 'https://token-fbi.com/data.json', page: 'https://token-fbi.com/', parse: parseTokenFbi },
  { id: 'aifactbase', url: 'https://aifactbase.com/data/quota.json', page: 'https://aifactbase.com/free-credits/', parse: parseAifactbase },
  { id: 'isaifree', url: 'https://isaifree.cn/api/v1/isaifree/products', page: 'https://isaifree.cn/', parse: parseIsaifree },
];

export async function readSiteFeeds({ fetch = globalThis.fetch, now = Date.now, sources = SITE_FEED_SOURCES } = {}) {
  return Promise.all(sources.map(async source => {
    try {
      const text = await readPublicText(fetch, source.url, { headers: { 'user-agent': UA, accept: 'application/json' }, maxBytes: 1024 * 1024 });
      const entries = source.parse(JSON.parse(text));
      return { source, url: source.url, status: 'ok', observedAt: new Date(now()).toISOString(), entries };
    } catch {
      return { source, url: source.url, status: 'unavailable', observedAt: new Date(now()).toISOString(), entries: [] };
    }
  }));
}
