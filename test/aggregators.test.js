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
  assert.deepEqual(results.map(result => result.status), ['ok', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'ok', 'unavailable']);
  assert.equal(results[0].entries.length, 2);
  assert.deepEqual(results[1].entries, []);
  assert.equal(results[1].observedAt, '2026-12-14T00:00:00.000Z');
});

test('markdown section source reads heading link, free-tier prose and model table', () => {
  const md = [
    '## Provider APIs',
    '### [Cohere](https://go.manifest.build/cohere) 🇨🇦',
    '',
    'Free "Trial" API key, no credit card. 1,000 API calls/month. Non-commercial use only.',
    '',
    'Base URL: `https://api.cohere.com/v2`',
    '',
    '| Model Name | Context |',
    '| --- | --- |',
    '| `command-a` | 128K |',
    '| `command-r` | 128K |',
    '',
    '### [Groq](https://go.manifest.build/groq)',
    '',
    'Permanent free tier. 30 RPM, 1,000 requests per day.',
    '',
  ].join('\n');
  const entries = parseAggregator({ kind: 'mnfst', repo: 'm/a', file: 'README.md' }, md);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].catalog.vendor, 'Cohere');
  assert.match(entries[0].catalog.description, /1,000 API calls\/month/);
  assert.deepEqual(entries[0].catalog.models, ['command-a', 'command-r']);
  assert.equal(entries[0].claimUrl, 'https://go.manifest.build/cohere');
  assert.equal(entries[1].catalog.cycle, 'day');
});

test('provider table source maps sign-up column to the claim link and keeps limits', () => {
  const md = [
    '| Provider | Type | What\'s free | Limits | Sign-up |',
    '|---|---|---|---|---|',
    '| [Cloudflare Workers AI](../providers/cf.md) | Free tier | 16 free models, no card | 10,000 neurons/day | ✉️ |',
    '| [BlockRun](../providers/br.md) 🆕 | Free tier | 9 open models | No published cap | [Get key](https://blockrun.ai/free) |',
    '| [Bad](../providers/bad.md) | Free tier | x | y | [Get key](http://insecure.example/) |',
  ].join('\n');
  const entries = parseAggregator({ kind: 'rit-table', repo: 'r/a', file: 'providers/README.md' }, md);
  assert.equal(entries.length, 3, 'rows without an http(s) sign-up link stay listed without a claim button');
  assert.equal(entries[0].claimUrl, undefined);
  assert.equal(entries[0].catalog.vendor, 'Cloudflare Workers AI');
  assert.match(entries[0].catalog.description, /10,000 neurons\/day/);
  assert.equal(entries[1].claimUrl, 'https://blockrun.ai/free');
  assert.equal(entries[1].catalog.vendor, 'BlockRun');
});

test('freshness decays: fresh under 30 days, aging to 90, stale after', async () => {
  const { applyFreshness } = await import('../src/radar.js');
  const now = Date.parse('2026-12-14T00:00:00Z');
  const day = 86_400_000;
  const items = [
    { id: 'a', catalog: { verifiedAt: '2026-12-01' } },
    { id: 'b', catalog: { verifiedAt: '2026-11-01' } },
    { id: 'c', catalog: { verifiedAt: '2026-08-01' } },
    { id: 'd' },
  ];
  const [a, b, c, d] = applyFreshness(items, now);
  assert.equal(a.catalog.freshness, 'fresh');
  assert.equal(b.catalog.freshness, 'aging');
  assert.equal(c.catalog.freshness, 'stale');
  assert.equal(c.catalog.stale, true);
  assert.equal(d.catalog, undefined);
  void day;
});

