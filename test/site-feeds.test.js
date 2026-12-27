import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAifactbase, parseIsaifree, parseTokenFbi, readSiteFeeds } from '../src/site-feeds.js';

test('parseTokenFbi maps items and drops entries without a safe claim link', () => {
  const entries = parseTokenFbi({ last_updated: '2026-12-27', items: [
    { name: 'QwenWork', vendor: '阿里', free_type: '免费层', quota: '新户赠 300 积分，每日签到补 100', note: '客户端限免', validity: '2027-01-31', entry_url: 'https://qwenwork.cn/?utm_source=x&ref=abc', intel_url: 'https://mp.weixin.qq.com/s/a' },
    { name: 'Bad', entry_url: 'javascript:alert(1)' },
    { name: '', entry_url: 'https://x.dev/' },
  ] });
  assert.equal(entries.length, 1);
  const e = entries[0];
  assert.equal(e.id, 'tfbi-0');
  assert.equal(e.catalog.vendor, 'QwenWork');
  assert.match(e.catalog.description, /新户赠 300 积分/);
  assert.match(e.catalog.description, /有效期至 2027-01-31/);
  assert.match(e.catalog.description, /客户端限免/);
  assert.equal(e.claimUrl, 'https://qwenwork.cn/');
  assert.equal(e.catalog.cycle, 'limited');
  assert.equal(e.catalog.verifiedAt, '2026-12-27');
  assert.equal(e.verificationStatus, 'unverified');
  assert.ok(e.evidenceUrls.includes('https://token-fbi.com/'));
  assert.ok(e.evidenceUrls.includes('https://mp.weixin.qq.com/s/a'));
});

test('parseAifactbase joins quota records and keeps the official claim url', () => {
  const entries = parseAifactbase({
    generated_at: '2026-12-27T08:02:12Z',
    offers: [
      { id: 'o1', slug: 'offer-a', offer_type: 'LIMITED_PROMO', title_i18n: { zh_hans: '新用户 ¥10 赠额' }, status: 'REVIEW_REQUIRED', current_quota_record_id: 'q1', claim_url_official: 'https://66api.ai', claim_url_affiliate: 'https://aff.example/x', last_verified_at: '2026-12-02', updated_at: '2026-12-27', ends_at: null },
      { id: 'o2', slug: 'offer-b', title_i18n: { zh_hans: '没有链接的' }, claim_url_official: 'http://127.0.0.1/x' },
    ],
    quota_records: [{ id: 'q1', amount: 10, unit: 'CNY_CREDIT', validity: { reset_rule_note: '赠额有效期未公布' } }],
  });
  assert.equal(entries.length, 1);
  const e = entries[0];
  assert.equal(e.id, 'afb-offer-a');
  assert.equal(e.claimUrl, 'https://66api.ai/');
  assert.match(e.catalog.description, /10 CNY 额度/);
  assert.match(e.catalog.description, /待复核/);
  assert.equal(e.catalog.cycle, 'limited');
  assert.equal(e.catalog.verifiedAt, '2026-12-02');
  assert.ok(e.evidenceUrls.includes('https://aifactbase.com/free-credits/'));
});

test('parseIsaifree keeps only verdict=yes entries with a source url', () => {
  const entries = parseIsaifree({ data: { as_of: '2026-12-28T00:14:29+08:00', list: [
    { slug: 'kimi', display_name: 'Kimi · 开放平台', entries: [
      { verdict: 'yes', verified_at: '2026-12-27T17:45:00+08:00', headline: { plan_name: 'Free', pool_name: 'Agent 任务并行', quantity: '1', unit: '个任务', window_type: 'daily' }, source: { url: 'https://www.kimi.com/membership/pricing' } },
      { verdict: 'no', source: { url: 'https://www.kimi.com/' } },
    ] },
    { slug: 'no-free', display_name: 'NoFree', entries: [{ verdict: 'no' }] },
  ] } });
  assert.equal(entries.length, 1);
  const e = entries[0];
  assert.equal(e.id, 'isf-kimi-0');
  assert.equal(e.catalog.vendor, 'Kimi · 开放平台');
  assert.match(e.catalog.description, /Free · Agent 任务并行：1 个任务/);
  assert.equal(e.catalog.cycle, 'day');
  assert.equal(e.catalog.verifiedAt, '2026-12-27');
  assert.equal(e.claimUrl, 'https://www.kimi.com/membership/pricing');
});

test('readSiteFeeds degrades per source without throwing', async () => {
  const fetch = async (url) => {
    if (url.includes('token-fbi.com')) return new Response(JSON.stringify({ last_updated: '2026-12-27', items: [{ name: 'A', entry_url: 'https://a.dev/' }] }), { status: 200 });
    return new Response('nope', { status: 503 });
  };
  const results = await readSiteFeeds({ fetch, now: () => Date.parse('2026-12-28T00:00:00Z') });
  const byId = Object.fromEntries(results.map(r => [r.source.id, r]));
  assert.equal(byId['token-fbi'].status, 'ok');
  assert.equal(byId['token-fbi'].entries.length, 1);
  assert.equal(byId['aifactbase'].status, 'unavailable');
  assert.equal(byId['isaifree'].entries.length, 0);
});
