// 采了么「X 羊毛」信息源：人工核实过的知名羊毛/线报 X 账号 + 由 Grok Bot（或其它收集器）
// 写入本机 profile 的收集结果（profile/caileme/x-feed.json）。
//
// 边界：这里只做静态账号目录与离线 feed 读取，不抓 X（X 需要登录，插件不碰账号凭据）。
// feed 里的条目都是「线索」，未经核实，链接必须是 x.com / twitter.com 的帖子链接。

export const X_SOURCES_VERIFIED_AT = '2026-12-27';

// 一手核实：公开搜索里能直接看到这些账号的羊毛/额度类原帖（2026-12）。
export const X_CORE_ACCOUNTS = [
  { handle: 'fanfankp', name: 'fanfan', focus: '「今日羊毛汇总」每日 AI 免费额度 / 活动 / 兑换码精选', evidence: '今日羊毛汇总帖（2026-12-25）' },
  { handle: 'BIANHAI123', name: '黑皮K · AI / 美股 & 创业', focus: 'AI 限时大羊毛与免绑卡生图/视频/配音白嫖总表', evidence: '20 个 AI 限时大羊毛帖（2026-12-26）' },
  { handle: 'GeekCatX', name: '知识猫 AI 实验室', focus: '免费额度、Qoder / 视频模型试用、Agent 配置', evidence: 'Muse Video / Qoder 免费额度帖' },
  { handle: '0xjackkk', name: '贝吉塔 Again', focus: '白嫖云服务器清单、ChatGPT Plus 等订阅优惠', evidence: '2026 新手白嫖云服务器清单帖' },
  { handle: 'aiwarts', name: 'aiwarts', focus: 'AI HOT（全网免费 Token 监控）二开与播报', evidence: 'AI HOT 图像/视频类扩展帖' },
];

// 来自第三方监控清单「AI 羊毛站」的 18 个 X 监控信源（aiyangmaozhan.com/sources，页面标注 2026-12-23 起暂停自动更新）。
// 只是对方站点的判断，未逐个核实，按「待核对」展示。
export const X_WATCH_ACCOUNTS = [
  { handle: 'KevinWwwrz', name: 'KevinWwwrz', focus: '高纯度 AI 羊毛与开发者额度情报（对方标注历史有效率 93%）', tone: 'S' },
  { handle: 'linkeverythingy', name: 'linkeverythingy', focus: '国内与海外 AI 福利精选整理（84%）', tone: 'S' },
  { handle: 'NiuOnAI', name: 'NiuOnAI', focus: '高纯度 AI 工具与免费额度情报（94%）', tone: 'S' },
  { handle: 'jhl880617', name: 'jhl880617', focus: 'AI 优惠与实用羊毛线索（100%）', tone: 'S' },
  { handle: 'ShuaiMaLong', name: 'ShuaiMaLong', focus: '高频中文 AI 羊毛与热点跟进', tone: 'S' },
  { handle: 'WojakTheDev', name: 'WojakTheDev', focus: '海外 AI 编程与 API 额度线索', tone: 'S', lang: 'en' },
  { handle: 'mollicksoif9', name: 'mollicksoif9', focus: '英文 AI 额度与工具福利（92%）', tone: 'S', lang: 'en' },
  { handle: 'itsjdraven', name: 'itsjdraven', focus: '英文开发者算力与 AI 福利（95%）', tone: 'S', lang: 'en' },
  { handle: 'CallMeCSZ', name: 'CallMeCSZ', focus: 'AI Agent 与云算力免费额度线报（88%）', tone: 'S', lang: 'en' },
  { handle: 'WuRichard_', name: 'WuRichard_', focus: '英文 AI 优惠与开发者福利线索（79%）', tone: 'S', lang: 'en' },
  { handle: 'beingsalluu', name: 'beingsalluu', focus: '学生优惠与 AI 工具免费活动线索', tone: 'S', lang: 'en' },
  { handle: 'calbuldelis69', name: 'calbuldelis69', focus: '高纯度 AI 免费额度与活动线索（96%）', tone: 'S', lang: 'en' },
  { handle: 'ai_fengshou', name: 'ai_fengshou', focus: '黑客松与低价订阅首发（关键词过滤）', tone: 'B' },
  { handle: 'hodu382759', name: 'hodu382759', focus: '一线大毛与漏洞首发（关键词过滤）', tone: 'B' },
  { handle: 'xulijian1994', name: 'xulijian1994', focus: '国内大模型活动与周免情报（关键词过滤）', tone: 'B' },
  { handle: 'knightleijun', name: 'knightleijun', focus: 'AI 工具与算力福利线报（关键词过滤）', tone: 'B' },
  { handle: 'gaoyy9', name: 'gaoyy9', focus: '云厂商与大模型试用线索（关键词过滤）', tone: 'B' },
  { handle: 'btcup99', name: 'btcup99', focus: '海外 AI 订阅与优惠线索（关键词过滤）', tone: 'B' },
];

