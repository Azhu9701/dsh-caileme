import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCustomChannel, validCustomChannel } from '../src/custom-channels.js';

const id = 'custom-deadbeef';
const now = () => Date.parse('2026-12-24T12:00:00Z');

test('a valid custom channel is normalized and stored', () => {
  const channel = buildCustomChannel({ vendor: '  某羊毛站 ', url: ' https://wool.example.dev/claim ', cycle: 'day', category: 'cloud', note: ' 每日 10 积分 ' }, { id, now });
  assert.deepEqual(channel, {
    id, vendor: '某羊毛站', url: 'https://wool.example.dev/claim', cycle: 'day', category: 'cloud', note: '每日 10 积分',
    createdAt: '2026-12-24T12:00:00.000Z',
  });
  assert.equal(validCustomChannel(channel), true);
});

test('bad URLs, unknown cycles or categories and control characters are refused', () => {
  const base = { vendor: 'X', url: 'https://x.example.dev/', cycle: 'month', category: 'ai' };
  assert.throws(() => buildCustomChannel({ ...base, url: 'javascript:alert(1)' }, { id, now }), { code: 'INVALID_INPUT' });
  assert.throws(() => buildCustomChannel({ ...base, url: 'ftp://x/' }, { id, now }), { code: 'INVALID_INPUT' });
  assert.throws(() => buildCustomChannel({ ...base, url: 'http://x.example.dev/' }, { id, now }), { code: 'INVALID_INPUT' });
  assert.throws(() => buildCustomChannel({ ...base, url: 'https://user:pw@x.example.dev/' }, { id, now }), { code: 'INVALID_INPUT' });
  assert.throws(() => buildCustomChannel({ ...base, vendor: '   ' }, { id, now }), { code: 'INVALID_INPUT' });
  assert.throws(() => buildCustomChannel({ ...base, vendor: 'a\u0000b' }, { id, now }), { code: 'INVALID_INPUT' });
  assert.throws(() => buildCustomChannel({ ...base, note: 'x'.repeat(201) }, { id, now }), { code: 'INVALID_INPUT' });
  // 未知周期/类型退到安全默认值，而不是抛错
  const normalized = buildCustomChannel({ ...base, cycle: 'weird', category: 'weird' }, { id, now });
  assert.equal(normalized.cycle, 'other');
  assert.equal(normalized.category, 'ai');
  // id 必须是 custom-<8 hex>
  assert.throws(() => buildCustomChannel(base, { id: 'custom-zz', now }), { code: 'INVALID_INPUT' });
});
