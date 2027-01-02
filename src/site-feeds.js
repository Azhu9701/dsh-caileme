// 外部羊毛信息源网站的机器可读 feed：从 Grok Bot 找到的站点里，优先接有公开 JSON/API 的，
// 变成雷达里的「未核实候选渠道」（只取事实字段：名称、额度、领取/官网链接、来源）。
//
// 目前接入：
//   token-fbi.com/data.json                → 65 项免费 AI 额度
//   aifactbase.com/data/quota.json         → AI 免费额度追踪（offers + quota_records）
//   isaifree.cn/api/v1/isaifree/products   → isaifree 产品免费版数据集
//   tokenmost.com/rss.xml                  → TokenMost 情报 RSS（每条链到外部厂商页面）
//   linux.do/c/welfare/36.rss              → LINUX DO 福利版 RSS（正文里的外部领取链接，没有就跳过）
//   aihot.news/free-tokens                → AIHOT Token 羊毛页（HTML，57 个福利行，按每天/每周/每月/其他分组）
//   aitujian.cn/free-ai-api.html          → AI 图鉴免费 AI API 额度总表（HTML 表格，171 行）
//   aihivetools.com                       → AI Hive 羊毛站（首页内嵌 <script id="data"> JSON，222 条 deals）
//   hvoyai.com/__free-token-catalog       → 禾维 AI 免费额度目录（JSON，151 条，带链接与采集日期）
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

// 统一成北京时间的 YYYY-MM-DD：RSS 的 RFC822 日期、ISO 时间戳和纯日期都能认。
function dateOnly(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = Date.parse(value.trim());
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + 8 * 3_600_000).toISOString().slice(0, 10);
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


