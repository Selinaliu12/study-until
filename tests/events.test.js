import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN } from '../js/rules.js';
import { taipeiSunset } from '../js/sun.js';
import { eventOf, choices, draw } from '../js/events.js';
const st = (sno, rent, ret = 5, act = '1', sna = `YouBike2.0_站${sno}`) => ({ sno, sna, sarea: '文山區', act, available_rent_bikes: rent, available_return_bikes: ret });
const at = t => Date.parse(t + '+08:00');
const near = (a, b) => assert.ok(Math.abs(a - b) <= 3 * MIN, new Date(a).toISOString());

test('日落時間和氣象服務差 3 分鐘以內', () => near(taipeiSunset(at('2026-12-26T09:00')), at('2026-12-26T17:10')));
test('清晨算的也是當天日落', () => near(taipeiSunset(at('2026-12-26T00:30')), at('2026-12-26T17:10')));
test('借光：變成 0 才算，暫停營運的站不算', () => {
  const e = { type: 'empty-few', sno: '1' }, c = eventOf('empty-few').check;
  assert.equal(c(e, [st('1', 1)], { now: 9 }), null);
  assert.equal(c(e, [st('1', 0, 5, '0')], { now: 9 }), undefined);
  assert.deepEqual(c(e, [st('1', 0)], { now: 9 }), { at: 9, text: '站1的 YouBike 被借光了' });
  assert.equal(c(e, [], { now: 9 }), undefined);
});
test('維基：取範圍內最早的一篇', () => {
  const pages = [['丙', '03'], ['乙', '02'], ['甲', '01']].map(([title, m]) => ({ title, timestamp: `2026-12-26T12:${m}:00Z` }));
  const r = eventOf('wiki').check({}, pages, { since: Date.parse('2026-12-26T12:02:00Z') });
  assert.equal(r.text, '有人寫了「乙」');
});
test('太空站：在台北上空算，在地球另一邊不算', () => {
  const c = eventOf('iss').check;
  assert.ok(c({}, { latitude: 24, longitude: 120 }, { now: 1 })); assert.equal(c({}, { latitude: -25, longitude: -58 }, { now: 1 }), null);
});
test('全台北沒有空站：資料不完整時不算', () => {
  const c = eventOf('none-empty').check, full = Array.from({ length: 1200 }, (_, i) => st(String(i), 2));
  assert.equal(c({}, [], { now: 1 }), undefined); assert.equal(c({ count: 1200 }, full.slice(0, 1150), { now: 1 }), undefined);
  assert.ok(c({}, full, { now: 1 })); assert.equal(c({}, [...full, st('x', 0)], { now: 1 }), null);
});
test('政大站停滿', () => {
  const c = eventOf('nccu-full').check, n = r => [st('1', 9, r, '1', 'YouBike2.0_國立政治大學')];
  assert.equal(c({}, n(1), { now: 1 }), null); assert.ok(c({}, n(0), { now: 1 }));
});
test('日落只在來得及的時候抽得到', () => {
  const none = { youbike: null, wiki: null, iss: null };
  assert.equal(choices('mid', none, at('2026-12-26T15:00')).length, 1);
  assert.equal(choices('mid', none, at('2026-12-26T20:00')).length, 0);
});
test('抓不到資料的來源不抽，全部抓不到回傳 null', () => assert.equal(draw('short', { youbike: null, wiki: null, iss: null }, 0), null));
test('重抽不會抽到同一件', () => {
  const d = { youbike: [st('1', 5), st('2', 5)], wiki: null, iss: null }, now = at('2026-12-26T20:00');
  assert.equal(draw('mid', d, now, { type: 'empty-few', sno: '1' }).sno, '2');
});
