import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  TOPIC_CATALOG, collectTrends, feedTrends, keywordMatches, mapGithubTrending, mergeFeedback, normalizePrefs,
  parseHfModels, parseHfPapers, parseHn, parseV2ex, readFeedback, readPrefs, refreshTrends, savePrefs,
  scoreItems, updateFeedback, __testing,
} from '../trends.js';

const dir = await mkdtemp(path.join(tmpdir(), 'caileme-trends-'));
process.env.PROJECT_OPS_STATE_DIR = dir;
after(() => rm(dir, { recursive: true, force: true }));

test('解析 Hacker News：保留讨论链接、热度与时间，剔除脚本', () => {
  const items = parseHn({ hits: [
    { objectID: '1', title: 'Show HN: A local LLM agent <script>alert(1)</script>', url: 'https://example.com/agent', points: 120, num_comments: 45, created_at: '2027-01-02T01:00:00Z' },
    { objectID: '2', title: 'Ask HN: how do you run models locally?', story_text: 'I use llama.cpp &amp; vLLM', points: 8, num_comments: 3, created_at: '2027-01-01T10:00:00Z' },
    { objectID: '3', title: '', url: 'https://example.com/no-title' },
    { objectID: '4', title: 'Bad url scheme', url: 'javascript:alert(1)', points: 1, created_at: '2027-01-02T00:00:00Z' },
  ] });
  assert.equal(items.length, 3);
  assert.equal(items[0].id, 'hn:1');
  assert.equal(items[0].title, 'Show HN: A local LLM agent');
  assert.match(items[0].heatLabel, /120 分 · 45 评论/);
  assert.equal(items[1].url, 'https://news.ycombinator.com/item?id=2');
  assert.match(items[1].summary, /llama\.cpp & vLLM/);
  assert.equal(items[2].url, 'https://news.ycombinator.com/item?id=4');
});

test('解析 Hugging Face 模型与 Daily Papers、V2EX、GitHub 热门', () => {
  const models = parseHfModels([
    { id: 'acme/tiny-agent', likes: 4375, downloads: 284439, trendingScore: 3557, createdAt: '2026-12-20T00:00:00Z', pipeline_tag: 'text-generation', library_name: 'transformers', tags: ['safetensors', 'en', 'license:mit', 'agent', 'on-device'] },
    { id: 'no-owner', likes: 1 }, null,
  ]);
  assert.equal(models.length, 1);
  assert.equal(models[0].url, 'https://huggingface.co/acme/tiny-agent');
  assert.match(models[0].summary, /任务 text-generation · 库 transformers · ♥ 4,375 · 下载 284,439/);
  assert.ok(!models[0].tags.includes('en') && !models[0].tags.some(tag => tag.startsWith('license:')));
  assert.ok(models[0].tags.includes('on-device'));

  const papers = parseHfPapers([{ title: 'Robot <b>manipulation</b> &amp; tactility', summary: 's', publishedAt: '2027-01-01T00:00:00Z', paper: { id: '2701.00001', title: 'x', upvotes: 23 } }, { paper: { id: 'x' } }]);
  assert.equal(papers.length, 1);
  assert.equal(papers[0].url, 'https://huggingface.co/papers/2701.00001');
  assert.equal(papers[0].title, 'Robot manipulation & tactility');
  assert.equal(papers[0].heatValue, 23);

  const topics = parseV2ex([{ id: 9, title: '本地跑大模型', url: 'https://www.v2ex.com/t/9', content: '<p>hello</p>', replies: 47, created: 1798845415, node: { title: '分享创造' } }, { id: 10, title: 'x', url: 'https://evil.example/' }]);
  assert.equal(topics.length, 1);
  assert.equal(topics[0].summary, 'hello');
  assert.equal(topics[0].heatValue, 47);
  assert.match(topics[0].publishedAt, /^2027-/);

  const gh = mapGithubTrending({ date: '2027-01-02', items: [{ repo: 'acme/local-inference', url: 'https://github.com/acme/local-inference', description: 'Run LLMs locally', language: 'Rust', stars: 10283, starsToday: 1564, rank: 1 }] }, () => Date.parse('2027-01-02T02:00:00Z'));
  assert.equal(gh.length, 1);
  assert.equal(gh[0].id, 'github:acme/local-inference');
  assert.match(gh[0].heatLabel, /今日 \+1,564★ · 共 10,283★/);
});

