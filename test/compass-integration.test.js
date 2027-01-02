import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { mkdtemp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { apply } from '../index.js';

// 验证采了么的根入口把技术雷达域和共享调度器接上：路由都挂在同一个宿主 webServer 上，
// 调度器里出现 radar-refresh 任务，暂停/恢复走 /api/caileme/scheduler 并写入 profile 持久化文件。
const root = await mkdtemp(path.join(tmpdir(), 'caileme-merge-'));
const profile = path.join(root, 'profile');
const ops = path.join(root, 'ops');
const project = path.join(root, 'demo');
await mkdir(profile, { recursive: true });
await mkdir(ops, { recursive: true });
await mkdir(project, { recursive: true });
await writeFile(path.join(project, 'package.json'), JSON.stringify({ name: 'demo', dependencies: { react: '^18.2.0' } }));
await writeFile(path.join(project, 'package-lock.json'), JSON.stringify({ name: 'demo', lockfileVersion: 3, packages: { '': { name: 'demo' }, 'node_modules/react': { version: '18.2.0' } } }));
await writeFile(path.join(ops, 'state.json'), JSON.stringify({ project: { kind: 'local', name: 'demo', path: project, url: null, confirmedAt: new Date().toISOString() } }));
const previousOps = process.env.PROJECT_OPS_STATE_DIR;
process.env.PROJECT_OPS_STATE_DIR = ops;
after(async () => {
  if (previousOps === undefined) delete process.env.PROJECT_OPS_STATE_DIR;
  else process.env.PROJECT_OPS_STATE_DIR = previousOps;
  await rm(root, { recursive: true, force: true });
});

function harness() {
  const routes = new Map();
  const tools = new Map();
  const disposers = [];
  const effect = callback => { const dispose = callback(); if (typeof dispose === 'function') disposers.push(dispose); return dispose; };
  const webServer = {
    protocol: 'http:',
    register(route) { routes.set(route.path, route); return () => routes.delete(route.path); },
  };
  const ctx = {
    get(name) { return name === 'profileContext' ? { dir: profile } : undefined; },
    effect,
    inject(_deps, callback) { callback({ effect, webServer, get: ctx.get, inject() {} }); },
    tools: { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name); } },
  };
  apply(ctx, { compass: { roots: [project] } });
  return { routes, tools, disposers };
}

