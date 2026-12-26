// 只在自己電腦上有效：?speed=60 讓一分鐘變一秒；&fake=hit 讓事情一定發生，&fake=miss 讓事情一定不發生
const q = new URLSearchParams(location.search);
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const speed = local ? Number(q.get('speed')) || 1 : 1;
const fake = local ? q.get('fake') : null;
const t0 = Date.now();

export const now = () => t0 + (Date.now() - t0) * speed;
export const TICK = Math.max(250, 60_000 / speed);
export const GAP = Math.max(2 * 60_000, 3 * TICK * speed);   // 超過這麼久沒查看，就算離開過
export const STALE = 5 * 60_000 * speed;                    // 選時間放超過 5 分鐘，資料就舊了

const station = (sno, sna, rent, ret) => ({ sno, sna: `YouBike2.0_${sna}`, sarea: '文山區', act: '1', available_rent_bikes: rent, available_return_bikes: ret });
export function fakeFetch(started, type) {
  if (!fake) return undefined;
  const on = fake === 'hit' && started;
  const zero = on && type !== 'none-empty';
  const many = Array.from({ length: 1200 }, (_, i) => station(`x${i}`, `測試${i}`, 1, 5)).map(s => ({ ...s, sarea: '其他' }));
  const body = url => url.includes('youbike')
    ? [...many, station('a', '政大一街口', zero ? 0 : 5, 5), station('b', '捷運木柵站', zero ? 0 : 12, 5), station('c', '國立政治大學', 2, on ? 0 : 30), ...(on ? [] : [station('d', '空站', 0, 9)])]
    : url.includes('wikipedia') ? { query: { recentchanges: on ? [{ title: '測試條目', timestamp: new Date(now()).toISOString() }] : [] } }
    : on ? { latitude: 25, longitude: 121 } : { latitude: -25, longitude: -58 };
  return async url => ({ ok: true, json: async () => body(url) });
}
