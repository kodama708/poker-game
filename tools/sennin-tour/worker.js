// トーナメントを1回まるごと打たせる役（1つのプロセス）。6人分の打ち方を受け取り、6人の順位を返す
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = process.argv[2], tablePath = process.argv[3];
const code = ['faces.js', 'roster.js', 'reads.js', 'app.js'].map(n => fs.readFileSync(path.join(dir, n), 'utf8')).join('\n');
const el = () => ({ classList: { add() {}, remove() {}, toggle() {} }, style: {}, innerHTML: '', textContent: '', children: [], appendChild() {}, addEventListener() {}, click() {}, dataset: {} });
let rs = 1; const rnd = () => { rs ^= rs << 13; rs >>>= 0; rs ^= rs >>> 17; rs ^= rs << 5; rs >>>= 0; return rs / 4294967296; };
const M = Object.create(Math); M.random = rnd;
const q = []; const ctx = { console, Math: M, Set, Array, Object, Number, JSON, Date, Uint8Array, performance: { now: () => 0 }, matchMedia: () => ({ matches: true }), document: { body: { classList: { toggle() {}, add() {}, remove() {} } }, getElementById: () => el(), querySelectorAll: () => [], createElement: el }, setTimeout: (f) => { q.push(f); return 1; }, clearTimeout() {}, fetch: () => Promise.reject(), localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} } };
vm.createContext(ctx);
vm.runInContext(code + `;PREFLOP=JSON.parse(${JSON.stringify(fs.readFileSync(tablePath, 'utf8'))});
setPushFold(JSON.parse(${JSON.stringify(fs.readFileSync(path.join(dir, 'pushfold.json'), 'utf8'))}));
gradeBySim=function(){}; gradePreflop=function(){}; bookAfterHand=function(){}; updateAch=function(){}; queueHist=function(){}; recordHand=function(){}; showTourEnd=function(){};
// 自分の席（0番）も、コンピューターと同じ考え方で打つ
showControls=function(){ const me=G.players[ME]; const d=G.street===0?cpuPreflop(me):cpuPostflop(me); if(d.kind==='raise'&&!d.to)d.kind='call'; humanAct(d.kind,d.to); };
// 最後の1人になるまで続け、全員に順位をつける（アプリは自分が飛んだら終わるので、ここだけ差し替える）
tourAfterHand=function(){ const before=activeCount();
  const busted=G.players.filter(p=>!p.out&&p.stack<=0).sort((a,b)=>(b.stack+b.total)-(a.stack+a.total));
  busted.forEach((p,k)=>{ p.out=true; p.place=before-busted.length+1+k; });
  if(activeCount()===1){ G.players.find(p=>!p.out).place=1; G.tourOver={ places:G.players.map(p=>p.place), hands:G.handNo }; } };
globalThis.newTour=function(prms){ startGame('real',0); G.players.forEach((p,i)=>{ const x=prms[i]; if(x.regular){ setRegular(p, ROSTER.find(r=>r.id===x.regular)); } else { p.prm=x; p.type='仙人'; p.who='t'+i; p.name='t'+i; } }); };   // 常連は { regular: id } で渡す（アプリと同じ揺らし方）
globalThis.G=G; globalThis.startHand=startHand;`, ctx);
function play(prms, seed) {
  rs = (seed * 2654435761 + 12345) >>> 0 || 1; q.length = 0;
  ctx.newTour(prms); let guard = 0, sum = 0, bad = false;
  while (!ctx.G.tourOver && guard++ < 3000) {
    let g = 0; while (q.length && g++ < 50000) q.shift()();
    if (ctx.G.tourOver) break;
    if (ctx.G.handOver) { sum = ctx.G.players.reduce((s, p) => s + p.stack, 0); if (sum !== 60000) bad = true; ctx.startHand(false); }
    else if (!q.length) { bad = true; break; }   // 止まった
  }
  q.length = 0;
  const t = ctx.G.tourOver;
  return t ? { places: t.places, hands: t.hands, bad } : { places: null, hands: guard, bad: true };
}
process.on('message', (m) => { const r = play(m.prms, m.seed); process.send({ id: m.id, ...r }); });
