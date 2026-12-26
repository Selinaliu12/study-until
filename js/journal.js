import { MIN } from './rules.js';
const KEY = 'until-journal';
const num = Number.isFinite, midnight = (t, add = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + add).getTime(); };

// goal：每天想讀幾分鐘，0 是還沒設定。所有紀錄只存在這支手機
export const empty = () => ({ goal: 0, todos: [], rounds: [] });
export function readJournal(box) {
  try {
    box ??= globalThis.localStorage;
    const j = JSON.parse(box.getItem(KEY)) ?? {}, list = x => Array.isArray(x) ? x : [];
    return {
      goal: num(j.goal) && j.goal > 0 ? j.goal : 0,
      todos: list(j.todos).filter(t => t && typeof t.text === 'string'),
      rounds: list(j.rounds).filter(r => r && num(r.startedAt) && num(r.at) && r.at > r.startedAt && typeof r.text === 'string'),
    };
  } catch { return empty(); }
}
export function writeJournal(j, box) {
  try { box ??= globalThis.localStorage; box.setItem(KEY, JSON.stringify(j)); return true; } catch { return false; }
}

export function addRound(j, { startedAt, at, text, early = false }) {
  if (at - startedAt < MIN || j.rounds.some(r => r.startedAt === startedAt)) return false;
  j.rounds.push({ startedAt, at, text, early }); return true;
}
// 改短某一輪（例如關螢幕之後其實沒在讀）
export function trimRound(j, startedAt, at) { const r = j.rounds.find(x => x.startedAt === startedAt); if (r && at > startedAt && at < r.at) r.at = at; }
// 只算落在這段時間裡的部分，跨午夜的一輪兩天各算各的
const between = (j, from, to) => j.rounds.reduce((n, r) => n + Math.max(0, Math.min(r.at, to) - Math.max(r.startedAt, from)), 0);
export const total = j => between(j, -Infinity, Infinity);
export const today = (j, now) => between(j, midnight(now), midnight(now, 1));
export function week(j, now) {             // 星期日到星期六
  const day = new Date(now).getDay();
  return [...'日一二三四五六'].map((name, i) => ({ name, now: i === day, ms: between(j, midnight(now, i - day), midnight(now, i - day + 1)) }));
}

export const setGoal = (j, minutes) => { j.goal = minutes; };
export function addTodo(j, text) {
  text = text.trim(); if (!text) return false;
  j.todos.push({ id: 1 + Math.max(0, ...j.todos.map(t => t.id || 0)), text, doneAt: null }); return true;
}
export function toggleTodo(j, id, now) { const t = j.todos.find(x => x.id === id); if (t) t.doneAt = t.doneAt === null ? now : null; }
export const removeTodo = (j, id) => { j.todos = j.todos.filter(t => t.id !== id); };
export const tidy = (j, now) => { j.todos = j.todos.filter(t => !t.doneAt || t.doneAt >= midnight(now)); };
