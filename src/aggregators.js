// GitHub-hosted resource aggregators as an extra welfare source.
//
// Each entry below is a repository that publishes a machine-readable dataset of
// free AI tiers. We read only factual fields (provider name, official links, free
// limits, model names) and keep a link back to the dataset for attribution.
// Their repositories carry no explicit license, so no prose is copied verbatim.

import { claimUrl, dateOnly, hostOf, plainLabel } from './sanitize.js';
import { readPublicText } from './public-http.js';

export const aggregators = [
  {
    id: 'llm-api-hub',
    repo: 'pacocartones/free-llm-api-hub',
    file: 'data/providers.json',
    maxBytes: 900 * 1024,
    kind: 'providers',
  },
  {
    id: 'llm-collection',
    repo: 'for-the-zero/Free-LLM-Collection',
    file: 'flc.json',
    maxBytes: 640 * 1024,
    kind: 'providers-list',
  },
  {
    id: 'awesome-free-llm',
    repo: 'mnfst/awesome-free-llm-apis',
    file: 'README.md',
    maxBytes: 400 * 1024,
    kind: 'mnfst',
  },
  {
    id: 'awesome-free-ai',
    repo: 'RitOnchain/awesome-free-ai-apis',
    file: 'providers/README.md',
    maxBytes: 400 * 1024,
    kind: 'rit-table',
  },
  {
    id: 'free-newapi',
    repo: 'kirito8/free-newapi',
    file: 'README.md',
    maxBytes: 64 * 1024,
    kind: 'newapi',
  },
  {
    id: 'free-llm-api-cn',
    repo: 'HughPython/free-llm-api-cn',
    file: 'README.md',
    maxBytes: 64 * 1024,
    kind: 'hugh',
  },
  {
    id: 'free-llm-api-list',
    repo: 'lifejx/free-llm-api-list',
    file: 'providers.json',
    maxBytes: 400 * 1024,
    kind: 'lifejx',
  },
  {
    id: 'free-gpu-compute',
    repo: 'pacocartones/free-llm-api-hub',
    file: 'data/gpu-compute.json',
    maxBytes: 256 * 1024,
    kind: 'gpu',
  },
  {
    id: 'free-for-dev',
    repo: 'ripienaar/free-for-dev',
    file: 'README.md',
    branch: 'master',
    maxBytes: 640 * 1024,
    kind: 'ffd',
  },
];

const perSourceLimit = 120;

export function rawUrlOf(source) {
  return `https://raw.githubusercontent.com/${source.repo}/${source.branch ?? 'main'}/${source.file}`;
}

export function pageUrlOf(source) {
  return `https://github.com/${source.repo}`;
}

function cycleFromLimit(limits) {
  if (!limits || typeof limits !== 'object') return 'other';
  if (Number.isFinite(limits.requests_per_day) || Number.isFinite(limits.tokens_per_day)) return 'day';
  if (Number.isFinite(limits.requests_per_month) || Number.isFinite(limits.tokens_per_month)) return 'month';
  return 'other';
}

function numberSum(limits, keys) {
  const parts = [];
  for (const [key, label] of keys) {
    const value = limits?.[key];
    if (Number.isFinite(value) && value > 0) parts.push(`${value} ${label}`);
  }
  return parts.join(' · ');
}

function entryForHttps(item, href, source, { requireClaim = true } = {}) {
  const claim = typeof href === 'string' && href.startsWith('https://') ? href : null;
  if (!claim && requireClaim) return null;
  const vendor = plainLabel(item?.name ?? '', 48);
  if (!vendor) return null;
  return {
    vendor,
    description: plainLabel(item?.description ?? '', 240),
    models: Array.isArray(item?.models) ? item.models.slice(0, 6).map(model => plainLabel(model, 60)).filter(Boolean) : [],
    cycle: ['day', 'month', 'new', 'limited'].includes(item?.cycle) ? item.cycle : 'other',
    ...(item?.verifiedAt && dateOnly(item.verifiedAt) && { verifiedAt: dateOnly(item.verifiedAt) }),
    ...(source && { sourceRepo: source.repo }),
  };
}

