// 采了么自带签到的 provider（第二批）：WPS 灵犀、AStudio（星火）。
// 凭据全部只读自本机 App 的登录态，只在内存里用于当次请求，不落盘、不写回、不续期。
// 接口与流程参考 dsh-checkin-all（MIT，Copyright (c) 2026 AIcivilization，lib/providers/lingxi.js、astudio.js）。

import { readFile, access } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function shanghaiDay(nowMs = Date.now()) {
  return new Date(nowMs + 8 * 3_600_000).toISOString().slice(0, 10);
}

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

// ───────────────────────── WPS 灵犀 ─────────────────────────

const LINGXI_HOST = 'https://lingxi.wps.cn';
const LINGXI_TASK_KEY = 'daily_check_in';
const LINGXI_HEADERS = {
  accept: 'application/json',
  'content-type': 'application/json',
  referer: `${LINGXI_HOST}/`,
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) WPSLingxi/1.3.31 Chrome/120.0.0.0 Safari/537.36',
};

export function lingxiDataDir(home = homedir(), platform = process.platform) {
  if (platform === 'darwin') return join(home, 'Library', 'Application Support', 'WPS 灵犀');
  if (platform === 'win32') return join(home, 'AppData', 'Roaming', 'WPS 灵犀');
  return join(home, '.config', 'WPS 灵犀');
}

async function readLingxiSid(cookieDb) {
  let DatabaseSync;
  const orig = process.emitWarning;
  process.emitWarning = (warning, ...rest) => {
    const text = typeof warning === 'string' ? warning : warning?.message || '';
    if (/SQLite is an experimental feature/i.test(text)) return;
    return orig.call(process, warning, ...rest);
  };
  try { ({ DatabaseSync } = await import('node:sqlite')); } finally { process.emitWarning = orig; }
  const db = new DatabaseSync(cookieDb, { readOnly: true });
  try {
    const rows = db.prepare("SELECT host_key, name, value, length(encrypted_value) AS enc FROM cookies WHERE name = 'wps_sid'").all();
    if (!rows.length) throw new Error('灵犀的 Cookies 里没有 wps_sid，先在灵犀里登录一次');
    const plain = rows.filter(row => row.value && String(row.value).length > 0);
    const pick = plain.find(row => row.host_key === 'lingxi.wps.cn') || plain.find(row => String(row.host_key || '').endsWith('.wps.cn') || String(row.host_key || '') === 'wps.cn') || plain[0];
    if (!pick) throw new Error('灵犀的 wps_sid 是加密存的，读不出来；在灵犀里重新登录一次即可');
    return String(pick.value);
  } finally {
    try { db.close(); } catch { /* 忽略 */ }
  }
}

/** 把「签到任务」响应归一成：今天是否可领、今天已领多少、连续天数。 */
export function normalizeLingxi(tasksJson) {
  const data = tasksJson?.data ?? {};
  const task = Array.isArray(data.tasks) ? data.tasks.find(item => item && item.task_key === LINGXI_TASK_KEY) : null;
  if (!task) throw new Error('灵犀的任务列表里没有每日签到（接口可能改版了）');
  const extra = task.extra ?? {};
  const days = Array.isArray(extra.check_in_days) ? extra.check_in_days : [];
  const today = days.find(day => Number(day.day) === Number(extra.today_day));
  const taskStatus = String(task.status ?? '').toLowerCase();
  const claimedToday = ['claimed', 'done', 'finished'].includes(taskStatus) || today?.status === 'claimed';
  const reward = Number(extra.today_reward) || (today ? Number(today.reward) || 0 : 0);
  return {
    claimable: !claimedToday,
    claimedToday,
    reward,
    todayDay: Number(extra.today_day) || 0,
    consecutiveDays: Number(extra.consecutive_days) || 0,
    accountCredits: Number(data.total_claimed_credits) || 0,
  };
}

