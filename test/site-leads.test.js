import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSiteLeads, parseAifreeRss, parseXianbaoku } from '../src/site-leads.js';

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
  assert.equal(first.sources.length, 4);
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
