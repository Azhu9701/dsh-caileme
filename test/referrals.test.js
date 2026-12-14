import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildReferralUrl, createReferrals } from '../src/referrals.js';

async function withDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-ref-'));
  try { await fn(dir); } finally { await rm(dir, { recursive: true, force: true }); }
}

test('saves a code per channel, persists with 0600 and builds the default ref link', () => withDir(async dir => {
  const file = join(dir, 'referrals.json');
  const store = createReferrals({ file, now: () => Date.parse('2026-12-15T00:00:00Z') });
  await store.save({ id: 'hub-groq', label: 'Groq', code: 'AIMAN-88' });
  const [item] = await store.list();
  assert.equal(item.code, 'AIMAN-88');
  assert.equal(item.label, 'Groq');
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  assert.equal(buildReferralUrl('https://console.groq.com/keys', item), 'https://console.groq.com/keys?ref=AIMAN-88');
  const again = createReferrals({ file });
  assert.equal((await again.list())[0].code, 'AIMAN-88', 'a new store instance reads the same file');
  await again.save({ id: 'hub-groq', code: 'NEW' });
  assert.equal((await again.list()).length, 1, 'one entry per channel, updated in place');
  await again.remove({ id: 'hub-groq' });
  assert.deepEqual(await again.list(), []);
}));

test('a template with {code} wins, and is validated before saving', () => withDir(async dir => {
  const store = createReferrals({ file: join(dir, 'r.json') });
  await store.save({ id: 'official-google-ai-studio', code: 'my code'.replace(' ', '-'), urlTemplate: 'https://aistudio.google.com/invite/{code}' });
  const [item] = await store.list();
  assert.equal(buildReferralUrl('https://aistudio.google.com/', item), 'https://aistudio.google.com/invite/my-code');
  await assert.rejects(store.save({ id: 'x', code: 'ok', urlTemplate: 'http://a.dev/{code}' }), { code: 'INVALID_TEMPLATE' });
  await assert.rejects(store.save({ id: 'x', code: 'ok', urlTemplate: 'https://a.dev/join' }), { code: 'INVALID_TEMPLATE' });
  await assert.rejects(store.save({ id: 'x', code: 'ok', urlTemplate: 'https://u:p@a.dev/{code}' }), { code: 'INVALID_TEMPLATE' });
  await assert.rejects(store.save({ id: 'x', code: 'has space' }), { code: 'INVALID_INPUT' });
  await assert.rejects(store.save({ id: 'X', code: 'ok' }), { code: 'INVALID_INPUT' });
  await assert.rejects(store.remove({ id: 'missing' }), { code: 'RECORD_NOT_FOUND' });
}));