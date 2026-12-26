import { MIN, tierOf } from './rules.js';
import { taipeiSunset } from './sun.js';

const NCCU = '國立政治大學';
const nameOf = s => s.sna.replace('YouBike2.0_', '');
const open = list => list.filter(s => s.act === '1');
const km = (a, b, c, d) => {
  const r = Math.PI / 180;
  return 6371 * Math.acos(Math.min(1, Math.sin(a * r) * Math.sin(c * r) + Math.cos(a * r) * Math.cos(c * r) * Math.cos((b - d) * r)));
};

function emptyStation(id, tier, low, high) {
  return {
    id, tiers: [tier], source: 'youbike', state: true,
    candidates: ({ youbike }) => open(youbike)
      .filter(s => s.sarea === '文山區' && s.available_rent_bikes >= low && s.available_rent_bikes <= high)
      .map(s => ({ type: id, sno: s.sno, lines: [`${nameOf(s)}的`, 'YouBike 被借光'] })),
    scene: (e, list) => { const s = open(list).find(x => x.sno === e.sno), n = s?.available_rent_bikes; return typeof n === 'number' ? bikesLeft(n, nameOf(s)) : null; },
    check: (e, list, { now }) => {
      const s = open(list).find(x => x.sno === e.sno);
      if (typeof s?.available_rent_bikes !== 'number') return undefined;
      return s.available_rent_bikes === 0 ? { at: now, text: `${nameOf(s)}的 YouBike 被借光了` } : null;
    },
  };
}

// 讀書畫面要說的話：wait 是還早時的標題，note 是現況，left 是還差幾格（5 以下畫成格子），near 是快下課了
const bikesLeft = (n, place) => n === 0 ? { wait: '現在沒有車', note: `${place}，等補車後再被借光` }
  : { wait: n === 1 ? '剩最後 1 台' : n === 2 ? '快了，剩 2 台' : '等車被借光', note: n === 1 ? `${place}，下一個人借走就下課` : `${place}現在還有 ${n} 台車`, left: n, near: n === 1 };

export const EVENTS = [
  {
    id: 'wiki', tiers: ['short'], source: 'wiki',
    scene: (e, pages) => ({ wait: '等人寫新條目', note: pages[0] ? `中文維基上一篇是「${pages[0].title}」` : '' }),
    candidates: () => [{ type: 'wiki', lines: ['中文維基', '多了一篇新條目'] }],
    check: (e, pages, { since }) => {
      const p = pages.map(x => ({ title: x.title, at: Date.parse(x.timestamp) })).filter(x => x.at >= since).sort((a, b) => a.at - b.at)[0];
      return p ? { at: p.at, text: `有人寫了「${p.title}」` } : null;
    },
  },
  emptyStation('empty-few', 'mid', 3, 8),
  emptyStation('empty-many', 'long', 9, Infinity),
  {
    id: 'sunset', tiers: ['mid', 'long'], source: null,
    candidates: ({ now, tier }) => {
      const at = taipeiSunset(now), t = tierOf(tier);
      return at >= now + t.min * MIN && at <= now + t.max * MIN ? [{ type: 'sunset', at, lines: ['太陽下山'] }] : [];
    },
    scene: (e, _, now) => { const m = Math.max(1, Math.ceil((e.at - now) / MIN)); return { wait: m <= 10 ? '太陽快下山了' : '等太陽下山', note: `還有 ${m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分鐘`}日落`, near: m <= 10 }; },
    check: (e, _, { now }) => now >= e.at ? { at: e.at, text: '太陽下山了' } : null,
  },
  {
    id: 'iss', tiers: ['long'], source: 'iss', state: true,
    scene: (e, p) => { const d = Math.round(km(25.04, 121.56, p.latitude, p.longitude)); return { wait: d <= 2500 ? '太空站快到了' : '等太空站飛近', note: `現在離台北 ${d.toLocaleString('en-US')} 公里，1,000 公里內就下課`, near: d <= 2500 }; },
    candidates: () => [{ type: 'iss', lines: ['國際太空站', '飛到台灣附近'] }],
    check: (e, p, { now }) => km(25.04, 121.56, p.latitude, p.longitude) <= 1000 ? { at: now, text: '國際太空站飛到台灣附近了' } : null,
  },
  {
    id: 'nccu-full', tiers: ['hell'], source: 'youbike', state: true,
    candidates: ({ youbike }) => open(youbike).some(s => nameOf(s) === NCCU) ? [{ type: 'nccu-full', lines: ['政大 YouBike 站', '全部停滿'] }] : [],
    scene: (e, list) => { const n = open(list).find(x => nameOf(x) === NCCU)?.available_return_bikes; return typeof n !== 'number' ? null : n === 0 ? { wait: '現在是滿的', note: '政大站，等有人騎走後再停滿' } : { wait: n === 1 ? '剩最後 1 個空位' : '等車位停滿', note: `政大站現在還有 ${n} 個空位`, left: n, near: n === 1 }; },
    check: (e, list, { now }) => {
      const s = open(list).find(x => nameOf(x) === NCCU);
      if (typeof s?.available_return_bikes !== 'number') return undefined;
      return s.available_return_bikes === 0 ? { at: now, text: '政大 YouBike 站全部停滿了' } : null;
    },
  },
  {
    id: 'none-empty', tiers: ['hell'], source: 'youbike', state: true,
    candidates: ({ youbike }) => [{ type: 'none-empty', count: open(youbike).length, lines: ['全台北', '沒有一站是空的'] }],
    scene: (e, list) => { const n = open(list).filter(s => s.available_rent_bikes === 0).length; return { wait: '等每一站都有車', note: n ? `全台北現在有 ${n} 站是空的` : '現在每一站都有車，等有站空了再重來', left: n || undefined, near: n === 1 }; },
    check: (e, list, { now }) => {
      const o = open(list);   // 站數比開始時少，代表資料不完整，不能當真
      if (o.length < 1000 || o.length < e.count * 0.99) return undefined;
      return o.every(s => s.available_rent_bikes > 0) ? { at: now, text: '全台北沒有一站是空的' } : null;
    },
  },
];
export const eventOf = type => EVENTS.find(e => e.id === type);

// data：{ youbike, wiki, iss }，抓不到的是 null，那個來源的事就不抽
// 先抽「哪一種事」再抽「哪一站」，不然 YouBike 站太多，永遠抽不到日落
export function choices(tier, data, now) {
  return EVENTS.filter(e => e.tiers.includes(tier) && (!e.source || data[e.source]))
    .map(e => e.candidates({ ...data, now, tier })).filter(list => list.length);
}
const keyOf = e => `${e.type}/${e.sno ?? ''}`;
export function draw(tier, data, now, not = null, random = Math.random) {
  const groups = choices(tier, data, now).map(g => g.filter(e => !not || keyOf(e) !== keyOf(not))).filter(g => g.length);
  if (!groups.length) return null;
  const g = groups[Math.floor(random() * groups.length)];
  return g[Math.floor(random() * g.length)];
}
