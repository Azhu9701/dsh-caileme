import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createUpdateCheck, isNewer } from '../src/updates.js';

test('version comparison handles patch/minor bumps and ignores prerelease tails', () => {
  assert.equal(isNewer('0.8.7', '0.8.6'), true);
  assert.equal(isNewer('0.9.0', '0.8.9'), true);
  assert.equal(isNewer('1.0.0', '0.99.99'), true);
  assert.equal(isNewer('0.8.6', '0.8.6'), false);
  assert.equal(isNewer('0.8.5', '0.8.6'), false);
  assert.equal(isNewer('0.8.7-rc.1', '0.8.6'), true);
  assert.equal(isNewer(null, '0.8.6'), false);
  assert.equal(isNewer('abc', '0.8.6'), false);
});

test('update check reads the registry once a day and stays quiet when it is unreachable', async () => {
  let calls = 0;
  let now = Date.parse('2026-12-19T00:00:00Z');
  const check = createUpdateCheck({
    current: '0.8.6', now: () => now,
    fetch: async url => { calls += 1; assert.match(url, /registry\.npmjs\.org\/dsh-caileme\/latest/); return Response.json({ version: '0.8.7' }); },
  });
  assert.deepEqual(await check(), { current: '0.8.6', latest: '0.8.7', outdated: true });
  assert.equal(calls, 1);
  await check();
  assert.equal(calls, 1, 'a second read the same day is cached');
  now += 25 * 60 * 60_000;
  await check();
  assert.equal(calls, 2, 'next day it refreshes');

  const offline = createUpdateCheck({ current: '0.8.6', now: () => now, fetch: async () => { throw new Error('offline'); } });
  assert.deepEqual(await offline(), { current: '0.8.6', latest: null, outdated: false });
});