test('raw and page links are fixed to the curated repositories', () => {
  assert.equal(rawUrlOf({ repo: 'a/b', file: 'x/y.json' }), 'https://raw.githubusercontent.com/a/b/main/x/y.json');
  assert.equal(claimUrl('https://example.com/keys'), 'https://example.com/keys');
  assert.equal(claimUrl('https://example.com:8443/keys'), null);
});
test('signup effort tiers are read from dataset fields to rank value for effort', () => {
  const hubData = { providers: [
    { slug: 'a', name: 'A', keys_url: 'https://a.example.dev/keys', card_required: true },
    { slug: 'b', name: 'B', keys_url: 'https://b.example.dev/keys', card_required: false, phone_required: true },
    { slug: 'c', name: 'C', keys_url: 'https://c.example.dev/keys', card_required: false },
    { slug: 'd', name: 'D', keys_url: 'https://d.example.dev/keys' },
  ] };
  const hubEntries = parseAggregator({ kind: 'providers', repo: 'o/r', file: 'data/providers.json' }, hubData);
  assert.deepEqual(hubEntries.map(e => e.catalog.ease), ['card', 'phone', 'email', undefined]);

  const md = [
    '| Provider | Type | What\'s free | Limits | Sign-up |',
    '|---|---|---|---|---|',
    '| [One](../providers/one.md) | Free | x | y | 🔓 No account |',
    '| [Two](../providers/two.md) | Free | x | y | 📱 Phone |',
    '| [Three](../providers/three.md) | Free | x | y | 💳 Card |',
    '| [Four](../providers/four.md) | Free | x | y | ✉️ Email |',
  ].join('\n');
  const rit = parseAggregator({ kind: 'rit-table', repo: 'r/a', file: 'providers/README.md' }, md);
  assert.deepEqual(rit.map(e => e.catalog.ease), ['easy', 'phone', 'card', 'email']);
});

test('domestic relay directory parses HTML table rows and strips affiliate parameters', () => {
  const md = [
    '## 一、公益中转站',
    '<table><tbody>',
    '<tr><td>COCO API</td><td><a href="https://api.cocoapi.top/sign-up?aff=6Th2">注册链接</a></td><td>注册送 ¥0.5，每日签到获取免费额度</td><td>337 个模型</td><td>注册无限制</td></tr>',
    '<tr><td>Any Router</td><td><a href="https://anyrouter.top/register?aff=pG9m">注册链接</a></td><td>完全免费，新用户注册赠 $100</td><td>18个模型</td><td>Linux Do信任等级需≥<strong>2</strong>方可注册</td></tr>',
    '<tr><td>无链接站</td><td>—</td><td>x</td><td>y</td><td>z</td></tr>',
    '</tbody></table>',
    '## 二、官方免费额度平台',
    '<tr><td>不应解析</td><td><a href="https://not.example.dev/">x</a></td><td>a</td><td>b</td><td>c</td></tr>',
  ].join('\n');
  const entries = parseAggregator({ kind: 'newapi', repo: 'kirito8/free-newapi', file: 'README.md' }, md);
  assert.equal(entries.length, 2, 'only the relay section with an https link survives');
  assert.equal(entries[0].catalog.vendor, 'COCO API');
  assert.equal(entries[0].claimUrl, 'https://api.cocoapi.top/sign-up', 'affiliate query is removed');
  assert.equal(entries[0].catalog.cycle, 'day');
  assert.match(entries[0].catalog.description, /注册送 ¥0.5/);
  assert.equal(entries[1].claimUrl, 'https://anyrouter.top/register');
  assert.match(entries[1].catalog.description, /信任等级/);
  assert.doesNotMatch(JSON.stringify(entries), /aff=/);
});

