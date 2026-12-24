// クセの数え方と、画面なしでトーナメントを打たせる土台（12/24）
const fs = require('fs'), vm = require('vm'), path = require('path');
const DIR = path.join(__dirname, '..', '..');
const R = require(path.join(DIR, 'reads.js'));
const KEYS = ['n', 'vpip', 'pfr', 'threeOpp', 'three', 'cbetOpp', 'cbet', 'face', 'fold', 'raise', 'lead', 'leadOpp', 'sawF', 'sd', 's0', 's1', 's2', 's3', 's4', 's5'];
const zero = () => Object.fromEntries(KEYS.map(k => [k, 0]));
// 1ハンドの記録から、ある席の行動を数えて S に足す（本人の記録と、シミュレーションの両方で同じ数え方を使う）
function count(S, h, seat) {
  const r = R.readsAdd(R.readsNew(), h)[seat]; if (!r) return;
  S.n++; S.vpip += r.vpip; S.pfr += r.pfr; S.threeOpp += r.threeOpp; S.three += r.three; S.cbetOpp += r.cbetOpp; S.cbet += r.cbet; S.face += r.faceBet; S.fold += r.foldBet;
  let con = {}, pot = 0, cur = 0, st = -1, foldPre = false, folded = false;
  for (const a of h.actions) {
    if (a.st !== st) { st = a.st; cur = 0; con = {}; }
    const prev = con[a.seat] || 0, to = a.act === 'sb' || a.act === 'bb' ? a.amt : a.act === 'check' ? prev : (a.to === undefined ? prev : a.to);
    if (a.seat === seat) {
      if (st >= 1) {
        const bet = a.act === 'bet' || a.act === 'raise';
        if (cur === 0) { S.leadOpp++; if (bet) { S.lead++; const x = a.allIn ? 9 : to / Math.max(1, pot); S['s' + (x < .42 ? 0 : x < .58 ? 1 : x < .85 ? 2 : x < 1.3 ? 3 : x < 8 ? 4 : 5)]++; } }
        else if (a.act === 'raise') S.raise++;
      }
      if (a.act === 'fold') { folded = true; if (st === 0) foldPre = true; }
    }
    if (a.act !== 'fold') { pot += Math.max(0, to - prev); con[a.seat] = to; cur = Math.max(cur, to); }
  }
  if (h.board.length >= 3 && !foldPre) { S.sawF++; if (h.result.showdown && !folded) S.sd++; }
}
const rates = (S) => ({ vpip: S.vpip / S.n, pfr: S.pfr / S.n, three: S.three / S.threeOpp, cbet: S.cbet / S.cbetOpp, fold: S.fold / S.face, raise: S.raise / S.face, lead: S.lead / S.leadOpp, sd: S.sd / S.sawF });
const add = (A, B) => { for (const k of KEYS) A[k] += B[k]; return A; };
// アプリの打ち方のコードを、画面なしで動かす。patch でコードを差し替えられる
function engine(tablePath, patch) {
  let code = ['faces.js', 'roster.js', 'reads.js', 'app.js'].map(n => fs.readFileSync(path.join(DIR, n), 'utf8')).join('\n');
  if (patch) code = patch(code);
  const el = () => ({ classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, style: {}, innerHTML: '', textContent: '', children: [], appendChild() {}, addEventListener() {}, click() {}, dataset: {}, querySelectorAll: () => [], querySelector: () => el(), closest: () => null, offsetParent: null, getBoundingClientRect: () => ({ width: 378, height: 500 }) });
  let rs = 1; const M = Object.create(Math);
  M.random = () => { rs ^= rs << 13; rs >>>= 0; rs ^= rs >>> 17; rs ^= rs << 5; rs >>>= 0; return rs / 4294967296; };
  for (const k of Object.getOwnPropertyNames(Math)) if (k !== 'random') M[k] = Math[k];
  const q = [], els = {};
  const ctx = { console, Math: M, Set, Array, Object, Number, JSON, Date, Uint8Array, performance: { now: () => 0 }, matchMedia: () => ({ matches: true }),
    document: { body: { classList: { toggle() {}, add() {}, remove() {} } }, getElementById: (i) => els[i] || (els[i] = el()), querySelectorAll: () => [], querySelector: () => el(), createElement: el, addEventListener() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, navigator: {}, location: {}, fetch: () => new Promise(() => {}), setTimeout: (f) => { q.push(f); return 1; }, clearTimeout() {}, setInterval() {}, requestAnimationFrame() {}, crypto: {}, screen: { height: 0 }, innerHeight: 0 };
  vm.createContext(ctx);
  vm.runInContext(code + `;PREFLOP=JSON.parse(${JSON.stringify(fs.readFileSync(tablePath, 'utf8'))});setPushFold(JSON.parse(${JSON.stringify(fs.readFileSync(path.join(DIR, 'pushfold.json'), 'utf8'))}));
render=function(){};gradeBySim=function(){};gradePreflop=function(){};bookAfterHand=function(){};updateAch=function(){};queueHist=function(){};showTourEnd=function(){};champFx=function(){};
globalThis.onHand=null;recordHand=function(){const h=G.hist;if(!h||h.result)return;h.board=G.board.slice();h.result={showdown:G.street===4};if(G.reads)readsAdd(G.reads,h);if(globalThis.onHand)onHand(h);};
showControls=function(){const me=G.players[ME];const d=G.street===0?cpuPreflop(me):cpuPostflop(me);if(d.kind==='raise'&&!d.to)d.kind='call';humanAct(d.kind,d.to);};
globalThis.G=G;globalThis.startHand=startHand;globalThis.startGame=startGame;globalThis.setRegular=setRegular;globalThis.ROSTER=ROSTER;globalThis.activeCount=activeCount;globalThis.tour0=tourAfterHand;
globalThis.setTour=function(f){tourAfterHand=f;};`, ctx);
  ctx.seed = (s) => { rs = (Math.imul(s, 2654435761) + 12345) >>> 0 || 1; for (let i = 0; i < 5; i++) M.random(); };
  ctx.q = q;
  return ctx;
}
module.exports = { count, rates, add, zero, engine, KEYS, DIR };
