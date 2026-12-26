import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAstudioProvider, createLingxiProvider, normalizeLingxi } from '../src/checkin-providers.js';

const NOW = Date.parse('2026-12-27T02:00:00Z');

test('lingxi: reads wps_sid from the local Cookies SQLite (read-only) and normalizes the task', async () => {
  const home = await mkdtemp(join(tmpdir(), 'caileme-lingxi-'));
  try {
    const dir = join(home, 'Library', 'Application Support', 'WPS 灵犀');
    await mkdir(dir, { recursive: true });
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(join(dir, 'Cookies'));
    db.exec('CREATE TABLE cookies (host_key TEXT, name TEXT, value TEXT, encrypted_value BLOB)');
    db.prepare('INSERT INTO cookies VALUES (?, ?, ?, ?)').run('lingxi.wps.cn', 'wps_sid', 'sid-value', Buffer.from(''));
    db.close();
    const provider = createLingxiProvider({ home, platform: 'darwin', env: {}, now: () => NOW });
    const detection = await provider.detect();
    assert.equal(detection.loggedIn, true);
    assert.equal(detection.accounts, 1);
    assert.equal(normalizeLingxi({ data: { tasks: [{ task_key: 'daily_check_in', status: 'claimed', extra: { today_day: 3, check_in_days: [{ day: 3, reward: 10, status: 'claimed' }] } }], total_claimed_credits: 99 } }).claimable, false);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('lingxi: claim flow checks status first, claims once, reads back (and skips when already claimed)', async () => {
  const home = await mkdtemp(join(tmpdir(), 'caileme-lingxi-'));
  const prev = process.env.LINGXI_DATA_DIR;
  const dir = join(home, 'data');
  await mkdir(dir, { recursive: true });
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(join(dir, 'Cookies'));
  db.exec('CREATE TABLE cookies (host_key TEXT, name TEXT, value TEXT, encrypted_value BLOB)');
  db.prepare('INSERT INTO cookies VALUES (?, ?, ?, ?)').run('lingxi.wps.cn', 'wps_sid', 'sid-value', Buffer.from(''));
  db.close();
  process.env.LINGXI_DATA_DIR = dir;
  try {
    const claimedTask = { task_key: 'daily_check_in', status: 'claimed', extra: { today_day: 3, today_reward: 10, consecutive_days: 3, check_in_days: [{ day: 3, reward: 10, status: 'claimed' }] } };
    const openTask = { task_key: 'daily_check_in', status: 'available', extra: { today_day: 3, today_reward: 10, consecutive_days: 2, check_in_days: [{ day: 3, reward: 10, status: 'available' }] } };
    let calls = [];
    let panelIndex = 0;
    const fetch = async (url, init) => {
      const path = String(url).replace('https://lingxi.wps.cn', '');
      calls.push(`${init.method ?? 'GET'} ${path}`);
      if (path === '/api/public/v1/tasks') {
        panelIndex += 1;
        return new Response(JSON.stringify({ result: 'ok', data: { total_claimed_credits: 500, tasks: [panelIndex === 1 ? openTask : claimedTask] } }), { status: 200 });
      }
      if (path === '/api/public/v1/tasks/daily_check_in/claim') return new Response(JSON.stringify({ result: 'ok', data: { reward_amount: 10 } }), { status: 200 });
      throw new Error('unexpected ' + path);
    };
    const provider = createLingxiProvider({ home, platform: 'darwin', env: process.env, now: () => NOW, fetch });
    const r = await provider.checkin();
    assert.equal(r.outcome, 'claimed');
    assert.equal(r.credit, 10);
    assert.match(r.message, /连续 3 天/);
    assert.deepEqual(calls, ['GET /api/public/v1/tasks', 'POST /api/public/v1/tasks/daily_check_in/claim', 'GET /api/public/v1/tasks']);

    // 已签：不调 claim
    calls = [];
    const alreadyFetch = async (url, init) => {
      calls.push(`${init.method ?? 'GET'} ${String(url).replace('https://lingxi.wps.cn', '')}`);
      return new Response(JSON.stringify({ result: 'ok', data: { total_claimed_credits: 500, tasks: [claimedTask] } }), { status: 200 });
    };
    const r2 = await createLingxiProvider({ home, platform: 'darwin', env: process.env, now: () => NOW, fetch: alreadyFetch }).checkin();
    assert.equal(r2.outcome, 'already');
    assert.deepEqual(calls, ['GET /api/public/v1/tasks']);

    // 回读未见已签 → unknown，不重复提交
    let count = 0;
    const unknownFetch = async (url, init) => {
      if (String(url).endsWith('/tasks')) { count += 1; return new Response(JSON.stringify({ result: 'ok', data: { tasks: [openTask] } }), { status: 200 }); }
      return new Response(JSON.stringify({ result: 'ok', data: { reward_amount: 10 } }), { status: 200 });
    };
    const r3 = await createLingxiProvider({ home, platform: 'darwin', env: process.env, now: () => NOW, fetch: unknownFetch }).checkin();
    assert.equal(r3.outcome, 'unknown');
    assert.equal(count, 2);
  } finally {
    if (prev === undefined) delete process.env.LINGXI_DATA_DIR; else process.env.LINGXI_DATA_DIR = prev;
    await rm(home, { recursive: true, force: true });
  }
});

test('astudio: reads astron-session.json, claims the daily-reward popup, reads back', async () => {
  const home = await mkdtemp(join(tmpdir(), 'caileme-astudio-'));
  try {
    const dir = join(home, '.acode', 'acode', 'userdata');
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'astron-session.json'), JSON.stringify({ accountId: 'acc-1', token: 'tok-1', ssoSessionId: 'sso-1', uid: 'u-1' }));
    let calls = [];
    let pendingCalls = 0;
    const fetch = async (url, init) => {
      const path = String(url).replace('https://agent.xfyun.cn/xingchen-studio/', '');
      calls.push(`${init.method ?? 'GET'} ${path}`);
      if (path === 'client-popups/pending') {
        pendingCalls += 1;
        return new Response(JSON.stringify({ flag: true, code: 0, data: pendingCalls === 1 ? [{ componentType: 'DAILY_REWARD_DIALOG', popupId: 'p1', instanceKey: 'k1', payload: { points: 20 } }] : [] }), { status: 200 });
      }
      if (path === 'client-popups/complete') return new Response(JSON.stringify({ flag: true, code: 0, data: {} }), { status: 200 });
      throw new Error('unexpected ' + path);
    };
    const provider = createAstudioProvider({ home, platform: 'darwin', env: {}, now: () => NOW, fetch });
    assert.equal((await provider.detect()).loggedIn, true);
    const r = await provider.checkin();
    assert.equal(r.outcome, 'claimed');
    assert.equal(r.credit, 20);
    assert.deepEqual(calls, ['GET client-popups/pending', 'POST client-popups/complete', 'GET client-popups/pending']);

    // 无待领弹窗 → already，不发 complete
    calls = [];
    const idleFetch = async (url, init) => {
      calls.push(`${init.method ?? 'GET'} ${String(url).replace('https://agent.xfyun.cn/xingchen-studio/', '')}`);
      return new Response(JSON.stringify({ flag: true, code: 0, data: [] }), { status: 200 });
    };
    const r2 = await createAstudioProvider({ home, platform: 'darwin', env: {}, now: () => NOW, fetch: idleFetch }).checkin();
    assert.equal(r2.outcome, 'already');
    assert.deepEqual(calls, ['GET client-popups/pending']);

    // 没登录 → not_logged_in，不打接口
    const emptyHome = await mkdtemp(join(tmpdir(), 'caileme-astudio-empty-'));
    let hit = 0;
    const missing = createAstudioProvider({ home: emptyHome, platform: 'darwin', env: {}, now: () => NOW, fetch: async () => { hit += 1; throw new Error('no call'); } });
    assert.equal((await missing.detect()).loggedIn, false);
    assert.equal((await missing.checkin()).outcome, 'not_logged_in');
    assert.equal(hit, 0);
    await rm(emptyHome, { recursive: true, force: true });
  } finally { await rm(home, { recursive: true, force: true }); }
});
