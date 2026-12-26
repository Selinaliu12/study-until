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

// 中間離開超過 2 分鐘，錯過的不補算，從回來那一刻重新看
export function sinceFor(session, now) {
  const { from } = windowOf(session);
  const last = session.lastCheck ?? session.startedAt;
  return Math.max(from, now - last > 2 * MIN ? now : last);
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
  if (back > 0) { session.startedAt -= back; session.lastCheck = now; }
}
