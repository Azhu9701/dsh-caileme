// 我的邀请码：本地私有存储，按渠道（opportunity.id）记一条。
// 只存邀请码本身和可选的链接模板，不存账号、密码或登录态。
// 生成链接时把 {code} 换成邀请码；用户没给模板时默认在领取链接后追加 ref 参数。

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const CODE = /^[\w.-]{1,64}$/;
const HOST = /^(?:[a-z0-9-]{1,63}\.)+[a-z]{2,63}$/i;

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

function checkTemplate(template) {
  if (template === undefined || template === '') return undefined;
  if (typeof template !== 'string' || template.length > 300) fail('INVALID_INPUT');
  if (!template.includes('{code}')) fail('INVALID_TEMPLATE');
  const sample = template.replaceAll('{code}', 'TESTCODE');
  let url;
  try { url = new URL(sample); } catch { fail('INVALID_TEMPLATE'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !HOST.test(url.hostname)) fail('INVALID_TEMPLATE');
  return template;
}

export function buildReferralUrl(claimUrl, referral) {
  if (!referral || typeof referral.code !== 'string') return null;
  if (typeof referral.urlTemplate === 'string' && referral.urlTemplate.includes('{code}')) {
    return referral.urlTemplate.replaceAll('{code}', encodeURIComponent(referral.code));
  }
  let url;
  try { url = new URL(claimUrl); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  url.searchParams.set('ref', referral.code);
  return url.href;
}

export function createReferrals({ file, now = Date.now } = {}) {
  let items = null;

  async function load() {
    if (items) return items;
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8'));
      items = Array.isArray(parsed?.items) ? parsed.items.filter(valid) : [];
    } catch {
      items = [];
    }
    return items;
  }

  function valid(entry) {
    return entry && typeof entry.id === 'string' && ID.test(entry.id) && typeof entry.code === 'string' && CODE.test(entry.code);
  }

  async function persist() {
    await mkdir(dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temp, JSON.stringify({ version: 1, items }), { mode: 0o600 });
    await rename(temp, file);
  }

  return {
    async list() {
      return (await load()).map(entry => ({ ...entry }));
    },
    async save(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) fail('INVALID_INPUT');
      const id = input.id;
      const code = typeof input.code === 'string' ? input.code.trim() : '';
      if (typeof id !== 'string' || !ID.test(id) || !CODE.test(code)) fail('INVALID_INPUT');
      const label = typeof input.label === 'string' ? input.label.trim().slice(0, 48) : '';
      const urlTemplate = checkTemplate(input.urlTemplate);
      const list = await load();
      const entry = {
        id, label, code,
        ...(urlTemplate ? { urlTemplate } : {}),
        updatedAt: new Date(now()).toISOString(),
      };
      const index = list.findIndex(item => item.id === id);
      if (index >= 0) list[index] = { ...list[index], ...entry };
      else list.push(entry);
      await persist();
      return { ...entry };
    },
    async merge(list) {
      const current = await load();
      const map = new Map(current.map(item => [item.id, item]));
      let taken = 0;
      for (const item of Array.isArray(list) ? list : []) {
        if (!valid(item)) continue;
        const existing = map.get(item.id);
        if (!existing || String(item.updatedAt ?? '') >= String(existing.updatedAt ?? '')) {
          map.set(item.id, { ...item });
          taken += 1;
        }
      }
      items = [...map.values()];
      await persist();
      return taken;
    },
    async remove(input) {
      const id = input?.id;
      if (typeof id !== 'string' || !ID.test(id)) fail('INVALID_INPUT');
      const list = await load();
      const next = list.filter(item => item.id !== id);
      if (next.length === list.length) fail('RECORD_NOT_FOUND');
      items = next;
      await persist();
      return { removed: id };
    },
  };
}