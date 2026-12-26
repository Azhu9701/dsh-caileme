// 采了么自带的每日签到引擎：不依赖 magpie，读本机 App 自己保存的登录态，每天按北京时间签到一次。
//
// 安全边界：
// - 凭据只在内存里用一次：不写回 App 的凭据文件、不记进 state、不进任何返回值/日志；
//   返回与落盘的只有「今天签没签、得了多少、失败原因」。
// - 先查状态再领：已签就不领；领完回读一次状态确认，回读不到就记「未知」并不再重复提交。
// - 自动签到可以全局暂停；手动「立即签到」只在用户点击时执行。
// - 只做能拿到明确回执的服务；登录态失效时给出去对应 App 重新登录的提示，不替用户登录。
//
// Trae CN 的本地登录态读取与解密算法移植自 dsh-checkin-all（MIT，Copyright (c) 2026 AIcivilization，
// lib/providers/trae.js；原算法来自 G57651/dsh-dual-checkin，MIT），并删去了它写回/续期凭据的部分。

import { createCipheriv, createDecipheriv, createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, stat, mkdir, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createLingxiProvider, createAstudioProvider } from './checkin-providers.js';

const DAY = 86_400_000;
const OFFSET = 8 * 3_600_000;
export const CHECKIN_GATE = '09:00';

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

export function shanghaiDay(nowMs = Date.now()) {
  return new Date(nowMs + OFFSET).toISOString().slice(0, 10);
}

export function addDaysForTest(dateStr, n) {
  const t = Date.parse(`${dateStr}T00:00:00+08:00`) + n * DAY;
  return new Date(t + OFFSET).toISOString().slice(0, 10);
}

export function gateAt(nowMs) {
  return Date.parse(`${shanghaiDay(nowMs)}T${CHECKIN_GATE}:00+08:00`);
}

// ───────────────────────── Trae CN ─────────────────────────

const TRAE_API = 'https://api.trae.cn';
const AUTH_KEY = 'iCubeAuthInfo://icube.cloudide';
const DEVICE_PREFIX = 'iCubeAuthInfo://icube-dc:';
const APPS = ['TRAE SOLO CN', 'Trae CN', 'Trae', 'TRAE SOLO'];
const SALT_A = Uint8Array.from([82, 9, 106, 213, 48, 54, 165, 56, 191, 64, 163, 158, 129, 243, 215, 251, 124, 227, 57, 130, 155, 47, 255, 135, 52, 142, 67, 68, 196, 222, 233, 203, 84, 123, 148, 50, 166, 194, 35, 61, 238, 76, 149, 11, 66, 250, 195, 78, 8, 46, 161, 102, 40, 217, 36, 178, 118, 91, 162, 73, 109, 139, 209, 37]);
const SALT_B = Uint8Array.from([31, 221, 168, 51, 136, 7, 199, 49, 177, 18, 16, 89, 39, 128, 236, 95, 96, 81, 127, 169, 25, 181, 74, 13, 45, 229, 122, 159, 147, 201, 156, 239, 160, 224, 59, 77, 174, 42, 245, 176, 200, 235, 187, 60, 131, 83, 153, 97, 23, 43, 4, 126, 186, 119, 214, 38, 225, 105, 20, 99, 85, 33, 12, 125]);
const SALT_C = Uint8Array.from([191, 192, 216, 250, 122, 246, 220, 97, 31, 254, 98, 27, 8, 72, 71, 176, 135, 99, 96, 18, 127, 101, 203, 104, 211, 102, 191, 125, 37, 72, 150, 156, 51, 229, 121, 35, 17, 153, 141, 177, 110, 131, 150, 128, 172, 255, 254, 6, 18, 140, 55, 62, 236, 249, 135, 64, 135, 12, 117, 4, 89, 149, 168, 209]);
const SALT_D = Uint8Array.from([246, 204, 26, 232, 232, 70, 129, 109, 223, 146, 169, 242, 23, 241, 105, 145, 50, 196, 165, 42, 254, 120, 3, 54, 244, 207, 209, 85, 53, 6, 138, 106, 175, 148, 31, 204, 186, 186, 165, 182, 87, 142, 49, 10, 39, 110, 26, 154, 86, 56, 173, 125, 18, 64, 198, 225, 99, 99, 83, 82, 191, 134, 76, 170]);

