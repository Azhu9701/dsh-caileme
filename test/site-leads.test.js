import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSiteLeads, parseAifreeRss, parseAiyangmaozhanHtml, parseHaoItisJson, parseRssLeads, parseXianbaoku, parseYangmaoRadar } from '../src/site-leads.js';

test('parseXianbaoku maps API items and drops unsafe urls / empty titles', () => {
  const items = parseXianbaoku({ code: 0, data: { items: [
    { id: 7871209, title: '兄弟们 可以薅硅基流动的羊毛啊 免费16块钱的token', content: '正文', url: 'https://new.xianbao.fun/kuan/7871209.html', category: { name: '酷安' }, published_text: '2026-12-25 01:26' },
    { id: 1, title: 'http 链接', url: 'http://new.xianbao.fun/x.html' },
    { id: 2, title: '', url: 'https://new.xianbao.fun/y.html' },
  ] } });
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'xb-7871209');
  assert.equal(items[0].sourceName, '线报酷');
  assert.equal(items[0].postedAt, '2026-12-25');
  assert.equal(items[0].category, '酷安');
  assert.equal(items[0].url, 'https://new.xianbao.fun/kuan/7871209.html');
  assert.equal(parseXianbaoku({}).length, 0);
});

test('parseAifreeRss maps items, strips html and requires https link', () => {
  const xml = '<rss><channel><item><title>Perch AI free DeepSeek</title><link>https://aifree.dev/news/perch-ai</link><description><![CDATA[<p>Free until <b>Dec 21</b></p>]]></description><pubDate>Sun, 27 Dec 2026 08:00:00 +0000</pubDate><guid>perch-ai</guid></item><item><title>bad</title><link>http://aifree.dev/x</link><description>x</description></item></channel></rss>';
  const items = parseAifreeRss(xml);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'af-perch-ai');
  assert.equal(items[0].sourceName, 'aifree.dev');
  assert.equal(items[0].title, 'Perch AI free DeepSeek');
  assert.equal(items[0].summary, 'Free until Dec 21');
  assert.equal(items[0].postedAt, '2026-12-27');
});

test('createSiteLeads merges, dedupes by url, sorts by date, degrades and caches per ttl', async () => {
  let clock = Date.parse('2026-12-28T00:00:00Z');
  let failAifree = false;
  let calls = 0;
  const fetch = async (url) => {
    calls += 1;
    if (url.includes('xianbao')) return new Response(JSON.stringify({ data: { items: [
      { id: 1, title: '旧线索', url: 'https://new.xianbao.fun/kuan/1.html', published_text: '2026-12-20 01:00', category: { name: '酷安' } },
      { id: 2, title: '重复线索', url: 'https://new.xianbao.fun/ka/2.html', published_text: '2026-12-22 01:00' },
    ] } }), { status: 200 });
    if (url.includes('hao.itis.chat')) return Response.json({ deals: [] });
    if (url.includes('cloudcredits.io')) return new Response('<html></html>', { status: 200 });
    if (url.includes('aiyangmaozhan.com')) return new Response('<html></html>', { status: 200 });
    if (failAifree) return new Response('down', { status: 500 });
    return new Response('<rss><channel><item><title>新线索</title><link>https://aifree.dev/news/x</link><description>d</description><pubDate>Sun, 27 Dec 2026 08:00:00 +0000</pubDate><guid>x</guid></item></channel></rss>', { status: 200 });
  };
  const leads = createSiteLeads({ fetch, now: () => clock, ttl: 60_000 });
  const first = await leads.read();
  assert.equal(first.sources.length, 11);
  assert.ok(first.sources.every(s => s.status === 'ok'));
  assert.equal(first.items[0].title, '重复线索');
  assert.ok(first.items.some(item => item.title === '新线索'));
  assert.ok(first.items.some(item => item.title === '旧线索'));
  assert.equal(first.items.at(-1).title, '新线索');
  const unique = new Set(first.items.map(i => i.url));
  assert.equal(unique.size, first.items.length);
  const before = calls;
  await leads.read();
  assert.equal(calls, before, 'cached within ttl');
  clock += 61_000;
  failAifree = true;
  const second = await leads.read();
  assert.ok(second.sources.some(s => s.status === 'unavailable'));
  assert.ok(second.sources.some(s => s.status === 'ok'));
  assert.ok(second.items.length >= 1);
  assert.equal(second.items[0].title, '重复线索');
});

