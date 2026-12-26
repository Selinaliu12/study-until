import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN } from '../js/rules.js';
import { empty, readJournal, writeJournal, addRound, addTodo, toggleTodo, removeTodo, tidy, today, week, total, setGoal } from '../js/journal.js';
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