const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decodeXml(text) {
  return String(text ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}
export function stripTags(html) {
  return decodeXml(String(html ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}
// 描述文本要进 catalog.description：plainLabel 会拒收带 URL 的长文本，这里先把链接去掉再截断。
export function plainText(html, max = 240) {
  const text = stripTags(html).replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
const ASSET_RE = /\.(?:jpe?g|png|gif|webp|svg|css|js|ico|mp4|webm)(?:[?#]|$)/i;
function firstExternalLink(html, excludedHosts) {
  const decoded = decodeXml(String(html ?? '')).replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const anchors = [...decoded.matchAll(/href\s*=\s*["']?(https?:\/\/[^"'>\s]+)/gi)].map(m => m[1]);
  const bare = [...decoded.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map(m => m[0]);
  for (const candidate of [...anchors, ...bare]) {
    const raw = candidate.replace(/&amp;/g, '&').replace(/[.,;\])}]+$/, '');
    try {
      const url = new URL(raw);
      const host = url.hostname.toLowerCase();
      if (excludedHosts.some(ex => host === ex || host.endsWith('.' + ex))) continue;
      if (ASSET_RE.test(url.pathname)) continue;
      if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
      return raw;
    } catch { /* skip malformed */ }
  }
  return null;
}
export function parseRssItems(xml) {
  const out = [];
  for (const match of String(xml ?? '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const block = match[1];
    const pick = name => {
      const m = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i').exec(block);
      return m ? decodeXml(m[1]).trim() : '';
    };
    out.push({ title: stripTags(pick('title')), link: pick('link') || pick('guid'), description: pick('description') || pick('content:encoded'), pubDate: pick('pubDate') || pick('dc:date'), guid: pick('guid') });
  }
  return out;
}
/** TokenMost RSS：item.link 指向厂商文档/官网，标题前缀是产品名。 */
export function parseTokenMostRss(xml) {
  const out = [];
  for (const [i, item] of parseRssItems(xml).entries()) {
    if (out.length >= 90) break;
    const claim = cleanClaim(item.link);
    if (!claim || !item.title) continue;
    const vendor = plainLabel(item.title.split(/[：:|]/)[0], 40) || plainLabel(item.title, 40);
    const description = plainText(item.description, 240);
    const pub = dateOnly(item.pubDate);
    out.push(baseEntry({
      id: `tmost-${i}`, vendor, description, claim,
      cycle: cycleOf(description, 'limited'),
      evidence: ['https://tokenmost.com/rss.xml'], verifiedAt: pub ?? undefined,
    }));
  }
  return out;
}

/** LINUX DO 福利羊毛 RSS：取帖子正文里第一个站外链接作为领取/厂商入口，没有就跳过。 */
export function parseLinuxDoRss(xml) {
  const out = [];
  for (const [i, item] of parseRssItems(xml).entries()) {
    if (out.length >= 60) break;
    const thread = /^https:\/\//.test(String(item.link ?? '')) ? safeHttp(item.link) : null;
    if (!thread || !item.title) continue;
    const external = firstExternalLink(item.description, ['linux.do']);
    const claim = external ? cleanClaim(external) : null;
    if (!claim) continue;
    const description = plainText(item.description, 220);
    out.push(baseEntry({
      id: `ldo-${i}`, vendor: plainLabel(item.title.split(/[|｜]/)[0], 40) || plainLabel(item.title, 40) || 'LINUX DO 福利帖', description, claim,
      cycle: cycleOf(item.description, 'other'),
      evidence: [thread, 'https://linux.do/c/welfare/36.rss'],
      verifiedAt: dateOnly(item.pubDate) ?? undefined,
    }));
  }
  return out;
}


/** AIHOT Token 羊毛页（服务端渲染 HTML）：按 h2 分组（每天/每周/每月/其他福利）逐行解析。 */
export function parseAihotHtml(html) {
  const out = [];
  const beijingNow = new Date(Date.now() + 8 * 3_600_000);
  const year = beijingNow.getUTCFullYear();
  const todayKey = beijingNow.toISOString().slice(0, 10);
  const sections = [...String(html ?? '').matchAll(/<section[^>]*>([\s\S]*?)<\/section>/gi)];
  for (const [, section] of sections) {
    const heading = stripTags((section.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || '');
    if (!/领$|福利$/.test(heading) && !/每天|每周|每月|其他/.test(heading)) continue;
    if (/截止|撤下|卡册|收录/.test(heading)) continue;
    const cycle = /每天/.test(heading) ? 'day' : /每月/.test(heading) ? 'month' : 'other';
    for (const row of section.matchAll(/<li[^>]+id="(deal-[^"]+)"[^>]*class="ft-row"[^>]*>([\s\S]*?)<\/li>/gi)) {
      if (out.length >= 90) break;
      const id = row[1].replace(/^deal-/, '');
      const body = row[2];
      const title = stripTags((body.match(/<span class="ft-ttl">([\s\S]*?)<\/span>/i) || [])[1] || '');
      const link = (body.match(/<a[^>]+href="(https?:\/\/[^"]+)"[^>]*class="ft-go/i) || body.match(/<a[^>]+class="ft-go[^"]*"[^>]+href="(https?:\/\/[^"]+)"/i) || [])[1];
      const claim = link ? cleanClaim(decodeXml(link)) : null;
      if (!title || !claim) continue;
      const meta = stripTags((body.match(/<span class="ft-sub">([\s\S]*?)<svg/i) || [])[1] || '');
      const value = decodeXml((body.match(/<span title="([^"]*)" class="mono ft-val/i) || [])[1] || '');
      const dateMatch = /(\d{1,2})月(\d{1,2})日核实/.exec(meta);
      const monthDay = `${String(dateMatch?.[1]).padStart(2, '0')}-${String(dateMatch?.[2]).padStart(2, '0')}`;
      // 页面只写「12月27日核实」：若按当年算出的日期晚于今天（例如元旦看去年 12 月的核实日期），应归到上一年。
      const verifiedYear = dateMatch ? (`${year}-${monthDay}` > todayKey ? year - 1 : year) : year;
      const verifiedAt = dateMatch ? dateOnly(`${verifiedYear}-${monthDay}T12:00:00+08:00`) : null;
      const description = plainText([meta, value].filter(Boolean).join(' · '), 240);
      out.push(baseEntry({
        id: `aihot-${id}`,
        vendor: plainLabel(title, 48) || plainText(title, 40),
        description,
        cycle,
        claim,
        evidence: ['https://aihot.news/free-tokens'],
        verifiedAt: verifiedAt ?? undefined,
      }));
    }
  }
  return out;
}


/** AI 图鉴「免费 AI API 额度总表」：HTML 表格，列为 服务商 / 类型 / 免费额度 / 说明 / 有效期 / 入口。 */
export function parseAitujianHtml(html) {
  const out = [];
  const rows = [...String(html ?? '').matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => m[1]).filter(row => /<td/i.test(row));
  for (const [i, row] of rows.entries()) {
    if (out.length >= 180) break;
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1]);
    if (cells.length < 6) continue;
    const vendor = stripTags(cells[0]);
    const kind = stripTags(cells[1]);
    const quota = stripTags(cells[2]);
    const note = stripTags(cells[3]);
    const validity = stripTags(cells[4]);
    const link = decodeXml((cells[5].match(/<a[^>]+href="(https?:\/\/[^"]+)"/i) || [])[1] || '');
    const claim = link ? cleanClaim(link) : null;
    if (!vendor || !claim) continue;
    const description = plainText([kind, quota, note, validity].filter(Boolean).join(' · '), 240);
    const cycle = /每天|每日/.test(`${quota} ${note}`) ? 'day'
      : /每月/.test(`${quota} ${note}`) ? 'month'
      : /截至|限时|新人|新用户|体验包|限免/.test(`${quota} ${validity} ${note}`) ? 'limited' : 'other';
    out.push(baseEntry({
      id: `atj-${i}`, vendor: plainLabel(vendor, 48) || plainText(vendor, 40), description, cycle, claim,
      evidence: ['https://aitujian.cn/free-ai-api.html'],
    }));
  }
  return out;
}


/**
 * AI Hive 羊毛站：首页 SSR 里内嵌 `<script id="data">{now,deals:[...]}</script>`，
 * 每条 deal 有 status.key（active / longterm / ended / invalid）、flag、dealType、benefit、summary、
 * claimUrl / productUrl、end.date、verifiedAt。只收 active + longterm 且 flag=none 的条目。
 */
export function parseAihiveHtml(html) {
  const m = /<script[^>]+id="data"[^>]*>([\s\S]*?)<\/script>/i.exec(String(html ?? ''));
  if (!m) return [];
  let data;
  try { data = JSON.parse(m[1]); } catch { return []; }
  const deals = Array.isArray(data?.deals) ? data.deals : [];
  const kept = deals.filter(d => d && ['active', 'longterm'].includes(d.status?.key) && (d.flag ?? 'none') === 'none');
  // 限时但还活着的排前面，长期免费套餐放后面。
  kept.sort((a, b) => Number(b.status?.key === 'active') - Number(a.status?.key === 'active'));
  const out = [];
  for (const d of kept) {
    if (out.length >= 150) break;
    const claim = cleanClaim(d.claimUrl) ?? cleanClaim(d.productUrl);
    const title = plainText(d.title ?? '', 80);
    if (!claim || !title) continue;
    const vendor = plainLabel(String(d.productName ?? ''), 48) || plainText(d.productName ?? title, 40);
    const end = d.end && /^\d{4}-\d{2}-\d{2}$/.test(String(d.end.date ?? '')) ? d.end.date : null;
    const textAll = `${d.benefit ?? ''} ${d.summary ?? ''} ${d.dealType ?? ''}`;
    const cycle = end || /限时|折扣/.test(String(d.dealType ?? '')) ? 'limited'
      : /每天|每日/.test(textAll) ? 'day' : /每月/.test(textAll) ? 'month' : 'other';
    const description = plainText([d.dealType, d.benefit, d.summary].filter(Boolean).join(' · '), 240) || title;
    const slug = typeof d.slug === 'string' && /^[a-z0-9-]{1,60}$/i.test(d.slug) ? d.slug : (typeof d.id === 'string' || typeof d.id === 'number' ? String(d.id).replace(/[^a-z0-9-]/gi, '').slice(0, 40) : String(out.length));
    const product = safeHttp(d.productUrl);
    out.push({
      ...baseEntry({
        id: `aihive-${slug}`,
        vendor,
        description,
        cycle,
        claim,
        evidence: ['https://www.aihivetools.com/', product],
        verifiedAt: /^\d{4}-\d{2}-\d{2}$/.test(String(d.verifiedAt ?? '')) ? d.verifiedAt : undefined,
      }),
      ...(end ? { catalog: { vendor, description, models: [], cycle, ...(end ? { endsOn: end } : {}), ...(d.verifiedAt ? { verifiedAt: String(d.verifiedAt) } : {}) } } : {}),
    });
  }
  return out;
}


/** 禾维 AI 免费额度目录：GET https://www.hvoyai.com/__free-token-catalog → {total, categories, items:[{categorySlug,name,quota,scope,conditions,collectedOn,links:[{label,url}]}]} */
export function parseHvoyCatalog(json) {
  const items = Array.isArray(json?.items) ? json.items : [];
  const out = [];
  for (const [i, item] of items.entries()) {
    if (out.length >= 120) break;
    if (!item || typeof item !== 'object') continue;
    const links = Array.isArray(item.links) ? item.links : [];
    const claim = links.map(l => cleanClaim(l?.url)).find(Boolean) || null;
    const name = plainText(String(item.name ?? '').replace(/\*\*/g, ''), 80);
    if (!claim || !name) continue;
    const quota = String(item.quota ?? '').replace(/\*\*/g, '');
    const conditions = String(item.conditions ?? '').replace(/\*\*/g, '');
    const description = plainText([quota, conditions].filter(Boolean).join(' · '), 240) || name;
    const slug = String(item.categorySlug ?? '');
    const cycle = slug === 'daily' || /每天|每日/.test(quota) ? 'day'
      : slug === 'monthly' || /每月/.test(quota) ? 'month'
      : slug === 'weekly' ? 'other' : /截至|限时|限免/.test(quota + conditions) ? 'limited' : 'other';
    const evidence = ['https://www.hvoyai.com/free-ai-credits/', ...links.map(l => safeHttp(l?.url)).filter(Boolean)].slice(0, 3);
    out.push(baseEntry({
      id: `hvoy-${i}`, vendor: plainLabel(name, 48) || name.slice(0, 40), description, cycle, claim, evidence,
      verifiedAt: /^\d{4}-\d{2}-\d{2}$/.test(String(item.collectedOn ?? '')) ? item.collectedOn : undefined,
    }));
  }
  return out;
}

export const SITE_FEED_SOURCES = [
  { id: 'token-fbi', url: 'https://token-fbi.com/data.json', page: 'https://token-fbi.com/', parse: parseTokenFbi },
  { id: 'aifactbase', url: 'https://aifactbase.com/data/quota.json', page: 'https://aifactbase.com/free-credits/', parse: parseAifactbase },
  { id: 'isaifree', url: 'https://isaifree.cn/api/v1/isaifree/products', page: 'https://isaifree.cn/', parse: parseIsaifree },
  { id: 'tokenmost', url: 'https://tokenmost.com/rss.xml', page: 'https://tokenmost.com/', parse: parseTokenMostRss, text: true },
  { id: 'linuxdo', url: 'https://linux.do/c/welfare/36.rss', page: 'https://linux.do/c/welfare/36', parse: parseLinuxDoRss, text: true },
  { id: 'aihot', url: 'https://aihot.news/free-tokens', page: 'https://aihot.news/free-tokens', parse: parseAihotHtml, text: true },
  { id: 'aitujian', url: 'https://aitujian.cn/free-ai-api.html', page: 'https://aitujian.cn/free-ai-api.html', parse: parseAitujianHtml, text: true },
  { id: 'aihive', url: 'https://www.aihivetools.com/', page: 'https://www.aihivetools.com/', parse: parseAihiveHtml, text: true },
  { id: 'hvoy', url: 'https://www.hvoyai.com/__free-token-catalog', page: 'https://www.hvoyai.com/free-ai-credits/', parse: parseHvoyCatalog, text: false },
];

export async function readSiteFeeds({ fetch = globalThis.fetch, now = Date.now, sources = SITE_FEED_SOURCES } = {}) {
  return Promise.all(sources.map(async source => {
    try {
      const text = await readPublicText(fetch, source.url, { headers: { 'user-agent': UA, accept: source.text ? 'application/rss+xml, application/xml, text/xml, */*' : 'application/json' }, maxBytes: source.text ? 2 * 1024 * 1024 : 1024 * 1024 });
      const entries = source.parse(source.text ? text : JSON.parse(text));
      return { source, url: source.url, status: 'ok', observedAt: new Date(now()).toISOString(), entries };
    } catch {
      return { source, url: source.url, status: 'unavailable', observedAt: new Date(now()).toISOString(), entries: [] };
    }
  }));
}