test('parseYangmaoRadar keeps only c=ai items, sorted newest first, from window.RADAR JS', () => {
  const data = { generated: 1, items: [
    { id: 'b2', t: 'GPT 免费额度', u: 'https://linux.do/t/topic/2', c: 'ai', k: 'ai-sub', ts: 1798380000, d: '额度说明' },
    { id: 'a1', t: '购物好单', u: 'https://new.xianbao.fun/haodan/1.html', c: 'shop', k: 'shop-ecom', ts: 1798390000 },
    { id: 'c3', t: 'AI 工具限免', u: 'https://www.v2ex.com/t/3', c: 'ai', k: 'ai-api', ts: 1798399999, d: '限免' },
    { id: 'bad', t: '坏链接', u: 'javascript:alert(1)', c: 'ai', k: 'ai-tool', ts: 1798399999 },
    { id: 'd4', t: '', u: 'https://www.v2ex.com/t/4', c: 'ai', ts: 1798399999 },
  ] };
  const items = parseYangmaoRadar('window.RADAR=' + JSON.stringify(data) + ';');
  assert.equal(items.length, 2);
  assert.equal(items[0].id, 'ymr-c3');
  assert.equal(items[0].title, 'AI 工具限免');
  assert.equal(items[0].sourceName, '羊毛雷达');
  assert.equal(items[0].category, 'AI · API');
  assert.equal(items[0].postedAt, '2026-12-28', 'unix seconds 1798399999 is the next day in Beijing');
  assert.equal(items[1].category, 'AI · 额度/订阅');
  assert.equal(parseYangmaoRadar('not js').length, 0);
});

test('createSiteLeads caps each source so a busy source cannot crowd the others', async () => {
  const mk = (n, ts) => JSON.stringify({ data: { items: Array.from({ length: n }, (_, i) => ({ id: i, title: `t${i}`, url: `https://new.xianbao.fun/kuan/${i}.html`, published_text: ts })) } });
  const fetch = async (url) => {
    if (url.includes('xianbao')) return new Response(mk(5, '2026-12-27 10:00'), { status: 200 });
    if (url.includes('aifree')) return new Response('<rss><channel><item><title>旧线报</title><link>https://aifree.dev/news/old</link><description>d</description><pubDate>Sun, 20 Dec 2026 08:00:00 +0000</pubDate><guid>old</guid></item></channel></rss>', { status: 200 });
    return new Response('down', { status: 500 });
  };
  const leads = await createSiteLeads({ fetch, perSource: 2 }).read();
  assert.equal(leads.items.length, 6, '5 unique xianbao urls spread over 3 sources × cap 2, plus 1 aifree');
  assert.equal(new Set(leads.items.map(i => i.url)).size, leads.items.length);
  assert.ok(leads.items.some(i => i.title === '旧线报'));
});

test('parseRssLeads maps site RSS items to leads with prefix ids and Beijing dates', () => {
  const xml = '<rss><channel><item><title>box by Simular 免费档 5,000 Credits</title><link>https://qwqqq.cn/tokens/simular-box</link><description><![CDATA[<p>免绑卡云端 Linux 桌面</p>]]></description><pubDate>Sun, 27 Dec 2026 02:54:47 +0000</pubDate><guid>simular-box</guid></item><item><title>无链接</title><description>x</description></item></channel></rss>';
  const items = parseRssLeads(xml, { source: 'qwqqq', sourceName: '气球 AI 导航', prefix: 'qw' });
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'qw-simular-box');
  assert.equal(items[0].sourceName, '气球 AI 导航');
  assert.equal(items[0].title, 'box by Simular 免费档 5,000 Credits');
  assert.equal(items[0].summary, '免绑卡云端 Linux 桌面');
  assert.equal(items[0].postedAt, '2026-12-27');
  assert.equal(items[0].url, 'https://qwqqq.cn/tokens/simular-box');
});

