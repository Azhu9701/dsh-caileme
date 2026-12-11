const catalogUrl = 'https://mozhenzhen.com/api/mzz/mcp';
const catalogPage = 'https://mozhenzhen.com/wool';
const officialUrl = 'https://developers.cloudflare.com/workers-ai/platform/pricing/';
const cloudflareId = 'cloudflare-workers-ai';
const maxBytes = 256 * 1024;

async function readPublicText(fetch, url, options) {
  const response = await fetch(url, {
    ...options,
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error('public_source_unavailable');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > maxBytes) throw new Error('public_response_too_large');
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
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
    // Only retain validated identifiers. Catalog prose and claim URLs stay outside the tool output.
    const ids = [...new Set(items.slice(0, 12).map(item => item?.slug)
      .filter(id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(id)))];
    return { status: 'ok', ids };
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
      const candidates = (market.ids ?? []).filter(id => id !== cloudflareId).map(id => ({
        id,
        evidenceUrls: [`${catalogPage}/${id}`],
        observedAt: market.observedAt,
        verificationStatus: 'unverified',
        eligibilityStatus: 'unknown',
        automationAllowed: 'unknown',
      }));
      const known = cloudflare(provider);
      if (market.ids?.includes(cloudflareId)) known.evidenceUrls.push(`${catalogPage}/${cloudflareId}`);
      return {
        scope: 'public_discovery_only',
        observedAt: new Date(now()).toISOString(),
        sources: [market, provider].map(({ url, status, observedAt }) => ({ url, status, observedAt })),
        opportunities: [known, ...candidates],
      };
    },
  };
}