function fakeRequest(body) {
  const raw = Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  return {
    method: 'POST',
    headers: { host: '127.0.0.1:9', origin: 'http://127.0.0.1:9', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' },
    iterator() { return (async function* () { yield raw; })(); },
  };
}

function response() {
  const out = {};
  return {
    out,
    res: { writeHead(status, headers) { out.status = status; out.headers = headers; }, end(body) { out.body = body; try { out.json = JSON.parse(body); } catch { /* 非 JSON */ } } },
  };
}

test('根入口同时挂载福利、技术雷达域与共享调度路由，工具列表含趋势工具', async () => {
  const { routes, tools, disposers } = harness();
  try {
    for (const route of [
      '/api/caileme/state', '/api/caileme/action', '/api/caileme/scheduler',
      '/project-ops/trends', '/project-ops/trends/prefs', '/project-ops/trends/feedback',
      '/project-ops/trending', '/project-ops/project', '/project-ops/stack-report',
    ]) assert.ok(routes.has(route), '缺少路由 ' + route);
    assert.ok(tools.has('caileme_trends'));
    assert.ok(tools.has('caileme_scan'));
    assert.match(tools.get('caileme_trends').description, /trend/i);

    // 调度快照：共享调度器已启动，技术雷达刷新任务按默认 60 分钟注册在 radar 域。
    await new Promise(resolve => setTimeout(resolve, 30));
    const get = response();
    await routes.get('/api/caileme/scheduler').handler({ method: 'GET' }, get.res, { principal: { kind: 'owner' } });
    assert.equal(get.out.status, 200);
    const job = get.out.json.jobs.find(item => item.id === 'radar-refresh');
    assert.equal(job.domain, 'radar');
    assert.equal(job.intervalMs, 60 * 60_000);
    assert.equal(job.enabled, true);
    assert.equal(get.out.json.running, true);

    // 非 owner 不能读调度状态。
    const guest = response();
    await routes.get('/api/caileme/scheduler').handler({ method: 'GET' }, guest.res, { principal: { kind: 'guest' } });
    assert.equal(guest.out.status, 403);

    // 暂停 → 持久化到 <profile>/caileme/scheduler.json；恢复后 enabled 再次为 true。
    async function post(body) {
      const { out, res } = response();
      await routes.get('/api/caileme/scheduler').handler(fakeRequest(body), res, { principal: { kind: 'owner' } });
      return out;
    }
    const paused = await post({ action: 'pause', id: 'radar-refresh' });
    assert.equal(paused.status, 200);
    assert.equal(paused.json.jobs.find(item => item.id === 'radar-refresh').enabled, false);
    await new Promise(resolve => setTimeout(resolve, 40));
    const stored = JSON.parse(await readFile(path.join(profile, 'caileme', 'scheduler.json'), 'utf8'));
    assert.equal(stored.jobs['radar-refresh'].enabled, false);
    const resumed = await post({ action: 'resume', id: 'radar-refresh' });
    assert.equal(resumed.json.jobs.find(item => item.id === 'radar-refresh').enabled, true);
    const bad = await post({ action: 'explode', id: 'radar-refresh' });
    assert.equal(bad.status, 400);
  } finally {
    disposers.forEach(dispose => { try { dispose(); } catch { /* 忽略清理错误 */ } });
  }
});

test('共享备份经福利 action 路由带回技术雷达域，导入后雷达偏好被合并', async () => {
  const { routes, disposers } = harness();
  try {
    const route = routes.get('/api/caileme/action');
    async function action(body) {
      const { out, res } = response();
      await route.handler(fakeRequest(body), res, { principal: { kind: 'owner' } });
      return out;
    }
    const exported = await action({ action: 'export_backup' });
    assert.equal(exported.status, 200);
    assert.ok(exported.json.backup.compass && exported.json.backup.radar, '备份里应带技术雷达域两块');
    assert.equal(exported.json.backup.schema, 1);

    // 导入一份只含雷达偏好的封套：福利部分允许为空，技术雷达偏好合并生效。
    const incoming = {
      app: 'dsh-caileme', schema: 1, pluginVersion: '0.12.7',
      records: [], claims: [], referrals: [], skipped: { records: 0, claims: 0, referrals: 0 },
      compass: { project: { kind: 'remote', name: 'ghost', path: '/nonexistent/ghost', url: 'https://github.com/acme/ghost', confirmedAt: new Date().toISOString() }, adapters: [] },
      radar: { prefs: { disabledTopics: ['agents'], extraKeywords: ['cnc'] }, saved: [{ id: 'bad-item' }], hidden: ['hn:1'] },
    };
    const imported = await action({ action: 'import_backup', backup: incoming });
    assert.equal(imported.status, 200);
    assert.equal(imported.json.imported.radar.prefs, 2);
    assert.equal(imported.json.imported.radar.saved, 0);
    assert.equal(imported.json.imported.radar.savedSkipped, 1);
    assert.equal(imported.json.imported.radar.project, 'kept-local', '本机已有项目时不覆盖');
    const { project: keptProject } = JSON.parse(await readFile(path.join(ops, 'state.json'), 'utf8'));
    assert.equal(keptProject.path, project, '远程项目不会被自动克隆或替换本机选择');
    const prefs = JSON.parse(await readFile(path.join(ops, 'radar', 'prefs.json'), 'utf8'));
    assert.ok(prefs.disabledTopics.includes('agents'));
    assert.ok(prefs.extraKeywords.includes('cnc'));
  } finally {
    disposers.forEach(dispose => { try { dispose(); } catch { /* 忽略清理错误 */ } });
  }
});
