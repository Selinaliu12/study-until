import { TIERS, MIN, decide, touch, observe, breakDue, studied, windowOf, followClock } from './rules.js';
import { draw, choices, eventOf } from './events.js';
import { load, loadAll } from './sources.js';
import { save, restore } from './store.js';
import { bikeSvg, turnBike } from './bike.js';
import { attachPedal } from './pedal.js';
import { now, TICK, GAP, STALE, fakeFetch } from './dev.js';

const $ = s => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let data = null, level = 1, loadedAt = 0, picks = {}, picked = null, session = null, timer = 0, busy = false;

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
const pedal = attachPedal($('#bikeDay svg'), {
  onCharge: c => { $('#charge').style.width = `${c * 100}%`; },
  onLevel: l => { level = l; stops.forEach((b, i) => b.setAttribute('aria-pressed', i === l)); pick(); },
});
stops.forEach((b, i) => { b.onclick = () => pedal.rideTo(i); });
$('#again').onclick = () => pick(picked);
$('#retry').onclick = openPick;
async function openPick() {
  show('pick'); data = null; picks = {}; $('#hint').textContent = '踩踏板，決定要讀多久'; pick();
  const got = await loadAll(fakeFetch(false));
  data = got; loadedAt = now(); picks = {}; pick();
}
const stale = () => data && now() - loadedAt > STALE;
async function redraw() { await openPick(); $('#hint').textContent = '放太久了，幫你重抽了一件'; }
$('#go').onclick = () => {
  pedal.settle(); if (!picked) return;
  if (stale()) return redraw();          // 車早就被借走、日落也可能過了
  session = { tier: TIERS[level].id, event: picked, startedAt: now() }; save(session); openRead();
};

/* 螢幕常亮：讀書中一直要，下課後再亮 10 分鐘 */
let lock = null, want = false, asking = false, dim = 0;
async function keepAwake() {
  want = true; if (asking || (lock && !lock.released)) return;
  asking = true;
  try { lock = await navigator.wakeLock?.request('screen') ?? null; } catch { lock = null; }
  asking = false;
  if (!want) return letSleep();          // 等的時候已經結束了
  $('#awake').textContent = lock ? '螢幕會一直亮著，記得插電、連 Wi-Fi' : '這支手機不能自動保持螢幕亮著，請到設定把自動鎖定關掉';
}
function letSleep() { want = false; clearTimeout(dim); lock?.release(); lock = null; }

/* 讀書中 */
function openRead() { show('read'); sentence($('#readSay'), session.event.lines); keepAwake(); clearInterval(timer); timer = setInterval(tick, TICK); tick(); }
async function tick() {
  if (!session || busy) return; busy = true;
  const s = session, ev = eventOf(s.event.type);
  let hit = null;
  try {
    keepAwake();                         // 低電量時系統可能把常亮收回，每分鐘確認一次
    followClock(s, now()); touch(s, now(), GAP);
    if (now() >= windowOf(s).from) {
      const d = ev.source ? await load(ev.source, fakeFetch(s.armed || !ev.state, s.event.type)) : true;
      if (session !== s) return;         // 等資料的時候已經按了結束
      if (d) hit = observe(s, ev, d, now());
    }
  } catch (e) { console.error(e); } finally { busy = false; }   // 判斷出錯也要往下走，時間到一定放人
  if (session !== s) return;
  save(s);
  $('#rest').hidden = !breakDue(s, now());
  const end = decide(s, now(), hit); if (end) finish(s, end);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (want) keepAwake();
  if (session) tick(); else if (document.body.dataset.screen === 'pick' && stale()) redraw();
});

let hold = 0; const stop = $('#stop');
const letGo = () => { clearTimeout(hold); stop.classList.remove('holding'); };
stop.onpointerdown = () => { letGo(); stop.classList.add('holding'); hold = setTimeout(() => { letGo(); leave(); openPick(); }, 1200); };
stop.onpointerup = stop.onpointerleave = stop.onpointercancel = letGo;
stop.oncontextmenu = e => e.preventDefault();
stop.onkeydown = e => { if (e.key === 'Enter' && confirm('要提早結束這一輪嗎？')) { leave(); openPick(); } };
function leave() { clearInterval(timer); letGo(); letSleep(); session = null; save(null); }

/* 下課了 */
// 結果留著，重新整理也看得到，按「再來一輪」才清掉
function finish(s, result) {
  const { reason, at, text } = result, total = studied(at - s.startedAt);
  clearInterval(timer); letGo(); session = null; save({ ...s, result });
  dim = setTimeout(letSleep, 10 * MIN);
  $('#time').textContent = new Date(at).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false });
  $('#doneSay').textContent = text; $('#total').textContent = `你讀了 ${total}`; $('#done').dataset.reason = reason; show('done'); $('#doneSay').focus();
}
$('#more').onclick = () => { leave(); openPick(); };

// 一秒畫 12 次就夠順，連開好幾小時比較省電
let drawn = 0;
if (!calm) (function ride(n) { if (!$('#read').hidden && n - drawn > 80) { drawn = n; turnBike($('#bikeNight svg'), 60 + n * 0.024); } requestAnimationFrame(ride); })(0);
pedal.set(1);
const old = restore(now());
if (old?.result) { keepAwake(); finish(old, old.result); }
else if (old) { session = old; openRead(); }
else openPick();