test('采集：一个来源失败只标该来源，按 URL 去重，状态如实返回', async () => {
  const snapshot = await collectTrends({
    now: () => Date.parse('2027-01-02T02:00:00Z'),
    sources: [
      { id: 'a', name: 'A', load: async () => [{ id: 'a:1', url: 'https://x.test/1', title: 'one', source: 'a' }, { id: 'a:2', url: 'https://x.test/2', title: 'two', source: 'a' }] },
      { id: 'b', name: 'B', load: async () => [{ id: 'b:1', url: 'https://x.test/1', title: 'dup', source: 'b' }, { id: 'b:2', url: 'https://x.test/3', title: 'three', source: 'b' }] },
      { id: 'c', name: 'C', load: async () => { throw new Error('HTTP 503'); } },
    ],
  });
  assert.equal(snapshot.items.length, 3);
  assert.deepEqual(snapshot.items.map(item => item.id), ['a:1', 'a:2', 'b:2']);
  assert.deepEqual(snapshot.sources.map(source => [source.id, source.status, source.count]), [['a', 'ok', 2], ['b', 'ok', 1], ['c', 'error', 0]]);
  assert.match(snapshot.sources[2].error, /HTTP 503/);
});

test('关键词边界：短英文词不误伤普通单词，复数可命中，中文按子串', () => {
  assert.equal(keywordMatches('a new storage layer', 'rag'), false);
  assert.equal(keywordMatches('across the industry', 'ros'), false);
  assert.equal(keywordMatches('Using RAG for docs', 'rag'), true);
  assert.equal(keywordMatches('AI agents everywhere', 'agent'), true);
  assert.equal(keywordMatches('inside the ide', 'ide'), true);
  assert.equal(keywordMatches('国产大模型发布', '大模型'), true);
  assert.equal(keywordMatches('llama.cpp', 'llama.cpp'), true);
});

const raw = [
  { id: 'hn:1', source: 'hn', sourceName: 'Hacker News', kind: 'discussion', title: 'Show HN: A local LLM agent in Rust', summary: 'runs on-device with llama.cpp', url: 'https://x.test/1', publishedAt: '2027-01-02T00:00:00Z', heatValue: 500, heatLabel: '500 分 · 120 评论', tags: ['Hacker News'] },
  { id: 'v2ex:2', source: 'v2ex', sourceName: 'V2EX 热议', kind: 'discussion', title: '周末在家做什么好吃的', summary: '做饭', url: 'https://x.test/2', publishedAt: '2027-01-01T00:00:00Z', heatValue: 30, heatLabel: '30 回复', tags: [] },
  { id: 'hf-paper:3', source: 'hf-papers', sourceName: 'HF Daily Papers', kind: 'paper', title: 'Learning dexterous robot manipulation at scale', summary: 'humanoid policy', url: 'https://x.test/3', publishedAt: '2026-12-25T00:00:00Z', heatValue: 3, heatLabel: '3 赞', tags: ['论文'] },
];
const now = () => Date.parse('2027-01-02T03:00:00Z');

