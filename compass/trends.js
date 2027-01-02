// 技术雷达 · AI／技术趋势：公开来源采集 + 本地、可解释的个性化排序。
//
// 与福利域完全独立：数据落在 <PROJECT_OPS_STATE_DIR>/radar/ 下（默认 ~/.dsh/project-ops/radar/），
// 不读写采了么的 state.json。原始条目缓存与打分分开：改关注主题或换项目后，下一次读取即时重排，不重新抓取。
//
// 来源：Hacker News 首页（Algolia 公开 API）、Hugging Face 趋势模型与 Daily Papers、V2EX 热议、GitHub 每日热门
// （复用技术罗盘自己的 trending.js 快照）。任何来源失败都只标该来源的状态，其余照常出结果；全部失败时返回上一份缓存并标 stale。

import { mkdir, readFile, rename, writeFile, chmod } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { stateDir, readState } from './project.js';
import { scanRoots } from './scanner.js';
import { trendingIssue } from './trending.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 CaiLeMeRadar/1.0';
export const TRENDS_VERSION = 1;
export const DEFAULT_TTL_MS = 30 * 60_000;

// ───────────────────────── 关注主题目录（默认值对用户可见、可改） ─────────────────────────
// 默认主题来自用户长期公开的方向：AI Agent、大模型与本地推理、编程工具、机器人产业、工业与制造 AI、数据与检索、开源生态。

export const TOPIC_CATALOG = [
  { id: 'agents', label: 'AI Agent', keywords: ['agent', 'agents', 'agentic', 'mcp', 'multi-agent', 'tool use', 'tool-use', 'computer use', 'computer-use', '智能体', '代理', '工作流'] },
  { id: 'llm', label: '大模型与本地推理', keywords: ['llm', 'llms', 'large language model', 'gpt', 'claude', 'gemini', 'deepseek', 'qwen', 'glm', 'kimi', 'minimax', 'llama', 'mistral', 'open weights', 'open-weight', 'reasoning', 'inference', 'vllm', 'llama.cpp', 'gguf', 'mlx', 'on-device', 'quantization', '大模型', '推理', '本地部署', '本地模型', '端侧', '量化'] },
  { id: 'coding', label: '编程与开发工具', keywords: ['coding', 'code', 'ide', 'cursor', 'claude code', 'codex', 'copilot', 'cli', 'typescript', 'rust', 'compiler', 'debugging', 'developer tools', '编程', '开发工具', '代码', '程序员', '终端'] },
  { id: 'robotics', label: '机器人与具身智能', keywords: ['robot', 'robots', 'robotics', 'embodied', 'humanoid', 'manipulation', 'locomotion', 'ros', 'isaac', 'simulation', '机器人', '具身智能', '人形', '灵巧手', '伺服', '运动控制', '仿真'] },
  { id: 'industrial', label: '工业与制造 AI', keywords: ['cnc', 'cad', 'pcb', 'manufacturing', 'industrial', 'factory', 'machining', 'plc', 'digital twin', 'eda', '工业', '制造', '工厂', '机床', '数控', '增材', '3d打印', '数字孪生'] },
  { id: 'data', label: '数据与检索', keywords: ['dataset', 'datasets', 'rag', 'retrieval', 'embedding', 'embeddings', 'vector database', 'memory', 'sqlite', 'duckdb', '数据', '数据集', '检索', '向量', '知识库', '记忆'] },
  { id: 'oss', label: '开源生态', keywords: ['open source', 'open-source', 'github', 'repository', 'sdk', '开源', '仓库', '生态'] },
];

const clean = (value, max) => String(value ?? '')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"').replace(/&#x27;|&#39;/gi, "'").replace(/&#x2F;/gi, '/')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/\s+/g, ' ').trim().slice(0, max);

const isoOf = value => {
  const t = typeof value === 'number' ? (value < 1e12 ? value * 1000 : value) : Date.parse(value ?? '');
  return Number.isFinite(t) ? new Date(t).toISOString() : '';
};

// ───────────────────────── 抓取工具 ─────────────────────────

