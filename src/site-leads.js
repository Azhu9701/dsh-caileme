// 「站点线报」：把公开 RSS / JSON 线报源解析成统一形态，只作线索展示（标题、摘要、原帖链接），
// 不进雷达渠道、不改变资格/到账口径。当前接入：线报酷 API、aifree.dev RSS。

import { parseRssItems, plainText } from './site-feeds.js';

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
export const LEAD_SOURCES = [
  xbSearch('免费额度', 'xianbaoku-quota'),
  xbSearch('免费 API', 'xianbaoku-api'),
  xbSearch('token 免费', 'xianbaoku-token'),
  { id: 'aifree', name: 'aifree.dev', url: 'https://aifree.dev/rss.xml', page: 'https://aifree.dev/', text: true, parse: parseAifreeRss },
];

/** 带 TTL 缓存的线报读取器（不让每次面板刷新都去拉外部站）。 */
export function createSiteLeads({ fetch = globalThis.fetch, now = Date.now, ttl = 15 * 60_000, sources = LEAD_SOURCES, limit = 40 } = {}) {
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
    const seen = new Set();
    const merged = [];
    for (const result of results) {
      for (const item of result.items) {
        if (seen.has(item.url)) continue;
        seen.add(item.url);
        merged.push(item);
      }
    }
    merged.sort((a, b) => (b.postedAt || '').localeCompare(a.postedAt || ''));
    return {
      observedAt: new Date(now()).toISOString(),
      sources: results.map(r => ({ id: r.source.id, name: r.source.name, url: r.source.page, status: r.status })),
      items: merged.slice(0, limit),
    };
  }
  async function readBody(fetchImpl, source) {
    const res = await fetchImpl(source.url, { headers: { 'user-agent': UA, accept: source.text ? 'application/rss+xml, application/xml, text/xml, */*' : 'application/json' }, redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const body = await res.text();
    if (body.length > 2 * 1024 * 1024) throw new Error('too large');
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
