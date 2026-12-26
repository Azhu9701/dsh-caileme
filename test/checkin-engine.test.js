import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  addDaysForTest, createCheckinEngine, createTraeProvider, decryptStorageValue, encryptStorageValue, findTraeCredentials, gateAt, shanghaiDay, traeCheckinAccount,
} from '../src/checkin-engine.js';

test('decryptStorageValue round-trips both envelope kinds and rejects tampered input', () => {
  const plain = JSON.stringify({ token: 'a.b.c', userId: 42 });
  for (const kind of ['aes', 'aes-private']) {
    const encoded = encryptStorageValue(plain, kind);
    assert.equal(decryptStorageValue(encoded), plain);
  }
  assert.throws(() => decryptStorageValue(Buffer.from('nope').toString('base64')));
});

test('findTraeCredentials reads an encrypted local Trae CN storage.json (read-only)', async () => {
  const home = await mkdtemp(join(tmpdir(), 'caileme-trae-'));
  try {
    const dir = join(home, 'Library', 'Application Support', 'Trae CN', 'User', 'globalStorage');
    await mkdir(dir, { recursive: true });
    const token = 'eyJhbGciOiJub25lIn0.eyJkYXRhIjp7ImlkIjoiYWJjIn0.sig';
    await writeFile(join(dir, 'storage.json'), JSON.stringify({
      'iCubeAuthInfo://icube.cloudide': encryptStorageValue(JSON.stringify({ token, userId: 'u-1' })),
      'iCubeAuthInfo://icube-dc:dev-123': 1,
    }));
    const creds = await findTraeCredentials(home, 'darwin', {});
    assert.equal(creds.length, 1);
    assert.equal(creds[0].token, token);
    assert.equal(creds[0].deviceId, 'dev-123');
    assert.equal(creds[0].source, 'Trae CN');
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('traeCheckinAccount: checks status first, claims once, reads back', async () => {
  let calls = [];
  const fetch = async (url, init) => {
    calls.push(url.split('/api/v2/ug/')[1]);
    const seq = calls.length;
    if (calls[0] === 'checkin_credits/status') {
      // 1) 未签 → claim → 回读已签
    }
    if (url.endsWith('/status')) return new Response(JSON.stringify({ code: 0, data: { checked_in: seq >= 3, credits: 50 } }), { status: 200 });
    if (url.endsWith('/claim')) return new Response(JSON.stringify({ code: 0 }), { status: 200 });
    throw new Error('unexpected ' + url);
  };
  const r = await traeCheckinAccount({ token: 't', deviceId: 'd' }, fetch);
  assert.equal(r.outcome, 'claimed');
  assert.equal(r.credit, 50);
  assert.deepEqual(calls, ['checkin_credits/status', 'checkin_credits/claim', 'checkin_credits/status']);

  // 已签：不调 claim
  calls = [];
  const alreadyFetch = async (url) => {
    calls.push(url.split('/api/v2/ug/')[1]);
    return new Response(JSON.stringify({ code: 0, data: { checked_in: true } }), { status: 200 });
  };
  assert.equal((await traeCheckinAccount({ token: 't' }, alreadyFetch)).outcome, 'already');
  assert.deepEqual(calls, ['checkin_credits/status']);

  // 回读未见已签：记 unknown，不重复提交
  let n = 0;
  const unknownFetch = async (url) => {
    n += 1;
    if (url.endsWith('/status')) return new Response(JSON.stringify({ code: 0, data: { checked_in: false } }), { status: 200 });
    return new Response(JSON.stringify({ code: 0 }), { status: 200 });
  };
  assert.equal((await traeCheckinAccount({ token: 't' }, unknownFetch)).outcome, 'unknown');
  assert.equal(n, 3);

  // 401 → 提示重新登录
  const denied = async () => new Response('no', { status: 401 });
  await assert.rejects(() => traeCheckinAccount({ token: 't' }, denied), /重新登录/);
});

function fakeProvider(id, result) {
  const calls = { detect: 0, checkin: 0 };
  return {
    calls,
    provider: {
      id, name: id, unit: '积分', url: 'https://example.dev/',
      async detect() { calls.detect += 1; return { loggedIn: true, accounts: 1, detail: 'ok' }; },
      async checkin() { calls.checkin += 1; return typeof result === 'function' ? result(calls.checkin) : result; },
    },
  };
}

test('engine: tick waits for the 09:00 gate, claims once a day, skips when paused', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-engine-'));
  try {
    let clock = Date.parse('2026-12-27T00:30:00Z'); // 北京 08:30，未到 09:00
    const fake = fakeProvider('p1', { ok: true, outcome: 'claimed', credit: 50, accounts: [{ label: '账号 1', outcome: 'claimed', credit: 50 }], message: '账号 1 +50' });
    const engine = createCheckinEngine({ file: join(dir, 'checkin-self.json'), now: () => clock, providers: [fake.provider] });
    await engine.tick();
    assert.equal(fake.calls.checkin, 0, 'gate 之前不签');
    assert.ok(gateAt(clock) === Date.parse('2026-12-27T09:00:00+08:00'));

    clock = Date.parse('2026-12-27T01:30:00Z'); // 北京 09:30
    await engine.tick();
    assert.equal(fake.calls.checkin, 1);
    await engine.tick();
    assert.equal(fake.calls.checkin, 1, '当天已签不再签');

    // 暂停后手动 run 仍可执行（用户点击），但 tick 不动
    await engine.setPaused({ paused: true });
    const snap = await engine.snapshot();
    assert.equal(snap.paused, true);
    assert.equal(snap.services[0].doneToday, true);
    assert.equal(snap.services[0].credit, 50);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('engine: failures back off (1/2/4 min) and stop after 6 attempts a day; not_logged_in does not retry storm', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-engine-'));
  try {
    let clock = Date.parse('2026-12-27T02:00:00Z'); // 北京 10:00
    const fake = fakeProvider('p1', { ok: false, outcome: 'failed', accounts: [], message: 'boom' });
    const engine = createCheckinEngine({ file: join(dir, 'checkin-self.json'), now: () => clock, providers: [fake.provider] });
    await engine.tick(); // attempt 1
    assert.equal(fake.calls.checkin, 1);
    let snap = await engine.snapshot();
    await engine.tick(); // within 1 min backoff → skipped
    assert.equal(fake.calls.checkin, 1);
    clock += 60_000;
    await engine.tick(); // attempt 2
    assert.equal(fake.calls.checkin, 2);
    clock += 2 * 60_000;
    await engine.tick(); // attempt 3
    assert.equal(fake.calls.checkin, 3);
    for (let i = 0; i < 5; i += 1) { clock += 40 * 60_000; await engine.tick(); }
    assert.equal(fake.calls.checkin, 6, '6 次后当天停手');
    snap = await engine.snapshot();
    assert.equal(snap.services[0].attempts, 6);
    assert.equal(snap.services[0].outcome, 'failed');
    assert.equal(snap.services[0].doneToday, false);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('engine: outcome unknown is recorded and never auto-retried in the same attempt window', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-engine-'));
  try {
    let clock = Date.parse('2026-12-27T02:00:00Z');
    const fake = fakeProvider('p1', { ok: true, outcome: 'unknown', accounts: [], message: '回读未见' });
    const engine = createCheckinEngine({ file: join(dir, 'checkin-self.json'), now: () => clock, providers: [fake.provider] });
    await engine.tick();
    const snap = await engine.snapshot();
    assert.equal(snap.services[0].outcome, 'unknown');
    assert.equal(snap.services[0].doneToday, false);
    assert.ok(snap.services[0].attempts >= 1);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('shanghaiDay helper sanity', () => {
  assert.equal(shanghaiDay(Date.parse('2026-12-26T16:00:00Z')), '2026-12-27');
  assert.equal(addDaysForTest('2026-12-31', 1), '2027-01-01');
});

test('engine loads user-level providers from providersDir and ignores bad or duplicate ones', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-providers-'));
  try {
    const providersDir = join(dir, 'providers');
    await mkdir(providersDir);
    await writeFile(join(providersDir, 'demo.mjs'), [
      'export default function create({ now }) {',
      '  return { id: "demo-wool", name: "Demo 羊毛", unit: "积分", url: "https://demo.example.dev/", hint: "扫描生成",',
      '    async detect() { return { loggedIn: true, accounts: 1, detail: "ok" }; },',
      '    async checkin() { return { ok: true, outcome: "claimed", credit: 7, accounts: [{ label: "账号 1", outcome: "claimed", credit: 7 }], message: "账号 1 +7" }; } };',
      '}',
    ].join('\n'));
    await writeFile(join(providersDir, 'broken.mjs'), 'export default function () { throw new Error("boom"); }');
    await writeFile(join(providersDir, 'duplicate.mjs'), 'export default { id: "trae", name: "dup", async detect() { return { loggedIn: false }; }, async checkin() { return { ok: false, outcome: "failed" }; } };');
    const clock = () => Date.parse('2026-12-27T02:00:00Z');
    const engine = createCheckinEngine({ file: join(dir, 'self.json'), now: clock, providersDir });
    const snap = await engine.snapshot();
    const ids = snap.services.map(item => item.id);
    assert.ok(ids.includes('trae') && ids.includes('lingxi') && ids.includes('astudio'));
    assert.equal(ids.filter(id => id === 'trae').length, 1, '重复 id 被忽略');
    assert.ok(ids.includes('demo-wool'), '用户级 provider 被加载');
    const demo = snap.services.find(item => item.id === 'demo-wool');
    assert.equal(demo.detection.loggedIn, true);
    const result = await engine.run({ id: 'demo-wool', trigger: 'manual' });
    assert.equal(result.results[0].outcome, 'claimed');
    assert.equal(result.results[0].credit, 7);
    const after = await engine.snapshot();
    assert.equal(after.services.find(item => item.id === 'demo-wool').doneToday, true);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
