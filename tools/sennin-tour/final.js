// 育てた仙人たちを、育てるときに使わなかったカードで、同じ条件で測り直して比べる（12/18）
// 使い方：node final.js <トーナメントの回数> run1.json run2.json run3.json [--top 4] [--random 0] [--workers 数]
//   --random 人数：数字をランダムに決めた人を混ぜる（育てると強くなっているかの確かめ用）
//   測る人：各ファイルの上位 --top 人（既定 4）と、今の仙人（roster.js の木村の練習用とトーナメント用）
//   ① 測る人どうしの卓（毎回ランダムに6人）での賞金の平均
//   ② 参考：測る人1人＋常連5人（木村以外からランダム）の卓での賞金の平均
//   結果は final.json に保存。一番の人の打ち方は best.json に書き出す
const fs = require('fs'), path = require('path'), { fork } = require('child_process'), O = require('./opts'), { toPrm } = require('./genes');
const PRIZE = [0, .5, .3, .2, 0, 0, 0];
const M = +(O.pos[0] || 2000), files = O.pos.slice(1), TOP = +(O.o.top || 4);
if (!files.length) { console.error('育てた結果のファイル（run1.json など）を1つ以上指定してください'); process.exit(1); }
const R = require(path.join(O.repoDir, 'roster.js')).ROSTER;
const cand = [];
const { GENES: G0 } = require('./genes');
files.forEach(f => { const S = JSON.parse(fs.readFileSync(path.join(__dirname, f))); if (S.pop[0].v.length !== G0.length) { console.error(f + ' は数字の数が違う形（' + S.pop[0].v.length + '個）で育てたものなので、今の道具では測れません'); process.exit(1); } S.pop.slice(0, TOP).forEach((p, i) => cand.push({ name: `${f.replace(/\.json$/, '')}の${i + 1}位`, prm: toPrm(p.v), gen: S.gen })); });
const old = R.find(r => r.id === 'kimura'); if (old) { cand.push({ name: '今の仙人（練習用）', prm: old.prm }); if (old.prmTour) cand.push({ name: '今のトーナメントの仙人', prm: old.prmTour }); }
const { GENES } = require('./genes'); let s1 = 777; const r1 = () => { s1 = (s1 * 1103515245 + 12345) >>> 0; return s1 / 4294967296; };
for (let k = 0; k < +(O.o.random || 0); k++) cand.push({ name: `ランダム${k + 1}`, prm: toPrm(GENES.map(() => r1())) });
if (cand.length < 6) { console.error('測る人が6人に足りません（今 ' + cand.length + ' 人）。ファイルを増やすか --top を大きくしてください'); process.exit(1); }
const regs = R.filter(r => r.id !== 'kimura').map(r => r.id);
// 乱数は Math.random とは別の決まった列で（何度測っても同じ卓の組み方になるように）
let s0 = 424242; const rnd = () => { s0 = (s0 * 1103515245 + 12345) >>> 0; return s0 / 4294967296; };
const pick = (n, k) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, k); };
const jobs = [];
for (let t = 0; t < M; t++) { const who = pick(cand.length, 6); jobs.push({ kind: 'pool', who, seed: 9000000 + t, prms: who.map(i => cand[i].prm) }); }
cand.forEach((c, ci) => { for (let t = 0; t < Math.round(M / cand.length * 2); t++) { const seat = (rnd() * 6) | 0, rs = pick(regs.length, 5).map(i => ({ regular: regs[i] })); rs.splice(seat, 0, c.prm); jobs.push({ kind: 'reg', ci, seat, seed: 8000000 + ci * 100000 + t, prms: rs }); } });
const ws = Array.from({ length: O.workers }, () => fork(__dirname + '/worker.js', [O.repoDir, O.tablePath]));
let i = 0, done = 0; const t0 = Date.now(); const out = new Array(jobs.length);
const next = (w) => { if (i >= jobs.length) return; const id = i++; const { kind, who, ci, seat, ...m } = jobs[id]; w.send({ id, ...m }); };
ws.forEach(w => { w.on('message', m => { out[m.id] = m; done++; if (done % 500 === 0) console.log(`${done} / ${jobs.length}`); if (done === jobs.length) finish(); else next(w); }); next(w); });
function finish() {
  ws.forEach(x => x.kill());
  const a = cand.map(() => ({ s: 0, s2: 0, n: 0 })), b = cand.map(() => ({ s: 0, s2: 0, n: 0 }));
  const add = (o, x) => { o.s += x; o.s2 += x * x; o.n++; };
  let bad = 0;
  jobs.forEach((j, k) => { const r = out[k]; if (r.bad || !r.places) { bad++; return; } if (j.kind === 'pool') j.who.forEach((ci, s) => add(a[ci], PRIZE[r.places[s]])); else add(b[j.ci], PRIZE[r.places[j.seat]]); });
  const f = (o) => { const m = o.s / o.n, se = Math.sqrt(Math.max(0, o.s2 / o.n - m * m) / o.n); return { m, se }; };
  const rows = cand.map((c, ci) => ({ name: c.name, pool: f(a[ci]), reg: f(b[ci]), n1: a[ci].n, n2: b[ci].n, prm: c.prm })).sort((x, y) => y.pool.m - x.pool.m);
  console.log(`\n賞金の平均（みんな同じ強さなら 0.167）。± は運のぶれの目安（標準誤差）。${((Date.now() - t0) / 1000).toFixed(0)} 秒${bad ? '、止まった ' + bad + ' 回' : ''}`);
  console.log('順位  ①仙人どうしの卓          ②常連の卓（参考）         名前');
  rows.forEach((r, k) => console.log(`${String(k + 1).padStart(2)}    ${r.pool.m.toFixed(3)} ±${r.pool.se.toFixed(3)} (${String(r.n1).padStart(5)}回)   ${r.reg.m.toFixed(3)} ±${r.reg.se.toFixed(3)} (${String(r.n2).padStart(5)}回)   ${r.name}`));
  fs.writeFileSync(path.join(__dirname, 'final.json'), JSON.stringify(rows, null, 1));
  fs.writeFileSync(path.join(__dirname, 'best.json'), JSON.stringify({ name: rows[0].name, prm: rows[0].prm }, null, 1));
  console.log('\n一番の人の打ち方を best.json に書き出しました');
}
