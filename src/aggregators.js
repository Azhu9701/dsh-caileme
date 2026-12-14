// GitHub-hosted resource aggregators as an extra welfare source.
//
// Each entry below is a repository that publishes a machine-readable dataset of
// free AI tiers. We read only factual fields (provider name, official links, free
// limits, model names) and keep a link back to the dataset for attribution.
// Their repositories carry no explicit license, so no prose is copied verbatim.

import { claimUrl, dateOnly, hostOf, plainLabel } from './sanitize.js';
import { readPublicText } from './public-http.js';

export const aggregators = [
  {
    id: 'llm-api-hub',
    repo: 'pacocartones/free-llm-api-hub',
    file: 'data/providers.json',
    maxBytes: 900 * 1024,
    kind: 'providers',
  },
  {
    id: 'llm-collection',
    repo: 'for-the-zero/Free-LLM-Collection',
    file: 'flc.json',
    maxBytes: 640 * 1024,
    kind: 'providers-list',
  },
];

const perSourceLimit = 60;

export function rawUrlOf(source) {
  return `https://raw.githubusercontent.com/${source.repo}/main/${source.file}`;
}

export function pageUrlOf(source) {
  return `https://github.com/${source.repo}`;
}

function cycleFromLimit(limits) {
  if (!limits || typeof limits !== 'object') return 'other';
  if (Number.isFinite(limits.requests_per_day) || Number.isFinite(limits.tokens_per_day)) return 'day';
  if (Number.isFinite(limits.requests_per_month) || Number.isFinite(limits.tokens_per_month)) return 'month';
  return 'other';
}

function numberSum(limits, keys) {
  const parts = [];
  for (const [key, label] of keys) {
    const value = limits?.[key];
    if (Number.isFinite(value) && value > 0) parts.push(`${value} ${label}`);
  }
  return parts.join(' · ');
}

function entryForHttps(item, href, source) {
  if (typeof href !== 'string' || !href.startsWith('https://')) return null;
  const vendor = plainLabel(item?.name ?? '', 48);
  if (!vendor) return null;
  return {
    vendor,
    description: plainLabel(item?.description ?? '', 240),
    models: Array.isArray(item?.models) ? item.models.slice(0, 6).map(model => plainLabel(model, 60)).filter(Boolean) : [],
    cycle: ['day', 'month', 'new', 'limited'].includes(item?.cycle) ? item.cycle : 'other',
    ...(item?.verifiedAt && dateOnly(item.verifiedAt) && { verifiedAt: dateOnly(item.verifiedAt) }),
    ...(source && { sourceRepo: source.repo }),
  };
}

function parseProviders(data, source) {
  const providers = Array.isArray(data?.providers) ? data.providers : [];
  const entries = [];
  for (const provider of providers.slice(0, perSourceLimit * 2)) {
    if (entries.length >= perSourceLimit) break;
    if (!provider || typeof provider !== 'object') continue;
    const slug = plainLabel(provider.slug ?? '', 80);
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) continue;
    const keysUrl = provider.keys_url;
    const docsUrl = provider.docs_url;
    // A claim page that fails sanitising is dropped rather than silently replaced:
    // the dataset may have been tampered with.
    if (typeof keysUrl === 'string' && keysUrl !== '' && !claimUrl(keysUrl)) continue;
    const claim = claimUrl(keysUrl) ?? claimUrl(docsUrl);
    const freeTier = typeof provider.free_tier === 'string' ? provider.free_tier : '';
    const scope = typeof provider.free_limits?.scope === 'string' ? provider.free_limits.scope : '';
    const numbers = numberSum(provider.free_limits, [
      ['requests_per_minute', '次/分'], ['requests_per_day', '次/天'],
      ['tokens_per_day', 'tokens/天'], ['tokens_per_month', 'tokens/月'],
    ]);
    const summary = [freeTier || scope, numbers].filter(Boolean).join(' · ').slice(0, 240);
    const entry = entryForHttps({
      name: provider.name,
      description: summary,
      models: provider.models_free,
      cycle: cycleFromLimit(provider.free_limits),
      verifiedAt: provider.last_verified,
    }, claim, source);
    if (!entry) continue;
    const item = {
      id: `hub-${slug}`,
      catalog: entry,
      claimUrl: claim === docsUrl ? undefined : claim,
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      docsUrl: typeof docsUrl === 'string' && docsUrl.startsWith('https://') ? docsUrl : undefined,
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
    };
    entries.push(item);
  }
  return entries;
}

function parseProvidersList(data, source) {
  const providers = Array.isArray(data) ? data : [];
  const entries = [];
  for (const provider of providers.slice(0, perSourceLimit * 2)) {
    if (entries.length >= perSourceLimit) break;
    if (!provider || typeof provider !== 'object') continue;
    const groups = Array.isArray(provider.groups) ? provider.groups : provider.groups ? [provider.groups] : [];
    const models = groups.flatMap(group => Object.keys(group?.models ?? {}));
    const limits = groups.map(group => group?.ratelimits).find(value => value && typeof value === 'object') ?? null;
    const numbers = numberSum(limits, [
      ['rpm', 'RPM'], ['rpd', 'RPD'], ['tpm', 'TPM'], ['tpd', 'TPD'], ['rph', 'RPH'],
    ]);
    const entry = entryForHttps({
      name: provider.name,
      description: numbers ? `免费额度 ${numbers}` : '',
      models: [...new Set(models)].slice(0, 6),
      cycle: 'other',
    }, provider.website, source);
    if (!entry) continue;
    entries.push({
      id: `flc-${(plainLabel(provider.name, 40) || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || entries.length}`,
      catalog: entry,
      claimUrl: provider.website,
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
    });
  }
  return entries;
}

export function parseAggregator(source, data) {
  return source.kind === 'providers' ? parseProviders(data, source) : parseProvidersList(data, source);
}

// Returns one result per source: { source, status, entries }. A broken source never
// blocks the others, and never yields a claimed verification.
export async function readAggregators({ fetch = globalThis.fetch, now = Date.now, sources = aggregators } = {}) {
  return Promise.all(sources.map(async source => {
    const url = rawUrlOf(source);
    try {
      const text = await readPublicText(fetch, url, { maxBytes: source.maxBytes });
      const entries = parseAggregator(source, JSON.parse(text));
      return { source, url, status: 'ok', observedAt: new Date(now()).toISOString(), entries };
    } catch {
      return { source, url, status: 'unavailable', observedAt: new Date(now()).toISOString(), entries: [] };
    }
  }));
}

// Merge aggregator entries into the scan, skipping hosts that a fresher or
// official source already covers (e.g. OpenRouter, Zhipu, Cloudflare).
export function mergeAggregatorEntries(opportunities, results, { limit = 90 } = {}) {
  const seenHosts = new Set(opportunities.map(item => hostOf(item.claimUrl ?? item.officialUrl ?? item.catalog?.claimUrl)).filter(Boolean));
  const merged = [...opportunities];
  for (const result of results) {
    for (const entry of result.entries) {
      if (merged.length >= limit) break;
      const host = hostOf(entry.claimUrl);
      if (!host || seenHosts.has(host)) continue;
      seenHosts.add(host);
      merged.push({ ...entry, observedAt: result.observedAt });
    }
  }
  return merged;
}