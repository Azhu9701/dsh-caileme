import { readPublicText } from './public-http.js';

const catalogUrl = 'https://mozhenzhen.com/api/mzz/mcp';
const catalogPage = 'https://mozhenzhen.com/wool';
const officialUrl = 'https://developers.cloudflare.com/workers-ai/platform/pricing/';
const cloudflareId = 'cloudflare-workers-ai';

// Text for the owner panel only. Never follow URLs or take actions from catalog copy.
function plainLabel(value, limit) {
  if (typeof value !== 'string' || value.length > limit ||
      /[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]|(?:https?|javascript|data):|(?:sk-|ghp_|Bearer )[\w-]{12,}/i.test(value)) return '';
  return value.replace(/\s+/g, ' ').trim();
}

function catalogDetails(item) {
  const models = Array.isArray(item.models) ? item.models.slice(0, 12).map(label => plainLabel(label, 60)).filter(Boolean) : [];
  const endsOn = typeof item.ends_at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.ends_at) &&
    Number.isFinite(Date.parse(item.ends_at)) && new Date(item.ends_at).toISOString().startsWith(item.ends_at) ? item.ends_at : null;
  return {
    vendor: plainLabel(item.vendor, 48),
    description: plainLabel(item.gives, 240),
    models: [...new Set(models)],
    cycle: ['day', 'month', 'new', 'limited'].includes(item.cycle) ? item.cycle : 'other',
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

export function createRadar({ fetch = globalThis.fetch, now = Date.now } = {}) {
  const catalog = cachePublicSource(async () => {
    const body = await readPublicText(fetch, catalogUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 1, method: 'tools/call',
        params: { name: 'list_daily_wool', arguments: { api_only: true, limit: 12 } },
      }),
    });
    const envelope = JSON.parse(body);
    const items = envelope.result?.structuredContent?.items;
    if (envelope.id !== 1 || envelope.result?.isError || !Array.isArray(items)) {
      throw new Error('invalid_public_catalog');
    }
    const entries = new Map();
    for (const item of items.slice(0, 12)) {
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
      const [market, provider] = await Promise.all([catalog(), official()]);
      const entries = market.entries ?? new Map();
      const candidates = [...entries].filter(([id]) => id !== cloudflareId).map(([id, catalog]) => ({
        id,
        catalog,
        evidenceUrls: [`${catalogPage}/${id}`],
        observedAt: market.observedAt,
        verificationStatus: 'unverified',
        eligibilityStatus: 'unknown',
        automationAllowed: 'unknown',
      }));
      const known = cloudflare(provider);
      if (entries.has(cloudflareId)) {
        known.evidenceUrls.push(`${catalogPage}/${cloudflareId}`);
        known.catalog = entries.get(cloudflareId);
      }
      return {
        scope: 'public_discovery_only',
        observedAt: new Date(now()).toISOString(),
        sources: [market, provider].map(({ url, status, observedAt }) => ({ url, status, observedAt })),
        opportunities: [known, ...candidates],
      };
    },
  };
}