async function fetchText(url, { fetchImpl = globalThis.fetch, timeoutMs = 12_000, maxBytes = 3_000_000, accept = 'application/json,text/plain,*/*' } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: controller.signal, headers: { accept, 'user-agent': UA } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    if (text.length > maxBytes) throw new Error('响应超过大小上限');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url, options) {
  const text = await fetchText(url, options);
  return JSON.parse(text);
}

// ───────────────────────── 各来源解析（纯函数，导出便于测试） ─────────────────────────

export function parseHn(payload) {
  const hits = Array.isArray(payload?.hits) ? payload.hits : [];
  return hits.filter(hit => hit && typeof hit.title === 'string' && hit.title.trim() !== '').map(hit => {
    const points = Number.isFinite(hit.points) ? hit.points : 0;
    const comments = Number.isFinite(hit.num_comments) ? hit.num_comments : 0;
    const objectID = String(hit.objectID ?? '');
    const title = clean(hit.title, 180) || '(无标题)';
    const story = clean(hit.story_text, 260);
    const summary = story && !/^https?:\/\/\S+$/i.test(story) ? story : `Hacker News 首页讨论 · ${points} 分 · ${comments} 条评论`;
    return {
      id: 'hn:' + objectID,
      source: 'hn', sourceName: 'Hacker News', kind: 'discussion',
      title,
      summary,
      url: /^https?:\/\//i.test(hit.url || '') ? hit.url : 'https://news.ycombinator.com/item?id=' + encodeURIComponent(objectID),
      publishedAt: isoOf(hit.created_at),
      heatValue: points + comments / 10,
      heatLabel: `${points} 分 · ${comments} 评论`,
      tags: ['Hacker News'],
    };
  }).filter(item => item.id !== 'hn:' && item.url);
}

export function parseHfModels(payload) {
  const list = Array.isArray(payload) ? payload : [];
  return list.filter(model => model && typeof model.id === 'string' && model.id.includes('/')).map(model => {
    const likes = Number(model.likes) || 0;
    const downloads = Number(model.downloads) || 0;
    const trend = Number(model.trendingScore) || 0;
    const tags = (Array.isArray(model.tags) ? model.tags : []).filter(tag => typeof tag === 'string' && !/^[a-z]{2}$/.test(tag) && !tag.startsWith('license:') && !tag.includes('/'));
    const bits = [model.pipeline_tag && `任务 ${model.pipeline_tag}`, model.library_name && `库 ${model.library_name}`,
      likes ? `♥ ${likes.toLocaleString('en-US')}` : '', downloads ? `下载 ${downloads.toLocaleString('en-US')}` : ''].filter(Boolean);
    return {
      id: 'hf-model:' + model.id,
      source: 'hf-models', sourceName: 'Hugging Face 模型', kind: 'model',
      title: clean(model.id, 180),
      summary: bits.join(' · '),
      url: 'https://huggingface.co/' + model.id.split('/').map(encodeURIComponent).join('/'),
      publishedAt: isoOf(model.createdAt),
      heatValue: trend || likes,
      heatLabel: `趋势分 ${trend || '—'} · ♥ ${likes}`,
      tags: [...new Set([model.pipeline_tag, model.library_name, ...tags.slice(0, 5)].filter(Boolean))].map(tag => clean(tag, 40)).slice(0, 6),
    };
  });
}

export function parseHfPapers(payload) {
  const list = Array.isArray(payload) ? payload : [];
  return list.filter(entry => entry && (entry.paper || entry).id && (entry.title || entry.paper?.title)).map(entry => {
    const paper = entry.paper || entry;
    const title = clean(entry.title || paper.title, 200) || '(无标题)';
    const summary = clean(entry.summary || paper.summary, 300);
    const votes = Number(paper.upvotes ?? entry.upvotes) || 0;
    const paperId = String(paper.id);
    return {
      id: 'hf-paper:' + paperId,
      source: 'hf-papers', sourceName: 'HF Daily Papers', kind: 'paper',
      title,
      summary: summary || `Hugging Face Daily Papers · 论文 ${paperId}`,
      url: 'https://huggingface.co/papers/' + encodeURIComponent(paperId),
      publishedAt: isoOf(entry.publishedAt || paper.publishedAt || paper.submittedOnDailyAt),
      heatValue: votes,
      heatLabel: `${votes} 赞 · 论文 ${paperId}`,
      tags: ['论文', 'AI 研究'],
    };
  });
}

