import { readPublicText } from './public-http.js';
import { claimUrl, dateOnly, plainLabel } from './sanitize.js';
import { mergeAggregatorEntries, readAggregators, readDomesticGpu } from './aggregators.js';
import { readOfficial } from './official.js';
import { readSiteFeeds } from './site-feeds.js';

export { claimUrl } from './sanitize.js';

const CJK = /[\u4e00-\u9fff]/;
// 模型名/组织名是标识符，送翻前占位保护，避免被译成「闪存」这类词。
const TOKENS = /(?:[A-Za-z][\w.-]*\/[\w.:-]+|\b(?:GLM|GPT|Qwen|Llama|Gemma|Mistral|DeepSeek|Claude|Gemini|Kimi|Grok|o[1-9])[\w.-]*)/g;

function maskTokens(text) {
  const saved = [];
  const masked = text.replace(TOKENS, token => {
    saved.push(token);
    return `\u27e6${saved.length - 1}\u27e7`;
  });
  return { masked, saved };
}

function unmaskTokens(text, saved) {
  return text.replace(/\u27e6(\d+)\u27e7/g, (match, index) => saved[Number(index)] ?? match);
}

// Aggregator copy is mostly English. Translate short factual descriptions through the
// same DSH translator the panel already uses; cache lives in the profile directory.
export async function translateDescriptions(items, translate, { limit = 400, concurrency = 8 } = {}) {
  if (typeof translate !== 'function') return items;
  const targets = items
    .filter(item => typeof item.catalog?.description === 'string' && item.catalog.description.length >= 8 && !CJK.test(item.catalog.description))
    .slice(0, limit);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, async () => {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= targets.length) return;
      const item = targets[index];
      const { masked, saved } = maskTokens(item.catalog.description);
      const zh = await translate(masked);
      if (zh && CJK.test(zh)) {
        item.catalog = { ...item.catalog, descriptionZh: unmaskTokens(zh, saved), descriptionOriginal: item.catalog.description };
      }
    }
  }));
  return items;
}

// 类型标签：模型额度 / 云服务 / 算力 / 中转站。按来源归类，不猜内容。
const CLOUD_OFFICIAL = /^official-(aliyun-free-trial|tencent-cloud-free|huaweicloud-free|aws-free-tier|oracle-always-free|google-cloud-free|azure-free)$/;
const GPU_OFFICIAL = /^official-modal-free$/;
export function categoryOf(item) {
  const id = String(item?.id ?? '');
  if (id.startsWith('gpu-') || GPU_OFFICIAL.test(id)) return 'gpu';
  if (id.startsWith('newapi-')) return 'relay';
  if (id.startsWith('ffd-') || CLOUD_OFFICIAL.test(id)) return 'cloud';
  return 'ai';
}
export function applyCategory(items) {
  return items.map(item => (item.catalog?.category
    ? item
    : { ...item, catalog: { ...(item.catalog ?? {}), category: categoryOf(item) } }));
}

// Verification ages: fresh for a month, aging to three, stale afterwards.
export function applyFreshness(opportunities, nowMs) {
  return opportunities.map(item => {
    const verifiedAt = item.catalog?.verifiedAt;
    if (!verifiedAt || !Number.isFinite(Date.parse(verifiedAt))) return item;
    const days = (nowMs - Date.parse(verifiedAt)) / 86_400_000;
    const freshness = days > 90 ? 'stale' : days > 30 ? 'aging' : 'fresh';
    return { ...item, catalog: { ...item.catalog, freshness, ...(freshness === 'stale' && { stale: true }) } };
  });
}

const catalogUrl = 'https://mozhenzhen.com/api/mzz/mcp';
const catalogPage = 'https://mozhenzhen.com/wool';
const officialUrl = 'https://developers.cloudflare.com/workers-ai/platform/pricing/';
const cloudflareId = 'cloudflare-workers-ai';
const openrouterId = 'openrouter-free';
const openrouterUrl = 'https://openrouter.ai/docs/api_reference/limits';
const catalogLimit = 30;

function htmlToText(raw) {
  return raw.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
}

function catalogDetails(item) {
  const verifiedOn = typeof item.verified_at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.verified_at) ? item.verified_at : null;
  const value = Number(item.value_yuan);
  const models = Array.isArray(item.models) ? item.models.slice(0, 12).map(label => plainLabel(label, 60)).filter(Boolean) : [];
  const endsOn = typeof item.ends_at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.ends_at) &&
    Number.isFinite(Date.parse(item.ends_at)) && new Date(item.ends_at).toISOString().startsWith(item.ends_at) ? item.ends_at : null;
  return {
    vendor: plainLabel(item.vendor, 48),
    description: plainLabel(item.gives, 240),
    models: [...new Set(models)],
    cycle: ['day', 'month', 'new', 'limited'].includes(item.cycle) ? item.cycle : 'other',
    ...(plainLabel(item.cycle_label, 12) && { cycleLabel: plainLabel(item.cycle_label, 12) }),
    ...(claimUrl(item.claim_url) && { claimUrl: claimUrl(item.claim_url) }),
    ...(Number.isFinite(value) && value > 0 && value < 1_000_000 && { valueYuan: Math.round(value * 100) / 100 }),
    ...(verifiedOn && { verifiedAt: verifiedOn }),
    ...(item.has_guide === true && { hasGuide: true }),
    ...(endsOn && { endsOn }),
  };
}

