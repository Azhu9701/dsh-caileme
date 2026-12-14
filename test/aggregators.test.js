import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeAggregatorEntries, parseAggregator, rawUrlOf, readAggregators } from '../src/aggregators.js';
import { claimUrl } from '../src/sanitize.js';

const hub = {
  providers: [
    {
      slug: 'groq', name: 'Groq', free_tier: 'Open-weight models on the Free plan',
      free_limits: { requests_per_minute: 30, requests_per_day: 1000, scope: 'limits vary by model' },
      keys_url: 'https://console.groq.com/keys', docs_url: 'https://console.groq.com/docs/rate-limits',
      models_free: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b'], last_verified: '2026-11-27',
    },
    { slug: 'openrouter', name: 'OpenRouter', free_tier: 'Rotating :free models', keys_url: 'https://openrouter.ai/keys',
      docs_url: 'https://openrouter.ai/docs', free_limits: { requests_per_day: 50 } },
    { slug: 'bad', name: 'Bad', keys_url: 'http://insecure.example/key', docs_url: 'javascript:alert(1)' },
    { slug: 'creds', name: 'Creds', keys_url: 'https://u:p@keys.example/', docs_url: 'https://keys.example/' },
    { slug: '../nope', name: 'Nope', keys_url: 'https://nope.example/' },
    { slug: 'big', name: '<b>Bold</b>', keys_url: 'https://big.example/' },
  ],
};

const flc = [
  {
    name: 'Agens AI', website: 'https://platform.agnes-ai.com/',
    groups: [{ ratelimits: { rpm: 20, rpd: 200 }, models: { 'agens-2.0-flash': {}, 'agens-2.5-flash': {} } }],
  },
  { name: 'NoSite', groups: [{ models: {} }] },
  { name: 'Plain', website: 'https://plain.ai/', groups: { models: { m1: {}, m2: {}, m3: {} } } },
];

test('hub entries keep factual fields, drop insecure or credential links and unsafe slugs', () => {
  const entries = parseAggregator({ kind: 'providers', repo: 'o/r', file: 'data/providers.json' }, hub);
  assert.deepEqual(entries.map(entry => entry.id), ['hub-groq', 'hub-openrouter']);
  const [groq] = entries;
  assert.equal(groq.catalog.vendor, 'Groq');
  assert.equal(groq.catalog.cycle, 'day');
  assert.equal(groq.catalog.verifiedAt, '2026-11-27');
  assert.match(groq.catalog.description, /30 次\/分 · 1000 次\/天/);
  assert.deepEqual(groq.catalog.models, ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b']);
  assert.equal(groq.claimUrl, 'https://console.groq.com/keys');
  assert.equal(groq.verificationStatus, 'unverified');
  assert.match(groq.evidenceUrls[1], /raw\.githubusercontent\.com\/o\/r\/main\/data\/providers\.json/);
  assert.doesNotMatch(JSON.stringify(entries), /insecure|javascript|u:p@|nope\.example|<b>/);
});

test('plain-list source reads website, limits and model keys, tolerating array and object groups', () => {
  const entries = parseAggregator({ kind: 'providers-list', repo: 'f/c', file: 'flc.json' }, flc);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].claimUrl, 'https://platform.agnes-ai.com/');
  assert.equal(entries[0].catalog.description, '免费额度 20 RPM · 200 RPD');
  assert.deepEqual(entries[0].catalog.models, ['agens-2.0-flash', 'agens-2.5-flash']);
  assert.deepEqual(entries[1].catalog.models, ['m1', 'm2', 'm3']);
});

test('merge deduplicates by destination host and respects the overall cap', () => {
  const existing = [
    { id: 'openrouter-free', claimUrl: 'https://openrouter.ai/models?q=free' },
    { id: 'cf', officialUrl: 'https://developers.cloudflare.com/workers-ai/platform/pricing/' },
  ];
  const results = [
    { status: 'ok', observedAt: '2026-12-14T00:00:00.000Z', entries: [
      { id: 'hub-openrouter', claimUrl: 'https://openrouter.ai/keys', catalog: { vendor: 'OpenRouter' } },
      { id: 'hub-groq', claimUrl: 'https://console.groq.com/keys', catalog: { vendor: 'Groq' } },
      { id: 'hub-groq2', claimUrl: 'https://console.groq.com/other', catalog: { vendor: 'Groq dup' } },
    ] },
  ];
  const merged = mergeAggregatorEntries(existing, results);
  assert.deepEqual(merged.map(item => item.id), ['openrouter-free', 'cf', 'hub-groq']);
  assert.equal(merged[2].observedAt, '2026-12-14T00:00:00.000Z');
  const capped = mergeAggregatorEntries([], results, { limit: 1 });
  assert.equal(capped.length, 1);
});

test('one broken source stays unavailable and never blocks or verifies others', async () => {
  const results = await readAggregators({
    fetch: async url => url.includes('pacocartones') ? Response.json(hub) : new Response('', { status: 503 }),
    now: () => Date.parse('2026-12-14T00:00:00Z'),
  });
  assert.deepEqual(results.map(result => result.status), ['ok', 'unavailable']);
  assert.equal(results[0].entries.length, 2);
  assert.deepEqual(results[1].entries, []);
  assert.equal(results[1].observedAt, '2026-12-14T00:00:00.000Z');
});

test('raw and page links are fixed to the curated repositories', () => {
  assert.equal(rawUrlOf({ repo: 'a/b', file: 'x/y.json' }), 'https://raw.githubusercontent.com/a/b/main/x/y.json');
  assert.equal(claimUrl('https://example.com/keys'), 'https://example.com/keys');
  assert.equal(claimUrl('https://example.com:8443/keys'), null);
});