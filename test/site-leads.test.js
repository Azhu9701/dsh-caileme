import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSiteLeads, parseAifreeRss, parseRssLeads, parseXianbaoku, parseYangmaoRadar } from '../src/site-leads.js';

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
    if (failAifree) return new Response('down', { status: 500 });
    return new Response('<rss><channel><item><title>新线索</title><link>https://aifree.dev/news/x</link><description>d</description><pubDate>Sun, 27 Dec 2026 08:00:00 +0000</pubDate><guid>x</guid></item></channel></rss>', { status: 200 });
  };
  const leads = createSiteLeads({ fetch, now: () => clock, ttl: 60_000 });
  const first = await leads.read();
  assert.equal(first.sources.length, 8);
  assert.ok(first.sources.every(s => s.status === 'ok'));
  assert.equal(first.items[0].title, '新线索');
  assert.equal(first.items.at(-1).title, '旧线索');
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
  assert.equal(leads.items.at(-1).title, '旧线报');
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