const xor = (a, b) => Buffer.from(a.map((v, i) => v ^ (b[i] ?? 0)));
const HEADER_AES = Buffer.from([116, 99, 5, 16, 0, 0]);
const HEADER_AES_PRIVATE = Buffer.from([18, 57, 32, 32, 2, 3]);

/** 解开 Trae storage.json 里的加密信封（与 checkin-all 相同的格式）。导出给测试。 */
export function decryptStorageValue(encoded) {
  const buf = Buffer.from(encoded, 'base64');
  if (buf.length <= 102) throw new Error('Trae 登录信息太短');
  const header = buf.subarray(0, 6);
  const kind = header.equals(HEADER_AES) ? 'aes' : header.equals(HEADER_AES_PRIVATE) ? 'aes-private' : null;
  if (!kind) throw new Error('Trae 登录信息的加密格式不认识');
  const salt = kind === 'aes-private' ? xor(SALT_C, SALT_D) : xor(SALT_A, SALT_B);
  const first = createHash('sha512').update(buf.subarray(6, 38)).digest();
  const derived = createHash('sha512').update(Buffer.concat([first, salt])).digest();
  const decipher = createDecipheriv('aes-128-cbc', derived.subarray(0, 16), derived.subarray(16, 32));
  const out = Buffer.concat([decipher.update(buf.subarray(38)), decipher.final()]);
  if (out.length < 64) throw new Error('Trae 登录信息解开后太短');
  const plain = out.subarray(64);
  if (!out.subarray(0, 64).equals(createHash('sha512').update(plain).digest())) throw new Error('Trae 登录信息校验不通过');
  return plain.toString('utf8');
}

/** 测试用：按同样格式造一个信封。 */
export function encryptStorageValue(plain, kind = 'aes') {
  const salt = kind === 'aes-private' ? xor(SALT_C, SALT_D) : xor(SALT_A, SALT_B);
  const middle = Buffer.from(Array.from({ length: 32 }, (_, i) => (i * 7 + 3) & 0xff));
  const first = createHash('sha512').update(middle).digest();
  const derived = createHash('sha512').update(Buffer.concat([first, salt])).digest();
  const text = Buffer.from(plain);
  const body = Buffer.concat([createHash('sha512').update(text).digest(), text]);
  const cipher = createCipheriv('aes-128-cbc', derived.subarray(0, 16), derived.subarray(16, 32));
  const encrypted = Buffer.concat([cipher.update(body), cipher.final()]);
  return Buffer.concat([kind === 'aes-private' ? HEADER_AES_PRIVATE : HEADER_AES, middle, encrypted]).toString('base64');
}

function tokenAccountId(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString());
    const id = payload.data?.id ?? payload.sub;
    return id === undefined || id === null || id === '' ? undefined : String(id);
  } catch {
    return undefined;
  }
}

function appDataRoots(home, platform = process.platform, env = process.env) {
  if (platform === 'darwin') return [join(home, 'Library', 'Application Support')];
  if (platform === 'win32') return [...new Set([env.APPDATA, join(home, 'AppData', 'Roaming')].filter(Boolean))];
  return [env.XDG_CONFIG_HOME || join(home, '.config')];
}

