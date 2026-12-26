import { studied, spent, MIN } from './rules.js';
import { total, period, between, dayList, bySubject, roundOf, editRound, removeRound } from './journal.js';
import { change, read, el } from './home.js';
import { fillTicket, saveTicket, why } from './ticket.js';
import { now } from './dev.js';

const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
let view = 'tickets', kind = 'week', back = 0, open = null, sure = false;
const short = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
const press = (list, key, value) => list.forEach(b => b.setAttribute('aria-pressed', b.dataset[key] === value));

export function renderLog() {
  const j = read(), sum = total(j), n = j.rounds.length;
  press(all('[data-view]'), 'view', view); $('#tickets').hidden = view !== 'tickets'; $('#stats').hidden = view !== 'stats';
  $('#count').textContent = n ? `${n} 張，一共 ${studied(sum)}` : '讀完第一輪，就會拿到第一張';
  $('#rounds').replaceChildren(...[...j.rounds].sort((a, b) => b.at - a.at).slice(0, 200).map(r => {
    const li = el('li'), b = el('button', '', 'stub'), no = el('span', `No. ${String(r.no).padStart(3, '0')}`);
    no.append(el('br'), short(r.at)); b.append(no, el('p', why(r)), el('strong', studied(spent(r)))); b.onclick = () => openCard(r.startedAt); li.append(b); return li;
  }));
  renderStats(j);
}
function renderStats(j) {
  const p = period(kind, back, now()), ms = between(j, p.from, p.to), d = new Date(p.from), list = bySubject(j, p);
  press(all('[data-kind]'), 'kind', kind); $('#later').disabled = back === 0;
  $('#range').textContent = kind === 'day' ? (back === 0 ? '今天' : back === -1 ? '昨天' : short(p.from)) : kind === 'week' ? (back === 0 ? '這週' : `${short(p.from)}–${short(p.to - 1)}`) : `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`;
  $('#sum').textContent = studied(ms);
  const days = kind === 'day' ? [] : dayList(j, p), today = period('day', 0, now()).from, chart = $('#chart'); chart.className = kind;
  if (kind === 'week') {
    const top = Math.max(60 * MIN, ...days.map(x => x.ms));
    chart.replaceChildren(...days.map((x, i) => {
      const n = el('div', '', x.at === today ? 'now' : ''), tube = el('i', '', 'in'), fill = el('b'), m = Math.floor(x.ms / MIN); fill.style.height = `${x.ms / top * 100}%`;
      tube.append(fill); n.append(el('em', m ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : '0'), tube, el('span', '日一二三四五六'[i])); return n;
    }));
  } else chart.replaceChildren(...(days.length ? Array.from({ length: d.getDay() }, () => el('span')) : []), ...days.map((x, i) => {
    const n = el('span', String(i + 1), x.at === today ? 'cell now' : 'cell'), k = Math.min(1, x.ms / (240 * MIN));      // 顏色越深讀越久，4 小時最深
    if (x.ms >= MIN) n.style.background = `rgb(245 180 20 / ${0.25 + k * 0.75})`; n.setAttribute('aria-label', `${short(x.at)} ${studied(x.ms)}`); return n;
  }));
  $('#subjects').replaceChildren(...list.map(x => {
    const li = el('li'), tube = el('i', '', 'in'), fill = el('b'); fill.style.width = `${x.ms / list[0].ms * 100}%`; tube.append(fill); li.append(el('span', x.name || '自習'), el('strong', studied(x.ms)), tube); return li;
  }));
}
for (const b of all('[data-view]')) b.onclick = () => { view = b.dataset.view; renderLog(); };
for (const b of all('[data-kind]')) b.onclick = () => { kind = b.dataset.kind; back = 0; renderLog(); };
$('#earlier').onclick = () => { back--; renderLog(); }; $('#later').onclick = () => { if (back < 0) back++; renderLog(); };

/* 一張車票：看、存圖、修改、刪除 */
const box = $('#cardBox');
function openCard(id) {
  const j = read(), r = roundOf(j, id); if (!r) return; open = id; sure = false;
  const m = Math.floor(spent(r) / MIN); fillTicket('#card', r); $('#editH').value = Math.floor(m / 60); $('#editM').value = m % 60;
  $('#editSubject').replaceChildren(...['', ...new Set([...j.subjects, r.subject].filter(Boolean))].map(x => { const o = el('option', x || '自習'); o.value = x; return o; })); $('#editSubject').value = r.subject || '';
  $('#remove').textContent = '刪除這張'; box.showModal();
}
box.onclick = e => { if (e.target === box) box.close(); };
$('#cardClose').onclick = () => box.close();
$('#cardSave').onclick = () => saveTicket(roundOf(read(), open));
$('#editForm').onsubmit = e => {
  e.preventDefault(); change(j => editRound(j, open, { minutes: (Number($('#editH').value) || 0) * 60 + (Number($('#editM').value) || 0), subject: $('#editSubject').value }, now()));
  box.close(); renderLog();
};
$('#remove').onclick = () => {           // 刪掉救不回來，所以要按兩次
  if (!sure) { sure = true; $('#remove').textContent = '刪掉就找不回來了，再按一次刪除'; return; }
  change(j => removeRound(j, open)); box.close(); renderLog();
};