function easeFromHub(provider) {
  if (provider.card_required === true) return 'card';
  if (provider.phone_required === true) return 'phone';
  if (provider.card_required === false) return 'email';
  return undefined;
}

function easeFromSignup(text) {
  if (/no account/i.test(text)) return 'easy';
  if (/phone/i.test(text)) return 'phone';
  if (/card/i.test(text)) return 'card';
  if (/email/i.test(text)) return 'email';
  return undefined;
}

function parseProviders(data, source) {
  const providers = Array.isArray(data?.providers) ? data.providers : [];
  const entries = [];
  for (const provider of providers.slice(0, perSourceLimit * 2)) {
    if (entries.length >= perSourceLimit) break;
    if (!provider || typeof provider !== 'object') continue;
    const slug = plainLabel(provider.slug ?? '', 80);
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) continue;
    const keysUrl = provider.keys_url;
    const docsUrl = provider.docs_url;
    // A claim page that fails sanitising is dropped rather than silently replaced:
    // the dataset may have been tampered with.
    if (typeof keysUrl === 'string' && keysUrl !== '' && !claimUrl(keysUrl)) continue;
    const claim = claimUrl(keysUrl) ?? claimUrl(docsUrl);
    const freeTier = typeof provider.free_tier === 'string' ? provider.free_tier : '';
    const scope = typeof provider.free_limits?.scope === 'string' ? provider.free_limits.scope : '';
    const numbers = numberSum(provider.free_limits, [
      ['requests_per_minute', '次/分'], ['requests_per_day', '次/天'],
      ['tokens_per_day', 'tokens/天'], ['tokens_per_month', 'tokens/月'],
    ]);
    const summary = [freeTier || scope, numbers].filter(Boolean).join(' · ').slice(0, 240);
    const entry = entryForHttps({
      name: provider.name,
      description: summary,
      models: provider.models_free,
      cycle: cycleFromLimit(provider.free_limits),
      verifiedAt: provider.last_verified,
    }, claim, source);
    if (!entry) continue;
    const item = {
      id: `hub-${slug}`,
      catalog: { ...entry, ...(easeFromHub(provider) ? { ease: easeFromHub(provider) } : {}) },
      claimUrl: claim === docsUrl ? undefined : claim,
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      docsUrl: typeof docsUrl === 'string' && docsUrl.startsWith('https://') ? docsUrl : undefined,
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
    };
    entries.push(item);
  }
  return entries;
}

function parseProvidersList(data, source) {
  const providers = Array.isArray(data) ? data : [];
  const entries = [];
  for (const provider of providers.slice(0, perSourceLimit * 2)) {
    if (entries.length >= perSourceLimit) break;
    if (!provider || typeof provider !== 'object') continue;
    const groups = Array.isArray(provider.groups) ? provider.groups : provider.groups ? [provider.groups] : [];
    const models = groups.flatMap(group => Object.keys(group?.models ?? {}));
    const limits = groups.map(group => group?.ratelimits).find(value => value && typeof value === 'object') ?? null;
    const numbers = numberSum(limits, [
      ['rpm', 'RPM'], ['rpd', 'RPD'], ['tpm', 'TPM'], ['tpd', 'TPD'], ['rph', 'RPH'],
    ]);
    const entry = entryForHttps({
      name: provider.name,
      description: numbers ? `免费额度 ${numbers}` : '',
      models: [...new Set(models)].slice(0, 6),
      cycle: 'other',
    }, provider.website, source);
    if (!entry) continue;
    entries.push({
      id: `flc-${(plainLabel(provider.name, 40) || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || entries.length}`,
      catalog: entry,
      claimUrl: provider.website,
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
    });
  }
  return entries;
}

// Factual markdown helpers: headings, first prose paragraph, table rows. No prose
// is kept verbatim beyond a short bounded description of the free tier.
function stripLinks(text) {
  return text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, href) =>
    /https?:\/\//.test(href) ? `${label} (${href})` : label);
}

