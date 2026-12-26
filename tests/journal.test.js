import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN, spent } from '../js/rules.js';
import { empty, readJournal, writeJournal, addRound, addTodo, toggleTodo, removeTodo, tidy, today, week, total, setGoal, removeRound, editRound, addSubject, removeSubject, period, between, dayList, bySubject } from '../js/journal.js';
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), H = 60 * MIN;   // 2026-12-26 是星期六
const round = (s, e, text = 'x') => ({ startedAt: s, at: e, text });

test('今天、這週、總共讀了多久', () => {
  const j = empty(); addRound(j, round(at(26, 9), at(26, 11))); addRound(j, round(at(23, 9), at(23, 10))); addRound(j, round(at(10, 9), at(10, 14)));
  assert.equal(today(j, at(26, 20)), 2 * H); assert.equal(total(j), 8 * H);
  assert.deepEqual(week(j, at(26, 20)).map(d => d.ms / H), [0, 0, 0, 1, 0, 0, 2]); assert.equal(week(j, at(26, 20))[6].now, true);
});
test('跨過午夜的一輪，兩天各算各的', () => {
  const j = empty(); addRound(j, round(at(25, 23), at(26, 1, 30)));
  assert.equal(today(j, at(26, 9)), 1.5 * H); assert.equal(week(j, at(26, 9))[5].ms, H);
});
test('同一輪只記一次；不到一分鐘的不記', () => {
  const j = empty(); assert.equal(addRound(j, round(1, 1 + H)), true); assert.equal(addRound(j, round(1, 1 + H)), false);
  assert.equal(addRound(j, round(5, 5 + MIN / 2)), false); assert.equal(j.rounds.length, 1);
});
test('目標：打勾的隔天清掉，沒完成的留著', () => {
  const j = empty(); addTodo(j, '  統計第三章 '); addTodo(j, '   '); addTodo(j, '英文'); assert.deepEqual(j.todos.map(t => t.text), ['統計第三章', '英文']);
  toggleTodo(j, j.todos[0].id, at(26, 9)); tidy(j, at(26, 23)); assert.equal(j.todos.length, 2);
  tidy(j, at(27, 0, 5)); assert.deepEqual(j.todos.map(t => t.text), ['英文']);
  toggleTodo(j, j.todos[0].id, 1); toggleTodo(j, j.todos[0].id, 1); assert.equal(j.todos[0].doneAt, null);
  removeTodo(j, j.todos[0].id); assert.equal(j.todos.length, 0);
});
test('存檔：存得回來，壞掉的當成空的，部分壞掉只丟壞的', () => {
  const m = new Map(), box = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const j = empty(); setGoal(j, 240); addTodo(j, '甲'); addRound(j, round(1, 1 + H)); writeJournal(j, box); assert.deepEqual(readJournal(box), j);
  m.set('until-journal', '{壞'); assert.deepEqual(readJournal(box), empty());
  m.set('until-journal', JSON.stringify({ goal: 'x', todos: [null, { id: 1, text: '乙', doneAt: null }], rounds: [{ startedAt: 1 }, round(1, 2 + H)] }));
  const k = readJournal(box); assert.equal(k.goal, 0); assert.equal(k.todos.length, 1); assert.equal(k.rounds.length, 1);
  assert.equal(writeJournal(j, { setItem() { throw new Error('full'); } }), false);
});

test('暫停的時間不算，跨午夜也各自扣對', () => {
  const j = empty(), r = { ...round(at(25, 23), at(26, 1)), breaks: [{ from: at(25, 23, 30), to: at(26, 0, 30) }] }; addRound(j, r);
  assert.equal(spent(r), H); assert.equal(total(j), H); assert.equal(today(j, at(26, 9)), H / 2);
  assert.equal(spent({ startedAt: 0, at: H, breaks: [{ from: H / 2 }] }), H / 2);          // 還在暫停中
  assert.equal(addRound(j, { ...round(at(20, 9), at(20, 10)), breaks: [{ from: at(20, 9), to: at(20, 10) }] }), false);
});
test('車票號碼：依序往下編，刪掉也不會重複；舊紀錄自動補號', () => {
  const j = empty(); addRound(j, round(1, 1 + H)); addRound(j, round(2, 2 + H)); assert.deepEqual(j.rounds.map(r => r.no), [1, 2]);
  removeRound(j, 1); addRound(j, round(3, 3 + H)); assert.deepEqual(j.rounds.map(r => r.no), [2, 3]);
  removeRound(j, 3); addRound(j, round(4, 4 + H)); assert.equal(j.rounds.at(-1).no, 4);
  const m = new Map([['until-journal', JSON.stringify({ rounds: [round(1, 1 + H), round(2, 2 + H)] })]]);
  const k = readJournal({ getItem: x => m.get(x) }); assert.deepEqual(k.rounds.map(r => r.no), [1, 2]); assert.equal(k.last, 2);
});
test('修改一輪：改時數、改科目', () => {
  const j = empty(); addRound(j, { ...round(at(26, 9), at(26, 11)), breaks: [{ from: at(26, 9, 30), to: at(26, 10) }] });
  editRound(j, at(26, 9), { minutes: 45, subject: '統計' }, at(26, 20)); assert.equal(total(j), 45 * MIN); assert.equal(j.rounds[0].subject, '統計');
  editRound(j, at(26, 9), { minutes: 9999 }, at(26, 20)); assert.equal(j.rounds[0].at, at(26, 20));   // 不能改到未來
  editRound(j, at(26, 9), { minutes: 0 }, at(26, 20)); assert.equal(j.rounds[0].at, at(26, 20));
});
test('科目：不重複、記得目前選的', () => {
  const j = empty(); addSubject(j, ' 統計 '); addSubject(j, '統計'); addSubject(j, ''); assert.deepEqual(j.subjects, ['統計']); assert.equal(j.subject, '統計');
  removeSubject(j, '統計'); assert.deepEqual(j.subjects, []); assert.equal(j.subject, '');
});
test('日、週、月統計與各科時數', () => {
  const j = empty(); addRound(j, { ...round(at(26, 9), at(26, 11)), subject: '統計' }); addRound(j, round(at(23, 9), at(23, 10))); addRound(j, { ...round(at(10, 9), at(10, 14)), subject: '統計' });
  const now = at(26, 20), d = period('day', 0, now), w = period('week', 0, now), mo = period('month', 0, now), last = period('month', -1, now);
  assert.equal(between(j, d.from, d.to), 2 * H); assert.equal(between(j, w.from, w.to), 3 * H); assert.equal(between(j, mo.from, mo.to), 8 * H); assert.equal(between(j, last.from, last.to), 0);
  assert.deepEqual([w.from, w.to], [at(20, 0), at(27, 0)]); assert.equal(period('week', -1, now).to, w.from); assert.equal(dayList(j, mo).length, 31); assert.equal(dayList(j, last).length, 30);
  assert.deepEqual(bySubject(j, mo).map(x => [x.name, x.ms / H]), [['統計', 7], ['', 1]]);
});