test('相关度可解释：命中关注主题、项目技术栈、热度和新鲜度，并给出理由', () => {
  const scored = scoreItems(raw, { prefs: { disabledTopics: [], extraKeywords: [] }, stackTokens: ['rust', 'tauri'], now });
  const first = scored[0];
  assert.equal(first.relevance.matched, true);
  assert.ok(first.relevance.topics.includes('AI Agent'), '标题里的 agent 命中 AI Agent');
  assert.ok(first.relevance.topics.includes('大模型与本地推理'), 'LLM 命中大模型主题');
  assert.ok(first.relevance.reasons.some(reason => reason.includes('与你项目的技术栈相关') && reason.includes('rust')));
  assert.ok(first.relevance.reasons.some(reason => reason.startsWith('关注主题：')));
  assert.ok(first.relevance.breakdown.recency === 18);
  assert.ok(first.relevance.score > 60 && first.relevance.score <= 100);
  const lunch = scored[1];
  assert.equal(lunch.relevance.matched, false, '做饭帖与关注无关');
  assert.equal(lunch.relevance.breakdown.topics, 0);
  const robot = scored[2];
  assert.ok(robot.relevance.topics.includes('机器人与具身智能'));
  assert.equal(robot.relevance.breakdown.recency, 0, '超过 7 天不再给新鲜度分');
  assert.ok(scored.every(item => item.relevance.reasons.length <= 5));
});

test('关掉主题、添加自定义关键词后即时改变结果', () => {
  const off = scoreItems(raw, { prefs: { disabledTopics: ['agents'], extraKeywords: [] }, stackTokens: [], now });
  assert.ok(!off[0].relevance.topics.includes('AI Agent'));
  const extra = scoreItems(raw, { prefs: { disabledTopics: TOPIC_CATALOG.map(topic => topic.id), extraKeywords: ['做饭'] }, stackTokens: [], now });
  assert.ok(extra[1].relevance.topics.includes('自定义关注'));
  assert.ok(extra[1].relevance.reasons.some(reason => reason.includes('做饭')));
  assert.equal(extra[0].relevance.matched, false);
  const empty = scoreItems(raw, { now });
  assert.ok(empty[0].relevance.matched, '不传偏好时用默认主题');
});

test('偏好与反馈校验：去重、限量、坏输入拒绝', () => {
  const prefs = normalizePrefs({ disabledTopics: ['agents', 'agents', 'nope', 3], extraKeywords: 'foo, bar，foo ,  baz  qux ' });
  assert.deepEqual(prefs.disabledTopics, ['agents']);
  assert.deepEqual(prefs.extraKeywords, ['foo', 'bar', 'baz qux']);
  assert.equal(normalizePrefs({ extraKeywords: Array.from({ length: 40 }, (_, i) => 'k' + i) }).extraKeywords.length, 20);
});

test('收藏、取消收藏、不感兴趣与合并', async () => {
  await updateFeedback({ id: 'hn:1', action: 'save', item: raw[0] });
  await updateFeedback({ id: 'hn:1', action: 'save', item: raw[0] });
  let feedback = await readFeedback();
  assert.equal(feedback.saved.length, 1);
  assert.equal(feedback.saved[0].item.title, raw[0].title);
  await updateFeedback({ id: 'v2ex:2', action: 'hide' });
  feedback = await readFeedback();
  assert.deepEqual(feedback.hidden, ['v2ex:2']);
  const merged = await mergeFeedback({ saved: [{ id: 'x:ok', at: '2027-01-01T00:00:00Z', item: { ...raw[0], id: 'x:ok' } }, { id: 'bad', item: { id: 'bad', title: 't', url: 'javascript:alert(1)' } }, { id: 5 }], hidden: ['v2ex:2', 'y:1', 7] });
  assert.equal(merged.savedAdded, 1);
  assert.equal(merged.savedSkipped, 2);
  assert.equal(merged.hiddenAdded, 1);
  assert.equal(merged.hiddenSkipped, 1);
  await updateFeedback({ id: 'hn:1', action: 'unsave' });
  await updateFeedback({ id: 'v2ex:2', action: 'unhide' });
  feedback = await readFeedback();
  assert.deepEqual(feedback.saved.map(entry => entry.id), ['x:ok']);
  assert.deepEqual(feedback.hidden, ['y:1']);
  await assert.rejects(updateFeedback({ id: '', action: 'hide' }), { code: 'INVALID_INPUT' });
  await assert.rejects(updateFeedback({ id: 'a', action: 'save' }), { code: 'INVALID_INPUT' });
  await assert.rejects(updateFeedback({ id: 'a', action: 'evil' }), { code: 'INVALID_INPUT' });
  // 清理保存状态，避免影响后面的 feed 用例
  await updateFeedback({ id: 'x:ok', action: 'unsave' });
  await updateFeedback({ id: 'y:1', action: 'unhide' });
});

