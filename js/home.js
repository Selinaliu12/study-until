import { studied, MIN } from './rules.js';
import { readJournal, writeJournal, addTodo, toggleTodo, removeTodo, tidy, today, setGoal, addSubject, removeSubject } from './journal.js';
import { now } from './dev.js';

const $ = s => document.querySelector(s);
export const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };

let memory = null;                       // 存不進手機時，至少這次打開期間還看得到
export const read = () => memory ?? readJournal();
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
$('#todoForm').onsubmit = e => { e.preventDefault(); const i = $('#todoText'); if (change(j => addTodo(j, i.value))) { i.value = ''; renderHome(); } };
const box = $('#goalBox');
$('#goal').onclick = () => box.showModal();
box.onclick = e => { if (e.target === box) box.close(); };          // 點外面就關掉
for (const b of document.querySelectorAll('#goalBox [data-goal]')) b.onclick = () => { change(j => setGoal(j, Number(b.dataset.goal))); box.close(); renderHome(); };

/* 科目 */
const subjectBox = $('#subjectBox');
export function renderSubject() {
  const j = read(); $('#subject').textContent = j.subject || '選科目';
  $('#subjectList').replaceChildren(...['', ...j.subjects].map(name => {
    const li = el('li'), b = el('button', name || '自習', 'choose'); b.setAttribute('aria-pressed', name === j.subject);
    b.onclick = () => { change(x => { x.subject = name; }); subjectBox.close(); renderSubject(); }; li.append(b);
    if (name) { const del = el('button', '×', 'del'); del.setAttribute('aria-label', `刪除科目「${name}」，已經讀的紀錄會留著`); del.onclick = () => { change(x => removeSubject(x, name)); renderSubject(); }; li.append(del); }
    return li;
  }));
}
$('#subject').onclick = () => { renderSubject(); subjectBox.showModal(); };
subjectBox.onclick = e => { if (e.target === subjectBox) subjectBox.close(); };
$('#subjectForm').onsubmit = e => { e.preventDefault(); const i = $('#subjectText'); if (change(j => addSubject(j, i.value))) { i.value = ''; subjectBox.close(); renderSubject(); } };
