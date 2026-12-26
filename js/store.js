import { tierOf } from './rules.js';
import { eventOf } from './events.js';

const KEY = 'until-session';
// 儲存空間滿了或被關掉時會丟錯（被關掉時連讀 localStorage 都會，所以放在 try 裡面拿），這時只是不能接續，不影響這一輪
export function save(session, box) {
  try { box ??= globalThis.localStorage; session ? box.setItem(KEY, JSON.stringify(session)) : box.removeItem(KEY); } catch {}
}
// 開始時間在未來（手機時間被調過）的紀錄不能用，不然會永遠下不了課
export function restore(now, box) {
  try {
    box ??= globalThis.localStorage;
    const s = JSON.parse(box.getItem(KEY));
    return s && s.startedAt <= now && tierOf(s.tier) && eventOf(s.event?.type) ? s : null;
  } catch { return null; }
}