export function parseV2ex(payload) {
  const list = Array.isArray(payload) ? payload : [];
  return list.filter(topic => topic && typeof topic.title === 'string' && topic.url).map(topic => {
    const replies = Number(topic.replies) || 0;
    const node = topic.node?.title || topic.node?.name || '';
    return {
      id: 'v2ex:' + String(topic.id ?? topic.url),
      source: 'v2ex', sourceName: 'V2EX 热议', kind: 'discussion',
      title: clean(topic.title, 180) || '(无标题)',
      summary: clean(topic.content, 260) || (node ? `V2EX · ${node}` : 'V2EX 热议'),
      url: /^https:\/\/www\.v2ex\.com\//.test(topic.url) ? topic.url : '',
      publishedAt: isoOf(topic.created),
      heatValue: replies,
      heatLabel: `${replies} 回复${node ? ' · ' + node : ''}`,
      tags: [node].filter(Boolean).map(tag => clean(tag, 30)),
    };
  }).filter(item => item.url);
}

export function mapGithubTrending(today, now = Date.now) {
  const items = Array.isArray(today?.items) ? today.items : [];
  const stamp = isoOf(today?.date) || new Date(now()).toISOString();
  return items.filter(item => item && typeof item.repo === 'string' && item.repo.includes('/')).map(item => {
    const stars = Number(item.stars) || 0;
    const grew = Number(item.starsToday) || 0;
    const unit = item.growthUnit === 'week' ? '周' : '今日';
    return {
      id: 'github:' + item.repo,
      source: 'github', sourceName: 'GitHub 热门', kind: 'repo',
      title: clean(item.repo, 120),
      summary: clean(item.description, 260) || `${item.language || '开源项目'} · 共 ${stars.toLocaleString('en-US')}★`,
      url: /^https:\/\/github\.com\//.test(item.url || '') ? item.url : 'https://github.com/' + item.repo.split('/').map(encodeURIComponent).join('/'),
      publishedAt: stamp,
      heatValue: grew,
      heatLabel: `${unit} +${grew.toLocaleString('en-US')}★ · 共 ${stars.toLocaleString('en-US')}★`,
      tags: [item.language, '开源'].filter(Boolean).map(tag => clean(tag, 30)),
    };
  });
}

const SOURCE_LOADERS = [
  { id: 'hn', name: 'Hacker News', load: async (options) => parseHn(await fetchJson('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=40', options)) },
  { id: 'hf-models', name: 'Hugging Face 模型', load: async (options) => parseHfModels(await fetchJson('https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=20', options)) },
  { id: 'hf-papers', name: 'HF Daily Papers', load: async (options) => parseHfPapers(await fetchJson('https://huggingface.co/api/daily_papers?limit=20', options)) },
  { id: 'v2ex', name: 'V2EX 热议', load: async (options) => parseV2ex(await fetchJson('https://www.v2ex.com/api/topics/hot.json', options)) },
  { id: 'github', name: 'GitHub 热门', load: async ({ now = Date.now } = {}) => mapGithubTrending(await trendingIssue('daily', '', false), now) },
];

// ───────────────────────── 采集与缓存 ─────────────────────────

export function radarDir() {
  return path.join(stateDir(), 'radar');
}
const rawFile = () => path.join(radarDir(), 'trends.json');
const prefsFile = () => path.join(radarDir(), 'prefs.json');
const feedbackFile = () => path.join(radarDir(), 'feedback.json');

async function writeJsonAtomic(file, value) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  await writeFile(tmp, JSON.stringify(value, null, 2), { encoding: 'utf8', mode: 0o600 });
  await chmod(tmp, 0o600).catch(() => {});
  await rename(tmp, file);
}

