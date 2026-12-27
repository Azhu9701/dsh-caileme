import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAifactbase, parseAihiveHtml, parseAihotHtml, parseAitujianHtml, parseHvoyCatalog, parseIsaifree, parseLinuxDoRss, parseTokenFbi, parseTokenMostRss, readSiteFeeds } from '../src/site-feeds.js';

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

function rss(items) {
  return '<?xml version="1.0"?><rss><channel>' + items.map(it => `<item><title>${it.title}</title><link>${it.link}</link><description>${it.desc}</description><pubDate>${it.date ?? 'Sun, 27 Dec 2026 16:17:26 +0000'}</pubDate></item>`).join('') + '</channel></rss>';
}

test('parseTokenMostRss maps vendor from title prefix and uses item link as claim url', () => {
  const xml = rss([
    { title: 'MOSS API：MOSS API 快速开始：OpenAI 兼容接口', link: 'https://platform.moss.cn/docs/quickstart', desc: '情报 · 规则：Base URL https://api.mosi.cn/v1 限时 6 折' },
    { title: '坏链接的条目', link: 'javascript:alert(1)', desc: 'x' },
  ]);
  const entries = parseTokenMostRss(xml);
  assert.equal(entries.length, 1);
  const e = entries[0];
  assert.equal(e.id, 'tmost-0');
  assert.equal(e.catalog.vendor, 'MOSS API');
  assert.ok(e.catalog.description.includes('限时 6 折'));
  assert.doesNotMatch(e.catalog.description, /https?:\/\//, 'urls are stripped from the display summary');
  assert.equal(e.claimUrl, 'https://platform.moss.cn/docs/quickstart');
  assert.equal(e.catalog.verifiedAt, '2026-12-28', 'RFC822 16:17Z is already the next day in Beijing');
  assert.equal(e.verificationStatus, 'unverified');
  assert.ok(e.evidenceUrls.includes('https://tokenmost.com/rss.xml'));
});

test('parseLinuxDoRss picks the first external href and skips image assets', () => {
  const xml = rss([
    { title: 'EPIC喜+1 | 免费领取《纪念碑谷3》', link: 'https://linux.do/t/topic/3440132', desc: '<p><img src="https://cdn3.ldstatic.com/a/b.jpg"><a href="https://store.epicgames.com/p/monument-valley-3">领取链接</a></p>' },
    { title: '纯站内讨论帖', link: 'https://linux.do/t/topic/1', desc: '<p>没有外部链接</p>' },
    { title: '坏帖子', link: 'http://linux.do/t/topic/2', desc: '<a href="https://x.dev/">x</a>' },
  ]);
  const entries = parseLinuxDoRss(xml);
  assert.equal(entries.length, 1);
  const e = entries[0];
  assert.equal(e.id, 'ldo-0');
  assert.equal(e.catalog.vendor, 'EPIC喜+1');
  assert.equal(e.claimUrl, 'https://store.epicgames.com/p/monument-valley-3');
  assert.ok(e.evidenceUrls.includes('https://linux.do/t/topic/3440132'));
  assert.equal(e.catalog.verifiedAt, '2026-12-28');
});

test('readSiteFeeds includes tokenmost and linuxdo sources and degrades individually', async () => {
  const fetch = async (url) => {
    if (url.includes('tokenmost.com')) return new Response('<rss><channel></channel></rss>', { status: 200 });
    if (url.includes('linux.do')) return new Response('down', { status: 429 });
    return new Response('{}', { status: 200 });
  };
  const results = await readSiteFeeds({ fetch });
  const byId = Object.fromEntries(results.map(r => [r.source.id, r]));
  assert.equal(byId['tokenmost'].status, 'ok');
  assert.equal(byId['tokenmost'].entries.length, 0);
  assert.equal(byId['linuxdo'].status, 'unavailable');
  assert.deepEqual(Object.keys(byId).sort(), ['aifactbase', 'aihive', 'aihot', 'aitujian', 'hvoy', 'isaifree', 'linuxdo', 'token-fbi', 'tokenmost']);
});

test('parseAihotHtml reads grouped rows, verified date and claim link, skipping closed sections', () => {
  const row = (id, title, href, meta, value) => `<li id="deal-${id}" class="ft-row"><div class="ft-rb"><button type="button" class="ft-btn"><span class="ft-hd"><span class="ft-ttl">${title}</span></span><span class="ft-sub"><span class="ft-meta">${meta}</span><svg></svg></span></button><div class="ft-act"><span title="${value}" class="mono ft-val ft-val-on">≈¥2.5</span><div class="ft-cta"><a href="${href}" target="_blank" class="ft-go press">去领</a></div></div></div></li>`;
  const html = `<section><h2>我的卡册</h2></section>`
    + `<section><h2>每天都能领</h2><ul>${row('trae-daily', 'TRAE 每天签到领 50 积分', 'https://docs.trae.cn/ide_plans-and-billing', '<span>所有模型</span> · <span>12月27日核实</span>', '每天 · 50 积分')}</ul></section>`
    + `<section><h2>每月都能领</h2><ul>${row('m1', '某模型每月领 100 积分', 'https://x.dev/monthly', '每月 · 12月26日核实', '每月 · 100 积分')}</ul></section>`
    + `<section><h2>其他福利</h2><ul>${row('o1', '某个一次性福利', 'https://y.dev/once', '12月25日核实', '一次性')}${'<li id="deal-bad" class="ft-row"><span class="ft-ttl">没链接</span></li>'}</ul></section>`
    + `<section><h2>已截止或撤下</h2><ul>${row('dead', '已经结束', 'https://z.dev/dead', '12月1日核实', 'x')}</ul></section>`;
  const entries = parseAihotHtml(html);
  assert.equal(entries.length, 3);
  const [day, month, other] = entries;
  assert.equal(day.id, 'aihot-trae-daily');
  assert.equal(day.catalog.vendor, 'TRAE 每天签到领 50 积分');
  assert.equal(day.catalog.cycle, 'day');
  assert.equal(day.catalog.verifiedAt, '2026-12-27');
  assert.match(day.catalog.description, /12月27日核实/);
  assert.match(day.catalog.description, /50 积分/);
  assert.equal(day.claimUrl, 'https://docs.trae.cn/ide_plans-and-billing');
  assert.deepEqual(day.evidenceUrls, ['https://aihot.news/free-tokens']);
  assert.equal(month.catalog.cycle, 'month');
  assert.equal(month.catalog.verifiedAt, '2026-12-26');
  assert.equal(other.catalog.cycle, 'other');
  assert.equal(entries.some(e => /已经结束/.test(e.catalog.vendor)), false);
});

test('parseAitujianHtml reads the 6-column table, skips rows without https link, maps cycle', () => {
  const tr = (cells) => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
  const html = `<table><tr><th>服务商</th><th>类型</th><th>免费额度</th><th>说明</th><th>有效期</th><th>入口</th></tr>`
    + tr(['<b>腾讯混元</b>', 'api', '腾讯混元新人免费体验包（截至 2026-12-31）', '新用户可领', '新用户有效', '<a href="https://cloud.tencent.com/product/hunyuan" rel="nofollow">前往</a>'])
    + tr(['<b>某平台</b>', 'api', '每天签到领 100 积分', '每日可领', '长期', '<a href="https://x.dev/daily">前往</a>'])
    + tr(['<b>坏行</b>', 'api', '无链接', 'x', '长期', '没有链接'])
    + '</table>';
  const entries = parseAitujianHtml(html);
  assert.equal(entries.length, 2);
  const [a, b] = entries;
  assert.equal(a.id, 'atj-0');
  assert.equal(a.catalog.vendor, '腾讯混元');
  assert.equal(a.catalog.cycle, 'limited');
  assert.match(a.catalog.description, /腾讯混元新人免费体验包/);
  assert.match(a.catalog.description, /新用户可领/);
  assert.equal(a.claimUrl, 'https://cloud.tencent.com/product/hunyuan');
  assert.equal(a.catalog.verifiedAt, undefined);
  assert.deepEqual(a.evidenceUrls, ['https://aitujian.cn/free-ai-api.html']);
  assert.equal(b.catalog.cycle, 'day');
});

test('parseAihiveHtml reads embedded data JSON, keeps active/longterm, maps end date and cycle', () => {
  const deal = (o) => ({ title: 't', productName: 'V', summary: 's', benefit: 'b', dealType: '常驻免费套餐', claimUrl: 'https://x.dev/a', productUrl: 'https://x.dev/', verifiedAt: '2026-11-11', slug: 'a', flag: 'none', status: { key: 'longterm' }, end: { date: '' }, ...o });
  const data = { now: 1, deals: [
    deal({ slug: 'active1', productName: 'AI21 Labs', title: 'AI21 试用', dealType: '试用', benefit: '10 美元 API 试用额度，7 天有效', claimUrl: 'https://www.ai21.com/pricing', productUrl: 'https://www.ai21.com/', status: { key: 'active' }, end: { date: '2027-01-05' } }),
    deal({ slug: 'lt1', productName: '豆包', title: '豆包每天签到领 200 额度', benefit: '每天签到领 200 额度，免绑卡', claimUrl: 'https://www.doubao.com/', productUrl: 'https://www.doubao.com/' }),
    deal({ slug: 'ended1', status: { key: 'ended' } }),
    deal({ slug: 'invalid1', flag: 'invalid' }),
    deal({ slug: 'nourl', claimUrl: 'javascript:alert(1)', productUrl: '' }),
  ] };
  const html = `<html><script type="application/json" id="data">${JSON.stringify(data)}</script></html>`;
  const entries = parseAihiveHtml(html);
  assert.equal(entries.length, 2);
  const [a, b] = entries;
  assert.equal(a.id, 'aihive-active1');
  assert.equal(a.catalog.vendor, 'AI21 Labs');
  assert.equal(a.catalog.cycle, 'limited');
  assert.equal(a.catalog.endsOn, '2027-01-05');
  assert.equal(a.catalog.verifiedAt, '2026-11-11');
  assert.equal(a.claimUrl, 'https://www.ai21.com/pricing');
  assert.equal(b.id, 'aihive-lt1');
  assert.equal(b.catalog.cycle, 'day');
  assert.equal(parseAihiveHtml('<html>no data</html>').length, 0);
});

test('parseHvoyCatalog maps catalog items, strips bold, picks first https link, maps daily cycle', () => {
  const json = { total: 2, items: [
    { categorySlug: 'daily', name: '豆包电脑版每天签到领 200 额度', quota: '**200 额度**（每天 · 不折钱）\n在豆包电脑版签到', scope: '按套餐', conditions: '限产品内使用\n有效期：30 天', collectedOn: '2026-11-14', links: [{ label: '去领', url: 'https://lf3-cdn-tos.draftstatic.com/rules.html' }] },
    { categorySlug: 'other', name: '没有链接', quota: '100 积分', collectedOn: '2026-11-01', links: [{ label: '坏', url: 'javascript:alert(1)' }] },
  ] };
  const entries = parseHvoyCatalog(json);
  assert.equal(entries.length, 1);
  const e = entries[0];
  assert.equal(e.id, 'hvoy-0');
  assert.equal(e.catalog.vendor, '豆包电脑版每天签到领 200 额度');
  assert.equal(e.catalog.cycle, 'day');
  assert.equal(e.catalog.verifiedAt, '2026-11-14');
  assert.match(e.catalog.description, /200 额度/);
  assert.doesNotMatch(e.catalog.description, /\*\*|https?:\/\//);
  assert.equal(e.claimUrl, 'https://lf3-cdn-tos.draftstatic.com/rules.html');
  assert.ok(e.evidenceUrls.includes('https://www.hvoyai.com/free-ai-credits/'));
});
