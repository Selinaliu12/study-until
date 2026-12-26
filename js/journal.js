import { MIN, spent } from './rules.js';
const KEY = 'until-journal';
const num = Number.isFinite, midnight = (t, add = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + add).getTime(); };

// goal：每天想讀幾分鐘，0 是還沒設定。所有紀錄只存在這支手機
export const empty = () => ({ goal: 0, todos: [], rounds: [], last: 0, subjects: [], subject: '' });
export function readJournal(box) {
  try {
    box ??= globalThis.localStorage;
    const j = JSON.parse(box.getItem(KEY)) ?? {}, list = x => Array.isArray(x) ? x : [];
    const rounds = list(j.rounds).filter(r => r && num(r.startedAt) && num(r.at) && r.at > r.startedAt && typeof r.text === 'string');
    let last = Math.max(0, num(j.last) ? j.last : 0, ...rounds.map(r => r.no || 0));
    for (const r of rounds) r.no ||= ++last;          // 加車票之前的紀錄沒有號碼
    const subjects = list(j.subjects).filter(x => typeof x === 'string' && x);
    return {
      last, subjects, subject: subjects.includes(j.subject) ? j.subject : '',
      goal: num(j.goal) && j.goal > 0 ? j.goal : 0,
      todos: list(j.todos).filter(t => t && typeof t.text === 'string'),
      rounds,
    };
  } catch { return empty(); }
}
export function writeJournal(j, box) {
  try { box ??= globalThis.localStorage; box.setItem(KEY, JSON.stringify(j)); return true; } catch { return false; }
}

export function addRound(j, { startedAt, at, text, early = false, subject = '', breaks = [] }) {
  const r = { startedAt, at, text, early, subject, breaks: breaks.map(b => ({ from: b.from, to: b.to ?? at })) };
  if (spent(r) < MIN || roundOf(j, startedAt)) return false;
  r.no = j.last = (j.last || 0) + 1; j.rounds.push(r); return true;
}
export const roundOf = (j, startedAt) => j.rounds.find(r => r.startedAt === startedAt);
// 改短某一輪（例如關螢幕之後其實沒在讀）
export function trimRound(j, startedAt, at) { const r = roundOf(j, startedAt); if (r && at > startedAt && at < r.at) r.at = at; }
export const removeRound = (j, startedAt) => { j.rounds = j.rounds.filter(r => r.startedAt !== startedAt); };
export function editRound(j, startedAt, { minutes, subject }, now) {
  const r = roundOf(j, startedAt); if (!r) return;
  if (subject !== undefined) r.subject = subject;
  if (minutes >= 1 && Math.floor(spent(r) / MIN) !== minutes) { r.at = Math.min(now, startedAt + minutes * MIN); r.breaks = []; }   // 自己改過時數，就不再扣暫停
}

// 只算落在這段時間裡的部分，跨午夜的一輪兩天各算各的
export const between = (j, from, to) => j.rounds.reduce((n, r) => n + spent(r, from, to), 0);
export const total = j => between(j, -Infinity, Infinity);
export const today = (j, now) => between(j, midnight(now), midnight(now, 1));

/* 統計：back 是往前幾天／幾週／幾個月，0 是現在，-1 是上一個 */
export function period(kind, back, now) {
  const d = new Date(now);
  if (kind === 'day') return { from: midnight(now, back), to: midnight(now, back + 1) };
  if (kind === 'week') { const s = back * 7 - d.getDay(); return { from: midnight(now, s), to: midnight(now, s + 7) }; }   // 星期日到星期六
  return { from: new Date(d.getFullYear(), d.getMonth() + back, 1).getTime(), to: new Date(d.getFullYear(), d.getMonth() + back + 1, 1).getTime() };
}
export function dayList(j, { from, to }) {
  const out = []; for (let t = from; t < to; t = midnight(t, 1)) out.push({ at: t, ms: between(j, t, midnight(t, 1)) }); return out;
}
export function week(j, now) { return dayList(j, period('week', 0, now)).map((d, i) => ({ ...d, name: '日一二三四五六'[i], now: d.at === midnight(now) })); }
export function bySubject(j, { from, to }) {
  const m = new Map(); for (const r of j.rounds) { const ms = spent(r, from, to); if (ms) m.set(r.subject || '', (m.get(r.subject || '') ?? 0) + ms); }
  return [...m].map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms);
}

export function addSubject(j, name) { name = name.trim(); if (!name) return false; if (!j.subjects.includes(name)) j.subjects.push(name); j.subject = name; return true; }
export function removeSubject(j, name) { j.subjects = j.subjects.filter(x => x !== name); if (j.subject === name) j.subject = ''; }

export const setGoal = (j, minutes) => { j.goal = minutes; };
export function addTodo(j, text) {
  text = text.trim(); if (!text) return false;
  j.todos.push({ id: 1 + Math.max(0, ...j.todos.map(t => t.id || 0)), text, doneAt: null }); return true;
}
export function toggleTodo(j, id, now) { const t = j.todos.find(x => x.id === id); if (t) t.doneAt = t.doneAt === null ? now : null; }
export const removeTodo = (j, id) => { j.todos = j.todos.filter(t => t.id !== id); };
export const tidy = (j, now) => { j.todos = j.todos.filter(t => !t.doneAt || t.doneAt >= midnight(now)); };
