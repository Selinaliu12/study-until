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
    live: (e, list) => { const n = open(list).find(x => x.sno === e.sno)?.available_rent_bikes; return typeof n === 'number' ? `現在還有 ${n} 台車` : ''; },
    until: '車一被借光',
    check: (e, list, { now }) => {
      const s = open(list).find(x => x.sno === e.sno);
      if (typeof s?.available_rent_bikes !== 'number') return undefined;
      return s.available_rent_bikes === 0 ? { at: now, text: `${nameOf(s)}的 YouBike 被借光了` } : null;
    },
  };
}

export const EVENTS = [
  {
    id: 'wiki', tiers: ['short'], source: 'wiki', until: '有人寫了新條目',
    live: (e, pages) => pages[0] ? `上一篇新條目是「${pages[0].title}」` : '',
    candidates: () => [{ type: 'wiki', lines: ['中文維基', '多了一篇新條目'] }],
    check: (e, pages, { since }) => {
      const p = pages.map(x => ({ title: x.title, at: Date.parse(x.timestamp) })).filter(x => x.at >= since).sort((a, b) => a.at - b.at)[0];
      return p ? { at: p.at, text: `有人寫了「${p.title}」` } : null;
    },
  },
  emptyStation('empty-few', 'mid', 3, 8),
  emptyStation('empty-many', 'long', 9, Infinity),
  {
    id: 'sunset', tiers: ['mid', 'long'], source: null, until: '太陽一下山', live: () => '',
    candidates: ({ now, tier }) => {
      const at = taipeiSunset(now), t = tierOf(tier);
      return at >= now + t.min * MIN && at <= now + t.max * MIN ? [{ type: 'sunset', at, lines: ['太陽下山'] }] : [];
    },
    check: (e, _, { now }) => now >= e.at ? { at: e.at, text: '太陽下山了' } : null,
  },
  {
    id: 'iss', tiers: ['long'], source: 'iss', state: true, until: '太空站一飛近',
    live: (e, p) => `太空站現在離台北 ${Math.round(km(25.04, 121.56, p.latitude, p.longitude)).toLocaleString('zh-TW')} 公里`,
    candidates: () => [{ type: 'iss', lines: ['國際太空站', '飛到台灣附近'] }],
    check: (e, p, { now }) => km(25.04, 121.56, p.latitude, p.longitude) <= 1000 ? { at: now, text: '國際太空站飛到台灣附近了' } : null,
  },
  {
    id: 'nccu-full', tiers: ['hell'], source: 'youbike', state: true, until: '車位一停滿',
    live: (e, list) => { const n = open(list).find(x => nameOf(x) === NCCU)?.available_return_bikes; return typeof n === 'number' ? `現在還有 ${n} 個空位` : ''; },
    candidates: ({ youbike }) => open(youbike).some(s => nameOf(s) === NCCU) ? [{ type: 'nccu-full', lines: ['政大 YouBike 站', '全部停滿'] }] : [],
    check: (e, list, { now }) => {
      const s = open(list).find(x => nameOf(x) === NCCU);
      if (typeof s?.available_return_bikes !== 'number') return undefined;
      return s.available_return_bikes === 0 ? { at: now, text: '政大 YouBike 站全部停滿了' } : null;
    },
  },
  {
    id: 'none-empty', tiers: ['hell'], source: 'youbike', state: true, until: '每一站都有車',
    live: (e, list) => `現在有 ${open(list).filter(s => s.available_rent_bikes === 0).length} 站是空的`,
    candidates: ({ youbike }) => [{ type: 'none-empty', count: open(youbike).length, lines: ['全台北', '沒有一站是空的'] }],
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
