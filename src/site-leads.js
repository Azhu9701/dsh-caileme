// 「站点线报」：把公开 RSS / JSON 线报源解析成统一形态，只作线索展示（标题、摘要、原帖链接），
// 不进雷达渠道、不改变资格/到账口径。当前接入：线报酷关键词搜索、aifree.dev RSS、羊毛雷达 data.js、气球 AI 导航 / AI薅羊毛实测 / AI 羊毛情报站 RSS、AI薅羊毛日报 data.json、CloudCredits /deals、AI羊毛站首页卡片。

import { parseRssItems, plainText, stripTags } from './site-feeds.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const CONTROL = /[\u0000-\u001f\u007f]/;

function text(value, max) {
  if (typeof value !== 'string') return '';
  const clean = value.replace(CONTROL, '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function safeLink(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

function dayOf(value) {
  const ms = Date.parse(String(value ?? '').trim());
  if (Number.isFinite(ms)) return new Date(ms + 8 * 3_600_000).toISOString().slice(0, 10);
  const raw = String(value ?? '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
}

/** 线报酷 /api/v1/feed：{code:0,data:{items:[{id,title,content,url,category:{name},published_text}]}} */
export function parseXianbaoku(json) {
  const items = Array.isArray(json?.data?.items) ? json.data.items : [];
  const out = [];
  for (const item of items) {
    if (out.length >= 30) break;
    const url = safeLink(item?.url);
    const title = text(item?.title, 120);
    if (!url || !title) continue;
    out.push({
      id: `xb-${item.id ?? out.length}`,
      source: 'xianbaoku', sourceName: '线报酷', url, title,
      summary: text(item?.content ?? item?.excerpt ?? '', 200),
      postedAt: dayOf(item?.published_text ?? (Number.isFinite(item?.published_at) ? new Date(item.published_at * 1000).toISOString() : '')),
      category: text(item?.category?.name ?? '', 24),
    });
  }
  return out;
}

/** aifree.dev RSS：每条链回自己站内的文章页 */
export function parseAifreeRss(xml) {
  const out = [];
  for (const item of parseRssItems(xml)) {
    if (out.length >= 30) break;
    const url = safeLink(item.link);
    const title = text(item.title, 120);
    if (!url || !title) continue;
    out.push({
      id: `af-${(item.guid || item.link).slice(0, 80)}`,
      source: 'aifree', sourceName: 'aifree.dev', url, title,
      summary: plainText(item.description, 200),
      postedAt: dayOf(item.pubDate),
      category: '',
    });
  }
  return out;
}

// 线报酷「最新线报」偏生活购物，AI 羊毛在关键词搜索里——用三组词各取一页，按 url 去重。
const xbSearch = (q, id) => ({ id, name: '线报酷', url: `https://new.xianbao.fun/api/v1/search?q=${encodeURIComponent(q)}`, page: 'https://new.xianbao.fun/', text: false, parse: parseXianbaoku });

/**
 * 羊毛雷达（zaiji100.github.io/yangmao-radar/data.js）：`window.RADAR={...}`，
 * 取 circles 里 AI 玩家（c==='ai'）的线索，按 ts 排序。u 多为论坛帖，所以只作线报、不进雷达渠道。
 */
export function parseYangmaoRadar(rawText) {
  const raw = String(rawText ?? '');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return [];
  let data;
  try { data = JSON.parse(raw.slice(start, end + 1)); } catch { return []; }
  const categories = { 'ai-api': 'AI · API', 'ai-sub': 'AI · 额度/订阅', 'ai-tool': 'AI · 工具' };
  const list = Array.isArray(data?.items) ? data.items.filter(item => item && item.c === 'ai') : [];
  list.sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  const out = [];
  for (const item of list) {
    if (out.length >= 60) break;
    const url = safeLink(item.u);
    const title = text(item.t, 120);
    if (!url || !title) continue;
    const ts = Number(item.ts);
    out.push({
      id: `ymr-${String(item.id ?? out.length).slice(0, 24)}`,
      source: 'yangmao-radar', sourceName: '羊毛雷达', url, title,
      summary: text(item.d ?? '', 200),
      postedAt: Number.isFinite(ts) && ts > 0 ? dayOf(new Date(ts * 1000).toISOString()) : '',
      category: categories[item.k] ?? '',
    });
  }
  return out;
}


/** 通用站点 RSS 线报：item.link 指向本站文章页。prefix 用于 id 与 source。 */
export function parseRssLeads(xml, { source = 'rss', sourceName = '', prefix = source } = {}) {
  const out = [];
  for (const [i, item] of parseRssItems(xml).entries()) {
    if (out.length >= 30) break;
    const url = safeLink(item.link);
    const title = text(item.title, 120);
    if (!url || !title) continue;
    out.push({
      id: `${prefix}-${(item.guid || item.link || i).slice(0, 80)}`,
      source, sourceName: sourceName || source, url, title,
      summary: plainText(item.description, 200),
      postedAt: dayOf(item.pubDate),
      category: '',
    });
  }
  return out;
}


/**
 * AI薅羊毛日报（hao.itis.chat/data.json）：公开 feed，deals 807 条，字段 id/title/benefit/category/
 * subcategory/deadline/discoveredAt/eligibility/sourceUrl/status。只留 AI/免费Token/云类且未过期的。
 */
export function parseHaoItisJson(json, nowMs = Date.now()) {
  const list = Array.isArray(json?.deals) ? json.deals : [];
  const out = [];
  const cats = new Set(['freetoken', 'ai', 'cloud']);
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    if (!cats.has(String(item.category ?? ''))) continue;
    const status = String(item.status ?? '');
    if (/结束|过期|失效/.test(status)) continue;
    if (item.deadline && Number.isFinite(Date.parse(item.deadline)) && Date.parse(item.deadline) < nowMs) continue;
    const url = safeLink(item.sourceUrl);
    const title = text(item.title, 120);
    if (!url || !title) continue;
    out.push({
      id: `haoi-${item.id ?? out.length}`,
      source: 'hao-itis', sourceName: 'AI薅羊毛日报', url, title,
      summary: text([item.benefit, item.eligibility ? `门槛：${item.eligibility}` : ''].filter(Boolean).join(' · '), 200),
      postedAt: dayOf(item.discoveredAt),
      category: text(item.subcategory ?? '', 20),
    });
  }
  out.sort((a, b) => (b.postedAt || '').localeCompare(a.postedAt || ''));
  return out.slice(0, 40);
}


/** CloudCredits.io /deals（Astro 静态 HTML）：程序卡 = <a href="/providers/{p}/programs/{slug}">，卡内有 h4 标题、首个 p 摘要、span 状态与标签。 */
export function parseCloudCreditsHtml(html) {
  const raw = String(html ?? '');
  const anchors = [...raw.matchAll(/<a href="(\/providers\/[^"]+\/programs\/[^"]+)"[^>]*>/g)];
  const out = [];
  for (let i = 0; i < anchors.length; i += 1) {
    if (out.length >= 30) break;
    const chunk = raw.slice(anchors[i].index, i + 1 < anchors.length ? anchors[i + 1].index : Math.min(raw.length, anchors[i].index + 12000));
    const href = anchors[i][1];
    const title = text(stripTags((chunk.match(/<h4[^>]*>([\s\S]*?)<\/h4>/) || [])[1] || ''), 120);
    const ps = [...chunk.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(m => stripTags(m[1])).filter(Boolean);
    const spans = [...chunk.matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map(m => stripTags(m[1])).filter(Boolean);
    if (spans[0] && !/^active$/i.test(spans[0])) continue;
    if (!title) continue;
    const slug = href.split('/').filter(Boolean).pop() || String(i);
    out.push({
      id: `cc-${slug}`, source: 'cloudcredits', sourceName: 'CloudCredits', url: `https://cloudcredits.io${href}`,
      title, summary: text(ps[0] ?? '', 200), postedAt: '', category: spans.slice(1, 3).join(', ') || '',
    });
  }
  return out;
}


/**
 * AI羊毛站（aiyangmaozhan.com）首页卡片：robots 禁止 /api/，但首页（允许抓）把 1074 条福利
 * 服务端渲染成 `<a class="row" href="/offer/<slug>" data-id>`，卡内有 上架日期、标题、
 * 「厂商 · 人群 · 门槛」副行、额度（amt）、状态（可以领 / 还剩 N 天）。厂商官方链接只在
 * 详情页点击时才从被禁的 /api/ 取，所以这里只做线索：链接指到站内详情页。
 */
export function parseAiyangmaozhanHtml(html, nowMs = Date.now()) {
  const raw = String(html ?? '');
  const anchors = [...raw.matchAll(/<a class="row" href="(\/offer\/[^"]+)"[^>]*>/g)];
  const year = new Date(nowMs + 8 * 3_600_000).getUTCFullYear();
  const out = [];
  for (let i = 0; i < anchors.length; i += 1) {
    if (out.length >= 60) break;
    const chunk = raw.slice(anchors[i].index, i + 1 < anchors.length ? anchors[i + 1].index : Math.min(raw.length, anchors[i].index + 3000));
    const title = text(stripTags((chunk.match(/<div class="n"><span>([\s\S]*?)<\/span>/) || [])[1] || ''), 120);
    const sub = stripTags((chunk.match(/<div class="s">([\s\S]*?)<\/div>/) || [])[1] || '').replace(/\s+/g, ' ').trim();
    const amt = stripTags((chunk.match(/<div class="amt">([\s\S]*?)<\/div>/) || [])[1] || '').trim();
    const status = stripTags((chunk.match(/<span class="status-text">([\s\S]*?)<\/span>/) || [])[1] || '').trim();
    if (!title) continue;
    const slug = anchors[i][1].split('/').pop() || String(i);
    let postedAt = '';
    const dayMatch = chunk.match(/<div class="d">(\d{1,2})月(\d{1,2})日<\/div>/);
    if (dayMatch) {
      const mm = dayMatch[1];
      const dd = dayMatch[2];
      let y = year;
      const parsed = Date.parse(`${y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}T12:00:00+08:00`);
      if (Number.isFinite(parsed) && parsed > nowMs + 36 * 3_600_000) y -= 1;
      postedAt = `${y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
    out.push({
      id: `aymz-${slug.slice(0, 60)}`,
      source: 'aymz', sourceName: 'AI羊毛站', url: `https://aiyangmaozhan.com/offer/${slug}`,
      title, summary: text([sub, amt ? `额度：${amt}` : '', status ? `状态：${status}` : ''].filter(Boolean).join(' · '), 200),
      postedAt, category: status ? status.slice(0, 20) : '',
    });
  }
  return out;
}

export const LEAD_SOURCES = [
  xbSearch('免费额度', 'xianbaoku-quota'),
  xbSearch('免费 API', 'xianbaoku-api'),
  xbSearch('token 免费', 'xianbaoku-token'),
  { id: 'aifree', name: 'aifree.dev', url: 'https://aifree.dev/rss.xml', page: 'https://aifree.dev/', text: true, parse: parseAifreeRss },
  { id: 'yangmao-radar', name: '羊毛雷达', url: 'https://zaiji100.github.io/yangmao-radar/data.js', page: 'https://zaiji100.github.io/yangmao-radar/', text: true, parse: parseYangmaoRadar, maxBytes: 3 * 1024 * 1024 },
  { id: 'qwqqq', name: '气球 AI 导航', url: 'https://qwqqq.cn/feed.xml', page: 'https://qwqqq.cn/tokens', text: true, parse: xml => parseRssLeads(xml, { source: 'qwqqq', sourceName: '气球 AI 导航', prefix: 'qw' }) },
  { id: '8ooc', name: 'AI薅羊毛实测', url: 'https://blog.8ooc.cn/index.xml', page: 'https://blog.8ooc.cn/', text: true, parse: xml => parseRssLeads(xml, { source: '8ooc', sourceName: 'AI薅羊毛实测', prefix: 'bo' }) },
  { id: 'aiyangmao', name: 'AI 羊毛情报站', url: 'https://aiyangmao.xyz/feed.xml', page: 'https://aiyangmao.xyz/', text: true, parse: xml => parseRssLeads(xml, { source: 'aiyangmao', sourceName: 'AI 羊毛情报站', prefix: 'aym' }) },
  { id: 'hao-itis', name: 'AI薅羊毛日报', url: 'https://hao.itis.chat/data.json', page: 'https://hao.itis.chat/', text: false, parse: parseHaoItisJson },
  { id: 'cloudcredits', name: 'CloudCredits', url: 'https://cloudcredits.io/deals', page: 'https://cloudcredits.io/', text: true, parse: parseCloudCreditsHtml, maxBytes: 3 * 1024 * 1024 },
  { id: 'aymz', name: 'AI羊毛站', url: 'https://aiyangmaozhan.com/', page: 'https://aiyangmaozhan.com/', text: true, parse: parseAiyangmaozhanHtml, maxBytes: 9 * 1024 * 1024, timeoutMs: 25_000 },
];

/** 带 TTL 缓存的线报读取器（不让每次面板刷新都去拉外部站）。 */
export function createSiteLeads({ fetch = globalThis.fetch, now = Date.now, ttl = 15 * 60_000, sources = LEAD_SOURCES, limit = 60, perSource = 20 } = {}) {
  let cache = null;
  let expires = 0;
  let pending = null;
  async function load() {
    const results = await Promise.all(sources.map(async source => {
      try {
        const body = await readBody(fetch, source);
        const items = source.parse(source.text ? body : JSON.parse(body));
        return { source, status: 'ok', items };
      } catch {
        return { source, status: 'unavailable', items: [] };
      }
    }));
    // 各源内部按日期倒序，合并时轮流从每个源取一条（round-robin），每源最多 perSource 条、url 去重：
    // 这样更新勤的源不会把其它源挤出前 60，没有发布日期的源（如 CloudCredits 目录）也能出现。
    const lists = results.map(r => [...r.items].sort((a, b) => (b.postedAt || '').localeCompare(a.postedAt || '')));
    const cursors = lists.map(() => 0);
    const keptPerSource = lists.map(() => 0);
    const seen = new Set();
    const merged = [];
    for (let round = 0; merged.length < limit; round += 1) {
      let progressed = false;
      for (let s = 0; s < lists.length; s += 1) {
        if (keptPerSource[s] >= perSource) continue;
        const list = lists[s];
        while (cursors[s] < list.length && seen.has(list[cursors[s]].url)) cursors[s] += 1;
        if (cursors[s] >= list.length) continue;
        const item = list[cursors[s]];
        cursors[s] += 1;
        seen.add(item.url);
        merged.push(item);
        keptPerSource[s] += 1;
        progressed = true;
        if (merged.length >= limit) break;
      }
      if (!progressed) break;
    }
    return {
      observedAt: new Date(now()).toISOString(),
      sources: results.map(r => ({ id: r.source.id, name: r.source.name, url: r.source.page, status: r.status })),
      items: merged.slice(0, limit),
    };
  }
  async function readBody(fetchImpl, source) {
    const res = await fetchImpl(source.url, { headers: { 'user-agent': UA, accept: source.text ? 'application/rss+xml, application/xml, text/xml, */*' : 'application/json' }, redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(source.timeoutMs ?? 10_000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const body = await res.text();
    if (body.length > (source.maxBytes ?? 2 * 1024 * 1024)) throw new Error('too large');
    return body;
  }
  return {
    async read() {
      if (cache && now() < expires) return cache;
      pending ??= load().then(result => {
        cache = result;
        expires = now() + (result.sources.every(s => s.status === 'ok') ? ttl : 60_000);
        return result;
      }).finally(() => { pending = null; });
      return pending;
    },
  };
}
