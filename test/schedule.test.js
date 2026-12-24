import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, nextClaimDate, nextClaimInfo, shanghaiToday } from '../src/schedule.js';

test('shanghaiToday and addDays stay on Beijing calendar days across month boundaries', () => {
  assert.equal(shanghaiToday(Date.parse('2026-12-24T15:59:59Z')), '2026-12-24');
  assert.equal(shanghaiToday(Date.parse('2026-12-24T16:00:00Z')), '2026-12-25');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-12-31', 31), '2027-01-31');
});

test('daily channels: claimed today => tomorrow; not claimed => today', () => {
  assert.equal(nextClaimDate('day', '2026-12-24', '2026-12-24'), '2026-12-25');
  assert.equal(nextClaimDate('day', '2026-12-23', '2026-12-24'), '2026-12-24');
  assert.equal(nextClaimDate('day', undefined, '2026-12-24'), '2026-12-24');
  assert.equal(nextClaimDate('day', '2026-12-31', '2026-12-31'), '2027-01-01');
});

test('monthly channels: claimed this month => first of next month, including December rollover', () => {
  assert.equal(nextClaimDate('month', '2026-12-03', '2026-12-24'), '2027-01-01');
  assert.equal(nextClaimDate('month', '2026-11-30', '2026-12-24'), '2026-12-24');
  assert.equal(nextClaimDate('month', '2026-11-30', '2026-11-30'), '2026-12-01');
  assert.equal(nextClaimDate('month', undefined, '2026-12-24'), '2026-12-24');
});

test('one-off and irregular channels are not given a fake date', () => {
  assert.equal(nextClaimDate('new', '2026-12-01', '2026-12-24'), null);
  assert.equal(nextClaimDate('limited', '2026-12-01', '2026-12-24'), null);
  assert.equal(nextClaimDate('other', '2026-12-01', '2026-12-24'), null);
  assert.deepEqual(nextClaimInfo('new', '2026-12-01', '2026-12-24'), { kind: 'once' });
  assert.deepEqual(nextClaimInfo('day', '2026-12-24', '2026-12-24'), { kind: 'date', date: '2026-12-25' });
  assert.deepEqual(nextClaimInfo('month', '2026-11-30', '2026-12-24'), { kind: 'today', date: '2026-12-24' });
  assert.deepEqual(nextClaimInfo('limited', '2026-12-01', '2026-12-24'), { kind: 'rule' });
});
