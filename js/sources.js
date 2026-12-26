const URLS = {
  youbike: 'https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json',
  wiki: 'https://zh.wikipedia.org/w/api.php?action=query&list=recentchanges&rcnamespace=0&rctype=new&rcshow=!redirect&rclimit=20&rcprop=title%7Ctimestamp&curtimestamp=1&format=json&origin=*',
  iss: 'https://api.wheretheiss.at/v1/satellites/25544',
};
const text = v => typeof v === 'string' && v !== '';
// 缺站名或標題的項目先丟掉，不然後面判斷會出錯，讓人下不了課
// 缺車輛數的站要留著：它不算空也不算有車，才不會誤判「沒有一站是空的」
const shape = {
  youbike: d => {
    const list = Array.isArray(d) ? d.filter(s => text(s?.sno) && text(s.sna)) : [];
    return list.length ? list : null;
  },
  wiki: d => {
    const pages = d?.query?.recentchanges;   // 空的清單是正常的，代表還沒有新條目
    if (!Array.isArray(pages)) return null;
    const off = Date.now() - Date.parse(d.curtimestamp), skew = Math.abs(off) > 30_000 ? off : 0;   // 手機時鐘不準時，換算成手機的時間
    return pages.filter(p => text(p?.title) && Number.isFinite(Date.parse(p.timestamp)))
      .map(p => ({ title: p.title, timestamp: new Date(Date.parse(p.timestamp) + skew).toISOString() }));
  },
  iss: d => Number.isFinite(d?.latitude) && Number.isFinite(d.longitude) ? d : null,
};

// 抓不到、逾時、格式不對，一律回傳 null，不讓畫面壞掉
export async function load(name, get = fetch) {
  const stop = new AbortController();        // 不用 AbortSignal.timeout，舊手機沒有
  const timer = setTimeout(() => stop.abort(), 15_000);
  try {
    const r = await get(URLS[name], { cache: 'no-store', signal: stop.signal });
    return r.ok ? shape[name](await r.json()) : null;
  } catch { return null; } finally { clearTimeout(timer); }
}
export async function loadAll(get = fetch) {
  const [youbike, wiki, iss] = await Promise.all(['youbike', 'wiki', 'iss'].map(n => load(n, get)));
  return { youbike, wiki, iss };
}
