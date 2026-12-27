// 「每日签到」读取器：只读本机 magpie 的自动签到结果（~/.config/magpie）。
//
// magpie（yetone/magpie，本机 0.1.7749）自己会按设定时间给已登录的服务每日签到，
// 把每个账号的结果写在本机：
//   plugin-checkin.json      插件型服务（codearts / trae-cn / workbuddy / atomcode / qoder-cn / teleagent …）
//   <vendor>-checkin.json    内置型服务（workbuddy / trae / minimax / qoder / relay）
//   settings.json            签到时间 checkinAt、pluginCheckins 开关
// 本模块只读这些结果做展示：不读登录凭据、不发签到请求、不触发 magpie 的任何动作。
// 桌面端自带签到在 src/checkin-engine.js，会读取本机 App 登录态并向对应官方域名提交请求。
// 结果里的 outcome 来自 magpie：claimed 已领到 / done 今日无需再领 / ineligible 不符合条件 / failed 失败。

import { readFile, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DAY = 86_400_000;
const OFFSET = 8 * 3_600_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function shanghaiDay(nowMs = Date.now()) {
  return new Date(nowMs + OFFSET).toISOString().slice(0, 10);
}

export function addDays(dateStr, n) {
  const t = Date.parse(`${dateStr}T00:00:00+08:00`) + n * DAY;
  return new Date(t + OFFSET).toISOString().slice(0, 10);
}

export const PROVIDER_NAMES = {
  'workbuddy': '腾讯 WorkBuddy',
  'workbuddy-ai': '腾讯 WorkBuddy 国际版',
  'trae-cn': 'Trae CN',
  'trae': 'Trae',
  'codearts': '华为 CodeArts',
  'minimax': 'MiniMax Code',
  'qoder': 'Qoder',
  'qoder-cn': 'Qoder CN',
  'atomcode': 'AtomCode',
  'teleagent': '天翼 AI（TeleAgent）',
  'zcode': 'ZCode',
  'xiaohuanxiong': '商汤小浣熊',
  'officeace': 'OfficeAce',
  'lobsterai': '有道 LobsterAI',
  'relay': '中转站',
};

const ROOT_FILES = ['workbuddy-checkin.json', 'trae-checkin.json', 'minimax-checkin.json', 'qoder-checkin.json', 'relay-checkin.json'];

function outcomeRank(outcome) {
  return { claimed: 4, done: 3, failed: 2, ineligible: 1 }[outcome] ?? 0;
}

function normalizeEntry(raw, fallbackProvider, index) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.outcome !== 'string' || typeof raw.day !== 'string' || !DATE.test(raw.day)) return null;
  const credit = Number.isFinite(Number(raw.credit)) && Number(raw.credit) > 0 ? Number(raw.credit) : 0;
  const past = Array.isArray(raw.past)
    ? raw.past.filter(item => item && typeof item.day === 'string' && DATE.test(item.day) && typeof item.outcome === 'string')
      .map(item => ({
        day: item.day,
        outcome: item.outcome,
        ...(Number.isFinite(Number(item.credit)) && Number(item.credit) > 0 ? { credit: Number(item.credit) } : {}),
        ...(typeof item.msg === 'string' && item.msg ? { msg: item.msg.slice(0, 160) } : {}),
      }))
    : [];
  return {
    provider: typeof raw.provider === 'string' && raw.provider ? raw.provider : fallbackProvider,
    accountKey: `${fallbackProvider}:${index}`,
    day: raw.day,
    outcome: raw.outcome,
    ...(credit ? { credit } : {}),
    ...(typeof raw.msg === 'string' && raw.msg ? { msg: raw.msg.slice(0, 160) } : {}),
    ...(typeof raw.at === 'string' ? { at: raw.at } : {}),
    ...(Number.isFinite(Number(raw.streak)) && Number(raw.streak) > 0 ? { streak: Number(raw.streak) } : {}),
    past,
  };
}

function collectFromMap(map, fallbackProvider, out) {
  if (!map || typeof map !== 'object') return;
  let index = 0;
  for (const [key, raw] of Object.entries(map)) {
    // 键形如 "codearts|codearts#f3d5ce77"：竖线前是 provider；账号标识只用于计数，不往外传。
    const provider = fallbackProvider ?? (typeof key === 'string' && key.includes('|') ? key.split('|')[0] : null);
    if (!provider) continue;
    const entry = normalizeEntry(raw, provider, index);
    index += 1;
    if (entry) out.push(entry);
  }
}