async function readJson(file) {
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export async function collectTrends({ now = Date.now, fetchImpl, sources = SOURCE_LOADERS, timeoutMs = 12_000 } = {}) {
  const settled = await Promise.allSettled(sources.map(source => source.load({ now, fetchImpl, timeoutMs, accept: 'application/json,*/*' })));
  const items = [];
  const seen = new Set();
  const statuses = [];
  settled.forEach((result, index) => {
    const source = sources[index];
    if (result.status === 'fulfilled') {
      let added = 0;
      for (const item of result.value) {
        if (!item?.id || !item.url || seen.has(item.url)) continue;
        seen.add(item.url);
        items.push(item);
        added += 1;
      }
      statuses.push({ id: source.id, name: source.name, status: 'ok', count: added });
    } else {
      statuses.push({ id: source.id, name: source.name, status: 'error', count: 0, error: String(result.reason?.message || result.reason || 'failed').slice(0, 120) });
    }
  });
  return { version: TRENDS_VERSION, observedAt: new Date(now()).toISOString(), sources: statuses, items };
}

let inflight;
export async function refreshTrends({ force = false, ttlMs = DEFAULT_TTL_MS, now = Date.now, collect = collectTrends } = {}) {
  const previous = await readJson(rawFile());
  const fresh = previous && Array.isArray(previous.items) && (now() - Date.parse(previous.observedAt) < ttlMs);
  if (!force && fresh) return { ...previous, cached: true };
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const snapshot = await collect({ now });
      if (snapshot.items.length > 0) {
        await writeJsonAtomic(rawFile(), snapshot).catch(() => {});
        return { ...snapshot, cached: false };
      }
      const failures = snapshot.sources.filter(source => source.status !== 'ok').map(source => `${source.name}：${source.error || '空结果'}`);
      if (previous?.items?.length) {
        return { ...previous, cached: true, stale: true, refreshError: failures.join('；') || '本次没有取到新条目', lastAttempt: snapshot.observedAt, sources: snapshot.sources };
      }
      throw new Error('趋势来源全部不可用：' + (failures.join('；') || '没有条目'));
    } finally {
      inflight = undefined;
    }
  })();
  return inflight;
}

// ───────────────────────── 偏好与收藏 ─────────────────────────

const DEFAULT_PREFS = { disabledTopics: [], extraKeywords: [] };
const MAX_KEYWORDS = 20;

export function normalizePrefs(input) {
  const ids = new Set(TOPIC_CATALOG.map(topic => topic.id));
  const disabledTopics = [...new Set((Array.isArray(input?.disabledTopics) ? input.disabledTopics : []).filter(id => ids.has(id)))];
  const rawKeywords = Array.isArray(input?.extraKeywords) ? input.extraKeywords : typeof input?.extraKeywords === 'string' ? input.extraKeywords.split(/[,，;；\n]/) : [];
  const extraKeywords = [];
  for (const raw of rawKeywords) {
    if (typeof raw !== 'string') continue;
    const word = raw.trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!word || extraKeywords.some(existing => existing.toLowerCase() === word.toLowerCase())) continue;
    if (extraKeywords.length >= MAX_KEYWORDS) break;
    extraKeywords.push(word);
  }
  return { disabledTopics, extraKeywords };
}

export async function readPrefs() {
  return normalizePrefs((await readJson(prefsFile())) || DEFAULT_PREFS);
}

export async function savePrefs(input) {
  const prefs = normalizePrefs(input);
  await writeJsonAtomic(prefsFile(), { ...prefs, updatedAt: new Date().toISOString() }).catch(() => {});
  return prefs;
}

const emptyFeedback = () => ({ saved: [], hidden: [] });
const validItem = item => item && typeof item === 'object' && typeof item.id === 'string' && item.id.length <= 200
  && typeof item.title === 'string' && item.title.length <= 240 && typeof item.url === 'string' && /^https?:\/\//.test(item.url) && item.url.length <= 600;

export async function readFeedback() {
  const raw = (await readJson(feedbackFile())) || emptyFeedback();
  return {
    saved: (Array.isArray(raw.saved) ? raw.saved : []).filter(entry => entry && validItem(entry.item) && typeof entry.id === 'string'),
    hidden: [...new Set((Array.isArray(raw.hidden) ? raw.hidden : []).filter(id => typeof id === 'string' && id.length <= 200))],
  };
}

