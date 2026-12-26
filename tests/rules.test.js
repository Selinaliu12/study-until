import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN, decide, sinceFor, breakDue, studied, followClock } from '../js/rules.js';
const s = { tier: 'mid', startedAt: 0 };

test('最早下課時間之前發生的不算', () => assert.equal(decide(s, 59 * MIN, { at: 59 * MIN, text: 'x' }), null));
test('時間範圍內發生就下課', () => assert.deepEqual(decide(s, 61 * MIN, { at: 61 * MIN, text: 'x' }), { reason: 'event', at: 61 * MIN, text: 'x' }));
test('到最晚時間一定放人，時間算到上限為止', () => {
  const r = decide(s, 500 * MIN, null);
  assert.equal(r.reason, 'quiet'); assert.equal(r.at, 180 * MIN);
});
test('上限之後才發生的不算', () => assert.equal(decide(s, 200 * MIN, { at: 200 * MIN, text: 'x' }).reason, 'quiet'));
test('離開太久，錯過的不補算', () => {
  assert.equal(sinceFor({ ...s, lastCheck: 70 * MIN }, 71 * MIN), 70 * MIN);
  assert.equal(sinceFor({ ...s, lastCheck: 70 * MIN }, 100 * MIN), 100 * MIN);
});
test('只有很久和地獄每 90 分鐘提醒休息，提醒 10 分鐘', () => {
  const l = { tier: 'long', startedAt: 0 };
  assert.equal(breakDue(l, 5 * MIN), false); assert.equal(breakDue(l, 90 * MIN), true);
  assert.equal(breakDue(l, 100 * MIN), false); assert.equal(breakDue(l, 185 * MIN), true);
  assert.equal(breakDue(s, 95 * MIN), false);
});
test('讀書時間的寫法', () => {
  assert.equal(studied(45 * MIN), '45 分鐘'); assert.equal(studied(109 * MIN), '1 小時 49 分'); assert.equal(studied(180 * MIN), '3 小時');
});
test('讀到一半手機時間被往回調，已經讀的時間不變', () => {
  const r = { tier: 'mid', startedAt: 100 * MIN, lastCheck: 130 * MIN };
  followClock(r, 70 * MIN);
  assert.equal(70 * MIN - r.startedAt, 30 * MIN); assert.equal(r.lastCheck, 70 * MIN);
  followClock(r, 71 * MIN); assert.equal(71 * MIN - r.startedAt, 31 * MIN);
});