test('hugh section parser reads 网站 link and welfare line; lifejx reads console, kind and phone gate', () => {
  const md = [
    '## 二、站点详解', '### 1. 维云模型', '- **网站**：<https://vsllm.com/register?aff=Zn6v>',
    '- **特点**：无需绑卡。', '- **福利模式**：每日签到可领一天额度。', '### 2. 无链接', '- **特点**：x',
  ].join('\n');
  const hugh = parseAggregator({ kind: 'hugh', repo: 'H/f', file: 'README.md' }, md);
  assert.equal(hugh.length, 1);
  assert.equal(hugh[0].catalog.vendor, '维云模型');
  assert.equal(hugh[0].claimUrl, 'https://vsllm.com/register');
  assert.equal(hugh[0].catalog.cycle, 'day');
  assert.match(hugh[0].catalog.description, /每日签到/);

  const data = { providers: [
    { name: '平台甲', console: 'https://a.example.dev/keys', policy: { free_kind: '长期免费', verified_at: '2026-09-30', signup: { phone: 'required' } }, models: { m1: {}, m2: {} } },
    { name: '平台乙', console: 'https://b.example.dev/keys', policy: { free_kind: '一次性赠送', signup: { realname: 'required' } }, models: {} },
    { name: '无入口', policy: { free_kind: '长期免费' } },
  ] };
  const lj = parseAggregator({ kind: 'lifejx', repo: 'l/f', file: 'providers.json' }, data);
  assert.equal(lj.length, 2);
  assert.equal(lj[0].catalog.ease, 'phone');
  assert.equal(lj[0].catalog.cycle, 'other');
  assert.equal(lj[0].catalog.verifiedAt, '2026-09-30');
  assert.deepEqual(lj[0].catalog.models, ['m1', 'm2']);
  assert.equal(lj[1].catalog.cycle, 'new');
  assert.match(lj[1].catalog.description, /需实名/);
});

test('free-for-dev parser keeps only cloud sections and skips rows without a description', () => {
  const md = [
    '## Major Cloud Providers', '  * [Google Cloud](https://cloud.google.com)', '    * [Cloud Run](https://cloud.google.com/run) - 2 million requests',
    '## PaaS', '  * [ampt.dev](https://getampt.com/) - Serverless AWS host, free preview tier with 500 invocations hourly.',
    '  * [没有说明](https://nodesc.example.dev/)', '  * [无链接站点](—) - x',
    '## Misc', '  * [Not cloud](https://misc.example.dev/) - should not be included in cloud feed.',
  ].join('\n');
  const entries = parseAggregator({ kind: 'ffd', repo: 'r/f', file: 'README.md' }, md);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].catalog.vendor, 'ampt.dev');
  assert.equal(entries[0].claimUrl, 'https://getampt.com/');
  assert.match(entries[0].catalog.description, /500 invocations/);
  assert.ok(entries[0].evidenceUrls[1].includes('/main/README.md'));
});

test('gpu-compute dataset keeps official-page quotes only and drops the rest', () => {
  const data = { entries: [
    { slug: 'colab', name: 'Google Colab', url: 'https://research.google.com/colaboratory/faq.html',
      claims: { gpu_access: { state: 'stated', quotes: [{ text: 'Colab provides free of charge GPU access for notebooks.' }] } } },
    { slug: 'no-quote', name: 'NoQuote', url: 'https://no.example.dev/', claims: { gpu_access: { state: 'not_stated', quotes: [] } } },
    { slug: 'bad-url', name: 'Bad', url: 'http://insecure.example.dev/', claims: {} },
  ] };
  const entries = parseAggregator({ kind: 'gpu', repo: 'p/f', file: 'data/gpu-compute.json' }, data);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, 'gpu-colab');
  assert.equal(entries[0].catalog.vendor, 'Google Colab');
  assert.match(entries[0].catalog.description, /free of charge GPU access/);
  assert.equal(entries[0].claimUrl, 'https://research.google.com/colaboratory/faq.html');
});

test('domestic GPU platforms are listed only when the homepage still carries the brand', async () => {
  const { readDomesticGpu } = await import('../src/aggregators.js');
  const results = await readDomesticGpu({
    fetch: async url => url.includes('autodl')
      ? new Response('<title>AutoDL</title>')
      : new Response('<title>something else</title>'),
  });
  assert.deepEqual(results.map(r => r.status), ['ok', 'unavailable', 'unavailable', 'unavailable']);
  const entry = results[0].entries[0];
  assert.equal(entry.catalog.category, 'gpu');
  assert.equal(entry.verificationStatus, 'unverified', 'listing a homepage is not a welfare verification');
  assert.deepEqual(entry.evidenceUrls, ['https://www.autodl.com/market/list']);
});