export async function updateFeedback({ id, action, item } = {}) {
  if (typeof id !== 'string' || !id || id.length > 200) throw Object.assign(new Error('INVALID_INPUT'), { code: 'INVALID_INPUT' });
  if (!['save', 'unsave', 'hide', 'unhide'].includes(action)) throw Object.assign(new Error('INVALID_INPUT'), { code: 'INVALID_INPUT' });
  const current = await readFeedback();
  const saved = current.saved.filter(entry => entry.id !== id);
  const hidden = current.hidden.filter(hiddenId => hiddenId !== id);
  if (action === 'save') {
    if (!validItem(item) || item.id !== id) throw Object.assign(new Error('INVALID_INPUT'), { code: 'INVALID_INPUT' });
    const kept = { id, title: item.title.slice(0, 240), summary: String(item.summary ?? '').slice(0, 360), url: item.url.slice(0, 600),
      source: String(item.source ?? '').slice(0, 40), sourceName: String(item.sourceName ?? '').slice(0, 40), kind: String(item.kind ?? '').slice(0, 20),
      publishedAt: String(item.publishedAt ?? '').slice(0, 40), heatLabel: String(item.heatLabel ?? '').slice(0, 80), tags: (Array.isArray(item.tags) ? item.tags : []).slice(0, 8).map(tag => String(tag).slice(0, 40)) };
    saved.unshift({ id, at: new Date().toISOString(), item: kept });
    if (saved.length > 200) saved.length = 200;
  } else if (action === 'hide') {
    if (!hidden.includes(id) && hidden.length < 500) hidden.unshift(id);
  }
  const next = { saved, hidden };
  await writeJsonAtomic(feedbackFile(), next).catch(() => {});
  return next;
}

// 备份导入：收藏与隐藏按 id 取并集，不删除本机已有条目；坏条目跳过并计数。
export async function mergeFeedback(incoming = {}) {
  const current = await readFeedback();
  const saved = [...current.saved];
  let savedAdded = 0, savedSkipped = 0, hiddenAdded = 0, hiddenSkipped = 0;
  for (const entry of Array.isArray(incoming.saved) ? incoming.saved : []) {
    const id = entry && typeof entry.id === 'string' ? entry.id : '';
    if (!id || id.length > 200 || !validItem(entry.item) || entry.item.id !== id) { savedSkipped += 1; continue; }
    if (saved.some(existing => existing.id === id)) continue;
    saved.push({ id, at: String(entry.at ?? '').slice(0, 40), item: entry.item });
    savedAdded += 1;
  }
  if (saved.length > 200) saved.length = 200;
  const hidden = [...current.hidden];
  for (const id of Array.isArray(incoming.hidden) ? incoming.hidden : []) {
    if (typeof id !== 'string' || !id || id.length > 200) { hiddenSkipped += 1; continue; }
    if (hidden.includes(id)) continue;
    if (hidden.length >= 500) { hiddenSkipped += 1; continue; }
    hidden.push(id);
    hiddenAdded += 1;
  }
  await writeJsonAtomic(feedbackFile(), { saved, hidden }).catch(() => {});
  return { savedAdded, savedSkipped, hiddenAdded, hiddenSkipped };
}

// ───────────────────────── 可解释的相关度 ─────────────────────────

const KEYWORD_RE = new Map();
function compileKeyword(keyword) {
  if (!KEYWORD_RE.has(keyword)) {
    const escaped = keyword.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    KEYWORD_RE.set(keyword, /[\u3400-\u9fff]/.test(keyword) ? null : new RegExp(`(?<![a-z0-9])${escaped}s?(?![a-z0-9])`, 'i'));
  }
  return KEYWORD_RE.get(keyword);
}
export function keywordMatches(text, keyword) {
  const word = String(keyword ?? '').trim().toLowerCase();
  if (!word) return false;
  const regex = compileKeyword(word);
  return regex ? regex.test(text) : text.includes(word);
}