function summarize(list, today) {
  // 一个 provider 下有多个账号：每个账号一条最新记录。
  const accounts = list.map((entry, index) => ({ entry, ordinal: index + 1 }));
  const todayEntries = accounts.filter(({ entry }) => entry.day === today);
  const bestToday = todayEntries.slice().sort((a, b) => outcomeRank(b.entry.outcome) - outcomeRank(a.entry.outcome))[0]?.entry;
  const status = !todayEntries.length ? 'pending' : bestToday.outcome;
  const todayCredit = todayEntries.reduce((sum, { entry }) => sum + (entry.outcome === 'claimed' ? entry.credit ?? 0 : 0), 0);
  const weekCredit = accounts.reduce((sum, { entry }) => sum + (entry.credit ?? 0) + entry.past.reduce((s, item) => s + (item.credit ?? 0), 0), 0);
  // 连续天数：优先用 magpie 算好的（如 WorkBuddy 的 streak）；没有就按可用历史（今天 + past 7 天）推。
  let streak = 0;
  const declared = accounts.map(({ entry }) => entry.streak ?? 0);
  if (Math.max(...declared) > 0) streak = Math.max(...declared);
  else {
    const doneDays = new Set();
    for (const { entry } of accounts) {
      const days = [entry, ...entry.past];
      for (const item of days) if (item.outcome === 'claimed' || item.outcome === 'done') doneDays.add(item.day);
    }
    let cursor = doneDays.has(today) ? today : addDays(today, -1);
    while (doneDays.has(cursor)) { streak += 1; cursor = addDays(cursor, -1); }
  }
  // 最近 14 天：一天内任一账号有 claimed/done 即算签上；积分按 claimed 的 credit 累加。
  const byDay = new Map();
  for (const { entry } of accounts) {
    for (const item of [entry, ...entry.past]) {
      const prev = byDay.get(item.day) ?? { done: false, credit: 0 };
      const done = prev.done || item.outcome === 'claimed' || item.outcome === 'done';
      const credit = prev.credit + (item.outcome === 'claimed' ? item.credit ?? 0 : 0);
      byDay.set(item.day, { done, credit });
    }
  }
  const last14 = [];
  for (let i = 13; i >= 0; i -= 1) {
    const date = addDays(today, -i);
    const info = byDay.get(date);
    last14.push({ date, done: Boolean(info?.done), credit: info?.credit ?? 0 });
  }
  const latestAt = accounts.map(({ entry }) => entry.at ?? '').filter(Boolean).sort().at(-1);
  const messages = todayEntries.map(({ entry }) => entry.msg).filter(Boolean);
  return {
    status,
    creditToday: todayCredit,
    weekCredit,
    streak,
    accounts: accounts.length,
    ...(messages[0] ? { message: messages[0] } : {}),
    ...(latestAt ? { at: latestAt } : {}),
    last14,
    accountsDetail: accounts.map(({ entry, ordinal }) => ({
      label: `账号 ${ordinal}`,
      day: entry.day,
      outcome: entry.outcome,
      ...(entry.credit ? { credit: entry.credit } : {}),
      ...(entry.msg ? { message: entry.msg } : {}),
      ...(entry.at ? { at: entry.at } : {}),
    })),
  };
}

export async function readMagpieCheckin({ configDir = join(homedir(), '.config', 'magpie'), now = Date.now } = {}) {
  const today = shanghaiDay(typeof now === 'function' ? now() : now);
  const entries = [];
  let sawFile = false;
  try {
    const files = (await readdir(configDir, { withFileTypes: true })).filter(item => item.isFile() && item.name.endsWith('.json')).map(item => item.name);
    const settings = await readJson(join(configDir, 'settings.json'));
    const checkinAt = typeof settings?.checkinAt === 'string' && /^\d{2}:\d{2}$/.test(settings.checkinAt) ? settings.checkinAt : '00:00';
    if (files.includes('plugin-checkin.json')) {
      sawFile = true;
      collectFromMap(await readJson(join(configDir, 'plugin-checkin.json')), null, entries);
    }
    for (const name of ROOT_FILES) {
      if (!files.includes(name)) continue;
      sawFile = true;
      const raw = await readJson(join(configDir, name));
      const vendor = name.replace('-checkin.json', '');
      if (Array.isArray(raw)) {
        raw.forEach((item, index) => { const entry = normalizeEntry(item, vendor, index); if (entry) entries.push(entry); });
      } else collectFromMap(raw, vendor, entries);
    }
    if (!sawFile) return { available: false, source: 'magpie', today, services: [] };
    const groups = new Map();
    for (const entry of entries) {
      if (!groups.has(entry.provider)) groups.set(entry.provider, []);
      groups.get(entry.provider).push(entry);
    }
    const services = [...groups.entries()].map(([id, list]) => {
      // 账号顺序固定：按 day 倒序再按 accountKey，保证「账号 1」稳定。
      list.sort((a, b) => String(b.day).localeCompare(String(a.day)) || a.accountKey.localeCompare(b.accountKey));
      const summary = summarize(list, today);
      return {
        id,
        name: PROVIDER_NAMES[id] ?? id,
        ...summary,
        accountsDetail: summary.accountsDetail,
      };
    }).sort((a, b) => outcomeRank(b.status) - outcomeRank(a.status) || b.creditToday - a.creditToday || a.name.localeCompare(b.name));
    const checkedToday = services.filter(item => item.status === 'claimed' || item.status === 'done').length;
    const failed = services.filter(item => item.status === 'failed').length;
    const pending = services.filter(item => item.status === 'pending').length;
    return { available: true, source: 'magpie', checkinAt, today, checkedToday, failed, pending, total: services.length, services };
  } catch {
    return { available: false, source: 'magpie', today, services: [] };
  }
}

async function readJson(file) {
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { return null; }
}
