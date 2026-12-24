// 本人の割合に合うように「似た人」の数字を合わせる。使い方：node fit.js 表.json 本人の集計.json
const { fork } = require('child_process'), fs = require('fs'), { add, zero, rates } = require('./lib');
const table = process.argv[2], T = rates(JSON.parse(fs.readFileSync(process.argv[3])));
const W = [0, 1].map(() => fork(__dirname + '/run.js', [table]));
const sim = (prm, from, n) => Promise.all(W.map((w, i) => new Promise(ok => { w.once('message', ok); w.send({ prm, from: from + i * n / 2, n: n / 2 }); }))).then(rs => ({ S: rs.reduce((a, r) => add(a, r.S), zero()), bad: rs[0].bad + rs[1].bad, place: rs[0].place.map((x, i) => x + rs[1].place[i]) }));
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
const P = require('./like.json');   // 前に合わせた数字から始める
(async () => {
  const N = 300, it = 14;
  for (let k = 0; k < it; k++) {
    const { S, bad } = await sim(P, 1 + k * N, N), r = rates(S), a = k < 6 ? .8 : .3, L = (x) => Math.log(T[x] / r[x]);
    if (k % 3 === 0 || k === it - 1) console.error(k, 'ずれ', bad, Object.entries(r).map(([x, v]) => x + ' ' + (v * 100).toFixed(1) + '/' + (T[x] * 100).toFixed(1)).join('  '));
    P.part = cl(P.part + 40 * a * L('vpip'), 10, 95); P.re = cl(P.re + .15 * a * L('three'), -.5, 1);
    P.stick = cl(P.stick - 40 * a * ((T.vpip - r.vpip) * -1 + (r.pfr - T.pfr) * -1) * 5, 10, 90);
    const g = P.g; g.betProb = cl(g.betProb * Math.exp(a * L('lead')), .05, 1); g.bluffBet = cl(g.bluffBet * Math.exp(a * L('lead')), .02, .9); g.cbetMul = cl(g.cbetMul * Math.exp(a * (L('cbet') - L('lead'))), .3, 3);
    g.callMul = cl(g.callMul - .8 * a * (r.fold - T.fold), .3, 2.5); g.raiseProb = cl(g.raiseProb * Math.exp(a * L('raise')), .02, 1); g.bluffRaise = cl(g.bluffRaise * Math.exp(a * L('raise')), .005, .3);
    g.riverMul = cl(g.riverMul - .8 * a * (T.sd - r.sd), .3, 2);
  }
  const { S, bad, place } = await sim(P, 900001, 3000);
  console.error('最後の確かめ', S.n, 'ハンド ずれ', bad, 'フロップの額', [0, 1, 2, 3, 4, 5].map(i => (S['s' + i] / S.lead * 100).toFixed(0)).join('/'), '順位', place.slice(1).join('/'));
  console.error(Object.entries(rates(S)).map(([x, v]) => `${x} ${(v * 100).toFixed(1)}/${(T[x] * 100).toFixed(1)}`).join('  '));
  console.log(JSON.stringify(P)); W.forEach(w => w.kill());
})();
