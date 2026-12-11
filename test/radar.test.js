import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply } from '../index.js';
import { createRadar } from '../src/radar.js';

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
