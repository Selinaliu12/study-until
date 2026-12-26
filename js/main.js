import { TIERS, MIN, decide, touch, observe, breakDue, studied, spent, windowOf, followClock } from './rules.js';
import { draw, choices, eventOf } from './events.js';
import { load, loadAll } from './sources.js';
import { save, restore } from './store.js';
import { mountBike } from './ride.js';
import { attachPedal } from './pedal.js';
import { addRound, trimRound, roundOf } from './journal.js';
import { change, read, el, renderHome, renderSubject } from './home.js';
import { renderLog } from './log.js';
import { fillTicket, saveTicket, hhmm } from './ticket.js';
import { now, TICK, GAP, STALE, fakeFetch } from './dev.js';

const $ = s => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let data = null, level = 1, loadedAt = 0, picks = {}, picked = null, session = null, timer = 0, busy = false;

const bikes = {};
for (const [box, theme] of [['#bikeHome', 'home'], ['#bikeDay', 'day'], ['#bikeNight', 'night']]) bikes[theme] = mountBike($(box), theme);
bikes.home.turn(60); mountBike($('#bikeIntro'), 'home', 'intro').turn(60);

function show(name) { document.body.dataset.screen = name; for (const s of ['intro', 'home', 'log', 'pick', 'read', 'done']) $(`#${s}`).hidden = s !== name; }
function sentence(el, lines) {           // 用 textContent，站名和條目標題不會被當成程式碼
  el.replaceChildren(...['讀到', ...lines, '為止'].map((t, i, all) => {
    const n = document.createElement(i === 0 || i === all.length - 1 ? 'small' : 'span'); n.textContent = t; return n;
  }));
}

/* 首頁與紀錄 */
function openTab(name) { (name === 'log' ? renderLog : renderHome)(); show(name); scrollTo(0, 0); }
for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => openTab(b.dataset.tab);
$('#begin').onclick = $('#retry').onclick = () => openPick();
$('#back').onclick = () => openTab('home');

/* 怎麼玩：第一次打開會看到，之後從首頁再看 */
const SEEN = 'until-seen', pages = [...document.querySelectorAll('.ipage')];
let page = 0;
function openIntro(n = 0) {
  page = n; show('intro'); pages.forEach((p, i) => { p.hidden = i !== n; });
  $('#dots').replaceChildren(...pages.map((_, i) => el('i', '', i === n ? 'on' : '')));
  $('#next').textContent = n === pages.length - 1 ? '開始讀' : '下一步'; $('#skip').hidden = n === pages.length - 1;
}
function seen() { try { localStorage.setItem(SEEN, '1'); } catch {} }
const isNew = () => { try { return !localStorage.getItem(SEEN); } catch { return false; } };
$('#next').onclick = () => { if (page < pages.length - 1) return openIntro(page + 1); seen(); openPick(); };
$('#skip').onclick = () => { seen(); openTab('home'); };
$('#how').onclick = () => openIntro();

/* 選時間 */
const stops = [...document.querySelectorAll('.stops button')];
function pick(not = null) {              // 每個時間各抽一件，轉走再轉回來還是同一件；可以換一次
  const id = TIERS[level].id;
  if (data && (not || !picks[id])) picks[id] = { event: draw(id, data, now(), not), swapped: !!not };
  picked = picks[id]?.event ?? null;
  $('#go').disabled = !picked;
  $('#again').disabled = !picked || picks[id].swapped || choices(id, data, now()).flat().length < 2;
  $('#retry').hidden = !data || !!picked;
  if (picked) return sentence($('#say'), picked.lines);
  $('#say').textContent = !data ? '正在看看外面的世界…'
    : Object.values(data).some(Boolean) ? '這個長度現在抽不到事情，換一個，或再試一次' : '現在連不上外面的世界，檢查網路後再試一次';
}
const pedal = attachPedal(bikes.day, {
  onCharge: c => { $('#charge').style.width = `${c * 100}%`; },
  onLevel: l => { level = l; stops.forEach((b, i) => b.setAttribute('aria-pressed', i === l)); pick(); },
});
stops.forEach((b, i) => { b.onclick = () => pedal.rideTo(i); });
$('#again').onclick = () => pick(picked);
let asked = 0;
async function openPick() {
  const mine = ++asked;
  show('pick'); renderSubject(); data = null; picks = {}; $('#hint').textContent = '踩踏板，決定要讀多久'; pick();
  const got = await loadAll(fakeFetch(false));
  if (mine !== asked) return;            // 等的時候又重開了一次，只認最新的
  data = got; loadedAt = now(); picks = {}; pick();
}
const stale = () => data && now() - loadedAt > STALE;
async function redraw() { await openPick(); $('#hint').textContent = '放太久了，幫你重抽了一件'; }
$('#go').onclick = () => {
  pedal.settle(); if (!picked) return;
  if (stale()) return redraw();          // 車早就被借走、日落也可能過了
  session = { tier: TIERS[level].id, event: picked, startedAt: now(), subject: read().subject, breaks: [] }; save(session); openRead();
};

