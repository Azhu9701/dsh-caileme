// 长期更新机制（客户端一侧）：每天查一次 npm 上的最新版本，告诉用户有没有新版。
// 只读公共 registry，不下载、不自动安装；升级仍由插件管理器和用户决定。

import { readPublicText } from './public-http.js';

const registryUrl = 'https://registry.npmjs.org/dsh-caileme/latest';
const day = 24 * 60 * 60_000;

export function isNewer(latest, current) {
  if (typeof latest !== 'string' || typeof current !== 'string') return false;
  const parse = value => value.split('-')[0].split('.').map(part => Number.parseInt(part, 10) || 0);
  const a = parse(latest);
  const b = parse(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const left = a[i] ?? 0;
    const right = b[i] ?? 0;
    if (left > right) return true;
    if (left < right) return false;
  }
  return false;
}

export function createUpdateCheck({ current, fetch = globalThis.fetch, now = Date.now } = {}) {
  let cached;
  let expires = 0;
  let pending;
  return function check() {
    if (now() < expires) return Promise.resolve(cached);
    pending ??= (async () => {
      let latest = null;
      try {
        const text = await readPublicText(fetch, registryUrl, { maxBytes: 64 * 1024 });
        const version = JSON.parse(text)?.version;
        if (typeof version === 'string' && /^\d+\.\d+\.\d+/.test(version)) latest = version;
      } catch {
        /* 离线或 registry 不可达：不提示，也不报错 */
      }
      cached = { current, latest, outdated: isNewer(latest, current) };
      expires = now() + day;
      return cached;
    })().finally(() => { pending = undefined; });
    return pending;
  };
}