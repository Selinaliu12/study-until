import { spent, studied } from './rules.js';
const $ = s => document.querySelector(s), pad = n => String(n).padStart(2, '0');
export const hhmm = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const day = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const why = r => r.early ? '提早下車' : r.text;
const facts = r => ({ no: r.no ? `No. ${String(r.no).padStart(3, '0')}` : '', why: why(r), on: hhmm(r.startedAt), off: hhmm(r.at), spent: studied(spent(r)), subject: r.subject || '自習', day: day(r.at) });

// 條目標題是外面來的文字，一律用 textContent
export function fillTicket(root, r) { for (const [k, v] of Object.entries(facts(r))) $(`${root} .t-${k}`).textContent = v; }

/* 畫成圖片：1080×1080 */
const FONT = '"Noto Sans TC",system-ui,sans-serif';
function outline(c, x, y, w, h, cut, r = 60, n = 32) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.lineTo(x + w, cut - n); c.arc(x + w, cut, n, -Math.PI / 2, Math.PI / 2, true);
  c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.lineTo(x, cut + n); c.arc(x, cut, n, Math.PI / 2, -Math.PI / 2, true); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function wrap(c, text, width, most) {
  const at = text.indexOf('的 ') + 1, two = [text.slice(0, at), text.slice(at + 1)];      // 站名一行、發生什麼事一行
  if (at && most === 2 && two.every(t => c.measureText(t).width <= width)) return two;
  const lines = ['']; for (const w of text.match(/[\x21-\x7e]+ ?|./gu) ?? []) {
    for (const bit of c.measureText(w).width > width ? [...w] : [w]) { if (c.measureText(lines.at(-1) + bit).width > width) lines.push(''); lines[lines.length - 1] += bit; }
  }
  if (lines.length > most) { lines.length = most; lines[most - 1] = `${[...lines[most - 1]].slice(0, -1).join('')}…`; }
  return lines.map(l => l.trim());
}
export function paint(r) {
  const f = facts(r), v = document.createElement('canvas'), c = v.getContext('2d'), S = v.width = v.height = 1080, x = 90, y = 130, w = 900, h = 820, cut = 690, L = x + 66, R = x + w - 66;
  c.fillStyle = '#f5bd2c'; c.fillRect(0, 0, S, S);
  for (const [o, col] of [[-16, '#ffd65e'], [18, '#cb950d']]) { c.save(); c.shadowColor = col; c.shadowBlur = 44; c.shadowOffsetX = c.shadowOffsetY = o; outline(c, x, y, w, h, cut); c.fill(); c.restore(); }
  outline(c, x, y, w, h, cut); c.fill();
  const put = (t, px, py, size, weight = 700, col = '#33270a', align = 'left') => { c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = col; c.textAlign = align; c.fillText(t, px, py); };
  put('下課車票', L, y + 94, 36, 700, '#6b5214'); put(f.no, R, y + 94, 36, 700, '#6b5214', 'right');
  c.font = `700 66px ${FONT}`; wrap(c, f.why, R - L, 2).forEach((t, i) => put(t, L, y + 214 + i * 92, 66));
  put('上車', L, y + 408, 32, 400, '#6b5214'); put(f.on, L, y + 484, 84); const a = c.measureText(f.on).width;
  put(f.off, R, y + 484, 84, 700, '#33270a', 'right'); const b = c.measureText(f.off).width; put('下車', R - b, y + 408, 32, 400, '#6b5214');
  c.lineCap = 'round'; for (const [size, col] of [[34, '#cb950d'], [18, '#fff6d8']]) { c.lineWidth = size; c.strokeStyle = col; c.beginPath(); c.moveTo(L + a + 48, y + 456); c.lineTo(R - b - 48, y + 456); c.stroke(); }
  c.fillStyle = '#cb950d'; for (let i = L + 6; i < R; i += 32) { c.beginPath(); c.arc(i, cut, 7, 0, 7); c.fill(); }
  put('讀了', L, cut + 92, 32, 400, '#6b5214'); put(f.spent, L, cut + 158, 50); put('科目', L + 370, cut + 92, 32, 400, '#6b5214');
  c.font = `700 42px ${FONT}`; put(wrap(c, f.subject, 230, 1)[0], L + 370, cut + 158, 42); put('日期', R - 130, cut + 92, 32, 400, '#6b5214'); put(f.day, R - 130, cut + 158, 42);
  put('讀到＿＿為止', S / 2, 1024, 32, 700, '#6b5214', 'center');
  return v;
}
// 手機開分享選單（裡面有「儲存影像」），電腦直接下載
export async function saveTicket(r) {
  await document.fonts?.ready;
  const blob = await new Promise(ok => paint(r).toBlob(ok, 'image/png')), name = `下課車票-${String(r.no ?? 0).padStart(3, '0')}.png`, file = new File([blob], name, { type: 'image/png' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