// 「羊毛信息源网站」：Grok Bot「羊毛情报员」自己搜索并核对（2026-12-28 00:11），采了么逐个实测可访问（HTTP 200）。
// wired = 有公开 JSON/API 并已接入雷达（src/site-feeds.js）；already = 早已在采了么的 GitHub 聚合源里。
export const WELFARE_SITES = [
  {"id": "isaifree", "name": "isaifree · AI 免费吗", "url": "https://isaifree.cn/", "kind": "聚合站", "focus": "汇总约 60 个福利站和社区发布的 AI 福利与免费额度，另有官方额度重置与补偿事件", "access": "公开", "update": "每日", "feed": "https://isaifree.cn/api/v1/isaifree/products", "wired": true},
  {"id": "linux", "name": "LINUX DO 福利羊毛", "url": "https://linux.do/c/welfare/36.rss", "kind": "论坛", "focus": "社区一手福利帖：AI 免费额度、中转额度、公益码、会员与各类羊毛", "access": "公开", "update": "不定"},
  {"id": "tokenmost", "name": "TokenMost", "url": "https://tokenmost.com/", "kind": "聚合站", "focus": "AI 大模型免费额度、折扣码与低价情报，覆盖官方、Agent 平台、MaaS、算力与 token 中间商", "access": "公开", "update": "每日"},
  {"id": "hao", "name": "AI薅羊毛日报", "url": "https://hao.itis.chat/", "kind": "日报", "focus": "AI、软件、会员白嫖与海外精选羊毛线报，含免费 Token 与 VPS 云服务分类", "access": "公开", "update": "每日"},
  {"id": "tokenfbi", "name": "Token FBI · 免费 AI 额度情报站", "url": "https://token-fbi.com/", "kind": "聚合站", "focus": "免费大模型 API 与 AI 编程工具额度，分长期免费、限时活动和注册赠送", "access": "公开", "update": "每日", "feed": "https://token-fbi.com/data.json", "wired": true},
  {"id": "blog", "name": "AI薅羊毛实测", "url": "https://blog.8ooc.cn/", "kind": "日报", "focus": "AI 免费额度实测、便宜 API、官方限时活动、每日签到领积分与额度重置监控", "access": "公开", "update": "每日"},
  {"id": "qwqqq", "name": "气球 AI 导航 · Token 羊毛", "url": "https://qwqqq.cn/tokens", "kind": "导航", "focus": "大模型 API、编程助手和云算力免费额度，可按周期和免绑卡筛选", "access": "公开", "update": "每日"},
  {"id": "aihivetools", "name": "AI Hive 羊毛站", "url": "https://www.aihivetools.com/", "kind": "聚合站", "focus": "AI 免费额度与会员福利时刻表，含无需绑卡、开发者 API 额度和快过期福利", "access": "公开", "update": "每日", "wired": true},
  {"id": "aihot", "name": "AIHOT · Token 羊毛", "url": "https://aihot.news/free-tokens", "kind": "聚合站", "focus": "大模型免费额度与免费 API，含每日签到积分与重置监控", "access": "公开", "update": "每日", "wired": true},
  {"id": "aifactbase", "name": "AI情报站 · AI 免费额度追踪", "url": "https://aifactbase.com/free-credits/", "kind": "聚合站", "focus": "各平台 AI 免费额度、新户赠额与长期免费档，标注绑卡或实名门槛和核验日期", "access": "公开", "update": "每日", "feed": "https://aifactbase.com/data/quota.json", "wired": true},
  {"id": "aitujian", "name": "AI图鉴 · 免费 AI API 额度总表", "url": "https://aitujian.cn/free-ai-api.html", "kind": "聚合站", "focus": "仍有效的免费 AI API 与模型额度，分国内和海外，含限速与领取步骤", "access": "公开", "update": "每日", "wired": true},
  {"id": "aiyangmao", "name": "AI 羊毛情报站", "url": "https://aiyangmao.xyz/", "kind": "聚合站", "focus": "AI 免费额度、Token 额度、模型体验、工具试用、云 GPU 与教育优惠", "access": "公开", "update": "不定"},
  {"id": "zaiji100", "name": "羊毛雷达", "url": "https://zaiji100.github.io/yangmao-radar/", "kind": "GitHub清单", "focus": "聚合线报酷、Linux.do、V2EX、NodeSeek 等来源，含免费 API/Token 与云服务器/VPS 分类", "access": "公开", "update": "每日"},
  {"id": "nodeseek", "name": "NodeSeek 情报版块", "url": "https://www.nodeseek.com/categories/info", "kind": "论坛", "focus": "主机与开发者社区情报：免费 VPS、AI 优惠、抽奖与商家活动", "access": "公开", "update": "不定"},
  {"id": "new", "name": "线报酷", "url": "https://new.xianbao.fun/docs/api", "kind": "API", "focus": "汇总多个线报频道的实时线报，以生活购物为主，可用关键词筛 AI、免费和会员类", "access": "公开", "update": "不定"},
  {"id": "aifree", "name": "aifree.dev", "url": "https://aifree.dev/offers", "kind": "聚合站", "focus": "免费 AI 工具、API credits、编程、学生与初创额度，标注是否需绑卡", "access": "公开", "update": "每日"},
  {"id": "github", "name": "mnfst/awesome-free-llm-apis", "url": "https://github.com/mnfst/awesome-free-llm-apis", "kind": "GitHub清单", "focus": "长期免费的 LLM API 清单，适合作为免费额度基线", "access": "公开", "update": "不定", "already": true},
  {"id": "aicredits", "name": "AI Credits (aicredits.tech)", "url": "https://aicredits.tech/", "kind": "聚合站", "focus": "免费 AI credits、学生折扣、初创计划与优惠码，逐条记录资格与限制", "access": "公开", "update": "每周"},
  {"id": "hvoyai", "name": "禾维 AI · 免费羊毛", "url": "https://www.hvoyai.com/free-ai-credits/", "kind": "导航", "focus": "各平台免费 AI 额度汇总，同站另有免费 AI API 与免费兑换码页", "access": "公开", "update": "不定", "wired": true},
  {"id": "cloudcredits", "name": "CloudCredits.io", "url": "https://cloudcredits.io/", "kind": "聚合站", "focus": "初创工具、云服务与 SaaS 免费 credits 和折扣", "access": "公开", "update": "不定"},
];

