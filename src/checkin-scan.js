// 「本机已登录 App」扫描：只检查文件/目录是否存在，不读取、不返回任何凭据内容。
// 由签到页的「扫描本机已登录的 App」按钮触发（welfare 动作 checkin_scan），不自动运行。

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const BUILTIN_CHECKIN_IDS = ['trae', 'lingxi', 'astudio'];

function dataDir(home, platform, name) {
  if (platform === 'darwin') return join(home, 'Library', 'Application Support', name);
  if (platform === 'win32') return join(home, 'AppData', 'Roaming', name);
  return join(home, '.config', name);
}

/** 各 App 的本机登录态位置（候选证据路径，只做存在性判断）。 */
export function scanTargets(home = homedir(), platform = process.platform) {
  const d = name => dataDir(home, platform, name);
  return [
    { id: 'trae', name: 'Trae CN', paths: [join(d('Trae CN'), 'User', 'globalStorage', 'storage.json'), join(d('TRAE SOLO CN'), 'User', 'globalStorage', 'storage.json'), join(home, '.trae-cn', 'cli', 'auth.json'), join(home, '.trae', 'trae-jwt-token')] },
    { id: 'lingxi', name: 'WPS 灵犀', paths: [join(d('WPS 灵犀'), 'Cookies')] },
    { id: 'astudio', name: 'AStudio（星火）', paths: [join(home, '.acode', 'acode', 'userdata', 'astron-session.json')] },
    { id: 'qoder', name: 'Qoder', paths: [join(d('com.qodercn.app.stable'), 'auth.v1.dat'), join(d('com.qoder.app.stable'), 'auth.v1.dat'), join(home, '.qoder')] },
    { id: 'workbuddy', name: '腾讯 WorkBuddy', paths: [d('com.tencent.workbuddy.mac'), d('com.workbuddy.workbuddy')] },
    { id: 'doubao', name: '豆包', paths: [d('Doubao'), d('DoubaoWork')] },
    { id: 'zcode', name: 'ZCode', paths: [d('ZCode')] },
    { id: 'minimax', name: 'MiniMax Code', paths: [join(home, '.minimax', 'auth')] },
    { id: 'dumate', name: '百度 DuMate', paths: [d('qianfan-desktop-app'), d('DuMate')] },
    { id: 'teleagent', name: '天翼 AI（TeleAgent）', paths: [d('TeleAgent')] },
    { id: 'xiaohuanxiong', name: '商汤小浣熊', paths: [d('xiaohuanxiong')] },
  ];
}

// 不同工具里同一家的 id 别名：内置/用户级 provider id ↔ magpie 的签到 id
const ALIASES = {
  'trae': ['trae', 'trae-cn'],
  'qoder': ['qoder', 'qoder-cn'],
  'workbuddy': ['workbuddy'],
  'codearts': ['codearts'],
  'teleagent': ['teleagent'],
};

function magpieInfo(magpieDir) {
  const out = { installed: false, checkinPlugins: [], checkinAt: '00:00' };
  if (!existsSync(magpieDir)) return out;
  out.installed = true;
  try {
    const settings = JSON.parse(readFileSync(join(magpieDir, 'settings.json'), 'utf8'));
    if (settings && typeof settings === 'object') {
      out.checkinPlugins = Object.entries(settings.pluginCheckins ?? {}).filter(([, on]) => on === true).map(([id]) => id);
      if (typeof settings.checkinAt === 'string' && /^\d{2}:\d{2}$/.test(settings.checkinAt)) out.checkinAt = settings.checkinAt;
    }
  } catch { /* 读不了就只报告目录存在 */ }
  try {
    const checkin = JSON.parse(readFileSync(join(magpieDir, 'plugin-checkin.json'), 'utf8'));
    if (checkin && typeof checkin === 'object') for (const key of Object.keys(checkin)) {
      const id = key.split('|')[0];
      if (id && !out.checkinPlugins.includes(id)) out.checkinPlugins.push(id);
    }
  } catch { /* 没有也正常 */ }
  return out;
}

export function scanLoggedInApps({ home = homedir(), platform = process.platform, magpieDir, providersDir } = {}) {
  const magpie = magpieInfo(magpieDir ?? join(home, '.config', 'magpie'));
  let userProviderIds = [];
  if (providersDir && existsSync(providersDir)) {
    try {
      userProviderIds = readdirSync(providersDir).filter(name => /\.(m?js)$/.test(name) && !name.startsWith('.')).map(name => name.replace(/\.(m?js)$/, ''));
    } catch { /* 忽略 */ }
  }
  const magpieIds = new Set(magpie.checkinPlugins);
  const apps = scanTargets(home, platform).map(target => {
    const evidence = target.paths.filter(path => existsSync(path));
    const aliases = ALIASES[target.id] ?? [target.id];
    let coverage = 'candidate';
    if (BUILTIN_CHECKIN_IDS.includes(target.id)) coverage = 'builtin';
    else if (aliases.some(id => userProviderIds.includes(id))) coverage = 'user';
    else if (aliases.some(id => magpieIds.has(id))) coverage = 'magpie';
    return {
      id: target.id,
      name: target.name,
      detected: evidence.length > 0,
      evidenceCount: evidence.length,
      coverage,
    };
  });
  return {
    scannedAt: new Date().toISOString(),
    apps,
    candidates: apps.filter(app => app.detected && app.coverage === 'candidate').map(({ id, name }) => ({ id, name })),
    covered: apps.filter(app => app.detected && app.coverage !== 'candidate'),
    magpie,
  };
}

/** 勾选后交给 AI（caileme-checkin-provider 技能）的提示词。 */
export function buildProviderPrompt(candidates) {
  const names = candidates.map(item => item.name || item.id).filter(Boolean);
  return [
    '使用 caileme-checkin-provider 技能，为采了么生成这些本机已登录 App 的签到 provider：' + names.join('、') + '。',
    '步骤：先运行扫描确认登录态位置，再只读摸清各家签到接口，生成到 profile/caileme/checkin-providers/<id>.mjs，',
    '用 mock 测先查后领/回读确认；真实账号只做只读状态探测，不要未经我确认就发领取请求。生成后告诉我刷新签到页即可。',
  ].join('');
}
