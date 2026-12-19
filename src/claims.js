// 「今日领取」的本机打卡记录：渠道 id → 最近一次标记的时间与周期。
// 只存在本机 profile（caileme/claims.json，0600），不上报、不代表平台已经到账。

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

export function shanghaiDate(nowMs) {
  return new Date(nowMs + 8 * 3600_000).toISOString().slice(0, 10);
}

// 周期判断：每日的每天算新的一天；每月按自然月；新人/限时/其他只记一次。
export function isClaimedInPeriod(claim, cycle, today) {
  if (!claim) return false;
  if (cycle === 'day') return claim.date === today;
  if (cycle === 'month') return typeof claim.date === 'string' && claim.date.slice(0, 7) === today.slice(0, 7);
  return true;
}

export function createClaims({ file, now = Date.now } = {}) {
  let items = null;

  async function load() {
    if (items) return items;
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8'));
      items = Array.isArray(parsed?.items) ? parsed.items.filter(entry => entry && typeof entry.id === 'string' && ID.test(entry.id)) : [];
    } catch {
      items = [];
    }
    return items;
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
    async mark(input) {
      const id = input?.id;
      if (typeof id !== 'string' || !ID.test(id)) fail('INVALID_INPUT');
      const at = new Date(now()).toISOString();
      const list = await load();
      const index = list.findIndex(item => item.id === id);
      const count = (index >= 0 ? Number(list[index].count) || 0 : 0) + 1;
      const entry = { id, at, date: shanghaiDate(now()), count };
      if (index >= 0) list[index] = { ...list[index], ...entry };
      else list.push(entry);
      await persist();
      return { ...entry };
    },
    async merge(list) {
      const current = await load();
      const map = new Map(current.map(item => [item.id, item]));
      for (const item of Array.isArray(list) ? list : []) {
        if (!item || typeof item.id !== 'string' || !ID.test(item.id)) continue;
        if (typeof item.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) continue;
        if (typeof item.at !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(item.at)) continue;
        const existing = map.get(item.id);
        const count = Math.max(Number(item.count) || 1, existing ? Number(existing.count) || 1 : 1);
        if (!existing || item.at >= (existing.at ?? '')) map.set(item.id, { id: item.id, date: item.date, at: item.at, count });
      }
      items = [...map.values()];
      await persist();
      return items.length;
    },
    async unmark(input) {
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