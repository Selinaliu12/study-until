// 每個情境各開一個程序，載入真正的 main.js，用虛擬時鐘走完
import assert from 'node:assert/strict';
import { go, freeze, jump, flush, $, store, locks, lockDelay, net, vis, scr, st, iso, start, openPick } from './harness.mjs';
const M = 60_000, held = () => locks.filter(l => !l.released).length;
let bikes = 3; net.yb = () => [st('1', bikes)];
const all = {
  async '提早借光的不算，補車後再借光才算'() {
    await start(1); await go(20 * M); bikes = 0; await go(60 * M); assert.equal(scr(), 'read');
    bikes = 2; await go(3 * M); bikes = 0; await go(2 * M); assert.equal(scr(), 'done');
  },
  async '離開期間才借光的不算'() {
    await start(1); await go(70 * M); bikes = 0; await vis(true); freeze(60 * M); await vis(false); await go(5 * M);
    assert.equal(scr(), 'read');
  },
  async '下課後螢幕還亮著，重新整理也看得到結果，再來一輪才清掉'() {
    await start(0); await go(61 * M); assert.equal(scr(), 'done'); assert.equal(held(), 1);
    assert.match(store.get('until-session'), /今天世界很安靜/);
    await go(11 * M); assert.equal(held(), 0);
    $('#toHome').onclick(); await flush(); assert.equal(store.has('until-session'), false); assert.equal(scr(), 'home');
  },
  async '重新整理後直接看到下課結果'() {
    store.set('until-session', JSON.stringify({ tier: 'mid', startedAt: Date.now() - 100 * M, event: { type: 'sunset' }, result: { reason: 'event', at: Date.now() - 5 * M, text: '太陽下山了' } }));
    await import('../../js/main.js'); await flush();
    assert.equal(scr(), 'done'); assert.equal($('#ticket .t-spent').textContent, '1 小時 35 分');
  },
  async '抓失敗那一分鐘的維基條目，之後要補認'() {
    await start(0); await go(30.5 * M); const p = { title: '甲', timestamp: iso(0) }; net.wiki = () => [p];
    net.fail = true; await go(M); net.fail = false; await go(2 * M); assert.match($('#ticket .t-why').textContent, /甲/);
  },
  async '手機時間快 3 分鐘也認得出新條目'() {
    const pages = []; net.wiki = () => pages; net.skew = -3 * M; await start(0);
    for (let i = 0; i < 34; i++) { pages.unshift({ title: `條目${i}`, timestamp: iso(-3 * M) }); await go(M); }
    assert.equal(scr(), 'done'); assert.match($('#ticket .t-spent').textContent, /3[01] 分鐘/);
  },
  async '讀到一半時間往回調，還是準時放人'() {
    await start(1); await go(30 * M); jump(-60 * M); await go(151 * M); assert.equal(scr(), 'done');
  },
  async '兩指按再放開，不會結束'() {
    await start(1); const s = $('#stop'); s.onpointerdown(); await go(100); s.onpointerdown(); await go(100); s.onpointerup(); await go(2000);
    assert.equal(scr(), 'read');
  },
  async '長按到一半剛好下課，留在下課畫面'() {
    await start(0); await go(60 * M - 500); $('#stop').onpointerdown(); await go(2000); assert.equal(scr(), 'done');
  },
  async '常亮被系統收回會再要一次；太晚拿到的會放掉'() {
    await start(1); locks[0].released = true; await go(2 * M); assert.equal(held(), 1);
    let ok; lockDelay.p = new Promise(r => { ok = r; }); locks.at(-1).released = true; await go(M);
    $('#stop').onpointerdown(); await go(1300); ok(); await flush(); assert.equal(scr(), 'done'); $('#toHome').onclick(); assert.equal(held(), 0);
  },
  async '選完放一小時才按，會重抽而不是用舊資料'() {
    await openPick(); await go(60 * M); bikes = 0; $('#go').onclick(); await flush();
    assert.equal(scr(), 'pick'); assert.equal($('#go').disabled, true);
  },
  async '回來時已過上限，正在等資料也要馬上放人'() {
    await start(0); net.hang = 1; await go(30 * M + 1000); await vis(true); freeze(60 * M); await vis(false); await go(16_000); assert.equal(scr(), 'done');
  },
  async '全程斷線，到上限仍放人'() { await start(1); net.fail = true; await go(181 * M); assert.equal(scr(), 'done'); },
  async '讀完一輪會記進時數，重新整理不會重複記'() {
    await start(0); await go(61 * M); const j = () => JSON.parse(store.get('until-journal')).rounds;
    assert.equal(j().length, 1); assert.equal(j()[0].at - j()[0].startedAt, 60 * M);
    $('#toHome').onclick(); await flush(); assert.equal(scr(), 'home'); assert.equal($('#todayTime').textContent, '1 小時'); assert.equal(store.has('until-session'), false);
  },
  async '下課後重新整理，同一輪只記一次'() {
    const s = Date.now() - 100 * M, at = Date.now() - 5 * M;
    store.set('until-journal', JSON.stringify({ goal: 0, todos: [], rounds: [{ startedAt: s, at, text: '太陽下山了', early: false }] }));
    store.set('until-session', JSON.stringify({ tier: 'mid', startedAt: s, event: { type: 'sunset' }, result: { reason: 'event', at, text: '太陽下山了' } }));
    await import('../../js/main.js'); await flush(); assert.equal(JSON.parse(store.get('until-journal')).rounds.length, 1);
  },
  async '提早結束：先看到實際讀了多久，再回首頁'() {
    await start(1); await go(25 * M); $('#stop').onpointerdown(); await go(900);
    const r = JSON.parse(store.get('until-journal')).rounds; assert.equal(scr(), 'done'); assert.equal($('#ticket .t-spent').textContent, '25 分鐘'); assert.equal(r[0].early, true);
    $('#toHome').onclick(); await flush(); assert.equal($('#todayTime').textContent, '25 分鐘');
  },
  async '關螢幕兩小時：沒到上限就接著算，提早結束記實際時間'() {
    await start(1); await go(10 * M); await vis(true); freeze(120 * M); await vis(false); assert.equal(scr(), 'read'); assert.equal($('#elapsed').textContent, '2:10:00');
    $('#stop').onpointerdown(); await go(900); assert.equal($('#ticket .t-spent').textContent, '2 小時 10 分');
  },
  async '關螢幕超過上限：可以只算到關螢幕那時'() {
    await start(0); await go(12 * M); await vis(true); freeze(90 * M); await vis(false);
    assert.equal(scr(), 'done'); assert.equal($('#ticket .t-spent').textContent, '1 小時'); assert.equal($('#away').hidden, false);
    $('#trim').onclick(); const r = JSON.parse(store.get('until-journal')).rounds;
    assert.equal(r.length, 1); assert.equal(r[0].at - r[0].startedAt, 12 * M); assert.equal($('#ticket .t-spent').textContent, '12 分鐘'); assert.equal($('#away').hidden, true);
  },
  async '畫面看得到計時、下課時間和現在的車數'() {
    bikes = 5; await start(1); await go(65 * 1000); assert.equal($('#elapsed').textContent, '0:01:05'); assert.match($('#note').textContent, /5 台/); assert.equal($('#head').textContent, '先讀到 21:00'); assert.equal($('#late').textContent, '最晚 23:00'); assert.equal($('#docks').hidden, false);
  },
  async '剩最後一台：可以下課的時候畫面才變色'() {
    await start(1); bikes = 1; await go(10 * M); assert.equal($('#head').textContent, '先讀到 21:00'); assert.ok(!document.body.dataset.near);
    await go(51 * M); assert.equal($('#head').textContent, '剩最後 1 台'); assert.equal(document.body.dataset.near, '1');
    bikes = 0; await go(M); assert.equal(scr(), 'done'); assert.ok(!document.body.dataset.near);
  },
  async '暫停不算時數，最晚時間不延後'() {
    await start(0); await go(10 * M); $('#pause').onclick(); await go(20 * M); assert.equal($('#elapsed').textContent, '0:10:00'); assert.equal($('#head').textContent, '暫停中');
    $('#pause').onclick(); await go(31 * M); assert.equal(scr(), 'done'); assert.equal($('#ticket .t-spent').textContent, '40 分鐘'); assert.equal($('#ticket .t-off').textContent, '21:00');
  },
  async '暫停後忘記回來，照樣下課，只算暫停前'() {
    await start(0); await go(10 * M); $('#pause').onclick(); await vis(true); freeze(300 * M); await vis(false);
    assert.equal(scr(), 'done'); assert.equal($('#ticket .t-spent').textContent, '10 分鐘'); assert.equal($('#away').hidden, true);
  },
  async '一開始就按結束：沒有車票，也不留紀錄'() {
    await start(0); await go(5000); $('#stop').onpointerdown(); await go(900); assert.equal(scr(), 'done'); assert.equal($('#ticket').hidden, true); assert.equal($('#short').hidden, false);
    assert.equal(JSON.parse(store.get('until-journal')).rounds.length, 0);
  },
  async '第一次打開先看怎麼玩，看過就直接到首頁'() {
    await import('../../js/main.js'); await flush(); assert.equal(scr(), 'intro'); $('#skip').onclick(); assert.equal(scr(), 'home'); assert.equal(store.get('until-seen'), '1');
  },
  async '科目會寫在車票上'() {
    store.set('until-journal', JSON.stringify({ subjects: ['統計學'], subject: '統計學' })); await start(0); await go(61 * M);
    assert.equal($('#ticket .t-subject').textContent, '統計學'); assert.equal($('#ticket .t-no').textContent, 'No. 001'); assert.equal(JSON.parse(store.get('until-journal')).rounds[0].subject, '統計學');
  },
};
const name = process.argv[2];
if (name) await all[name]();
export const names = Object.keys(all);
