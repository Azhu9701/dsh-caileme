import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createClaims, isClaimedInPeriod, shanghaiDate } from '../src/claims.js';

test('claim marks are local, one per channel, persisted 0600 and reversible', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-claims-'));
  try {
    const file = join(dir, 'claims.json');
    const now = () => Date.parse('2026-12-15T01:00:00Z');
    const store = createClaims({ file, now });
    await store.mark({ id: 'hub-groq' });
    const [item] = await store.list();
    assert.equal(item.id, 'hub-groq');
    assert.equal(item.date, '2026-12-15', 'date is Shanghai time (UTC+8)');
    assert.equal((await stat(file)).mode & 0o777, 0o600);
    assert.equal(shanghaiDate(Date.parse('2026-12-14T17:00:00Z')), '2026-12-15');
    const again = createClaims({ file });
    assert.equal((await again.list()).length, 1);
    await again.mark({ id: 'hub-groq' });
    assert.equal((await again.list()).length, 1, 're-marking keeps one row');
    await again.unmark({ id: 'hub-groq' });
    assert.deepEqual(await again.list(), []);
    await assert.rejects(again.unmark({ id: 'hub-groq' }), { code: 'RECORD_NOT_FOUND' });
    await assert.rejects(again.mark({ id: '../bad' }), { code: 'INVALID_INPUT' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('cycles decide whether a mark still counts today', () => {
  const today = '2026-12-15';
  const claim = { id: 'x', date: '2026-12-15', at: '2026-12-15T01:00:00Z' };
  assert.equal(isClaimedInPeriod(claim, 'day', today), true);
  assert.equal(isClaimedInPeriod(claim, 'day', '2026-12-16'), false, 'daily rewards come back tomorrow');
  assert.equal(isClaimedInPeriod({ ...claim, date: '2026-12-01' }, 'month', today), true);
  assert.equal(isClaimedInPeriod({ ...claim, date: '2026-11-30' }, 'month', today), false);
  assert.equal(isClaimedInPeriod({ ...claim, date: '2026-01-01' }, 'new', today), true, 'one-off stays done');
  assert.equal(isClaimedInPeriod(undefined, 'day', today), false);
});
test('repeated marks accumulate a count used for the frequent list', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'caileme-claims-count-'));
  try {
    const file = join(dir, 'claims.json');
    const store = createClaims({ file, now: () => Date.parse('2026-12-15T01:00:00Z') });
    await store.mark({ id: 'hub-groq' });
    await store.mark({ id: 'hub-groq' });
    await store.mark({ id: 'hub-cohere' });
    const list = await store.list();
    assert.equal(list.find(item => item.id === 'hub-groq').count, 2);
    assert.equal(list.find(item => item.id === 'hub-cohere').count, 1);
    const reopened = createClaims({ file });
    assert.equal((await reopened.list()).find(item => item.id === 'hub-groq').count, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