export function createLingxiProvider({ now = Date.now, fetch = globalThis.fetch, home = homedir(), platform = process.platform, env = process.env } = {}) {
  const dataDir = () => env.LINGXI_DATA_DIR || lingxiDataDir(home, platform);
  const cookieDb = () => join(dataDir(), 'Cookies');

  async function call(path, { method = 'GET', sid, body } = {}) {
    const response = await fetch(`${LINGXI_HOST}${path}`, {
      method,
      headers: { ...LINGXI_HEADERS, cookie: `wps_sid=${sid}` },
      ...(method === 'POST' ? { body: body === undefined ? '{}' : JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* 非 JSON */ }
    if (!response.ok || !json) throw new Error(`灵犀接口返回 HTTP ${response.status}`);
    if (json.result && json.result !== 'ok') throw new Error(json.hint || json.msg || `灵犀接口报错（${json.result}）`);
    return json;
  }

  return {
    id: 'lingxi',
    name: 'WPS 灵犀',
    unit: '智点',
    url: 'https://lingxi.wps.cn/',
    hint: '读取本机 WPS 灵犀的登录 Cookie（只读）；没装或没登录时请先打开灵犀登录一次',
    async detect() {
      if (!(await exists(cookieDb()))) return { loggedIn: false, accounts: 0, detail: '未检测到本机 WPS 灵犀登录' };
      try {
        await readLingxiSid(cookieDb());
        return { loggedIn: true, accounts: 1, detail: '本机检测到 1 个账号' };
      } catch (error) {
        return { loggedIn: false, accounts: 0, detail: String(error?.message ?? error).slice(0, 120) };
      }
    },
    async checkin() {
      if (!(await exists(cookieDb()))) return { ok: false, outcome: 'not_logged_in', accounts: [], message: '未检测到本机 WPS 灵犀登录：打开灵犀登录一次再来' };
      let sid;
      try { sid = await readLingxiSid(cookieDb()); } catch (error) { return { ok: false, outcome: 'not_logged_in', accounts: [], message: String(error?.message ?? error).slice(0, 160) }; }
      const before = normalizeLingxi(await call('/api/public/v1/tasks', { sid }));
      if (!before.claimable) {
        return { ok: true, outcome: 'already', accounts: [{ label: '账号 1', outcome: 'already', message: `今天已签（连续 ${before.consecutiveDays} 天）` }], message: `今天已签过（第 ${before.todayDay} 天，连续 ${before.consecutiveDays} 天）` };
      }
      const claimed = await call(`/api/public/v1/tasks/${LINGXI_TASK_KEY}/claim`, { method: 'POST', sid });
      const cdata = claimed.data ?? {};
      const points = Number(cdata.reward_amount) || before.reward || 0;
      // 回读确认：再拉一次任务列表，看今天是否变成已领。
      let after;
      try { after = normalizeLingxi(await call('/api/public/v1/tasks', { sid })); } catch { after = null; }
      if (!after || !after.claimedToday) {
        return { ok: true, outcome: 'unknown', accounts: [{ label: '账号 1', outcome: 'unknown', message: '已请求领取但回读未见今日已签' }], message: '已请求领取但回读未见今日已签，暂不重复提交' };
      }
      const message = `第 ${after.todayDay} 天 +${points} 智点${after.consecutiveDays > 1 ? `（连续 ${after.consecutiveDays} 天）` : ''}`;
      return { ok: true, outcome: 'claimed', credit: points, accounts: [{ label: '账号 1', outcome: 'claimed', credit: points, message }], message };
    },
  };
}

// ───────────────────────── AStudio（星火） ─────────────────────────

const ASTUDIO_BASE = 'https://agent.xfyun.cn/xingchen-studio/';
const ASTUDIO_DAILY = 'DAILY_REWARD_DIALOG';

export function astudioStateDir(home = homedir(), platform = process.platform) {
  if (platform === 'darwin') return join(home, '.acode', 'acode', 'userdata');
  if (platform === 'win32') return join(home, 'AppData', 'Roaming', 'acode', 'acode', 'userdata');
  return join(home, '.config', 'acode', 'acode', 'userdata');
}

async function readAstudioSession(file) {
  try {
    const raw = JSON.parse(await readFile(file, 'utf8'));
    if (!raw || typeof raw !== 'object' || typeof raw.accountId !== 'string' || typeof raw.token !== 'string') return null;
    return raw;
  } catch { return null; }
}

function astudioCookie(session) {
  return [
    session.ssoSessionId ? `ssoSessionId=${session.ssoSessionId}` : null,
    session.ssoSessionId ? `sso_sessionid=${session.ssoSessionId}` : null,
    `account_id=${session.accountId}`,
    `token=${session.token}`,
  ].filter(Boolean).join('; ');
}

async function astudioVersion(home, env) {
  if (env.ASTUDIO_VERSION) return String(env.ASTUDIO_VERSION);
  try {
    const plist = await readFile(join(home, 'Library', 'Application Support', 'AStudio.app', 'Contents', 'Info.plist'), 'utf8').catch(() => null)
      || await readFile('/Applications/AStudio.app/Contents/Info.plist', 'utf8').catch(() => null);
    const match = plist?.match(/<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/);
    if (match?.[1]) return match[1].trim();
  } catch { /* 忽略 */ }
  return '3.5.5';
}

export function createAstudioProvider({ now = Date.now, fetch = globalThis.fetch, home = homedir(), platform = process.platform, env = process.env } = {}) {
  const sessionFile = () => join(env.ASTUDIO_DATA_DIR || astudioStateDir(home, platform), 'astron-session.json');

  async function call(path, { method = 'GET', session, body } = {}) {
    const response = await fetch(new URL(path, ASTUDIO_BASE), {
      method,
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        clientType: platform === 'win32' ? '21' : '22',
        studioVersion: await astudioVersion(home, env),
        cookie: astudioCookie(session)
      },
      ...(method === 'POST' ? { body: body === undefined ? '{}' : JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* 非 JSON */ }
    if (!response.ok || !json) throw new Error(`AStudio 接口返回 HTTP ${response.status}`);
    if (json.flag !== true || json.code !== 0) {
      const message = typeof json.desc === 'string' && json.desc.trim() ? json.desc : 'AStudio 接口报错';
      throw new Error(response.status === 401 || response.status === 403 || json.code === 1002 || json.code === 1005 ? `${message}（登录可能已过期，请打开 AStudio 重新登录）` : message);
    }
    return json.data;
  }

  async function pendingDailyPopup(session) {
    const popups = await call('client-popups/pending', { session });
    const list = Array.isArray(popups) ? popups : Array.isArray(popups?.items) ? popups.items : [];
    return list.find(item => item && item.componentType === ASTUDIO_DAILY) ?? null;
  }

  return {
    id: 'astudio',
    name: 'AStudio（星火）',
    unit: '积分',
    url: 'https://agent.xfyun.cn/xingchen-studio/',
    hint: '读取本机 AStudio 的登录状态（只读）；没装或没登录时请先打开 AStudio 登录一次',
    async detect() {
      const file = sessionFile();
      if (!(await exists(file))) return { loggedIn: false, accounts: 0, detail: '未检测到本机 AStudio 登录' };
      const session = await readAstudioSession(file);
      return session ? { loggedIn: true, accounts: 1, detail: '本机检测到 1 个账号' } : { loggedIn: false, accounts: 0, detail: 'AStudio 会话文件读不出来' };
    },
    async checkin() {
      const session = await readAstudioSession(sessionFile());
      if (!session) return { ok: false, outcome: 'not_logged_in', accounts: [], message: '未检测到本机 AStudio 登录：打开 AStudio 登录一次再来' };
      const popup = await pendingDailyPopup(session);
      if (!popup) {
        return { ok: true, outcome: 'already', accounts: [{ label: '账号 1', outcome: 'already', message: '今天没有待领的每日积分' }], message: '今天没有待领的每日积分（已到账或当前套餐不含）' };
      }
      await call('client-popups/complete', { method: 'POST', session, body: { popupId: popup.popupId, instanceKey: popup.instanceKey } });
      const points = Number(popup.payload?.points) || 0;
      // 回读：弹窗应当消失。回读失败（抛错）与「没有待领弹窗」要区分开。
      let remaining;
      try { remaining = await pendingDailyPopup(session); }
      catch {
        return { ok: true, outcome: 'unknown', accounts: [{ label: '账号 1', outcome: 'unknown', message: '已请求领取但回读失败' }], message: '已请求领取但回读失败，暂不重复提交' };
      }
      if (remaining) {
        return { ok: true, outcome: 'unknown', accounts: [{ label: '账号 1', outcome: 'unknown', message: '已请求领取但回读仍有待领弹窗' }], message: '已请求领取但回读仍有待领弹窗，暂不重复提交' };
      }
      const message = points ? `+${points} 积分` : '已领取每日积分';
      return { ok: true, outcome: 'claimed', credit: points, accounts: [{ label: '账号 1', outcome: 'claimed', credit: points, message }], message };
    },
  };
}