export function forAgent(scan) {
  return { ...scan, opportunities: scan.opportunities.map(({ catalog, ...facts }) => facts) };
}

function cachePublicSource(load, now, url) {
  let cached;
  let expires = 0;
  let pending;
  return function read() {
    if (now() < expires) return Promise.resolve(cached);
    pending ??= (async () => {
      try {
        const result = await load();
        cached = { url, observedAt: new Date(now()).toISOString(), ...result };
      } catch {
        cached = { url, observedAt: new Date(now()).toISOString(), status: 'unavailable' };
      }
      expires = now() + (cached.status === 'ok' ? 15 * 60_000 : 60_000);
      return cached;
    })().finally(() => { pending = undefined; });
    return pending;
  };
}

export function createRadar({ fetch = globalThis.fetch, now = Date.now, translate = null } = {}) {
  let officialCache;
  let officialExpires = 0;
  let officialPending;
  function readOfficialPages() {
    if (now() < officialExpires) return Promise.resolve(officialCache);
    officialPending ??= readOfficial({ fetch, now, translate }).then(results => {
      officialCache = results;
      officialExpires = now() + (results.every(result => result.status === 'ok') ? 15 * 60_000 : 60_000);
      return results;
    }).finally(() => { officialPending = undefined; });
    return officialPending;
  }
  let domesticCache;
  let domesticExpires = 0;
  let domesticPending;
  function readDomestic() {
    if (now() < domesticExpires) return Promise.resolve(domesticCache);
    domesticPending ??= readDomesticGpu({ fetch, now }).then(results => {
      domesticCache = results;
      domesticExpires = now() + (results.every(result => result.status === 'ok') ? 15 * 60_000 : 60_000);
      return results;
    }).finally(() => { domesticPending = undefined; });
    return domesticPending;
  }
  let aggregatedCache;
  let aggregatedExpires = 0;
  let aggregatedPending;
  function readAggregated() {
    if (now() < aggregatedExpires) return Promise.resolve(aggregatedCache);
    aggregatedPending ??= readAggregators({ fetch, now }).then(results => {
      aggregatedCache = results;
      aggregatedExpires = now() + (results.every(result => result.status === 'ok') ? 15 * 60_000 : 60_000);
      return results;
    }).finally(() => { aggregatedPending = undefined; });
    return aggregatedPending;
  }

  let siteFeedsCache;
  let siteFeedsExpires = 0;
  let siteFeedsPending;
  function readFeeds() {
    if (now() < siteFeedsExpires) return Promise.resolve(siteFeedsCache);
    siteFeedsPending ??= readSiteFeeds({ fetch, now }).then(results => {
      siteFeedsCache = results;
      siteFeedsExpires = now() + (results.every(result => result.status === 'ok') ? 15 * 60_000 : 60_000);
      return results;
    }).finally(() => { siteFeedsPending = undefined; });
    return siteFeedsPending;
  }

  const catalog = cachePublicSource(async () => {
    const body = await readPublicText(fetch, catalogUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 1, method: 'tools/call',
        params: { name: 'list_daily_wool', arguments: { api_only: true, limit: catalogLimit } },
      }),
    });
    const envelope = JSON.parse(body);
    const items = envelope.result?.structuredContent?.items;
    if (envelope.id !== 1 || envelope.result?.isError || !Array.isArray(items)) {
      throw new Error('invalid_public_catalog');
    }
    const entries = new Map();
    for (const item of items.slice(0, catalogLimit)) {
      const id = item?.slug;
      if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(id) || entries.has(id)) continue;
      entries.set(id, catalogDetails(item));
    }
    return { status: 'ok', entries };
  }, now, catalogPage);

  const official = cachePublicSource(async () => {
    const text = await readPublicText(fetch, `${officialUrl}index.md`);
    const freeRow = /^\|\s*Workers Free\s*\|\s*([\d,]+) Neurons per day\s*\|/mi.exec(text);
    const resetTime = /All limits reset daily at (\d\d:\d\d) UTC\b/i.exec(text);
    if (!freeRow || !resetTime) return { status: 'rules_changed' };
    const amount = Number(freeRow[1].replaceAll(',', ''));
    if (!Number.isSafeInteger(amount) || amount < 1 || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(resetTime[1])) {
      return { status: 'rules_changed' };
    }
    return { status: 'ok', amount, resetUtc: resetTime[1] };
  }, now, officialUrl);

  const openrouter = cachePublicSource(async () => {
    // The limits page is a large docs page; its table sits past the default 256 KiB cap.
    const text = htmlToText(await readPublicText(fetch, openrouterUrl, { maxBytes: 640 * 1024 }));
    const checks = [/Free usage limits/i, /Requests per day/i, /Less than 10\s*20\s*50/, /At least 10\s*20\s*1000/];
    if (!checks.every(pattern => pattern.test(text))) return { status: 'rules_changed' };
    return { status: 'ok', amount: 50, bonus: 1000 };
  }, now, openrouterUrl);

  function cloudflare(source) {
    const verified = source.status === 'ok';
    return {
      id: cloudflareId,
      provider: 'Cloudflare',
      kind: 'recurring_credit',
      title: 'Workers AI Free daily allocation',
      officialUrl,
      evidenceUrls: [officialUrl],
      verificationStatus: verified ? 'verified' : 'unverified',
      observedAt: source.observedAt,
      ...(verified && {
        verifiedAt: source.observedAt,
        allocation: { amount: source.amount, unit: 'neurons', period: 'day', resetUtc: source.resetUtc },
      }),
      eligibilityStatus: 'unknown',
      claimMethod: 'automatic_reset',
      automationAllowed: 'unknown',
    };
  }

  function openrouterFree(source) {
    const verified = source.status === 'ok';
    return {
      id: openrouterId,
      provider: 'OpenRouter',
      kind: 'rate_limited_free',
      title: 'Free models daily requests',
      officialUrl: openrouterUrl,
      claimUrl: 'https://openrouter.ai/models?q=free',
      evidenceUrls: [openrouterUrl],
      verificationStatus: verified ? 'verified' : 'unverified',
      observedAt: source.observedAt,
      ...(verified && {
        verifiedAt: source.observedAt,
        allocation: { amount: source.amount, unit: 'requests', period: 'day', bonus: source.bonus },
      }),
      eligibilityStatus: 'unknown',
      claimMethod: 'manual',
      automationAllowed: 'unknown',
    };
  }

  return {
    async verify() {
      const source = await official();
      return {
        scope: 'public_rules_only',
        observedAt: source.observedAt,
        sources: [{ url: source.url, status: source.status, observedAt: source.observedAt }],
        opportunity: cloudflare(source),
      };
    },
    async scan() {
      const [market, provider, freeModels, aggregated, officials, domestic, siteFeeds] = await Promise.all([catalog(), official(), openrouter(), readAggregated(), readOfficialPages(), readDomestic(), readFeeds()]);
      const entries = market.entries ?? new Map();
      const candidates = [...entries].filter(([id]) => id !== cloudflareId && id !== openrouterId).map(([id, catalog]) => ({
        id,
        catalog,
        ...(catalog.claimUrl && { claimUrl: catalog.claimUrl }),
        evidenceUrls: [`${catalogPage}/${id}`],
        observedAt: market.observedAt,
        verificationStatus: 'unverified',
        eligibilityStatus: 'unknown',
        automationAllowed: 'unknown',
      }));
      const known = cloudflare(provider);
      const free = openrouterFree(freeModels);
      if (entries.has(openrouterId)) {
        free.evidenceUrls.push(`${catalogPage}/${openrouterId}`);
        free.catalog = entries.get(openrouterId);
        free.claimUrl ??= entries.get(openrouterId).claimUrl;
      }
      if (entries.has(cloudflareId)) {
        known.evidenceUrls.push(`${catalogPage}/${cloudflareId}`);
        known.catalog = entries.get(cloudflareId);
      }
      // 官方已核对页优先于目录候选与聚合数据：先落官方页，再让其余来源去重。
      const pageResults = officials.filter(result => result.entries.length > 0);
      const withOfficial = mergeAggregatorEntries([known, free], pageResults);
      const merged = mergeAggregatorEntries(withOfficial, [
        { entries: candidates.map(item => ({ ...item, observedAt: market.observedAt })) },
        ...domestic,
        ...aggregated,
        ...siteFeeds,
      ], { limit: 600 });
      const opportunities = applyCategory(applyFreshness(await translateDescriptions(merged, translate), now()));
      return {
        scope: 'public_discovery_only',
        observedAt: new Date(now()).toISOString(),
        sources: [
          ...[market, provider, freeModels].map(({ url, status, observedAt }) => ({ url, status, observedAt })),
          ...aggregated.map(({ url, status, observedAt }) => ({ url, status, observedAt })),
          ...officials.map(result => ({ url: result.source.url, status: result.status, observedAt: result.observedAt })),
          ...domestic.map(result => ({ url: result.source.claim, status: result.status, observedAt: result.observedAt })),
          ...siteFeeds.map(result => ({ url: result.url, status: result.status, observedAt: result.observedAt })),
        ],
        opportunities,
      };
    },
  };
}