/**
 * 给原始条目打相关度。规则公开：
 * - 关注主题：命中一组（标题 14 分 / 摘要与标签 8 分），最多 3 组计分，封顶 40；自定义关键词最高 16。
 * - 项目技术栈：命中你确认项目里的依赖、语言、基础设施名称，最高 24。
 * - 社区热度：同一来源内按热度对数的相对值，最高 16。
 * - 新鲜度：24 小时内 18 分，3 天内 12，7 天内 6。
 * 每条都带 reasons（为什么出现在这里），没有命中主题/技术栈的条目标 matched=false，由界面决定是否单列。
 */
export function scoreItems(items, { prefs, stackTokens = [], now = Date.now } = {}) {
  const normalized = normalizePrefs(prefs || DEFAULT_PREFS);
  const disabled = new Set(normalized.disabledTopics);
  const groups = TOPIC_CATALOG.filter(topic => !disabled.has(topic.id)).map(topic => ({ id: topic.id, label: topic.label, keywords: topic.keywords.filter(keyword => keyword.length >= 4 || /[\u3400-\u9fff]/.test(keyword) || ['rag', 'mcp', 'llm', 'cli', 'ide', 'cad', 'cnc', 'pcb', 'eda', 'plc', 'ros'].includes(keyword)) }));
  if (normalized.extraKeywords.length) groups.push({ id: 'extra', label: '自定义关注', keywords: normalized.extraKeywords });
  const stack = [...new Set(stackTokens.map(token => String(token).toLowerCase().trim()).filter(token => token.length >= 3 && token.length <= 40))].slice(0, 40);
  const maxHeat = {};
  for (const item of items) maxHeat[item.source] = Math.max(maxHeat[item.source] || 0, Number(item.heatValue) || 0);
  const nowMs = now();
  return items.map(item => {
    const title = String(item.title || '').toLowerCase();
    const body = `${item.summary || ''} ${(Array.isArray(item.tags) ? item.tags.join(' ') : '')}`.toLowerCase();
    const reasons = [];
    const topicLabels = [];
    const matchedKeywords = [];
    let topicPoints = 0;
    let topicGroups = 0;
    for (const group of groups) {
      const titleHits = group.keywords.filter(keyword => keywordMatches(title, keyword));
      const bodyHits = titleHits.length ? [] : group.keywords.filter(keyword => keywordMatches(body, keyword));
      const hits = titleHits.length ? titleHits : bodyHits;
      if (!hits.length) continue;
      matchedKeywords.push(...hits.slice(0, 2));
      if (group.id === 'extra') {
        topicPoints += Math.min(16, titleHits.length ? 16 : 9);
        topicLabels.push('自定义关注');
        reasons.push(`命中自定义关键词：${hits.slice(0, 3).join('、')}`);
        continue;
      }
      topicGroups += 1;
      if (topicGroups > 3) continue;
      topicPoints += titleHits.length ? 14 : 8;
      topicLabels.push(group.label);
      reasons.push(`关注主题：${group.label}${titleHits.length ? `（${hits.slice(0, 2).join('、')}）` : ''}`);
    }
    topicPoints = Math.min(40, topicPoints);

    let stackPoints = 0;
    const stackHits = [];
    for (const token of stack) {
      if (keywordMatches(title, token)) stackHits.push({ token, inTitle: true });
      else if (keywordMatches(body, token)) stackHits.push({ token, inTitle: false });
      if (stackHits.length >= 6) break;
    }
    if (stackHits.length) {
      const titleHit = stackHits.some(hit => hit.inTitle);
      stackPoints = Math.min(24, (titleHit ? 12 : 6) + 4 * (stackHits.length - 1));
      const names = stackHits.slice(0, 3).map(hit => hit.token);
      reasons.push(`与你项目的技术栈相关：${names.join('、')}`);
    }

    const heat = Number(item.heatValue) || 0;
    const max = maxHeat[item.source] || 0;
    const heatPoints = heat > 0 && max > 0 ? Math.round(16 * Math.log1p(heat) / Math.log1p(max)) : 0;
    const ageH = item.publishedAt ? Math.max(0, nowMs - Date.parse(item.publishedAt)) / 3_600_000 : Infinity;
    const recencyPoints = ageH <= 24 ? 18 : ageH <= 72 ? 12 : ageH <= 168 ? 6 : 0;
    const matched = topicPoints > 0 || stackPoints > 0;
    if (matched && heatPoints >= 8) reasons.push(`社区热度：${item.heatLabel || heat}`);
    const score = Math.max(0, Math.min(100, Math.round(topicPoints + stackPoints + heatPoints + recencyPoints)));
    return { ...item, relevance: { score, matched, topics: topicLabels, keywords: [...new Set(matchedKeywords)].slice(0, 6), reasons: reasons.slice(0, 5), breakdown: { topics: topicPoints, stack: stackPoints, heat: heatPoints, recency: recencyPoints } } };
  });
}

