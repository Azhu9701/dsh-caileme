import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readMagpieCheckin, addDays } from '../src/checkin.js';

const NOW = Date.parse('2026-12-27T04:00:00Z'); // 北京 12:00

async function fixture(files) {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-checkin-'));
  for (const [name, body] of Object.entries(files)) await writeFile(join(dir, name), JSON.stringify(body));
  return dir;
}

test('reads magpie plugin check-ins, aggregates accounts and never exposes account keys', async () => {
  const dir = await fixture({
    'settings.json': { checkinAt: '09:30', pluginCheckins: { codearts: true } },
    'plugin-checkin.json': {
      'codearts|codearts': { day: '2026-12-27', at: '2026-12-27T00:00:20+08:00', outcome: 'claimed', credit: 50, msg: '+50 积分',
        past: [{ day: '2026-12-26', outcome: 'claimed', credit: 50 }, { day: '2026-12-25', outcome: 'claimed', credit: 50 }] },
      'codearts|codearts#f3d5ce77': { day: '2026-12-27', at: '2026-12-27T00:00:21+08:00', outcome: 'claimed', credit: 50, msg: '+50 积分',
        past: [{ day: '2026-12-26', outcome: 'claimed', credit: 50 }] },
      'qoder-cn|qoder-cn': { day: '2026-12-26', outcome: 'ineligible', msg: 'free plan' },
      'mystery|abc#deadbeef': { day: '2026-12-27', outcome: 'claimed', credit: 3 },
    },
  });
  try {
    const r = await readMagpieCheckin({ configDir: dir, now: NOW });
    assert.equal(r.available, true);
    assert.equal(r.today, '2026-12-27');
    assert.equal(r.checkinAt, '09:30');
    assert.equal(r.total, 3);
    assert.equal(r.checkedToday, 2);
    const raw = JSON.stringify(r);
    assert.doesNotMatch(raw, /f3d5ce77|deadbeef|codearts\|/);
    const codearts = r.services.find(item => item.id === 'codearts');
    assert.equal(codearts.status, 'claimed');
    assert.equal(codearts.creditToday, 100);
    assert.equal(codearts.accounts, 2);
    assert.equal(codearts.streak, 3); // 今天 27 + past 的 26、25（两个号的 past 合并去重）
    assert.deepEqual(codearts.accountsDetail.map(item => item.label), ['账号 1', '账号 2']);
    const qoder = r.services.find(item => item.id === 'qoder-cn');
    assert.equal(qoder.status, 'pending'); // 最新一天不是今天 → 今天还没签
    assert.equal(r.services.find(item => item.id === 'mystery').name, 'mystery');
    const last14 = codearts.last14;
    assert.equal(last14.length, 14);
    assert.equal(last14.at(-1).date, '2026-12-27');
    assert.equal(last14.at(-1).done, true);
    assert.equal(last14.at(-1).credit, 100);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('reads built-in vendor files (array or map) and uses magpie streak when given', async () => {
  const dir = await fixture({
    'workbuddy-checkin.json': { 'workbuddy|u1': { day: '2026-12-27', at: '2026-12-27T01:00:00+08:00', outcome: 'claimed', credit: 100, streak: 64, past: [] } },
    'trae-checkin.json': [{ day: '2026-12-27', outcome: 'failed', msg: 'token expired' }],
    'settings.json': {},
  });
  try {
    const r = await readMagpieCheckin({ configDir: dir, now: NOW });
    const wb = r.services.find(item => item.id === 'workbuddy');
    assert.equal(wb.status, 'claimed');
    assert.equal(wb.streak, 64);
    assert.equal(r.services.find(item => item.id === 'trae').status, 'failed');
    assert.equal(r.failed, 1);
    assert.equal(r.checkinAt, '00:00');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('missing magpie directory or malformed files degrade to unavailable without throwing', async () => {
  const r = await readMagpieCheckin({ configDir: '/nonexistent/caileme-magpie-dir', now: NOW });
  assert.deepEqual({ available: r.available, services: r.services.length }, { available: false, services: 0 });
  const dir = await fixture({ 'plugin-checkin.json': { broken: { outcome: 1 }, ok: { day: 'not-a-date', outcome: 'claimed' } } });
  try {
    const empty = await readMagpieCheckin({ configDir: dir, now: NOW });
    assert.equal(empty.available, true);
    assert.equal(empty.services.length, 0);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('streak arithmetic across month boundary', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
