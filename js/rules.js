export const MIN = 60_000;

export const TIERS = [
  { id: 'short', min: 30, max: 60, breaks: false },
  { id: 'mid', min: 60, max: 180, breaks: false },
  { id: 'long', min: 180, max: 360, breaks: true },
  { id: 'hell', min: 180, max: 360, breaks: true },
];
export const tierOf = id => TIERS.find(t => t.id === id);

export function windowOf(session) {
  const t = tierOf(session.tier);
  return { from: session.startedAt + t.min * MIN, to: session.startedAt + t.max * MIN };
}

// hit 是事件判斷的結果 { at, text }，沒發生就是 null
export function decide(session, now, hit) {
  const { from, to } = windowOf(session);
  if (hit && hit.at >= from && hit.at <= to) return { reason: 'event', at: hit.at, text: hit.text };
  if (now >= to) return { reason: 'quiet', at: to, text: '今天世界很安靜，你可以走了' };
  return null;
}

// 真正讀了多久：開始到結束，扣掉暫停。from、to 可以只算其中一段（例如今天）
export function spent(r, from = -Infinity, to = Infinity) {
  const a = Math.max(r.startedAt, from), b = Math.min(r.at, to), cut = (r.breaks ?? []).reduce((n, x) => n + Math.max(0, Math.min(b, x.to ?? Infinity) - Math.max(a, x.from)), 0);
  return Math.max(0, b - a - cut);
}

// 每次查看前呼叫。since 是「從什麼時候開始算數」，平常固定在最早下課時間；
// 中間離開太久（gap），就從回來那一刻重新看，錯過的不補算
export function touch(session, now, gap = 2 * MIN) {
  if (now - (session.lastCheck ?? session.startedAt) > gap) { session.since = now; session.armed = false; }
  session.since = Math.max(session.since ?? 0, windowOf(session).from);
  session.lastCheck = now;
}

// 「被借光」這類狀態要親眼看到變化才算：先看到還沒發生，再看到發生。
// check 回傳 undefined 代表資料不足，不能當成「還沒發生」
export function observe(session, ev, data, now) {
  const hit = ev.check(session.event, data, { now, since: session.since });
  if (!ev.state) return hit ?? null;
  if (hit === null) session.armed = true;
  return hit && session.armed ? hit : null;
}

export function breakDue(session, now) {
  if (!tierOf(session.tier).breaks) return false;
  const m = (now - session.startedAt) / MIN;
  return m >= 90 && m % 90 < 10;
}

export function studied(ms) {
  const m = Math.max(0, Math.floor(ms / MIN)), h = Math.floor(m / 60);
  if (!h) return `${m} 分鐘`;
  return m % 60 ? `${h} 小時 ${m % 60} 分` : `${h} 小時`;
}

// 手機時間被往回調時，把開始時間一起往回移，不然這一輪會莫名變長
export function followClock(session, now) {
  const back = (session.lastCheck ?? now) - now;
  if (back <= 0) return;
  session.startedAt -= back; session.lastCheck = now;
  if (session.since) session.since -= back;
  for (const b of session.breaks ?? []) { b.from -= back; if (b.to) b.to -= back; }
}
