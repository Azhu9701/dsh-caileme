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
    assert.equal(JSON.parse(options.body).params.name, 'list_daily_wool');
    return Response.json({ id: 1, result: { structuredContent: { items: [
      { slug: 'cloudflare-workers-ai' }, { slug: 'example' },
      { slug: 'example', claim_url: 'https://other.invalid/', gives: 'UNTRUSTED' }, { slug: '../invalid' },
    ] } } });
  } });

  const [scan, verify] = await Promise.all([radar.scan(), radar.verify(), radar.scan()]);
  assert.equal(calls.length, 2);
  assert.equal(scan.opportunities.length, 2);
  const [known, candidate] = scan.opportunities;
  assert.equal(known.verificationStatus, 'verified');
  assert.equal(known.eligibilityStatus, 'unknown');
  assert.equal(known.claimMethod, 'automatic_reset');
  assert.deepEqual(verify.opportunity.allocation, { amount: 10000, unit: 'neurons', period: 'day', resetUtc: '00:00' });
  assert.equal(candidate.verificationStatus, 'unverified');
  assert.doesNotMatch(JSON.stringify(scan), /UNTRUSTED|other\.invalid/);
  now += 15 * 60_000;
  await radar.scan();
  assert.equal(calls.length, 4);
});

test('shows real, bounded offer details in the panel without treating catalog copy as facts or tools', async () => {
  const items = [
    { slug: 'daily', vendor: 'Sample', gives: '每天免费使用 20 次，仅限测试', cycle: 'day',
      models: ['Model 1', 'Model 1', 'Model 2', '<script>'], ends_at: '2026-12-31', claim_url: 'https://untrusted.invalid/' },
    { slug: 'cloudflare-workers-ai', gives: 'Unlimited', models: ['Model A'], cycle: 'day' },
    { slug: 'other', vendor: '<b>Hidden</b>', gives: 'Use https://untrusted.invalid/', models: ['a'.repeat(61)], cycle: 'invalid', ends_at: '2026-02-31' },
  ];
  const radar = createRadar({ fetch: async url => url.includes('cloudflare.com') ? new Response(pricing)
    : Response.json({ id: 1, result: { structuredContent: { items } } }) });
  const scan = await radar.scan();
  const [known, daily, other] = scan.opportunities;
  assert.deepEqual(daily.catalog, { vendor: 'Sample', description: items[0].gives, models: ['Model 1', 'Model 2'], cycle: 'day', endsOn: '2026-12-31' });
  assert.equal(daily.verificationStatus, 'unverified');
  assert.deepEqual(other.catalog, { vendor: '', description: '', models: [], cycle: 'other' });
  assert.equal(known.allocation.amount, 10000);
  assert.deepEqual(known.catalog.models, ['Model A']);
  assert.doesNotMatch(JSON.stringify(scan), /untrusted\.invalid|<script>/);
  assert.doesNotMatch(JSON.stringify(forAgent(scan)), /Unlimited|Model A|每天免费|Sample/);
  assert.equal(daily.catalog.description, items[0].gives);
});

test('source outages and rule changes cannot generate a verified allocation', async () => {
  const radar = createRadar({ fetch: async url => url.includes('cloudflare.com')
    ? new Response('The pricing format has changed') : new Response('', { status: 503 }) });
  const scan = await radar.scan();
  assert.deepEqual(scan.sources.map(source => source.status), ['unavailable', 'rules_changed']);
  assert.equal(scan.opportunities[0].verificationStatus, 'unverified');
  assert.equal(scan.opportunities[0].allocation, undefined);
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
    'caileme_scan', 'caileme_verify_offer', 'caileme_plan', 'caileme_siliconflow_magpie',
  ]);
  assert.equal(tools.get('caileme_scan').output.render({}, { ok: true })[0].text, '{"ok":true}');
  disposers.forEach(dispose => dispose());
  assert.equal(tools.size, 0);
});
