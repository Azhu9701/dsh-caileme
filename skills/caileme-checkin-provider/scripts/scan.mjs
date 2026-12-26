#!/usr/bin/env node
// 采了么 caileme-checkin-provider 技能自带的扫描脚本：看本机「已登录的 App」是否存在（只看文件存在性，绝不读取凭据内容）。
// 输出 JSON：每个候选服务的证据路径、是否被采了么内置 provider 覆盖、是否已被 magpie 覆盖。
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const HOME = process.env.HOME || homedir();
const AS = p => join(HOME, 'Library', 'Application Support', p);

const SERVICES = [
  { id: 'trae', name: 'Trae CN', covered: 'builtin', paths: [
    join(AS('Trae CN'), 'User', 'globalStorage', 'storage.json'),
    join(AS('TRAE SOLO CN'), 'User', 'globalStorage', 'storage.json'),
    join(HOME, '.trae-cn', 'cli', 'auth.json'),
    join(HOME, '.trae', 'trae-jwt-token'),
  ] },
  { id: 'lingxi', name: 'WPS 灵犀', covered: 'builtin', paths: [join(AS('WPS 灵犀'), 'Cookies')] },
  { id: 'astudio', name: 'AStudio（星火）', covered: 'builtin', paths: [join(HOME, '.acode', 'acode', 'userdata', 'astron-session.json')] },
  { id: 'qoder', name: 'Qoder', covered: 'candidate', paths: [
    join(AS('com.qodercn.app.stable'), 'auth.v1.dat'),
    join(AS('com.qoder.app.stable'), 'auth.v1.dat'),
    join(HOME, '.qoder'),
  ] },
  { id: 'workbuddy', name: '腾讯 WorkBuddy', covered: 'magpie-or-candidate', paths: [
    AS('com.tencent.workbuddy.mac'), AS('com.workbuddy.workbuddy'),
  ] },
  { id: 'doubao', name: '豆包', covered: 'candidate', paths: [AS('Doubao'), AS('DoubaoWork')] },
  { id: 'zcode', name: 'ZCode', covered: 'magpie-or-candidate', paths: [AS('ZCode')] },
  { id: 'minimax', name: 'MiniMax Code', covered: 'candidate', paths: [join(HOME, '.minimax', 'auth')] },
  { id: 'dumate', name: '百度 DuMate', covered: 'candidate', paths: [AS('qianfan-desktop-app')] },
  { id: 'codearts', name: '华为 CodeArts', covered: 'magpie-or-candidate', paths: [] },
  { id: 'teleagent', name: '天翼 AI（TeleAgent）', covered: 'magpie-or-candidate', paths: [AS('TeleAgent')] },
  { id: 'xiaohuanxiong', name: '商汤小浣熊', covered: 'magpie-or-candidate', paths: [AS('xiaohuanxiong')] },
];

const out = [];
for (const svc of SERVICES) {
  const evidence = svc.paths.filter(p => existsSync(p)).map(p => p.replace(HOME, '~'));
  out.push({ id: svc.id, name: svc.name, loggedIn: evidence.length > 0, evidence, covered: svc.covered });
}

// magpie：只看目录与开关，不读凭据
let magpie = { installed: false, checkinPlugins: [] };
const magpieDir = process.env.MAGPIE_CONFIG_DIR || join(HOME, '.config', 'magpie');
if (existsSync(magpieDir)) {
  magpie.installed = true;
  try {
    const settings = JSON.parse(readFileSync(join(magpieDir, 'settings.json'), 'utf8'));
    magpie.checkinPlugins = Object.entries(settings.pluginCheckins ?? {}).filter(([, on]) => on === true).map(([id]) => id);
    magpie.checkinAt = typeof settings.checkinAt === 'string' ? settings.checkinAt : '00:00';
  } catch { /* 读不了就只报告目录存在 */ }
}

const builtins = ['trae', 'lingxi', 'astudio'];
console.log(JSON.stringify({
  scannedAt: new Date().toISOString(),
  detected: out.filter(item => item.loggedIn),
  candidates: out.filter(item => item.loggedIn && !builtins.includes(item.id) && !(magpie.checkinPlugins?.includes(item.id))).map(({ id, name, evidence }) => ({ id, name, evidence })),
  covered: out.filter(item => builtins.includes(item.id)).map(({ id, name }) => ({ id, name })),
  magpie,
  note: '本脚本只检查文件是否存在，不读取任何凭据内容。',
}, null, 2));
