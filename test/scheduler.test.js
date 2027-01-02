import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScheduler } from '../src/scheduler.js';

function fakeClock(start = 1_000_000) {
  let t = start;
  let seq = 0;
  const timers = new Map();
  const flush = async () => { await Promise.resolve(); await new Promise(resolve => setImmediate(resolve)); };
  return {
    now: () => t,
    setTimeout(fn, wait) { const handle = { id: ++seq, at: t + Math.max(0, wait), fn }; timers.set(handle.id, handle); return handle; },
    clearTimeout(handle) { if (handle) timers.delete(handle.id); },
    get size() { return timers.size; },
    async advance(ms) {
      const target = t + ms;
      for (let guard = 0; guard < 1000; guard += 1) {
        let next = null;
        for (const handle of timers.values()) if (handle.at <= target && (!next || handle.at < next.at)) next = handle;
        if (!next) break;
        timers.delete(next.id);
        t = Math.max(t, next.at);
        next.fn();
        await flush();
      }
      t = target;
      await flush();
    },
  };
}

test('一个计时器同时驱动周期任务和福利式一次性计时，互不抢占', async () => {
  const clock = fakeClock();
  const scheduler = createScheduler({ now: clock.now, clock });
  const runs = [];
  const job = scheduler.register({ id: 'radar', domain: 'radar', intervalMs: 1000, initialDelayMs: 100, run: async () => { runs.push('radar@' + clock.now()); } });
  const welfareClock = scheduler.createClock('welfare');
  const slots = [];
  welfareClock.setTimeout(() => slots.push('welfare@' + clock.now()), 50);
  welfareClock.setTimeout(() => slots.push('welfare2@' + clock.now()), 400);
  await scheduler.start();
  assert.equal(clock.size, 1, '调度器只挂一个底层计时器');
  await clock.advance(60);
  assert.deepEqual(slots, ['welfare@1000050']);
  assert.deepEqual(runs, []);
  assert.equal(clock.size, 1);
  await clock.advance(50);
  assert.deepEqual(runs, ['radar@1000100']);
  await clock.advance(300);
  assert.deepEqual(slots, ['welfare@1000050', 'welfare2@1000400']);
  await clock.advance(1000);
  assert.deepEqual(runs, ['radar@1000100', 'radar@1001100']);
  const snap = scheduler.snapshot();
  assert.equal(snap.jobs.length, 1);
  assert.equal(snap.jobs[0].runs, 2);
  assert.equal(snap.jobs[0].lastOk, true);
  assert.equal(snap.timers.length, 0);
  job.dispose();
  assert.equal(clock.size, 0);
  scheduler.stop();
});

test('clearTimeout 撤销福利计时后不再触发，也不会多留计时器', async () => {
  const clock = fakeClock();
  const scheduler = createScheduler({ now: clock.now, clock });
  await scheduler.start();
  const welfareClock = scheduler.createClock('welfare');
  let fired = 0;
  const handle = welfareClock.setTimeout(() => { fired += 1; }, 1000);
  assert.equal(clock.size, 1);
  welfareClock.clearTimeout(handle);
  assert.equal(clock.size, 0);
  await clock.advance(5000);
  assert.equal(fired, 0);
  scheduler.stop();
});

test('运行中的任务不会重入；完成后才排下一次', async () => {
  const clock = fakeClock();
  const scheduler = createScheduler({ now: clock.now, clock });
  let release;
  let calls = 0;
  scheduler.register({ id: 'slow', intervalMs: 100, initialDelayMs: 0, run: () => { calls += 1; return new Promise(resolve => { release = resolve; }); } });
  await scheduler.start();
  await clock.advance(0);
  assert.equal(calls, 1);
  await clock.advance(500);
  assert.equal(calls, 1, '第一次还没完成，到点也不会再进');
  release();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(scheduler.snapshot().jobs[0].running, false);
  await clock.advance(100);
  assert.equal(calls, 2);
  release();
  scheduler.stop();
});

test('失败按 retryMs 退避并记录原因，恢复后回到正常间隔', async () => {
  const clock = fakeClock();
  const scheduler = createScheduler({ now: clock.now, clock });
  let mode = 'fail';
  scheduler.register({
    id: 'flaky', intervalMs: 10_000, retryMs: 1000, initialDelayMs: 0,
    run: async () => { if (mode === 'fail') throw new Error('upstream down'); },
  });
  await scheduler.start();
  await clock.advance(0);
  let job = scheduler.snapshot().jobs[0];
  assert.equal(job.lastOk, false);
  assert.match(job.lastError, /upstream down/);
  assert.equal(Date.parse(job.nextAt) - clock.now(), 1000);
  mode = 'ok';
  await clock.advance(1000);
  job = scheduler.snapshot().jobs[0];
  assert.equal(job.lastOk, true);
  assert.equal(job.failures, 0);
  assert.equal(Date.parse(job.nextAt) - clock.now(), 10_000);
  scheduler.stop();
});

test('enabled 偏好持久化；暂停后不自动运行，但可手动触发且不改变暂停状态', async () => {
  const clock = fakeClock();
  let saved = null;
  const store = { async load() { return saved; }, async save(state) { saved = state; } };
  const first = createScheduler({ now: clock.now, clock, store });
  let runs = 0;
  first.register({ id: 'radar-refresh', domain: 'radar', intervalMs: 60_000, initialDelayMs: 0, run: async () => { runs += 1; } });
  await first.start();
  first.setEnabled('radar-refresh', false);
  assert.deepEqual(saved, { jobs: { 'radar-refresh': { enabled: false } } });
  await clock.advance(120_000);
  assert.equal(runs, 0);
  assert.equal(first.snapshot().jobs[0].nextAt, null);
  assert.equal(await first.runNow('radar-refresh'), true);
  assert.equal(runs, 1);
  assert.equal(first.snapshot().jobs[0].enabled, false, '手动执行不偷偷恢复开关');
  first.stop();

  const second = createScheduler({ now: clock.now, clock, store });
  second.register({ id: 'radar-refresh', domain: 'radar', intervalMs: 60_000, initialDelayMs: 0, run: async () => { runs += 1; } });
  await second.start();
  await clock.advance(120_000);
  assert.equal(runs, 1, '重启后仍保持暂停');
  second.setEnabled('radar-refresh', true);
  await clock.advance(60_000);
  assert.equal(runs, 2);
  second.stop();
});
