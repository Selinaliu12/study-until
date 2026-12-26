import { studied, MIN } from './rules.js';
import { readJournal, writeJournal, addTodo, toggleTodo, removeTodo, tidy, today, week, total, setGoal } from './journal.js';
import { now } from './dev.js';

const $ = s => document.querySelector(s);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const hm = ms => { const m = Math.floor(ms / MIN); return m ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : '0'; };

let memory = null;                       // 存不進手機時，至少這次打開期間還看得到
const read = () => memory ?? readJournal();
export function change(f) { const j = read(), r = f(j); memory = writeJournal(j) ? null : j; return r; }

function todoRow(t) {
  const li = el('li'), label = el('label'), box = el('input'), del = el('button', '×', 'del');
  box.type = 'checkbox'; box.checked = !!t.doneAt;
  box.onchange = () => { change(j => toggleTodo(j, t.id, now())); };
  label.append(box, el('span', t.text));
  del.type = 'button'; del.setAttribute('aria-label', `刪除「${t.text}」`);
  del.onclick = () => { change(j => removeTodo(j, t.id)); renderHome(); $('#todoText').focus(); };
  li.append(label, del); return li;
}
export function renderHome() {
  change(j => tidy(j, now()));
  const j = read(), ms = today(j, now()), goal = j.goal || 240;      // 還沒設目標時，電量條先以 4 小時當滿格
  $('#date').textContent = new Date(now()).toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' });
  $('#todayFill').style.width = `${Math.min(100, ms / MIN / goal * 100)}%`;
  $('#todayWord').textContent = ms >= MIN ? '今天讀了' : '今天';
  $('#todayTime').textContent = ms >= MIN ? studied(ms) : '還沒開始';
  $('#goal').textContent = !j.goal ? '設定每天要讀多久' : ms >= j.goal * MIN ? `達到 ${j.goal / 60} 小時了` : `目標 ${j.goal / 60} 小時`;
  $('#todos').replaceChildren(...j.todos.map(todoRow));
}
export function renderLog() {
  const j = read(), w = week(j, now()), top = Math.max(60 * MIN, ...w.map(d => d.ms)), all = total(j);
  $('#sum').textContent = all ? studied(all) : '還沒有紀錄'; $('#count').textContent = all ? `${j.rounds.length} 輪` : '讀完第一輪就會出現在這裡';
  $('#weekSum').textContent = `這週 ${studied(w.reduce((n, d) => n + d.ms, 0))}`;
  $('#week').replaceChildren(...w.map(d => {
    const n = el('div', '', d.now ? 'now' : ''), tube = el('i', '', 'in'), fill = el('b'); fill.style.height = `${d.ms / top * 100}%`;
    tube.append(fill); n.append(el('em', hm(d.ms)), tube, el('span', d.name)); return n;
  }));
  const key = t => new Date(t).toDateString(), t = now(), yesterday = new Date(t); yesterday.setDate(yesterday.getDate() - 1);
  const rows = [...j.rounds].sort((a, b) => b.at - a.at).slice(0, 100);
  $('#roundsTitle').hidden = !rows.length;
  $('#rounds').replaceChildren(...rows.map(r => {
    const li = el('li'), d = new Date(r.at);
    li.append(el('span', key(r.at) === key(t) ? '今天' : key(r.at) === yesterday.toDateString() ? '昨天' : `${d.getMonth() + 1}/${d.getDate()}`), el('p', r.text), el('strong', studied(r.at - r.startedAt)));
    return li;
  }));
}

$('#todoForm').onsubmit = e => { e.preventDefault(); const i = $('#todoText'); if (change(j => addTodo(j, i.value))) { i.value = ''; renderHome(); } };
const box = $('#goalBox');
$('#goal').onclick = () => box.showModal();
box.onclick = e => { if (e.target === box) box.close(); };          // 點外面就關掉
for (const b of document.querySelectorAll('#goalBox [data-goal]')) b.onclick = () => { change(j => setGoal(j, Number(b.dataset.goal))); box.close(); renderHome(); };
