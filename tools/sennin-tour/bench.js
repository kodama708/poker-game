// 速さと正しさの確かめ：ランダムな6人でトーナメントを N 回
const { fork } = require('child_process'), O = require('./opts'), { GENES, toPrm } = require('./genes');
const N = +(O.pos[0] || 20); const ws = Array.from({ length: O.workers }, () => fork(__dirname + '/worker.js', [O.repoDir, O.tablePath]));
let i = 0, done = 0; const t0 = Date.now(), res = [];
const next = (w) => { if (i >= N) return; const id = i++; w.send({ id, seed: 777 + id, prms: Array.from({ length: 6 }, () => toPrm(GENES.map(() => Math.random()))) }); };
ws.forEach(w => { w.on('message', m => { res.push(m); done++; if (done === N) { const h = res.map(r => r.hands).sort((a, b) => a - b);
  console.log(`${N} 回、${((Date.now() - t0) / 1000).toFixed(1)} 秒（1回 ${((Date.now() - t0) / 1000 / N * O.workers).toFixed(2)} 秒／プロセス）、ハンド数 中央 ${h[N >> 1]} 最短 ${h[0]} 最長 ${h[N - 1]}、おかしかった回 ${res.filter(r => r.bad).length}`);
  ws.forEach(x => x.kill()); } else next(w); }); next(w); });