/* 螢幕常亮：讀書中一直要，下課後再亮 10 分鐘 */
let lock = null, want = false, asking = false, dim = 0;
async function keepAwake() {
  want = true; if (asking || (lock && !lock.released)) return;
  asking = true;
  try { lock = await navigator.wakeLock?.request('screen') ?? null; } catch { lock = null; }
  asking = false;
  if (!want) return letSleep();          // 等的時候已經結束了
  $('#awake').textContent = lock ? '關掉螢幕也會繼續計時' : '關掉螢幕也會繼續計時，記得回來看下課了沒';
}
function letSleep() { want = false; clearTimeout(dim); lock?.release(); lock = null; }

/* 讀書中 */
const clockOf = ms => { const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, '0'); return `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
const resting = s => s?.breaks?.at(-1) && !s.breaks.at(-1).to;
let beat = 0, liveAt = 0, fresh = null;  // fresh：最近一次抓到的資料
function drawClock() {
  if (!session) return;
  const s = session, t = now(), { from, to } = windowOf(s), ev = eventOf(s.event.type), rest = resting(s), early = t < from;
  const now_ = (fresh || !ev.source) && ev.scene(s.event, fresh, t) || { wait: '等它發生', note: '正在看看外面的世界…' };
  $('#elapsed').textContent = clockOf(spent({ ...s, at: Math.min(t, to) }));
  $('#readSubject').textContent = s.subject || '自習'; $('#late').textContent = `最晚 ${hhmm(to)}`;
  $('#head').textContent = rest ? '暫停中' : early ? `先讀到 ${hhmm(from)}` : now_.wait;
  $('#note').textContent = rest ? `不算時數，最晚還是 ${hhmm(to)} 下課` : now_.note;
  const boxes = now_.left <= 5 ? now_.left : 0, slots = $('#docks'); slots.hidden = !boxes;
  if (boxes && slots.dataset.n !== String(boxes)) { slots.dataset.n = boxes; slots.setAttribute('aria-label', `還差 ${boxes}`); slots.replaceChildren(...[0, 1, 2, 3, 4].map(i => el('i', '', i < boxes ? 'on' : ''))); }
  document.body.dataset.near = now_.near && !early && !rest ? '1' : '';
  $('#pause').textContent = rest ? '繼續讀' : '暫停';
}
$('#pause').onclick = () => {
  const s = session; if (!s) return; s.breaks ??= [];
  if (resting(s)) s.breaks.at(-1).to = now(); else s.breaks.push({ from: now() });
  save(s); drawClock();
};
function openRead() { show('read'); liveAt = 0; fresh = null; clearInterval(beat); beat = setInterval(drawClock, 1000); drawClock(); keepAwake(); clearInterval(timer); timer = setInterval(tick, TICK); tick(); }
async function tick() {
  if (!session || busy) return; busy = true;
  const s = session, ev = eventOf(s.event.type);
  let hit = null, away = null;
  try {
    keepAwake();                         // 低電量時系統可能把常亮收回，每分鐘確認一次
    followClock(s, now()); const seen = s.lastCheck ?? s.startedAt; away = now() - seen > GAP && !resting(s) ? seen : null; touch(s, now(), GAP);
    const open = now() >= windowOf(s).from;
    if (open || now() - liveAt >= 5 * MIN) {      // 還沒到最早下課時間，每 5 分鐘看一次就好，省流量
      const d = ev.source ? await load(ev.source, fakeFetch(s.armed || !ev.state, s.event.type)) : true;
      if (session !== s) return;         // 等資料的時候已經按了結束
      if (d) { liveAt = now(); fresh = d; drawClock(); if (open) hit = observe(s, ev, d, now()); }
    }
  } catch (e) { console.error(e); } finally { busy = false; }   // 判斷出錯也要往下走，時間到一定放人
  if (session !== s) return;
  save(s);
  $('#rest').hidden = resting(s) || !breakDue(s, now());
  const end = decide(s, now(), hit); if (end) finish(s, end.reason === 'quiet' && away ? { ...end, left: away } : end);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (want) keepAwake();
  const at = document.body.dataset.screen;
  if (session) { drawClock(); tick(); } else if (at === 'pick' && stale()) redraw(); else if (at === 'home' || at === 'log') openTab(at);   // 可能已經跨日
});

let hold = 0; const stop = $('#stop');
const letGo = () => { clearTimeout(hold); stop.classList.remove('holding'); };
stop.onpointerdown = () => { letGo(); stop.classList.add('holding'); hold = setTimeout(quit, 800); };
stop.onpointerup = stop.onpointerleave = stop.onpointercancel = letGo;
stop.oncontextmenu = e => e.preventDefault();
stop.onkeydown = e => { if (e.key === 'Enter' && confirm('要提早結束這一輪嗎？')) quit(); };
// 提早結束：讀了就是讀了，時數照算
function quit() {
  const s = session; if (!s) return;
  finish(s, { reason: 'early', at: Math.min(now(), windowOf(s).to), text: '提早下車' });
}
function leave() { document.body.dataset.near = ''; clearInterval(timer); clearInterval(beat); clearTimeout(dim); letGo(); letSleep(); session = null; save(null); }

/* 下課了 */
// 結果留著，重新整理也看得到，按「再來一輪」才清掉
function finish(s, result) {
  const { reason, at, text, left } = result, r = { ...s, at, text, early: reason === 'early' };
  clearInterval(timer); clearInterval(beat); clearTimeout(dim); letGo(); session = null; document.body.dataset.near = ''; save({ ...s, result });
  change(j => addRound(j, r));           // 重新整理會再走到這裡，但同一輪只記一次
  dim = setTimeout(letSleep, 10 * MIN);
  const kept = roundOf(read(), s.startedAt), tooShort = spent(r) < MIN;
  fillTicket('#ticket', kept ?? r); $('#ticket').hidden = tooShort; $('#short').hidden = !tooShort; $('#keep').hidden = tooShort;
  $('#keep').onclick = () => saveTicket(kept ?? r);
  // 螢幕關著時到了上限：不知道後來有沒有在讀，讓本人決定
  const cut = left && left < at ? spent({ ...r, at: left }) : 0; $('#away').hidden = cut < MIN;
  $('#trim').textContent = `只算到關螢幕：${studied(cut)}`;
  $('#trim').onclick = () => { change(j => trimRound(j, s.startedAt, left)); finish(s, { reason, at: left, text }); };
  show('done'); $('#doneTitle').focus();
}
$('#toHome').onclick = () => { leave(); openTab('home'); };

// 一秒約 30 格，只搬動輪子和踏板
let drawn = 0;
if (!calm) (function ride(n) { if (session && !$('#read').hidden && !resting(session) && n - drawn > 30) { drawn = n; bikes.night.turn(60 + n * 0.024); } requestAnimationFrame(ride); })(0);
pedal.set(1);
const old = restore(now());
if (old?.result) { keepAwake(); finish(old, old.result); }
else if (old) { session = old; openRead(); }
else if (isNew()) openIntro();
else openTab('home');
