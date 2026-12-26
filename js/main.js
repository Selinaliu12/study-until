import { TIERS, decide, sinceFor, breakDue, studied, windowOf, followClock } from './rules.js';
import { draw, choices, eventOf } from './events.js';
import { load, loadAll } from './sources.js';
import { save, restore } from './store.js';
import { bikeSvg, turnBike } from './bike.js';
import { attachPedal } from './pedal.js';
import { now, TICK, fakeFetch } from './dev.js';

const $ = s => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let data = null, level = 1, picked = null, swapped = false, session = null, timer = 0, lock = null, busy = false;

for (const [box, theme] of [['#bikeDay', 'day'], ['#bikeNight', 'night'], ['#bikeSun', 'sun']]) $(box).innerHTML = bikeSvg(theme);
turnBike($('#bikeSun svg'), 90);

function show(name) { document.body.dataset.screen = name; for (const s of ['pick', 'read', 'done']) $(`#${s}`).hidden = s !== name; }
function sentence(el, lines) {           // 用 textContent，站名和條目標題不會被當成程式碼
  el.replaceChildren(...['讀到', ...lines, '為止'].map((t, i, all) => {
    const n = document.createElement(i === 0 || i === all.length - 1 ? 'small' : 'span'); n.textContent = t; return n;
  }));
}

/* 選時間 */
const stops = [...document.querySelectorAll('.stops button')];
function pick(not = null) {
  picked = data && draw(TIERS[level].id, data, now(), not);
  $('#go').disabled = !picked;
  const count = data ? choices(TIERS[level].id, data, now()).flat().length : 0;
  $('#again').disabled = swapped || count < 2;
  if (picked) return sentence($('#say'), picked.lines);
  $('#say').textContent = data ? '現在連不上外面的世界，檢查網路後再試一次' : '正在看看外面的世界…';
  $('#retry').hidden = !data;
}
const pedal = attachPedal($('#bikeDay svg'), {
  onCharge: c => { $('#charge').style.width = `${c * 100}%`; },
  onLevel: l => { level = l; swapped = false; stops.forEach((b, i) => b.setAttribute('aria-pressed', i === l)); $('#retry').hidden = true; pick(); },
});
stops.forEach((b, i) => { b.onclick = () => pedal.rideTo(i); });
$('#again').onclick = () => { swapped = true; pick(picked); $('#again').disabled = true; };
$('#retry').onclick = openPick;
async function openPick() {
  show('pick'); data = null; swapped = false; $('#retry').hidden = true; pick();
  data = await loadAll(fakeFetch(false)); pick();
}
$('#go').onclick = () => {
  pedal.settle(); if (!picked) return;
  // 放著太久沒按，日落可能已經來不及，重抽一件
  if (picked.type === 'sunset' && !choices(TIERS[level].id, data, now()).flat().some(e => e.type === 'sunset')) return pick();
  session = { tier: TIERS[level].id, event: picked, startedAt: now() }; save(session); openRead();
};

/* 讀書中 */
async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen') ?? null; } catch { lock = null; } $('#awake').textContent = lock ? '螢幕會一直亮著，記得插電、連 Wi-Fi' : '這支手機不能自動保持螢幕亮著，請到設定把自動鎖定關掉'; }
function openRead() { show('read'); sentence($('#readSay'), session.event.lines); keepAwake(); clearInterval(timer); timer = setInterval(tick, TICK); tick(); }
async function tick() {
  if (!session || busy) return; busy = true;
  const s = session, t = now(), ev = eventOf(s.event.type);
  followClock(s, t);
  let hit = null;
  try {
    if (t >= windowOf(s).from) {
      const d = ev.source ? await load(ev.source, fakeFetch(true, s.event.type)) : true;
      if (session !== s) return;         // 等資料的時候已經按了結束
      if (d) hit = ev.check(s.event, d, { now: t, since: sinceFor(s, t) });
    }
  } catch (e) { console.error(e); } finally { busy = false; }   // 判斷出錯也要往下走，時間到一定放人
  if (session !== s) return;
  s.lastCheck = t; save(s);
  $('#rest').hidden = !breakDue(s, t);
  const end = decide(s, t, hit); if (end) finish(end);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && session) { keepAwake(); tick(); } });

let hold = 0; const stop = $('#stop');
const letGo = () => { clearTimeout(hold); stop.classList.remove('holding'); };
stop.onpointerdown = () => { stop.classList.add('holding'); hold = setTimeout(() => { letGo(); leave(); openPick(); }, 1200); };
stop.onpointerup = stop.onpointerleave = stop.onpointercancel = letGo;
stop.oncontextmenu = e => e.preventDefault();
stop.onkeydown = e => { if (e.key === 'Enter' && confirm('要提早結束這一輪嗎？')) { leave(); openPick(); } };
function leave() { clearInterval(timer); lock?.release(); lock = null; session = null; save(null); }

/* 下課了 */
function finish({ reason, at, text }) {
  const total = studied(at - session.startedAt); leave();
  $('#time').textContent = new Date(at).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false });
  $('#doneSay').textContent = text; $('#total').textContent = `你讀了 ${total}`; $('#done').dataset.reason = reason; show('done'); $('#doneSay').focus();
}
$('#more').onclick = openPick;

if (!calm) (function ride(n) { if (!$('#read').hidden) turnBike($('#bikeNight svg'), 60 + n * 0.024); requestAnimationFrame(ride); })(0);
pedal.set(1);
session = restore(now());
if (session) openRead(); else openPick();
