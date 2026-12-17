// トーナメント用の仙人を、候補どうし＋殿堂（過去の世代の一番たち）で戦わせて育てる（12/18）
// 殿堂は、最近の4人＋昔から間をあけて選んだ4人。毎回その8人から2人が卓に座る
// 使い方：node ga.js <世代数（今回回す分）> [--state run1.json] [--pop 16] [--k 60] [--workers 数] [--table パス]
//   1回目はランダムから始まり、同じ --state でもう一度実行すると続きから回る。世代ごとに保存するので、途中で止めても大丈夫
//   --k：1世代で、候補1人あたり何回トーナメントに出るか（多いほど運のぶれが減るが遅い）
// 強さの物差し：賞金の平均（1位 0.5・2位 0.3・3位 0.2・4位以下 0。みんな同じ強さなら 1/6 ≈ 0.167）
const fs = require('fs'), { fork } = require('child_process'), O = require('./opts'), { GENES, toPrm } = require('./genes');
const PRIZE = [0, .5, .3, .2, 0, 0, 0];
const rand = Math.random, gauss = () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
let S;
if (fs.existsSync(O.statePath)) { S = JSON.parse(fs.readFileSync(O.statePath)); if (S.pop[0].v.length !== GENES.length) { console.error(O.statePath + ' は数字の数が違う形（' + S.pop[0].v.length + '個）で育てたものなので、続きから回せません。別の --state を指定してください'); process.exit(1); } }
else {
  const POP = +(O.o.pop || 16), K = +(O.o.k || 60);
  if (POP % 4) { console.error('--pop は 4 の倍数にしてください'); process.exit(1); }
  S = { gen: 0, POP, K, ELITE: POP / 4, pop: Array.from({ length: POP }, () => ({ v: GENES.map(() => rand()), evals: [] })), hofAll: [], best: [] };
}
const N = +(O.pos[0] || 1);
const workers = Array.from({ length: O.workers }, () => fork(__dirname + '/worker.js', [O.repoDir, O.tablePath]));
function runAll(jobs) { return new Promise(res => { let i = 0, done = 0; const out = new Array(jobs.length);
  const next = (w) => { if (i >= jobs.length) return; const id = i++; w.send({ id, ...jobs[id] }); };
  workers.forEach(w => { w.removeAllListeners('message'); w.on('message', m => { out[m.id] = m; done++; if (done === jobs.length) res(out); else next(w); }); next(w); });
}); }
(async () => {
  for (let k = 0; k < N; k++) {
    const t0 = Date.now(), pop = S.pop, P = pop.length;
    // 殿堂：最近の4人＋昔から間をあけて選んだ4人（昔の打ち方に戻ると負けることを忘れないように）
    const all = S.hofAll, n = all.length, recent = Math.max(0, n - 4), hofIdx = [];
    for (let i = recent; i < n; i++) hofIdx.push(i);
    if (recent > 0) { const m = Math.min(4, recent); for (let k = 0; k < m; k++) hofIdx.push(Math.floor((k + 0.5) * recent / m)); }
    const hof = [...new Set(hofIdx)].map(i => all[i]);
    // 卓の組み方：候補を混ぜて4人ずつに分け、殿堂から2人足して6人卓（殿堂が2人そろうまでは候補6人の卓）
    const jobs = [], seats = [];
    for (let r = 0; r < S.K; r++) {
      if (hof.length >= 2) {
        const order = shuffle([...Array(P).keys()]);
        for (let g = 0; g < P; g += 4) { const h = shuffle([...hof.keys()]).slice(0, 2); const who = [...order.slice(g, g + 4).map(i => ({ c: i })), ...h.map(i => ({ h: i }))]; shuffle(who); seats.push(who); }
      } else {
        // 6 で割り切れない分は、ランダムに選んだ候補が2回座る
        const order = shuffle([...Array(P).keys()]); while (order.length % 6) order.push((rand() * P) | 0);
        for (let g = 0; g < order.length; g += 6) seats.push(shuffle(order.slice(g, g + 6).map(i => ({ c: i }))));
      }
    }
    seats.forEach((who, t) => jobs.push({ seed: S.gen * 100000 + t, prms: who.map(w => toPrm(w.c !== undefined ? pop[w.c].v : hof[w.h])) }));
    const out = await runAll(jobs);
    const sum = new Array(P).fill(0), cnt = new Array(P).fill(0); let bad = 0, hands = 0;
    out.forEach((r, t) => { if (r.bad || !r.places) { bad++; return; } hands += r.hands; seats[t].forEach((w, s) => { if (w.c !== undefined) { sum[w.c] += PRIZE[r.places[s]]; cnt[w.c]++; } }); });
    pop.forEach((p, i) => { p.evals.push(cnt[i] ? sum[i] / cnt[i] : 0); p.score = p.evals.slice(-3).reduce((a, b) => a + b) / Math.min(3, p.evals.length); });
    pop.sort((a, b) => b.score - a.score);
    // 殿堂：この世代の一番を記録する（全部の世代の分を残し、卓に呼ぶ人は上で選ぶ）
    S.hofAll.push(pop[0].v.slice());
    const mean = pop.reduce((a, p) => a + p.evals[p.evals.length - 1], 0) / P;
    S.best.push({ gen: S.gen, score: +pop[0].score.toFixed(3), evals: pop[0].evals.length, mean: +mean.toFixed(3) });
    console.log(`世代 ${S.gen}：一番 ${pop[0].score.toFixed(3)}（評価 ${pop[0].evals.length} 回）、候補の平均 ${mean.toFixed(3)}、トーナメント ${jobs.length} 回（平均 ${(hands / Math.max(1, jobs.length - bad)).toFixed(0)} ハンド）${bad ? '、止まった ' + bad + ' 回' : ''}、${((Date.now() - t0) / 1000).toFixed(0)} 秒`);
    // 次の世代：上位を残し、上位半分から親を選んで交叉＋突然変異
    const E = S.ELITE, half = P / 2, elite = pop.slice(0, E), kids = [];
    while (kids.length < P - E) { const a = pop[(rand() * half) | 0], b = pop[(rand() * half) | 0];
      const v = a.v.map((x, i) => { let y = rand() < .5 ? x : b.v[i]; if (rand() < .2) y += gauss() * .1; return Math.min(1, Math.max(0, y)); });
      kids.push({ v, evals: [] }); }
    S.pop = elite.concat(kids); S.gen++;
    fs.writeFileSync(O.statePath, JSON.stringify(S));
  }
  workers.forEach(w => w.kill());
})();