test('缓存：TTL 内不重复抓取，force 重抓；全部失败时沿用旧缓存并标 stale，从未成功则报错', async () => {
  await rm(__testing.rawFile(), { force: true });
  let calls = 0;
  let mode = 'ok';
  const collect = async ({ now: clockNow } = {}) => {
    calls += 1;
    if (mode === 'empty') return { version: 1, observedAt: new Date(clockNow ? clockNow() : now()).toISOString(), sources: [{ id: 'hn', name: 'Hacker News', status: 'error', count: 0, error: 'HTTP 503' }], items: [] };
    return { version: 1, observedAt: new Date(clockNow ? clockNow() : now()).toISOString(), sources: [{ id: 'hn', name: 'Hacker News', status: 'ok', count: raw.length }], items: raw };
  };
  const first = await refreshTrends({ collect, now });
  assert.equal(first.cached, false);
  assert.equal(calls, 1);
  const second = await refreshTrends({ collect, now });
  assert.equal(second.cached, true);
  assert.equal(calls, 1, 'TTL 内直接读缓存');
  await refreshTrends({ force: true, collect, now });
  assert.equal(calls, 2);
  mode = 'empty';
  const stale = await refreshTrends({ force: true, collect, now });
  assert.equal(stale.stale, true);
  assert.equal(stale.items.length, raw.length);
  assert.match(stale.refreshError, /Hacker News：HTTP 503/);
  await rm(__testing.rawFile(), { force: true });
  await assert.rejects(refreshTrends({ force: true, collect, now }), /趋势来源全部不可用/);
});

test('feedTrends：只推命中关注/技术栈的 forYou，隐藏条目消失，取消停用的主题重新生效', async () => {
  let calls = 0;
  const collect = async ({ now: clockNow } = {}) => { calls += 1; return { version: 1, observedAt: new Date(clockNow ? clockNow() : now()).toISOString(), sources: [{ id: 'hn', name: 'Hacker News', status: 'ok', count: raw.length }], items: raw }; };
  await savePrefs({ disabledTopics: [], extraKeywords: [] });
  const feed = await feedTrends({ force: true, collect, now });
  assert.equal(calls, 1);
  assert.ok(feed.forYou.includes('hn:1') && feed.forYou.includes('hf-paper:3'));
  assert.ok(!feed.forYou.includes('v2ex:2'));
  assert.ok(feed.items.length >= 3);
  assert.equal(feed.topicCatalog.length, TOPIC_CATALOG.length);
  assert.ok(feed.sources.length === 1);
  // 保存一条后再看：即使隐藏，收藏仍会补回并标 saved
  await updateFeedback({ id: 'v2ex:2', action: 'hide' });
  await updateFeedback({ id: 'hn:1', action: 'save', item: feed.items.find(item => item.id === 'hn:1') });
  const filtered = await feedTrends({ collect, now });
  assert.equal(calls, 1, '仅改反馈/偏好不重新抓取');
  assert.ok(!filtered.items.some(item => item.id === 'v2ex:2'));
  assert.equal(filtered.items.find(item => item.id === 'hn:1').saved, true);
  // 关掉所有主题并从偏好文件重新读取：forYou 变空
  await savePrefs({ disabledTopics: TOPIC_CATALOG.map(topic => topic.id), extraKeywords: [] });
  assert.deepEqual((await readPrefs()).disabledTopics.length, TOPIC_CATALOG.length);
  const none = await feedTrends({ collect, now });
  assert.ok(!none.forYou.includes('hn:1'), '关掉全部主题后不再推任何 forYou');
  assert.equal(none.items.find(item => item.id === 'hn:1').saved, true, '已收藏的条目仍保留并标记 saved');
  assert.ok(!none.items.some(item => item.id === 'v2ex:2'), '隐藏条目仍在隐藏列表');
});
