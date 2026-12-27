import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { allXAccounts, normalizeXFeed, readXFeed, xSourcesSnapshot } from '../src/x-sources.js';

test('curated X sources: 5 core + 18 watch accounts with safe https links and unique handles', () => {
  const list = allXAccounts();
  assert.equal(list.length, 23);
  assert.equal(list.filter(item => item.group === 'core' && item.verified === true).length, 5);
  assert.equal(list.filter(item => item.group === 'watch' && item.verified === false).length, 18);
  assert.equal(new Set(list.map(item => item.handle.toLowerCase())).size, 23);
  for (const item of list) {
    assert.match(item.handle, /^[A-Za-z0-9_]{1,30}$/);
    assert.equal(item.url, `https://x.com/${item.handle}`);
    assert.ok(item.focus.length > 4);
  }
  assert.ok(list.some(item => item.handle === 'fanfankp'));
});

test('normalizeXFeed keeps only x.com/twitter.com status links, strips query and junk, caps at 60', () => {
  const items = Array.from({ length: 70 }, (_, i) => ({ handle: 'x', title: `t${i}`, summary: 's', url: `https://x.com/someone/status/${100000 + i}?s=20&t=abc`, postedAt: '2026-12-27T00:00:00Z' }));
  items.push({ url: 'https://evil.example/status/12345', title: 'bad' });
  items.push({ url: 'https://x.com/someone/status/123456789', title: '  <script>ok</script>  ', summary: 'x'.repeat(900), postedAt: 'not-a-date' });
  items.push({ url: 'javascript:alert(1)' });
  items.push(null);
  const feed = normalizeXFeed({ collectedAt: '2026-12-27T05:00:00+08:00', collector: 'grok-bot', items });
  assert.equal(feed.collectedAt, '2026-12-27T05:00:00+08:00');
  assert.equal(feed.collector, 'grok-bot');
  assert.equal(feed.items.length, 60);
  for (const item of feed.items) {
    assert.match(item.url, /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/\d+$/);
    assert.ok(!item.url.includes('?'));
    assert.ok((item.summary ?? '').length <= 400);
  }
  assert.equal(normalizeXFeed({ collectedAt: 'garbage', items: 'nope' }).collectedAt, null);
  assert.deepEqual(normalizeXFeed(null).items, []);
});

test('readXFeed and xSourcesSnapshot handle missing or present feed files', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-xfeed-'));
  try {
    const file = join(dir, 'x-feed.json');
    const empty = await readXFeed(file);
    assert.deepEqual(empty.items, []);
    await writeFile(file, JSON.stringify({ collectedAt: '2026-12-27T05:00:00+08:00', collector: 'grok-bot', items: [
      { url: 'https://x.com/fanfankp/status/2136718340261323146', title: '今日羊毛汇总', summary: 'AI 免费额度', postedAt: '2026-12-27' },
      { url: 'https://example.com/status/1', title: 'drop me' },
    ] }));
    const snap = await xSourcesSnapshot(file);
    assert.equal(snap.accounts.length, 23);
    assert.equal(snap.sites.length, 20);
    assert.ok(snap.sites.every(site => site.url.startsWith('https://') && site.name && site.focus));
    assert.deepEqual(snap.sites.filter(site => site.wired).map(site => site.id).sort(), ['aifactbase', 'aihivetools', 'aihot', 'aitujian', 'hvoyai', 'isaifree', 'tokenfbi']);
    assert.ok(snap.sites.some(site => site.already === true));
    assert.equal(snap.feed.items.length, 1);
    assert.equal(snap.feed.items[0].handle, 'fanfankp');
    assert.equal(snap.feed.collector, 'grok-bot');
  } finally { await rm(dir, { recursive: true, force: true }); }
});