// 项目技术栈关键词：只读本地清单（offline 扫描，不访问上游），失败就只用关注主题，不阻塞趋势。
let stackCache;
export async function projectStackTokens({ now = Date.now } = {}) {
  const state = await readState().catch(() => null);
  const project = state?.project;
  if (!project || typeof project.path !== 'string') return { project: null, tokens: [] };
  if (stackCache && stackCache.path === project.path && now() - stackCache.at < 5 * 60_000) return stackCache.value;
  let tokens = [];
  try {
    const report = await scanRoots({ roots: [project.path], offline: true });
    const out = [];
    const push = value => { const text = String(value || '').trim().toLowerCase(); if (text.length >= 3 && text.length <= 40 && !out.includes(text)) out.push(text); };
    for (const component of Array.isArray(report.components) ? report.components : []) {
      if (component.depType !== 'dev') push(component.name);
      push(component.infraProduct);
    }
    for (const language of Array.isArray(report.languages) ? report.languages : []) push(language);
    tokens = out.slice(0, 24);
  } catch { tokens = []; }
  const value = { project: { name: project.name || project.path.split('/').pop(), path: project.path }, tokens };
  stackCache = { path: project.path, at: now(), value };
  return value;
}

// ───────────────────────── 读模型：原始缓存 + 主题/项目 + 收藏/隐藏 ─────────────────────────

export async function feedTrends({ force = false, ttlMs = DEFAULT_TTL_MS, now = Date.now, collect, fetchImpl } = {}) {
  const snapshot = await refreshTrends({ force, ttlMs, now, ...(collect ? { collect } : {}) });
  const [prefs, feedback, stack] = await Promise.all([readPrefs(), readFeedback(), projectStackTokens({ now })]);
  const scored = scoreItems(Array.isArray(snapshot.items) ? snapshot.items : [], { prefs, stackTokens: stack.tokens, now });
  const hidden = new Set(feedback.hidden);
  const savedMap = new Map(feedback.saved.map(entry => [entry.id, entry]));
  const items = scored.filter(item => !hidden.has(item.id)).map(item => savedMap.has(item.id) ? { ...item, saved: true, savedAt: savedMap.get(item.id).at } : item);
  const present = new Set(items.map(item => item.id));
  for (const entry of feedback.saved) {
    if (!present.has(entry.id) && !hidden.has(entry.id)) {
      const scoredSaved = scoreItems([entry.item], { prefs, stackTokens: stack.tokens, now })[0];
      items.push({ ...scoredSaved, saved: true, savedAt: entry.at, fromSavedArchive: true });
      present.add(entry.id);
    }
  }
  const relevant = items.filter(item => item.relevance.matched).sort((a, b) => b.relevance.score - a.relevance.score);
  return {
    version: TRENDS_VERSION,
    observedAt: snapshot.observedAt,
    cached: !!snapshot.cached,
    ...(snapshot.stale ? { stale: true, refreshError: snapshot.refreshError } : {}),
    sources: Array.isArray(snapshot.sources) ? snapshot.sources : [],
    items,
    relevantCount: relevant.length,
    forYou: relevant.slice(0, 40).map(item => item.id),
    savedCount: feedback.saved.length,
    hiddenCount: feedback.hidden.length,
    prefs,
    topicCatalog: TOPIC_CATALOG.map(topic => ({ id: topic.id, label: topic.label, keywords: topic.keywords })),
    project: stack.project,
    stackTokens: stack.tokens,
    ttlMs,
  };
}

export const __testing = { DEFAULT_PREFS, SOURCE_LOADERS, rawFile, prefsFile, feedbackFile };
