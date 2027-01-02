// 共享定时调度器：福利监测的扫描计时与技术雷达的周期刷新共用同一个计时循环和状态。
//
// - 一个 setTimeout 只等最近到期的任务；到期后逐个触发，互不阻塞。
// - 周期任务逐项单飞（运行中不重入）；抛错按 retryMs 退避，成功按 intervalMs 排下一次。
// - 一次性的 setTimeout/clearTimeout 也能挂进来（createClock），福利域原有的 arm() 逻辑不用改，
//   但计时已由这里统一驱动。
// - enabled 偏好可持久化到注入的 store（异步），别的运行态只在内存。

const asMs = value => (Number.isFinite(value) ? Math.max(0, value) : 0);

export function createScheduler({ now = Date.now, clock = globalThis, store } = {}) {
  const jobs = new Map();
  const slots = new Set();
  let started = false;
  let timer = null;
  let armedFor = null;
  const persisted = { jobs: {} };

  const arm = () => {
    if (timer !== null) { clock.clearTimeout(timer); timer = null; armedFor = null; }
    if (!started) return;
    let next = Infinity;
    for (const job of jobs.values()) {
      if (job.enabled && !job.running && Number.isFinite(job.nextAt)) next = Math.min(next, job.nextAt);
    }
    for (const slot of slots) {
      if (!slot.cancelled) next = Math.min(next, slot.dueAt);
    }
    if (!Number.isFinite(next)) return;
    armedFor = next;
    timer = clock.setTimeout(() => { timer = null; armedFor = null; void onDue(); }, Math.max(0, next - now()));
    timer?.unref?.();
  };

  const fire = async (job, manual = false) => {
    if (job.running || (!job.enabled && !manual)) return;
    job.running = true;
    job.pendingManual = job.pendingManual || manual;
    try {
      job.lastAt = now();
      job.runs += 1;
      await job.run({ id: job.id, domain: job.domain, manual });
      job.lastOk = true;
      job.lastError = null;
      job.failures = 0;
      job.nextAt = job.enabled ? now() + asMs(job.intervalMs) : null;
    } catch (error) {
      job.lastOk = false;
      job.lastError = String(error?.message || error || 'failed').slice(0, 240);
      job.failures += 1;
      job.nextAt = job.enabled ? now() + asMs(job.retryMs ?? job.intervalMs) : null;
    } finally {
      job.running = false;
      job.pendingManual = false;
      arm();
    }
  };

  const onDue = async () => {
    if (!started) return;
    const stamp = now();
    for (const slot of [...slots]) {
      if (slot.cancelled || slot.dueAt > stamp + 25) continue;
      if (timer === null) arm(); // 任务里可能同步注册了新定时器
      slots.delete(slot);
      slot.cancelled = true;
      try { slot.fn(); } catch { /* 一次性回调自己负责错误 */ }
    }
    for (const job of [...jobs.values()]) {
      if (!job.enabled || job.running || !Number.isFinite(job.nextAt) || job.nextAt > stamp + 25) continue;
      void fire(job);
    }
    arm();
  };

  const persist = () => {
    if (!store?.save) return;
    try { void Promise.resolve(store.save({ jobs: persisted.jobs })).catch(() => {}); } catch { /* 持久化失败不影响调度 */ }
  };

  const api = {
    register(job) {
      if (!job || typeof job.id !== 'string' || !job.id) throw new Error('scheduler job needs id');
      if (typeof job.run !== 'function') throw new Error('scheduler job needs run()');
      if (jobs.has(job.id)) throw new Error('duplicate scheduler job: ' + job.id);
      const entry = {
        id: job.id, domain: job.domain || 'shared', label: job.label || job.id, run: job.run,
        intervalMs: asMs(job.intervalMs ?? 3_600_000), retryMs: asMs(job.retryMs ?? 900_000),
        enabled: job.enabled !== false && persisted.jobs[job.id]?.enabled !== false,
        running: false, nextAt: null, lastAt: null, lastOk: null, lastError: null, failures: 0, runs: 0,
      };
      if (!Number.isFinite(entry.intervalMs) || entry.intervalMs <= 0) throw new Error('scheduler interval must be positive');
      entry.nextAt = entry.enabled ? now() + asMs(job.initialDelayMs ?? 0) : null;
      jobs.set(entry.id, entry);
      arm();
      return {
        id: entry.id,
        reschedule(delayMs = 0) { if (entry.enabled) { entry.nextAt = now() + asMs(delayMs); arm(); } },
        runNow: () => fire(entry, true),
        setEnabled(enabled) { api.setEnabled(entry.id, enabled); },
        dispose() { jobs.delete(entry.id); arm(); },
        state: () => ({ ...entry }),
      };
    },
    setEnabled(id, enabled) {
      const entry = jobs.get(id);
      if (!entry) return false;
      entry.enabled = !!enabled;
      persisted.jobs[id] = { enabled: entry.enabled };
      entry.nextAt = entry.enabled ? (Number.isFinite(entry.nextAt) ? entry.nextAt : now() + asMs(entry.intervalMs)) : null;
      persist();
      arm();
      return true;
    },
    reschedule(id, delayMs = 0) {
      const entry = jobs.get(id);
      if (!entry) return false;
      if (entry.enabled) { entry.nextAt = now() + asMs(delayMs); arm(); }
      return true;
    },
    runNow(id) {
      const entry = jobs.get(id);
      if (!entry) return Promise.resolve(false);
      if (entry.running) return Promise.resolve(false);
      return fire(entry, true).then(() => entry.lastOk === true);
    },
    createClock(domain = 'welfare') {
      return {
        setTimeout(fn, delay) {
          const slot = { id: `${domain}:${slots.size + 1}`, domain, fn, dueAt: now() + asMs(delay), cancelled: false };
          slots.add(slot);
          arm();
          return slot;
        },
        clearTimeout(slot) {
          if (!slot) return;
          slot.cancelled = true;
          slots.delete(slot);
          if (armedFor !== null && slot.dueAt <= armedFor) arm();
        },
      };
    },
    snapshot() {
      return {
        running: started,
        now: new Date(now()).toISOString(),
        jobs: [...jobs.values()].map(job => ({
          id: job.id, domain: job.domain, label: job.label, intervalMs: job.intervalMs, retryMs: job.retryMs,
          enabled: job.enabled, running: job.running, nextAt: Number.isFinite(job.nextAt) ? new Date(job.nextAt).toISOString() : null,
          lastAt: Number.isFinite(job.lastAt) ? new Date(job.lastAt).toISOString() : null,
          lastOk: job.lastOk, lastError: job.lastError, failures: job.failures, runs: job.runs,
        })),
        timers: [...slots].filter(slot => !slot.cancelled).map(slot => ({ id: slot.id, domain: slot.domain, dueAt: new Date(slot.dueAt).toISOString() })),
      };
    },
    async start() {
      if (started) return;
      if (store?.load) {
        try {
          const saved = await store.load();
          if (saved && typeof saved === 'object' && saved.jobs && typeof saved.jobs === 'object') {
            for (const [id, value] of Object.entries(saved.jobs)) persisted.jobs[id] = { enabled: value?.enabled !== false };
            for (const job of jobs.values()) {
              if (persisted.jobs[job.id]) job.enabled = persisted.jobs[job.id].enabled;
              if (!job.enabled) job.nextAt = null;
            }
          }
        } catch { /* 损坏的偏好文件按默认启用 */ }
      }
      started = true;
      arm();
    },
    stop() {
      started = false;
      if (timer !== null) { clock.clearTimeout(timer); timer = null; }
      armedFor = null;
    },
    get started() { return started; },
  };
  return api;
}
