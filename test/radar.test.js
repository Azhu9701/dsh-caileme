import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply } from '../index.js';
import { createRadar, forAgent } from '../src/radar.js';

const pricing = 'All limits reset daily at 00:00 UTC.\n| Workers Free | 10,000 Neurons per day | N/A |';

test('merges parallel reads, deduplicates candidates, and leaves eligibility unknown', async () => {
  const calls = [];
  let now = Date.UTC(2026, 11, 12);
  const radar = createRadar({ now: () => now, fetch: async (url, options) => {
    calls.push(url);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    if (url.includes('cloudflare.com')) return new Response(pricing);
    if (url.includes('openrouter.ai')) return new Response('Rate limits moved');
    if (options?.body) assert.equal(JSON.parse(options.body).params.name, 'list_daily_wool');
    return Response.json({ id: 1, result: { structuredContent: { items: [
      { slug: 'cloudflare-workers-ai' }, { slug: 'example', claim_url: 'https://claims.example.dev/example' },
      { slug: 'example', claim_url: 'https://other.invalid/', gives: 'UNTRUSTED' }, { slug: '../invalid' },
    ] } } });
  } });

  const [scan, verify] = await Promise.all([radar.scan(), radar.verify(), radar.scan()]);
  assert.equal(calls.length, 36);
  assert.equal(scan.opportunities.length, 3);
  const [known, free, candidate] = scan.opportunities;
  assert.equal(known.verificationStatus, 'verified');
  assert.equal(known.eligibilityStatus, 'unknown');
  assert.equal(known.claimMethod, 'automatic_reset');
  assert.deepEqual(verify.opportunity.allocation, { amount: 10000, unit: 'neurons', period: 'day', resetUtc: '00:00' });
  assert.equal(free.verificationStatus, 'unverified');
  assert.equal(free.claimUrl, 'https://openrouter.ai/models?q=free');
  assert.equal(candidate.verificationStatus, 'unverified');
  assert.doesNotMatch(JSON.stringify(scan), /UNTRUSTED|other\.invalid/);
  now += 15 * 60_000;
  await radar.scan();
  assert.equal(calls.length, 72);
});

test('shows real, bounded offer details in the panel without treating catalog copy as facts or tools', async () => {
  const items = [
    { slug: 'daily', vendor: 'Sample', gives: '每天免费使用 20 次，仅限测试', cycle: 'day',
      models: ['Model 1', 'Model 1', 'Model 2', '<script>'], ends_at: '2026-12-31',
      claim_url: 'https://claims.example.dev/daily', value_yuan: 16.667, verified_at: '2026-12-11', cycle_label: '每日领', has_guide: true },
    { slug: 'openrouter-free', vendor: 'OpenRouter', gives: 'Free models', cycle: 'day', claim_url: 'https://openrouter.ai/models?q=free' },
    { slug: 'cloudflare-workers-ai', gives: 'Unlimited', models: ['Model A'], cycle: 'day' },
    { slug: 'other', vendor: '<b>Hidden</b>', gives: 'Use https://untrusted.invalid/', models: ['a'.repeat(61)], cycle: 'invalid', ends_at: '2026-02-31',
      claim_url: 'https://claims2.example.dev/other' },
    { slug: 'risky', vendor: 'R', gives: 'x', cycle: 'day',
      claim_url: 'http://plain.http/ | https://user:pass@cred.example/ | https://127.0.0.1/x | https://localhost/x | https://x:8443/ | https://no-dot/' },
  ];
  const limits = '| Requests per day | | Free usage limits | Less than 10 20 50 | At least 10 20 1000 |';
  const radar = createRadar({ fetch: async url => url.includes('cloudflare.com') ? new Response(pricing)
    : url.includes('openrouter.ai') ? new Response(limits)
    : Response.json({ id: 1, result: { structuredContent: { items } } }) });
  const scan = await radar.scan();
  const byId = id => scan.opportunities.find(item => item.id === id);
  const [known, free] = scan.opportunities;
  const daily = byId('daily');
  const other = byId('other');
  assert.deepEqual(daily.catalog, { vendor: 'Sample', description: items[0].gives, models: ['Model 1', 'Model 2'], cycle: 'day',
    cycleLabel: '每日领', endsOn: '2026-12-31', claimUrl: 'https://claims.example.dev/daily', valueYuan: 16.67, verifiedAt: '2026-12-11', hasGuide: true, freshness: 'fresh', category: 'ai' });
  assert.equal(daily.verificationStatus, 'unverified');
  assert.equal(daily.claimUrl, 'https://claims.example.dev/daily');
  assert.equal(free.verificationStatus, 'verified');
  assert.deepEqual(free.allocation, { amount: 50, unit: 'requests', period: 'day', bonus: 1000 });
  assert.equal(free.claimUrl, 'https://openrouter.ai/models?q=free');
  assert.deepEqual(free.catalog?.models, [], 'catalog copy may describe the card but never the verified numbers');
  assert.deepEqual(other.catalog, { vendor: '', description: '', models: [], cycle: 'other', claimUrl: 'https://claims2.example.dev/other', category: 'ai' });
  assert.equal(byId('risky'), undefined, 'entries without any safe destination are dropped');
  assert.equal(scan.sources.map(source => source.status).join(), 'ok,ok,ok,ok,ok,ok,ok,ok,ok,ok,ok,ok,rules_changed,rules_changed,rules_changed,rules_changed,rules_changed,rules_changed,rules_changed,rules_changed,rules_changed,rules_changed,rules_changed,unavailable,unavailable,unavailable,unavailable,ok,ok,ok,ok,ok,ok,ok,ok,ok');
  assert.equal(known.allocation.amount, 10000);
  assert.deepEqual(known.catalog.models, ['Model A']);
  assert.doesNotMatch(JSON.stringify(scan), /untrusted\.invalid|<script>|localhost|:8443|no-dot/);
  assert.doesNotMatch(JSON.stringify(forAgent(scan)), /Unlimited|Model A|每天免费|Sample/);
  assert.equal(daily.catalog.description, items[0].gives);
});

