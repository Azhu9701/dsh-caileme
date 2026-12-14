// DSH 官方翻译服务（@deepseek-ai/dsh-experimental-translator）的复用封装。
// 与技术罗盘、思考过程翻译同一条服务：ctx.translator.resolve() → translate()。
// 结果按原文哈希缓存在 profile 的 caileme/translations.json，重复扫描不重复请求。

import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { mkdir } from 'node:fs/promises';

const MAX_CACHE_ENTRIES = 3000;
const MAX_CHARS = 600;
const TIMEOUT_MS = 15_000;

export function createTranslator({ ctx, cacheFile } = {}) {
  function translatorOf() {
    if (!ctx || typeof ctx.get !== 'function') return null;
    const translator = ctx.get('translator');
    if (!translator || typeof translator.resolve !== 'function' || typeof translator.translate !== 'function') return null;
    return translator;
  }

  const cache = new Map();
  let loaded = false;

  async function loadCache() {
    if (loaded) return;
    loaded = true;
    try {
      const parsed = JSON.parse(await readFile(cacheFile, 'utf8'));
      if (parsed && typeof parsed.entries === 'object') {
        for (const [key, value] of Object.entries(parsed.entries)) cache.set(key, String(value));
      }
    } catch { /* 首次运行没有缓存文件 */ }
  }

  async function saveCache() {
    if (cache.size === 0) return;
    const trimmed = cache.size > MAX_CACHE_ENTRIES
      ? [...cache].slice(cache.size - MAX_CACHE_ENTRIES)
      : [...cache];
    await mkdir(dirname(cacheFile), { recursive: true });
    await writeFile(cacheFile, JSON.stringify({ entries: Object.fromEntries(trimmed) }), 'utf8');
  }

  const keyOf = text => createHash('sha256').update(text).digest('hex').slice(0, 24);

  // 返回中文译文；服务不可用或失败时返回 null，由调用方降级为原文。
  return async function toChinese(text) {
    const source = typeof text === 'string' ? text.slice(0, MAX_CHARS).trim() : '';
    if (!source) return null;
    await loadCache();
    const key = keyOf(source);
    const hit = cache.get(key);
    if (hit) return hit;
    const translator = translatorOf();
    if (!translator) return null;
    try {
      const spec = await translator.resolve({ text: source, targetLanguage: 'zh' });
      const result = await translator.translate(spec, AbortSignal.timeout(TIMEOUT_MS));
      const value = typeof result === 'string' ? result.trim() : '';
      if (!value) return null;
      cache.set(key, value);
      void saveCache().catch(() => {});
      return value;
    } catch {
      return null;
    }
  };
}