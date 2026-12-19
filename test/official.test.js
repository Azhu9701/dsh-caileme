import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { readOfficial } from '../src/official.js';
import { createTranslator } from '../src/translate.js';

const google = {
  id: 'g', vendor: 'Google AI Studio', url: 'https://aistudio.google.com/docs/pricing',
  claim: 'https://aistudio.google.com/', pattern: /Start building free of charge with generous limits/i, cycle: 'other',
};
const chinese = {
  id: 'c', vendor: '阿里云百炼', url: 'https://help.aliyun.com/zh/model-studio/new-free-quota',
  claim: 'https://bailian.console.aliyun.com/', pattern: /免费额度/, cycle: 'new',
};

test('english official page is translated before it reaches the panel', async () => {
  const html = '<html><body><h2>Pricing</h2><p>Start building free of charge with generous limits, then scale up with prepaid pricing.</p></body></html>';
  let calls = 0;
  const results = await readOfficial({
    sources: [google],
    fetch: async () => new Response(html),
    now: () => Date.parse('2026-12-15T00:00:00Z'),
    translate: async text => { calls += 1; assert.match(text, /Start building free of charge/i); return '免费额度：起步阶段可免费用，超出后按预付费扩展。'; },
  });
  assert.equal(results[0].status, 'ok');
  const [entry] = results[0].entries;
  assert.equal(entry.verificationStatus, 'verified');
  assert.equal(entry.translated, true);
  assert.equal(entry.catalog.description, '免费额度：起步阶段可免费用，超出后按预付费扩展。');
  assert.equal(entry.claimUrl, 'https://aistudio.google.com/');
  assert.equal(calls, 1);
});

test('chinese pages skip translation, changed or unreachable pages never verify', async () => {
  const zh = await readOfficial({ sources: [chinese], fetch: async () => new Response('<p>当您首次开通时，平台会自动为您发放各模型的新人专属免费额度。</p>'),
    translate: async () => { throw new Error('must not translate Chinese'); } });
  assert.equal(zh[0].status, 'ok');
  assert.match(zh[0].entries[0].catalog.description, /免费额度/);
  assert.equal(zh[0].entries[0].translated, undefined);

  const changed = await readOfficial({ sources: [google], fetch: async () => new Response('<p>pricing moved</p>') });
  assert.equal(changed[0].status, 'rules_changed');
  assert.deepEqual(changed[0].entries, []);

  const down = await readOfficial({ sources: [google], fetch: async () => { throw new Error('offline'); } });
  assert.equal(down[0].status, 'unavailable');
});

test('translator reuses DSH service, caches by source text and degrades to English', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-tr-'));
  try {
    const cacheFile = join(dir, 'translations.json');
    let calls = 0;
    const ctx = () => ({
      get: name => name === 'translator' ? {
        async resolve({ text }) { return { text }; },
        async translate(spec) { calls += 1; return `中文:${spec.text}`; },
      } : undefined,
    });
    const first = createTranslator({ ctx: ctx(), cacheFile });
    assert.equal(await first('Free tier available'), '中文:Free tier available');
    assert.equal(await first('Free tier available'), '中文:Free tier available');
    assert.equal(calls, 1, 'second call hits the in-memory cache');
    await new Promise(resolve => setTimeout(resolve, 30));
    const second = createTranslator({ ctx: ctx(), cacheFile });
    assert.equal(await second('Free tier available'), '中文:Free tier available');
    assert.equal(calls, 1, 'a new instance reads the persisted cache');
    const saved = JSON.parse(await readFile(cacheFile, 'utf8'));
    assert.equal(Object.keys(saved.entries).length, 1);

    const noService = createTranslator({ ctx: { get: () => undefined }, cacheFile: join(dir, 'b.json') });
    assert.equal(await noService('anything'), null, 'missing translator degrades to the original text');
    const broken = createTranslator({ ctx: { get: () => ({ resolve: async () => ({}), translate: async () => { throw new Error('x'); } }) }, cacheFile: join(dir, 'c.json') });
    assert.equal(await broken('anything'), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test('official cloud free-trial pages are registered with distinct ids and vendors', async () => {
  const { officialSources } = await import('../src/official.js');
  const ids = officialSources.map(source => source.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['aliyun-free-trial', 'tencent-cloud-free', 'huaweicloud-free', 'aws-free-tier', 'oracle-always-free']) {
    assert.ok(ids.includes(id), id);
  }
  assert.ok(officialSources.every(source => /^https:\/\//.test(source.url) && /^https:\/\//.test(source.claim)));
});