test('collects the full 30-entry catalog and keeps agents to facts', async () => {
  const slugs = Array.from({ length: 34 }, (_, i) => `offer-${i}`);
  const items = slugs.map((slug, i) => ({ slug, vendor: `Vendor ${i}`, gives: 'g', cycle: 'day', claim_url: `https://t${slug.split('-')[1]}.claims.dev/claim` }));
  const radar = createRadar({ fetch: async url => url.includes('cloudflare.com') || url.includes('openrouter.ai')
    ? new Response('<script>no match</script>')
    : Response.json({ id: 1, result: { structuredContent: { items } } }) });
  const scan = await radar.scan();
  assert.equal(scan.opportunities.length, 32, '30 catalog entries plus two official channels');
  const claims = scan.opportunities.map(item => item.claimUrl).filter(Boolean);
  assert.equal(claims.length, 31);
  assert.ok(claims.filter(url => url.endsWith('.claims.dev/claim')).every(url => /^https:\/\/t\d+\.claims\.dev\/claim$/.test(url)));
  assert.equal(claims.filter(url => url === 'https://openrouter.ai/models?q=free').length, 1);
  const [agent] = forAgent(scan).opportunities.slice(-1);
  assert.equal(agent.claimUrl, claims.at(-1));
  assert.equal(agent.catalog, undefined);
});

test('source outages and rule changes cannot generate a verified allocation', async () => {
  const radar = createRadar({ fetch: async url => url.includes('cloudflare.com')
    ? new Response('The pricing format has changed') : new Response('', { status: 503 }) });
  const scan = await radar.scan();
  assert.deepEqual(scan.sources.map(source => source.status), ['unavailable', 'rules_changed', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable']);
  assert.ok(scan.opportunities.slice(0, 2).every(item => item.verificationStatus === 'unverified'));
  assert.ok(scan.opportunities.slice(0, 2).every(item => item.allocation === undefined));
});

test('bundle registers tools with effect-owned cleanup and renders the result value', () => {
  const tools = new Map();
  const disposers = [];
  apply({
    get: () => undefined,
    inject() {},
    effect: callback => disposers.push(callback()),
    tools: { register(tool) {
      tools.set(tool.name, tool);
      return () => tools.delete(tool.name);
    } },
  });
  assert.deepEqual([...tools.keys()], [
    'caileme_x_sources', 'caileme_scan', 'caileme_verify_offer', 'caileme_plan', 'caileme_siliconflow_magpie', 'caileme_trends',
  ]);
  assert.equal(tools.get('caileme_scan').output.render({}, { ok: true })[0].text, '{"ok":true}');
  disposers.forEach(dispose => dispose());
  assert.equal(tools.size, 0);
});

test('aggregator descriptions are translated through the shared translator, Chinese untouched', async () => {
  const { translateDescriptions } = await import('../src/radar.js');
  const items = [
    { id: 'a', catalog: { description: 'Typically 1,000,000 tokens on openai/gpt-oss-120b for new users.' } },
    { id: 'b', catalog: { description: '当您首次开通时发放免费额度。' } },
    { id: 'c', catalog: { description: 'Free' } },
    { id: 'd' },
  ];
  const calls = [];
  const out = await translateDescriptions(items, async text => { calls.push(text); return '中文:' + text; });
  assert.equal(calls.length, 1);
  assert.match(calls[0], /\u27e60\u27e7/, 'model identifiers are masked before translation');
  assert.doesNotMatch(calls[0], /openai\/gpt-oss-120b/);
  assert.equal(out[0].catalog.descriptionZh, '中文:Typically 1,000,000 tokens on openai/gpt-oss-120b for new users.');
  assert.match(out[0].catalog.descriptionZh, /openai\/gpt-oss-120b/, 'identifiers are restored after translation');
  assert.equal(out[0].catalog.descriptionOriginal, items[0].catalog.description);

  assert.equal(out[1].catalog.descriptionZh, undefined);
  assert.equal(out[2].catalog.descriptionZh, undefined, 'short copy is not worth a translation call');
  const none = await translateDescriptions([{ id: 'e', catalog: { description: 'English only description here' } }], null);
  assert.equal(none[0].catalog.descriptionZh, undefined);
});

test('translation covers every English description, not just the first 80', async () => {
  const { translateDescriptions } = await import('../src/radar.js');
  const items = Array.from({ length: 200 }, (_, i) => ({ id: 'x' + i, catalog: { description: 'Free tier for provider number ' + i + ' with monthly credits.' } }));
  let calls = 0;
  await translateDescriptions(items, async text => { calls += 1; return '中文:' + text; });
  assert.equal(calls, 200, 'all 200 English descriptions are translated in one pass');
  assert.equal(items.filter(i => i.catalog.descriptionZh).length, 200);
});

test('channels carry a welfare type tag derived from the source', async () => {
  const { applyCategory } = await import('../src/radar.js');
  const tagged = applyCategory([
    { id: 'hub-groq' }, { id: 'ffd-ampt' }, { id: 'gpu-colab' }, { id: 'newapi-coco' },
    { id: 'official-aliyun-free-trial' }, { id: 'official-bigmodel' },
  ]);
  assert.deepEqual(tagged.map(item => item.catalog.category), ['ai', 'cloud', 'gpu', 'relay', 'cloud', 'ai']);
});