/** 只读本机 Trae 的登录态（桌面 App / CLI），按账号去重；不写回、不续期。 */
export async function findTraeCredentials(home = homedir(), platform = process.platform, env = process.env) {
  const found = [];
  for (const root of appDataRoots(home, platform, env)) {
    for (const app of APPS) {
      const file = join(root, app, 'User', 'globalStorage', 'storage.json');
      try {
        const storage = JSON.parse(await readFile(file, 'utf8'));
        const raw = storage[AUTH_KEY];
        if (typeof raw !== 'string' || !raw.trim()) continue;
        const text = raw.trim().startsWith('{') ? raw : decryptStorageValue(raw);
        const auth = JSON.parse(text);
        const token = auth.token || auth.accessToken;
        if (!token) continue;
        const dc = Object.keys(storage).find(key => key.startsWith(DEVICE_PREFIX));
        const accountId = auth.userId !== undefined && auth.userId !== null && auth.userId !== '' ? String(auth.userId) : tokenAccountId(token);
        found.push({ token, deviceId: dc ? dc.slice(DEVICE_PREFIX.length) : String(storage['telemetry.devDeviceId'] ?? ''), source: app, ...(accountId ? { accountId } : {}) });
      } catch {
        // 没装、读不了或解不开：看下一个
      }
    }
  }
  for (const dir of ['.trae-cn', '.trae']) {
    try {
      const text = (await readFile(join(home, dir, 'trae-jwt-token'), 'utf8')).trim();
      const token = text.startsWith('{') ? String(JSON.parse(text).token ?? '') : text;
      if (token.split('.').length !== 3) continue;
      const accountId = tokenAccountId(token);
      found.push({ token, deviceId: '', source: `~/${dir}`, ...(accountId ? { accountId } : {}) });
    } catch { /* 没有 */ }
  }
  for (const dir of ['.trae', '.trae-cn']) {
    try {
      const auth = JSON.parse(await readFile(join(home, dir, 'cli', 'auth.json'), 'utf8'));
      const t = auth?.trae;
      const token = typeof t?.access_token === 'string' ? t.access_token.trim() : '';
      if (token.split('.').length !== 3) continue;
      if (t.region !== undefined && String(t.region).toUpperCase() !== 'CN') continue;
      const uid = t.user_id;
      const accountId = uid !== undefined && uid !== null && uid !== '' ? String(uid) : tokenAccountId(token);
      const deviceId = typeof t.personal_device?.device_id === 'string' ? t.personal_device.device_id : '';
      found.push({ token, deviceId, source: 'Trae CLI', ...(accountId ? { accountId } : {}) });
    } catch { /* 没装 CLI、没登录或读不了 */ }
  }
  const groups = new Map();
  for (const credential of found) {
    const key = credential.accountId ?? `?${credential.source}`;
    groups.set(key, [...(groups.get(key) ?? []), credential]);
  }
  return [...groups.values()].map(group => group.slice().sort((a, b) => Number(Boolean(b.deviceId)) - Number(Boolean(a.deviceId)))[0]);
}

function traeHeaders(credential) {
  return {
    authorization: `Cloud-IDE-JWT ${credential.token}`,
    'content-type': 'application/json',
    'user-agent': 'VSCode 1.107.1 (TRAE SOLO CN)',
    'x-user-region': 'CN',
    'package-type': 'stable_cn',
    'x-lscbd-aid': '787976',
    'x-lscbd-platform': 'windows',
    'app-version': '0.1.51',
    accept: '*/*',
    'x-request-id': randomUUID().replace(/-/g, ''),
    'x-device-brand': 'To be filled by O.E.M.',
    'x-device-type': 'windows',
    'x-lgw-req-sdk-type': '3',
    ...(credential.deviceId ? { 'x-device-id': credential.deviceId } : {}),
  };
}

async function traePost(credential, path, fetch) {
  const res = await fetch(`${TRAE_API}${path}`, { method: 'POST', headers: traeHeaders(credential), body: '{}', signal: AbortSignal.timeout(20_000) });
  const text = await res.text();
  if (res.status === 401 || res.status === 403) throw new Error(`Trae 登录已过期（HTTP ${res.status}），请打开 Trae 重新登录`);
  if (!res.ok) throw new Error(`Trae HTTP ${res.status}`);
  return text ? JSON.parse(text) : {};
}

/** 今天签没签、签到送多少。 */
export async function traeStatus(credential, fetch = globalThis.fetch) {
  const r = await traePost(credential, '/trae/api/v2/ug/checkin_credits/status', fetch);
  if (r.code && r.code !== 0) throw new Error(`Trae 查询签到状态失败（code ${String(r.code)}）${/1001|authent/i.test(String(r.message ?? r.code)) ? '，登录可能已过期，请重新登录 Trae' : ''}`);
  const d = typeof r.data === 'object' && r.data !== null ? r.data : r;
  const credits = (typeof d.credits === 'number' ? d.credits : 0) + (typeof d.extra_credits === 'number' ? d.extra_credits : 0);
  return { checkedIn: d.checked_in === true, ...(credits ? { credits } : {}) };
}