test('parseHaoItisJson keeps AI/freetoken/cloud, drops ended/expired and bad urls, sorts by discovered date', () => {
  const now = Date.parse('2026-12-28T00:00:00Z');
  const deals = [
    { id: 1, title: '国家超算互联网 SCNet 新用户领 1 亿 Tokens', benefit: '新用户免费领 1 亿 Tokens', category: 'freetoken', subcategory: 'AI额度', deadline: '2026-12-31T15:59:59.000Z', discoveredAt: '2026-11-09T14:14:34.158Z', eligibility: '新用户', sourceUrl: 'https://www.tgjai.cn/article/free-ai-quota-20261109.html', status: '进行中' },
    { id: 2, title: '旧活动', benefit: 'x', category: 'ai', deadline: '2026-12-01T00:00:00.000Z', discoveredAt: '2026-11-20T00:00:00Z', sourceUrl: 'https://x.dev/old', status: '进行中' },
    { id: 3, title: '已结束', benefit: 'x', category: 'ai', discoveredAt: '2026-12-20T00:00:00Z', sourceUrl: 'https://x.dev/ended', status: '已结束' },
    { id: 4, title: '购物好单', benefit: 'x', category: 'ecommerce', discoveredAt: '2026-12-26T00:00:00Z', sourceUrl: 'https://x.dev/shop', status: '进行中' },
    { id: 5, title: '云服务器白嫖', benefit: '免费 VPS', category: 'cloud', subcategory: '云服务器', deadline: '2027-01-01T00:00:00Z', discoveredAt: '2026-12-26T10:00:00Z', sourceUrl: 'https://y.dev/cloud', status: '名额紧张' },
  ];
  const items = parseHaoItisJson({ deals }, now);
  assert.equal(items.length, 2);
  assert.equal(items[0].id, 'haoi-5');
  assert.equal(items[0].sourceName, 'AI薅羊毛日报');
  assert.equal(items[0].category, '云服务器');
  assert.equal(items[1].id, 'haoi-1');
  assert.match(items[1].summary, /门槛：新用户/);
  assert.equal(items[1].postedAt, '2026-11-09');
  assert.equal(items[1].url, 'https://www.tgjai.cn/article/free-ai-quota-20261109.html');
});

test('parseAiyangmaozhanHtml reads homepage cards: title, vendor line, amount, status, 上架 date (Beijing)', () => {
  const card = (slug, d, n, s, amt, st) => `<a class="row" href="/offer/${slug}" data-id="${slug}"><div class="when"><div class="d">${d}</div><div class="t">20:02 上架</div></div><div class="offer-identity"><div class="what"><div class="n"><span>${n}</span></div><div class="s">${s}</div></div></div><div class="amt">${amt}</div><div class="st"><span class="dot"></span><span class="status-text">${st}</span></div></a>`;
  const html = '<main><section class="group"><h2>精选热点攻略</h2><div class="rows">'
    + card('openhands-100-credits', '12月23日', 'OpenHands：申请送 $100 AI 编程额度', 'OpenHands（micro1 收购后推出） · 开发者 · 在官方页提交申请', '$100', '可以领')
    + card('qiniu-1e8', '12月20日', '七牛云：每日领 1 亿 Token', '七牛云 · 开发者 · 实名', '1亿', '还剩 6 天')
    + '</div></section></main>';
  const now = Date.parse('2026-12-28T00:00:00+08:00');
  const items = parseAiyangmaozhanHtml(html, now);
  assert.equal(items.length, 2);
  const [a, b] = items;
  assert.equal(a.id, 'aymz-openhands-100-credits');
  assert.equal(a.sourceName, 'AI羊毛站');
  assert.equal(a.title, 'OpenHands：申请送 $100 AI 编程额度');
  assert.equal(a.url, 'https://aiyangmaozhan.com/offer/openhands-100-credits');
  assert.equal(a.postedAt, '2026-12-23');
  assert.equal(a.category, '可以领');
  assert.match(a.summary, /OpenHands（micro1 收购后推出）/);
  assert.match(a.summary, /额度：\$100/);
  assert.match(a.summary, /状态：可以领/);
  assert.equal(b.postedAt, '2026-12-20');
  const jan = parseAiyangmaozhanHtml(card('x', '1月5日', 'X 福利', 'x', '1', '可以领'), Date.parse('2026-12-28T00:00:00+08:00'));
  assert.equal(jan[0].postedAt, '2026-01-05');
  assert.equal(parseAiyangmaozhanHtml('<html></html>', now).length, 0);
});
