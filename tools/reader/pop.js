// 「ふつうの人」の基準（平均と人ごとの幅）を、常連と似た人のトーナメントから測る。reads.js と同じ数え方・全部のハンド
const { fork } = require('child_process');
if (process.argv[4]) {
  const { engine } = require('./lib'), R = require('../../reads.js'), c = engine(process.argv[2], require('./patch')), like = require('./like.json'), A = {}, FH = [];
  let who = null; c.onHand = (h) => { const R1 = R.readsAdd(R.readsNew(), h); for (const s of h.seats) if (R1[s.seat]) { const n = s.seat ? s.who : 'LIKE', t = A[n] || (A[n] = {}); for (const k in R1[s.seat]) t[k] = (t[k] || 0) + R1[s.seat][k]; } };
  let hands = [];
  for (let t = 0; t < +process.argv[3]; t++) { c.seed(+process.argv[4] + t); c.q.length = 0; c.startGame('real', 0); c.G.eqIters = 60; c.G.players[0].prm = like; c.G.players[0].type = '似た人'; let g = 0;
    while (!c.G.tourOver && g++ < 3000) { let k = 0; while (c.q.length && k++ < 50000) c.q.shift()(); if (c.G.tourOver) break; if (c.G.handOver) c.startHand(false); } hands.push(c.G.handNo); }
  process.send({ A, hands });
} else Promise.all([1, 500000].map(s => new Promise(ok => fork(__filename, [process.argv[2], process.argv[3], s]).once('message', ok)))).then(rs => {
  const A = rs[0].A; for (const n in rs[1].A) for (const k in rs[1].A[n]) { A[n] = A[n] || {}; A[n][k] = (A[n][k] || 0) + rs[1].A[n][k]; }
  const L = []; for (const n in A) { const a = A[n], r = { n, hands: a.hands, vpip: a.vpip / a.hands, pfr: a.pfr / a.hands, fold: a.foldBet / a.faceBet, faceBet: a.faceBet, facePer100: 100 * a.faceBet / a.hands }; L.push(r); console.log(n.padEnd(10), a.hands, (r.vpip * 100).toFixed(1), (r.pfr * 100).toFixed(1), (r.fold * 100).toFixed(1), '受けた回数/100', r.facePer100.toFixed(1)); }
  const P = {}; for (const k of ['vpip', 'pfr', 'fold']) { const x = L.filter(r => r.n !== 'LIKE' && r.hands > 1000).map(r => r[k]), m = x.reduce((a, b) => a + b) / x.length, sd = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length); P[k] = { m: +m.toFixed(4), sd: +sd.toFixed(4), k: Math.round(m * (1 - m) / sd / sd - 1) }; }
  console.log(JSON.stringify(P)); require('fs').writeFileSync(__dirname + '/pop.json', JSON.stringify(P));
});