/** 查状态 → 未签才领 → 回读确认。返回 { outcome: 'claimed'|'already'|'unknown'|'failed', credit?, message } */
export async function traeCheckinAccount(credential, fetch = globalThis.fetch) {
  const before = await traeStatus(credential, fetch);
  if (before.checkedIn) return { outcome: 'already', message: '今天已签过' };
  const r = await traePost(credential, '/trae/api/v2/ug/checkin_credits/claim', fetch);
  if (r.code !== undefined && r.code !== 0) throw new Error(`Trae 签到失败（code ${String(r.code)}）`);
  // 回读：领完再查一次状态；读不到就不下「已签」的结论，也不重复提交。
  try {
    const after = await traeStatus(credential, fetch);
    if (!after.checkedIn) return { outcome: 'unknown', message: '已请求领取但回读未见今日签到，暂不重复提交' };
  } catch {
    return { outcome: 'unknown', message: '已请求领取但回读失败，暂不重复提交' };
  }
  return { outcome: 'claimed', ...(before.credits ? { credit: before.credits } : {}), message: before.credits ? `+${before.credits} 积分` : '已签到' };
}

export function createTraeProvider({ now = Date.now, fetch = globalThis.fetch, home = homedir(), platform = process.platform, env = process.env } = {}) {
  return {
    id: 'trae',
    name: 'Trae CN',
    unit: '积分',
    url: 'https://www.trae.cn/',
    hint: '读取本机 Trae CN 的登录态（只读）；没装或没登录时请先打开 Trae 登录一次',
    async detect() {
      const credentials = await findTraeCredentials(home, platform, env);
      return { loggedIn: credentials.length > 0, accounts: credentials.length, detail: credentials.length ? `本机检测到 ${credentials.length} 个账号` : '未检测到本机 Trae 登录' };
    },
    async checkin() {
      const credentials = await findTraeCredentials(home, platform, env);
      if (!credentials.length) return { ok: false, outcome: 'not_logged_in', accounts: [], message: '未检测到本机 Trae 登录：打开 Trae 登录一次再来' };
      const accounts = [];
      let claimed = 0;
      let already = 0;
      let unknown = 0;
      let credit = 0;
      for (let i = 0; i < credentials.length; i += 1) {
        const label = `账号 ${i + 1}`;
        try {
          const r = await traeCheckinAccount(credentials[i], fetch);
          if (r.outcome === 'claimed') { claimed += 1; credit += r.credit ?? 0; }
          else if (r.outcome === 'already') already += 1;
          else unknown += 1;
          accounts.push({ label, outcome: r.outcome, ...(r.credit ? { credit: r.credit } : {}), message: r.message });
        } catch (error) {
          accounts.push({ label, outcome: 'failed', message: String(error?.message ?? error).slice(0, 160) });
        }
      }
      const failed = accounts.filter(item => item.outcome === 'failed').length;
      const outcome = claimed > 0 ? 'claimed' : already > 0 ? 'already' : unknown > 0 ? 'unknown' : failed ? 'failed' : 'failed';
      const message = accounts.map(item => item.outcome === 'failed' || item.outcome === 'unknown' ? `${item.label}：${item.message}` : item.outcome === 'claimed' ? `${item.label} +${item.credit ?? '?'}` : `${item.label} 已签`).join('；');
      return { ok: outcome === 'claimed' || outcome === 'already' || outcome === 'unknown', outcome, accounts, credit, message };
    },
  };
}

// ───────────────────────── 引擎 ─────────────────────────

const MAX_ATTEMPTS = 6;

function emptyState() {
  return { version: 1, paused: false, services: {} };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== 1) return emptyState();
  const state = emptyState();
  state.paused = raw.paused === true;
  if (raw.services && typeof raw.services === 'object') {
    for (const [id, value] of Object.entries(raw.services)) {
      if (!/^[a-z0-9-]{1,32}$/.test(id) || !value || typeof value !== 'object') continue;
      state.services[id] = {
        ...(typeof value.day === 'string' ? { day: value.day } : {}),
        ...(typeof value.outcome === 'string' ? { outcome: value.outcome } : {}),
        ...(Number.isFinite(Number(value.credit)) && Number(value.credit) > 0 ? { credit: Number(value.credit) } : {}),
        ...(typeof value.message === 'string' ? { message: value.message.slice(0, 300) } : {}),
        ...(typeof value.at === 'string' ? { at: value.at } : {}),
        attempts: Number.isInteger(value.attempts) && value.attempts >= 0 ? value.attempts : 0,
        ...(Number.isFinite(Number(value.nextAttemptAt)) ? { nextAttemptAt: Number(value.nextAttemptAt) } : {}),
        accounts: Array.isArray(value.accounts) ? value.accounts.slice(0, 10).map(account => ({
          label: String(account?.label ?? '').slice(0, 24),
          outcome: String(account?.outcome ?? '').slice(0, 24),
          ...(Number.isFinite(Number(account?.credit)) && Number(account.credit) > 0 ? { credit: Number(account.credit) } : {}),
          ...(typeof account?.message === 'string' ? { message: account.message.slice(0, 200) } : {}),
        })) : [],
        history: value.history && typeof value.history === 'object'
          ? Object.fromEntries(Object.entries(value.history).filter(([day, item]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && item && typeof item === 'object').map(([day, item]) => [day, { outcome: String(item.outcome ?? ''), credit: Number(item.credit) || 0 }]))
          : {},
      };
    }
  }
  return state;
}

