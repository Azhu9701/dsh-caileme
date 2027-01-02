import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { mkdtemp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { exportRadarDomain, importRadarDomain } from '../radar-backup.js';
import { readState, writeState } from '../project.js';
import { loadUserAdapters, saveUserAdapter } from '../ai-discover.js';
import { readPrefs, readFeedback, savePrefs, updateFeedback } from '../trends.js';

const base = await mkdtemp(path.join(tmpdir(), 'caileme-radar-backup-'));
process.env.PROJECT_OPS_STATE_DIR = path.join(base, 'ops');
after(() => rm(base, { recursive: true, force: true }));

const adapter = {
  id: 'dart', label: 'Dart / Flutter', manifests: ['pubspec.yaml'], upstream: 'none',
  rules: [{ pattern: '^\\s{2}([a-z_]+):\\s*([0-9][\\d.]*)', nameGroup: 1, versionGroup: 2, sectionStart: '^dependencies:$', sectionEnd: '^\\w' }],
};
const item = { id: 'hn:1', title: 'Local LLM agents', summary: 'runs with llama.cpp', url: 'https://example.com/1', source: 'hn', sourceName: 'Hacker News', kind: 'discussion', publishedAt: '2027-01-02T00:00:00Z', heatLabel: '500 分', tags: ['Hacker News'] };

test('导出技术雷达域：只带项目选择、适配器、偏好与收藏，不带缓存', async () => {
  const project = path.join(base, 'demo-project');
  await mkdir(project, { recursive: true });
  await writeFile(path.join(project, 'package.json'), JSON.stringify({ name: 'demo' }));
  await writeState({ kind: 'local', name: 'demo', path: project, confirmedAt: '2027-01-02T00:00:00.000Z' });
  await saveUserAdapter(adapter);
  await savePrefs({ disabledTopics: ['oss'], extraKeywords: ['本地推理'] });
  await updateFeedback({ id: item.id, action: 'save', item });
  await updateFeedback({ id: 'v2ex:9', action: 'hide' });

  const exported = await exportRadarDomain();
  assert.equal(exported.compass.project.path, project);
  assert.equal(exported.compass.adapters.length, 1);
  assert.deepEqual(exported.radar.prefs, { disabledTopics: ['oss'], extraKeywords: ['本地推理'] });
  assert.equal(exported.radar.saved.length, 1);
  assert.deepEqual(exported.radar.hidden, ['v2ex:9']);
  const text = JSON.stringify(exported);
  assert.doesNotMatch(text, /trends\.json|translations|repos\//);
  assert.ok(!text.includes('token'), '不带任何凭据字段');
});

test('导入：不覆盖本机已有项目；适配器/偏好/收藏/隐藏按并集合并，坏条目跳过', async () => {
  const existing = (await readState()).project;
  const other = path.join(base, 'other-project');
  await mkdir(other, { recursive: true });
  const counts = await importRadarDomain({
    compass: {
      project: { kind: 'local', name: 'other', path: other, confirmedAt: '2027-01-01T00:00:00.000Z' },
      adapters: [{ ...adapter, id: 'zig', label: 'Zig', manifests: ['build.zig.zon'] }, { id: 'broken' }, null],
    },
    radar: {
      prefs: { disabledTopics: ['agents', 'nope'], extraKeywords: ['agent', 'LLM 推理'] },
      saved: [
        { id: 'hn:2', at: '2027-01-01T00:00:00Z', item: { ...item, id: 'hn:2' } },
        { id: 'hn:2', at: '2027-01-01T00:00:00Z', item: { ...item, id: 'hn:2' } },
        { id: 'bad', item: { ...item, id: 'bad', url: 'javascript:alert(1)' } },
      ],
      hidden: ['v2ex:9', 'v2ex:10', 5],
    },
  });
  assert.equal(counts.project, 'kept-local');
  assert.equal((await readState()).project.path, existing.path);
  assert.equal(counts.adapters, 1);
  assert.equal(counts.adaptersSkipped, 2);
  assert.ok((await loadUserAdapters()).some(entry => entry.id === 'zig'));
  assert.ok((await loadUserAdapters()).some(entry => entry.id === 'dart'), '原有适配器保留');
  const prefs = await readPrefs();
  assert.deepEqual(prefs.disabledTopics.sort(), ['agents', 'oss']);
  assert.ok(prefs.extraKeywords.includes('本地推理') && prefs.extraKeywords.includes('agent') && prefs.extraKeywords.includes('LLM 推理'));
  const feedback = await readFeedback();
  assert.deepEqual(feedback.saved.map(entry => entry.id).sort(), ['hn:1', 'hn:2']);
  assert.equal(counts.saved, 1);
  assert.equal(counts.savedSkipped, 1);
  assert.deepEqual(feedback.hidden.sort(), ['v2ex:10', 'v2ex:9']);
  assert.equal(counts.hidden, 1);
  assert.equal(counts.hiddenSkipped, 1);
});

test('本机没有项目选择时：只恢复仍存在的本地目录；不存在的跳过', async () => {
  await writeState(null);
  const gone = path.join(base, 'moved-away');
  let counts = await importRadarDomain({ compass: { project: { kind: 'local', name: 'gone', path: gone, confirmedAt: '2027-01-01T00:00:00.000Z' } } });
  assert.equal(counts.project, 'skipped');
  assert.equal((await readState()).project, null);

  const real = path.join(base, 'demo-project');
  counts = await importRadarDomain({ compass: { project: { kind: 'local', name: 'demo', path: real, confirmedAt: '2027-01-02T00:00:00.000Z' }, adapters: [] } });
  assert.equal(counts.project, 'restored');
  assert.equal((await readState()).project.path, real);
  const raw = JSON.parse(await readFile(path.join(process.env.PROJECT_OPS_STATE_DIR, 'state.json'), 'utf8'));
  assert.equal(raw.project.name, 'demo');
});

test('导入不认识或被篡改的块不抛错也不改动本地数据', async () => {
  await savePrefs({ disabledTopics: [], extraKeywords: [] });
  const before = await readState();
  const counts = await importRadarDomain({ compass: { project: { kind: 'local', name: 'rel', path: 'relative/path', confirmedAt: 'x' } }, radar: { saved: 'nope', hidden: {} } });
  assert.equal(counts.project, 'none');
  assert.equal(counts.saved, 0);
  assert.equal(counts.savedSkipped, 0);
  assert.equal(counts.adapters, 0);
  assert.deepEqual((await readState()).project, before.project);
  assert.deepEqual(await importRadarDomain(null), { adapters: 0, adaptersSkipped: 0, project: 'none', prefs: 0, saved: 0, savedSkipped: 0, hidden: 0, hiddenSkipped: 0 });
});