export function allXAccounts() {
  return [
    ...X_CORE_ACCOUNTS.map(item => ({ ...item, group: 'core', verified: true, url: `https://x.com/${item.handle}` })),
    ...X_WATCH_ACCOUNTS.map(item => ({ ...item, group: 'watch', verified: false, url: `https://x.com/${item.handle}` })),
  ];
}

const HANDLE = /^[A-Za-z0-9_]{1,30}$/;
const STATUS_URL = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,30})\/status\/(\d{5,25})/;
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f]/;

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** 清洗 feed 文件：只留 x.com/twitter.com 的帖子链接和有限长度的文本，坏条目丢弃。 */
export function normalizeXFeed(raw) {
  const empty = { collectedAt: null, collector: '', items: [] };
  if (!raw || typeof raw !== 'object') return empty;
  const items = [];
  for (const item of Array.isArray(raw.items) ? raw.items : []) {
    if (!item || typeof item !== 'object') continue;
    const match = typeof item.url === 'string' ? item.url.match(STATUS_URL) : null;
    if (!match) continue;
    const handle = match[1];
    const title = cleanText(item.title, 140);
    const summary = cleanText(item.summary ?? item.text, 400);
    if (!title && !summary) continue;
    const postedAt = typeof item.postedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.postedAt) ? item.postedAt.slice(0, 10) : '';
    items.push({
      handle,
      url: item.url.split('?')[0],
      ...(title ? { title } : {}),
      ...(summary ? { summary } : {}),
      ...(postedAt ? { postedAt } : {}),
      ...(typeof item.accountName === 'string' && item.accountName.trim() ? { accountName: cleanText(item.accountName, 40) } : {}),
    });
    if (items.length >= 60) break;
  }
  return {
    collectedAt: typeof raw.collectedAt === 'string' && Number.isFinite(Date.parse(raw.collectedAt)) ? raw.collectedAt : null,
    collector: cleanText(raw.collector, 40),
    ...(raw.note === undefined ? {} : { note: cleanText(raw.note, 200) }),
    items,
  };
}

export async function readXFeed(file) {
  try {
    const { readFile } = await import('node:fs/promises');
    return normalizeXFeed(JSON.parse(await readFile(file, 'utf8')));
  } catch {
    return normalizeXFeed(null);
  }
}

export async function xSourcesSnapshot(file) {
  const feed = await readXFeed(file);
  return { accounts: allXAccounts(), sites: WELFARE_SITES, feed, verifiedAt: X_SOURCES_VERIFIED_AT };
}
