import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../js/sources.js';
import { save, restore } from '../js/store.js';
const reply = (body, ok = true) => async () => ({ ok, json: async () => body });

test('抓資料：正常、壞掉、斷線、格式不對', async () => {
  assert.equal((await load('youbike', reply([{ sno: '1', sna: '甲' }]))).length, 1);
  assert.equal(await load('youbike', reply([], false)), null);
  assert.equal(await load('wiki', async () => { throw new Error('offline'); }), null);
  assert.equal(await load('iss', reply({ error: 'x' })), null);
});
test('存檔：能接回同一輪，壞掉的紀錄當作沒有', () => {
  const m = new Map(), box = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
  const s = { tier: 'mid', startedAt: 1, event: { type: 'sunset' } };
  save(s, box); assert.deepEqual(restore(5, box), s);
  assert.equal(restore(0, box), null);
  save(null, box); assert.equal(restore(5, box), null);
  m.set('until-session', '{壞掉'); assert.equal(restore(5, box), null);
  assert.doesNotThrow(() => save(s, { setItem() { throw new Error('full'); } }));
});
test('舊瀏覽器沒有 AbortSignal.timeout 也抓得到', async () => {
  const old = AbortSignal.timeout; AbortSignal.timeout = undefined;
  try { assert.equal((await load('youbike', reply([{ sno: '1', sna: '甲' }])))?.length, 1); } finally { AbortSignal.timeout = old; }
});
test('抓資料：內容傳到一半卡住，15 秒後放棄', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const stuck = async (_, { signal }) => ({ ok: true, json: () => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason))) });
  const p = load('iss', stuck);
  await new Promise(setImmediate); t.mock.timers.tick(15_000);
  assert.equal(await Promise.race([p, new Promise(r => setImmediate(r, '還卡著'))]), null);
});
test('抓資料：缺欄位的項目丟掉，不會讓判斷出錯', async () => {
  const good = { sno: '1', sna: '甲', act: '1' };
  assert.deepEqual(await load('youbike', reply([good, { sno: '2', act: '1' }, null])), [good]);
  assert.equal(await load('youbike', reply([null, {}])), null);
  const page = { title: '乙', timestamp: '2026-12-26T12:30:00.000Z' };
  assert.deepEqual(await load('wiki', reply({ query: { recentchanges: [page, { timestamp: page.timestamp }, null] } })), [page]);
  assert.deepEqual(await load('wiki', reply({ query: { recentchanges: [] } })), []);
  assert.equal(await load('wiki', reply({ query: { recentchanges: {} } })), null);
  assert.equal(await load('iss', reply({ latitude: 25 })), null);
});
test('存檔：瀏覽器完全不給用儲存空間時不出錯', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try {
    assert.doesNotThrow(() => save({ tier: 'mid' }));
    assert.doesNotThrow(() => save(null));
    assert.equal(restore(5), null);
  } finally { if (old) Object.defineProperty(globalThis, 'localStorage', old); else delete globalThis.localStorage; }
});
test('存檔：改版後已經不存在的時間檔或事件，當作沒有', () => {
  const box = s => ({ getItem: () => JSON.stringify(s) });
  assert.equal(restore(5, box({ tier: '沒有這檔', startedAt: 1, event: { type: 'sunset' } })), null);
  assert.equal(restore(5, box({ tier: 'mid', startedAt: 1, event: { type: '沒有這件事' } })), null);
});