export function createCheckinEngine({ file, now = Date.now, fetch = globalThis.fetch, providers, env = process.env, home, providersDir } = {}) {
  let state = null;
  let pending = null;
  let timer = null;
  let running = false;
  const common = { now, fetch, ...(home ? { home } : {}), env };
  const builtin = providers ?? [createTraeProvider(common), createLingxiProvider(common), createAstudioProvider(common)];
  // 用户级 provider：由 skill 或用户自己放进 providersDir 的 .mjs，每个导出 default 函数（参数 {now,fetch,home,env}）
  // 或直接导出包含 {id,name,unit,url,hint,detect,checkin} 的对象。坏文件/重复 id 一律忽略，不影响内置。
  let externalCache = { sig: '', list: [] };
  async function externalProviders() {
    if (typeof providersDir !== 'string' || !providersDir) return [];
    let names;
    try { names = (await readdir(providersDir)).filter(name => /\.(m?js)$/.test(name) && !name.startsWith('.')).sort(); }
    catch { return []; }
    const parts = [];
    for (const name of names) {
      try { const info = await stat(join(providersDir, name)); parts.push(`${name}:${info.mtimeMs}`); } catch { /* 忽略 */ }
    }
    const sig = parts.join('|');
    if (sig === externalCache.sig) return externalCache.list;
    const loaded = [];
    for (const name of names) {
      try {
        const url = `${pathToFileURL(join(providersDir, name)).href}?v=${encodeURIComponent(parts.find(part => part.startsWith(`${name}:`)) ?? '')}`;
        const mod = await import(url);
        const factory = mod.default ?? mod.createProvider;
        const provider = typeof factory === 'function' ? await factory(common) : factory;
        if (!provider || typeof provider !== 'object') continue;
        if (!/^[a-z0-9-]{1,32}$/.test(provider.id ?? '')) continue;
        if (builtin.some(item => item.id === provider.id) || loaded.some(item => item.id === provider.id)) continue;
        if (typeof provider.detect !== 'function' || typeof provider.checkin !== 'function') continue;
        loaded.push({
          id: provider.id, name: String(provider.name ?? provider.id), unit: String(provider.unit ?? '积分'),
          url: String(provider.url ?? ''), hint: String(provider.hint ?? ''), detect: provider.detect.bind(provider), checkin: provider.checkin.bind(provider),
        });
      } catch { /* 生成坏的 provider 不影响内置 */ }
    }
    externalCache = { sig, list: loaded };
    return loaded;
  }
  async function active() {
    return [...builtin, ...(await externalProviders())];
  }

  async function load() {
    if (state) return state;
    try { state = normalizeState(JSON.parse(await readFile(file, 'utf8'))); }
    catch { state = emptyState(); }
    return state;
  }

  async function persist() {
    await mkdir(dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temp, JSON.stringify(state), { mode: 0o600 });
    await rename(temp, file);
  }

  function doneToday(entry, day) {
    return entry?.day === day && (entry.outcome === 'claimed' || entry.outcome === 'already');
  }

  async function snapshot() {
    const s = await load();
    const today = shanghaiDay(now());
    const services = [];
    for (const provider of await active()) {
      let detection;
      try { detection = await provider.detect(); } catch (error) { detection = { loggedIn: false, accounts: 0, detail: String(error?.message ?? error).slice(0, 120) }; }
      const entry = s.services[provider.id] ?? null;
      services.push({
        id: provider.id, name: provider.name, unit: provider.unit, url: provider.url, hint: provider.hint,
        detection,
        ...(entry ? {
          day: entry.day, outcome: entry.outcome, at: entry.at, attempts: entry.attempts,
          ...(entry.credit ? { credit: entry.credit } : {}),
          ...(entry.message ? { message: entry.message } : {}),
          accounts: entry.accounts, history: entry.history,
        } : {}),
        doneToday: doneToday(entry, today),
      });
    }
    return { paused: s.paused, gate: CHECKIN_GATE, today, services };
  }

  async function runOne(provider, { trigger = 'auto' } = {}) {
    const s = await load();
    const today = shanghaiDay(now());
    const startedAt = now();
    let result;
    try {
      result = await provider.checkin({ trigger });
    } catch (error) {
      result = { ok: false, outcome: 'failed', accounts: [], message: String(error?.message ?? error).slice(0, 200) };
    }
    const prev = s.services[provider.id] ?? { attempts: 0, history: {} };
    const sameDay = prev.day === today;
    const attempts = result.outcome === 'claimed' || result.outcome === 'already' ? 0 : (sameDay ? (prev.attempts ?? 0) : 0) + 1;
    const failed = result.outcome === 'failed' || result.outcome === 'unknown';
    const nextAttemptAt = failed && attempts < MAX_ATTEMPTS ? startedAt + Math.min(2 ** (attempts - 1), 32) * 60_000 : undefined;
    const entry = {
      day: today,
      outcome: result.outcome,
      ...(result.credit ? { credit: result.credit } : {}),
      ...(result.message ? { message: result.message } : {}),
      at: new Date(startedAt).toISOString(),
      attempts,
      ...(nextAttemptAt ? { nextAttemptAt } : {}),
      accounts: Array.isArray(result.accounts) ? result.accounts : [],
      history: { ...(prev.history ?? {}), [today]: { outcome: result.outcome, credit: Number(result.credit) || 0 } },
    };
    s.services[provider.id] = entry;
    await persist();
    return { id: provider.id, ok: Boolean(result.ok), outcome: result.outcome, ...(result.credit ? { credit: result.credit } : {}), ...(result.message ? { message: result.message } : {}), accounts: entry.accounts, at: entry.at };
  }

  async function run({ id, trigger = 'manual' } = {}) {
    const all = await active();
    const targets = id ? all.filter(provider => provider.id === id) : all;
    if (!targets.length) fail('INVALID_INPUT');
    if (pending) return pending;
    pending = (async () => {
      const results = [];
      for (const provider of targets) results.push(await runOne(provider, { trigger }));
      return { results };
    })().finally(() => { pending = undefined; });
    return pending;
  }

  /**
   * 自动签到检查：每天 09:00（北京时间）之后，对今天还没签上（claimed/already）的服务签一次；
   * 失败按 1/2/4/8/16/32 分钟退避，6 次当天停手；暂停开关打开时不动。
   */
  async function tick() {
    const s = await load();
    if (s.paused || running) return;
    const t = now();
    if (t < gateAt(t)) return;
    const today = shanghaiDay(t);
    running = true;
    try {
      for (const provider of await active()) {
        const entry = s.services[provider.id];
        if (doneToday(entry, today)) continue;
        if ((entry?.attempts ?? 0) >= MAX_ATTEMPTS && entry?.day === today) continue;
        if (entry?.nextAttemptAt && t < entry.nextAttemptAt) continue;
        let detection;
        try { detection = await provider.detect(); } catch { detection = { loggedIn: false }; }
        if (!detection.loggedIn) continue;
        await runOne(provider, { trigger: 'auto' });
      }
    } finally {
      running = false;
    }
  }

  async function setPaused(input) {
    const s = await load();
    s.paused = input?.paused !== false;
    await persist();
    return { paused: s.paused };
  }

  /** 启动后台定时检查（每 5 分钟看一次；插件重载/升级后会再起来）。 */
  function start() {
    if (timer) return () => {};
    const tickSafe = () => { void tick().catch(() => {}); };
    timer = setInterval(tickSafe, 5 * 60_000);
    if (typeof timer.unref === 'function') timer.unref();
    const initial = setTimeout(tickSafe, 15_000);
    if (typeof initial.unref === 'function') initial.unref();
    return () => { if (timer) clearInterval(timer); timer = null; clearTimeout(initial); };
  }

  return { snapshot, run, tick, setPaused, start };
}
