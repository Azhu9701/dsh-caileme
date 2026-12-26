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
  return { accounts: allXAccounts(), feed, verifiedAt: X_SOURCES_VERIFIED_AT };
}