function toPlainLine(text) {
  return plainLabel(text.replace(/[*_`#>]/g, '').trim(), 240);
}

function linkTarget(cell) {
  const inside = /\((https?:\/\/[^)\s]+)\)/.exec(cell) ?? /\((https?:\/\/[^)\s]+)$/.exec(cell);
  return inside ? inside[1] : null;
}

function parseMarkdownSections(markdown, source) {
  const lines = String(markdown).split('\n');
  const entries = [];
  let current = null;
  let models = [];
  const flush = () => {
    if (!current) return;
    if (entries.length >= perSourceLimit) return;
    const entry = entryForHttps({
      name: current.name,
      description: current.description,
      models: [...new Set(models)].slice(0, 6),
      cycle: /per day|daily|\/day|每天/i.test(current.description) ? 'day' : /per month|monthly|\/month|每月/i.test(current.description) ? 'month' : 'other',
    }, current.claim, source);
    if (entry) entries.push({
      id: `mnfst-${entries.length}`,
      catalog: entry,
      ...(claimUrl(current.claim) && { claimUrl: claimUrl(current.claim) }),
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
    });
    current = null;
    models = [];
  };
  for (const line of lines) {
    const heading = /^###\s+\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/.exec(line);
    if (heading) {
      flush();
      current = { name: plainLabel(stripLinks(heading[1]), 48), claim: heading[2], description: '' };
      continue;
    }
    if (!current) continue;
    if (current.description === '' && line.trim() && !line.startsWith('|') && !line.startsWith('#') && !/^base url/i.test(line)) {
      current.description = toPlainLine(stripLinks(line));
      continue;
    }
    if (line.startsWith('|')) {
      const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
      const model = plainLabel(cells[0]?.replace(/^`|`$/g, ''), 60);
      if (model && model.toLowerCase() !== 'model name' && !/^-+$/.test(model)) models.push(model);
    }
  }
  flush();
  return entries;
}

function parseProviderTable(markdown, source) {
  const entries = [];
  for (const line of String(markdown).split('\n')) {
    if (entries.length >= perSourceLimit) break;
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
    if (cells.length < 5 || /^-{2,}/.test(cells[0])) continue;
    const name = plainLabel(stripLinks(cells[0]), 48).replace(/\s*\u{1F195}\s*/u, '').trim();
    if (!name || /^provider$/i.test(name)) continue;
    const whatFree = toPlainLine(stripLinks(cells[2] ?? ''));
    const limits = toPlainLine(stripLinks(cells[3] ?? ''));
    const ease = easeFromSignup(cells[4] ?? '');
    const lastCell = cells[cells.length - 1] ?? '';
    const claim = claimUrl(linkTarget(lastCell) ?? linkTarget(cells[4] ?? '') ?? linkTarget(cells[0]) ?? '') ?? undefined;
    const description = [whatFree, limits].filter(Boolean).join(' · ').slice(0, 240);
    const entry = entryForHttps({
      name,
      description,
      cycle: /per day|daily|\/day|每天/i.test(description) ? 'day' : /per month|monthly|\/month|每月/i.test(description) ? 'month' : 'other',
    }, claim, source, { requireClaim: false });
    if (!entry) continue;
    entries.push({
      id: `rit-${entries.length}`,
      catalog: ease ? { ...entry, ease } : entry,
      ...(claim && { claimUrl: claim }),
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
    });
  }
  return entries;
}

function decodeEntities(text) {
  return text.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#8203;/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d)));
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

// 国内「公益中转站」清单（MIT）里的 HTML 表格。链接去掉作者 aff 参数，改用中性注册入口。
function parseNewApi(markdown, source) {
  const text = String(markdown);
  const at = text.indexOf('公益中转站');
  let body = at >= 0 ? text.slice(at) : text;
  const stop = body.indexOf('## 二、');
  if (stop >= 0) body = body.slice(0, stop);
  const entries = [];
  for (const row of body.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
    if (entries.length >= perSourceLimit) break;
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1]);
    if (cells.length < 5) continue;
    const name = plainLabel(stripTags(cells[0]), 48);
    const href = /href="([^"]+)"/.exec(cells[1])?.[1] ?? '';
    let claim;
    try {
      const url = new URL(href);
      for (const key of ['aff', 'aff_code', 'utm_source']) url.searchParams.delete(key);
      claim = claimUrl(url.href) ?? undefined;
    } catch { claim = undefined; }
    if (!name || !claim) continue;
    const quota = stripTags(cells[2]);
    const models = stripTags(cells[3]);
    const note = stripTags(cells[4]);
    const description = plainLabel([quota, note].filter(Boolean).join(' · '), 240);
    entries.push({
      id: `newapi-${entries.length}`,
      catalog: {
        vendor: name, description, models: [], cycle: /每日签到|每天/.test(quota) ? 'day' : 'other',
        ...(/每日签到|每天|每日/.test(quota + note) ? {} : {}),
      },
      claimUrl: claim,
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
      ...(models ? { communityModels: models } : {}),
    });
  }
  return entries;
}

function cleanAffiliate(href) {
  try {
    const url = new URL(href);
    for (const key of ['aff', 'aff_code', 'code', 'utm_source', 'ref']) url.searchParams.delete(key);
    return claimUrl(url.href) ?? undefined;
  } catch { return undefined; }
}

// HughPython/free-llm-api-cn：「## 二、站点详解」里的 ### N. 名称 小节。
function parseHugh(markdown, source) {
  const text = String(markdown);
  const at = text.indexOf('站点详解');
  const body = at >= 0 ? text.slice(at) : text;
  const entries = [];
  for (const chunk of body.split(/^###\s+/m).slice(1)) {
    if (entries.length >= perSourceLimit) break;
    const lines = chunk.split('\n');
    const name = plainLabel(lines[0].replace(/^\d+[.、]\s*/, '').trim(), 48);
    const site = /\*\*网站\*\*[:：]\s*(?:<)?(https?:\/\/[^\s>]+)/.exec(chunk)?.[1]
      ?? /\]\((https?:\/\/[^)]+)\)/.exec(chunk)?.[1];
    const claim = site ? cleanAffiliate(site) : undefined;
    if (!name || !claim) continue;
    const pick = (label) => {
      const m = new RegExp('\\*\\*' + label + '\\*\\*[:：]\\s*([^\\n]+)').exec(chunk);
      return m ? stripTags(m[1]).slice(0, 120) : '';
    };
    const feature = pick('特点');
    const welfare = pick('福利模式');
    const pattern = pick('福利模式') || '';
    const description = plainLabel([feature, welfare].filter(Boolean).join(' · '), 240);
    entries.push({
      id: `hugh-${entries.length}`,
      catalog: { vendor: name, description, models: [], cycle: /每日签到|每天/.test(pattern) ? 'day' : 'other' },
      claimUrl: claim,
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
    });
  }
  return entries;
}

// lifejx/free-llm-api-list：providers.json，含免费类型/门槛/核验日期。
function parseLifejx(data, source) {
  const providers = Array.isArray(data?.providers) ? data.providers : [];
  const entries = [];
  for (const provider of providers.slice(0, perSourceLimit * 2)) {
    if (entries.length >= perSourceLimit) break;
    const name = plainLabel(provider?.name ?? '', 48);
    const claim = cleanAffiliate(provider?.console ?? '');
    if (!name || !claim) continue;
    const policy = provider.policy ?? {};
    const kind = plainLabel(policy.free_kind ?? '', 24);
    const signup = policy.signup ?? {};
    const ease = signup.phone === 'required' ? 'phone' : undefined;
    const verifiedAt = dateOnly(policy.verified_at ?? '') ?? undefined;
    const models = Object.keys(provider.models ?? {}).slice(0, 6);
    const description = plainLabel([kind, signup.realname === 'required' ? '需实名' : ''].filter(Boolean).join(' · '), 240);
    entries.push({
      id: `lifejx-${entries.length}`,
      catalog: {
        vendor: name, description, models, cycle: kind.includes('一次性') ? 'new' : 'other',
        ...(ease ? { ease } : {}),
        ...(verifiedAt ? { verifiedAt } : {}),
      },
      claimUrl: claim,
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
    });
  }
  return entries;
}

const ffdSections = new Set([
  'Cloud management solutions', 'CDN and Protection', 'PaaS', 'BaaS', 'Web Hosting',
  'DNS', 'IaaS', 'Managed Data Services', 'Storage and Media Processing',
]);

// ripienaar/free-for-dev：按「云服务」类目取 `* [名字](链接) - 说明` 行，只留事实字段。
// 国内 GPU 算力平台：公开接口都在登录墙后面，只收录官网入口，
// 用官网首页的品牌文案确认链接可达；额度与优惠一律待核对，不写进描述。
export const domesticGpu = [
  {
    id: 'autodl',
    vendor: 'AutoDL',
    claim: 'https://www.autodl.com/market/list',
    brand: /AutoDL/i,
    description: 'GPU 算力租赁平台，按小时计费。是否有新用户代金券，以平台「券市场」为准（需登录）。',
  },
  {
    id: 'gpushare',
    vendor: '恒源云 GPUSHARE',
    claim: 'https://www.gpushare.com/price',
    brand: /恒源云/,
    description: 'GPU 共享算力平台，按量计费。是否有新人券，以平台活动页为准（需登录）。',
  },
  {
    id: 'matpool',
    vendor: '矩池云 Matpool',
    claim: 'https://matpool.com/',
    brand: /矩池云|matpool/i,
    description: 'GPU 算力租赁平台，支持主流深度学习框架镜像。优惠活动以官网为准。',
  },
  {
    id: 'featurize',
    vendor: 'Featurize',
    claim: 'https://featurize.cn/',
    brand: /featurize/i,
    description: '云 GPU 平台，页面提供免费试用相关入口。具体时长与额度以官网为准。',
  },
];

// 逐个确认官网可达且包含品牌文案；可达 → 收录为待核对条目，失败 → unavailable。
export async function readDomesticGpu({ fetch = globalThis.fetch, now = Date.now, sources = domesticGpu } = {}) {
  const observedAt = new Date(now()).toISOString();
  return Promise.all(sources.map(async source => {
    try {
      const text = await readPublicText(fetch, source.claim, { maxBytes: 512 * 1024 });
      if (!source.brand.test(text)) return { source, status: 'unavailable', observedAt, entries: [] };
      return {
        source, status: 'ok', observedAt,
        entries: [{
          id: `domestic-gpu-${source.id}`,
          catalog: { vendor: source.vendor, description: source.description, models: [], cycle: 'other', category: 'gpu' },
          claimUrl: source.claim,
          evidenceUrls: [source.claim],
          observedAt,
          verificationStatus: 'unverified',
          eligibilityStatus: 'unknown',
          automationAllowed: 'unknown',
        }],
      };
    } catch {
      return { source, status: 'unavailable', observedAt, entries: [] };
    }
  }));
}

// 免费算力（Colab / ZeroGPU / Kaggle 等）：只取官方页原句，不做推算。
function parseGpuCompute(data, source) {
  const entriesOut = [];
  for (const entry of (Array.isArray(data?.entries) ? data.entries : [])) {
    if (entriesOut.length >= perSourceLimit) break;
    const name = plainLabel(entry?.name ?? '', 48);
    const claim = claimUrl(entry?.url ?? '');
    if (!name || !claim) continue;
    const quote = (key) => {
      const item = entry?.claims?.[key];
      const text = Array.isArray(item?.quotes) ? item.quotes.find(q => typeof q?.text === 'string' && q.text.length > 20)?.text : '';
      return typeof text === 'string' ? text : '';
    };
    const description = plainLabel(quote('gpu_access') || quote('quota'), 240);
    if (description.length < 8) continue;
    entriesOut.push({
      id: `gpu-${plainLabel(entry.slug ?? '', 40) || entriesOut.length}`,
      catalog: { vendor: name, description, models: [], cycle: 'other' },
      claimUrl: claim,
      evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
      observedAt: null,
      verificationStatus: 'unverified',
      eligibilityStatus: 'unknown',
      automationAllowed: 'unknown',
    });
  }
  return entriesOut;
}

function parseFfd(markdown, source) {
  const text = String(markdown);
  const parts = text.split(/^## (.+)$/m);
  const entries = [];
  for (let i = 1; i < parts.length - 1; i += 2) {
    const section = parts[i].trim();
    if (!ffdSections.has(section)) continue;
    const body = parts[i + 1];
    for (const line of body.split('\n')) {
      if (entries.length >= perSourceLimit) break;
      const m = /^\s{0,3}\*\s+\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\s*[-–—]\s*(.+)$/.exec(line);
      if (!m) continue;
      const name = plainLabel(m[1].replace(/\*\*/g, ''), 48);
      const claim = claimUrl(m[2]);
      const description = plainLabel(m[3].replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*/g, ''), 240);
      if (!name || !claim || description.length < 4) continue;
      entries.push({
        id: `ffd-${entries.length}`,
        catalog: { vendor: name, description, models: [], cycle: 'other' },
        claimUrl: claim,
        evidenceUrls: [pageUrlOf(source), rawUrlOf(source)],
        observedAt: null,
        verificationStatus: 'unverified',
        eligibilityStatus: 'unknown',
        automationAllowed: 'unknown',
      });
    }
  }
  return entries;
}

export function parseAggregator(source, data) {
  switch (source.kind) {
    case 'newapi': return parseNewApi(data, source);
    case 'hugh': return parseHugh(data, source);
    case 'lifejx': return parseLifejx(data, source);
    case 'ffd': return parseFfd(data, source);
    case 'gpu': return parseGpuCompute(data, source);
    case 'providers': return parseProviders(data, source);
    case 'providers-list': return parseProvidersList(data, source);
    case 'mnfst': return parseMarkdownSections(data, source);
    case 'rit-table': return parseProviderTable(data, source);
    default: return [];
  }
}

// Returns one result per source: { source, status, entries }. A broken source never
// blocks the others, and never yields a claimed verification.
export async function readAggregators({ fetch = globalThis.fetch, now = Date.now, sources = aggregators } = {}) {
  return Promise.all(sources.map(async source => {
    const url = rawUrlOf(source);
    try {
      const text = await readPublicText(fetch, url, { maxBytes: source.maxBytes });
      const data = source.file.endsWith('.json') ? JSON.parse(text) : text;
      const entries = parseAggregator(source, data);
      return { source, url, status: 'ok', observedAt: new Date(now()).toISOString(), entries };
    } catch {
      return { source, url, status: 'unavailable', observedAt: new Date(now()).toISOString(), entries: [] };
    }
  }));
}

// Merge aggregator entries into the scan, skipping hosts that a fresher or
// official source already covers (e.g. OpenRouter, Zhipu, Cloudflare).
function nameKey(item) {
  const raw = item.catalog?.vendor ?? item.provider ?? item.title ?? item.id ?? '';
  return String(raw).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '');
}

// 去重次序：提供方名称 → 目标域名。官方已核对页先落位，目录候选与聚合数据后到，
// 因此同域名的未核对条目不会挤掉官方核验结果。
export function mergeAggregatorEntries(opportunities, results, { limit = 400 } = {}) {
  const seenHosts = new Set(opportunities.map(item => hostOf(item.claimUrl ?? item.officialUrl ?? item.catalog?.claimUrl)).filter(Boolean));
  const seenNames = new Set(opportunities.map(nameKey).filter(Boolean));
  const merged = [...opportunities];
  for (const result of results) {
    for (const entry of result.entries) {
      if (merged.length >= limit) break;
      const host = hostOf(entry.claimUrl ?? entry.catalog?.claimUrl ?? entry.officialUrl);
      // 没有任何跳转目标（领取页或官方页）的条目不可操作，不收进集市。
      if (!host) continue;
      const name = nameKey(entry);
      if (name && seenNames.has(name)) continue;
      if (host && seenHosts.has(host)) continue;
      if (name) seenNames.add(name);
      if (host) seenHosts.add(host);
      merged.push({ ...entry, observedAt: entry.observedAt ?? result.observedAt });
    }
  }
  return merged;
}
