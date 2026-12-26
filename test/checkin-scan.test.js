import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanLoggedInApps, buildProviderPrompt } from '../src/checkin-scan.js';

test('scanLoggedInApps only reports existence and classifies coverage (builtin / user / magpie / candidate)', async () => {
  const home = await mkdtemp(join(tmpdir(), 'caileme-scan-'));
  try {
    const as = (...p) => join(home, 'Library', 'Application Support', ...p);
    await mkdir(join(as('Trae CN'), 'User', 'globalStorage'), { recursive: true });
    await writeFile(join(as('Trae CN'), 'User', 'globalStorage', 'storage.json'), JSON.stringify({ 'iCubeAuthInfo://icube.cloudide': 'opaque-envelope' }));
    await mkdir(as('Doubao'), { recursive: true });
    await mkdir(join(as('com.qodercn.app.stable')), { recursive: true });
    const magpieDir = join(home, '.config', 'magpie');
    await mkdir(magpieDir, { recursive: true });
    await writeFile(join(magpieDir, 'settings.json'), JSON.stringify({ checkinAt: '09:15', pluginCheckins: { 'trae-cn': true, workbuddy: true } }));
    const providersDir = join(home, 'providers');
    await mkdir(providersDir, { recursive: true });
    await writeFile(join(providersDir, 'qoder.mjs'), 'export default {}');
    const r = scanLoggedInApps({ home, platform: 'darwin', magpieDir, providersDir });
    const app = id => r.apps.find(item => item.id === id);
    assert.equal(app('trae').detected, true);
    assert.equal(app('trae').coverage, 'builtin');
    assert.equal(app('doubao').coverage, 'candidate');
    assert.equal(app('qoder').coverage, 'user');
    assert.equal(r.magpie.installed, true);
    assert.equal(r.magpie.checkinAt, '09:15');
    assert.ok(r.magpie.checkinPlugins.includes('workbuddy'));
    assert.deepEqual(r.candidates.map(item => item.id), ['doubao']);
    const raw = JSON.stringify(r);
    assert.doesNotMatch(raw, /opaque-envelope|storage\.json/);
    const prompt = buildProviderPrompt(r.candidates);
    assert.match(prompt, /豆包/);
    assert.match(prompt, /caileme-checkin-provider/);
    assert.match(prompt, /不要未经我确认就发领取请求/);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('scanLoggedInApps works without magpie or providers dir', () => {
  const r = scanLoggedInApps({ home: '/nonexistent/caileme-scan-home', platform: 'darwin', magpieDir: '/nonexistent/magpie', providersDir: '/nonexistent/providers' });
  assert.equal(r.magpie.installed, false);
  assert.deepEqual(r.candidates, []);
  assert.equal(r.apps.every(item => item.detected === false), true);
});
