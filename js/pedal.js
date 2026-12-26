import { turnBike } from './bike.js';
const CENTER = [180, 196], FULL = 360;

// 踩一整圈＝多一格。onLevel 在換格時呼叫，onCharge 每次轉動都呼叫（0.25～1）
export function attachPedal(svg, { onLevel, onCharge }) {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let total = 0, level = -1, last = null, finger = null, job = 0, sure = 0, goal = null;
  const set = t => {
    total = Math.max(0, Math.min(3 * FULL, t));
    turnBike(svg, total + 60); onCharge((total / FULL + 1) / 4);
    const l = Math.round(total / FULL);
    if (l !== level) onLevel(level = l);
  };
  const halt = () => { cancelAnimationFrame(job); clearTimeout(sure); last = finger = goal = null; };
  const rideTo = l => {
    halt();
    const to = l * FULL; if (calm) return set(to);
    goal = to;
    const from = total, start = performance.now(), ms = 250 + Math.abs(to - from) * 0.9;
    const step = n => { const k = Math.min(1, Math.max(0, (n - start) / ms)); set(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) job = requestAnimationFrame(step); };
    job = requestAnimationFrame(step);
    sure = setTimeout(() => { halt(); set(to); }, ms + 100);   // 動畫被瀏覽器暫停時，時間還是要選得到
  };
  const angle = e => { const r = svg.getBoundingClientRect(), k = 390 / r.width; return Math.atan2((e.clientX - r.x) * k - CENTER[0], CENTER[1] - (e.clientY - r.y) * k) * 180 / Math.PI; };
  svg.onpointerdown = e => { if (!e.isPrimary) return; halt(); finger = e.pointerId; svg.setPointerCapture(finger); last = angle(e); };
  svg.onpointermove = e => { if (e.pointerId !== finger) return; const a = angle(e); set(total + ((a - last + 540) % 360) - 180); last = a; };
  svg.onpointerup = svg.onpointercancel = e => { if (e.pointerId === finger) rideTo(level); };   // 只認第一根手指，兩指同時放上來不會亂跳
  // 還在轉就按「開始讀」時，直接跳到選好的那一格
  const settle = () => { const to = goal; if (to !== null) { halt(); set(to); } };
  return { rideTo, settle, set: l => { halt(); set(l * FULL); } };
}
