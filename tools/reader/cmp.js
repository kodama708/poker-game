// 読む人を0番に座らせ、同じ配り方で係数ごとに比べる
const { fork } = require('child_process'), os = require('os');
if (process.argv[2] === 'w') {
  const { engine } = require('./lib'), c = engine(process.argv[3], require('./reader')), like = require('./like.json'), base = c.ROSTER.find(r => r.id === 'kimura').prmTour, TR = require('./true.json');
  c.RD_TRUE = TR;
  process.on('message', ({ a, mode, table, from, n, o }) => { const place = [0, 0, 0, 0, 0, 0, 0]; let bad = 0, ps = [];
    c.RD_MODE = mode; const { P: pp, ...og } = o || {}, prm = { ...base, ...(pp || {}), g: { ...base.g, ...og, read: a } };   // o.P はプリフロップなどの性格の数字、ほかは仙人の数字
    for (let t = 0; t < n; t++) { c.seed(from + t); c.q.length = 0; c.startGame('real', 0); c.G.players[0].prm = prm; c.G.players[0].type = '仙人';
      const T5 = { caller: ['tanaka', 'ono', 'inoue', 'tanaka', 'ono'], nit: ['sato', 'ishii', 'yoshida', 'ogawa', 'sato'], lag: ['kuroki', 'saito', 'mori', 'fujita', 'kuroki'] }[table];
      if (T5) T5.forEach((id, i) => c.setRegular(c.G.players[i + 1], c.ROSTER.find(r => r.id === id)));
      const nl = table === 'like' ? 5 : table === 'mix' ? 1 : 0; for (let i = 1; i <= nl; i++) Object.assign(c.G.players[i], { prm: like, type: '似た人', who: 'LIKE' }); c.G.eqIters = 60;
      let g = 0; while (!c.G.tourOver && g++ < 3000) { let k = 0; while (c.q.length && k++ < 50000) c.q.shift()(); if (c.G.tourOver) break; if (c.G.handOver) c.startHand(false); else if (!c.q.length) { bad++; break; } }
      const pl = c.G.tourOver ? c.G.tourOver.place : 6; place[pl]++; ps.push([0, .5, .3, .2, 0, 0, 0][pl]); }
    process.send({ place, bad, ps }); });
} else module.exports = (tablePath) => {
  const W = [...Array(os.cpus().length)].map(() => fork(__filename, ['w', tablePath]));
  const run = async (a, mode, table, from, n, o) => { const m = Math.ceil(n / W.length); const rs = await Promise.all(W.map((w, i) => new Promise(ok => { w.once('message', ok); w.send({ a, mode, table, from: from + i * m, n: m, o }); })));
    const ps = [].concat(...rs.map(r => r.ps)); return { mean: ps.reduce((x, y) => x + y) / ps.length, ps, bad: rs.reduce((x, r) => x + r.bad, 0) }; };
  const diff = (A, B) => { const d = A.ps.map((x, i) => x - B.ps[i]), m = d.reduce((x, y) => x + y) / d.length; return [m, Math.sqrt(d.reduce((x, y) => x + (y - m) ** 2, 0) / d.length / d.length)]; };
  return { run, diff, end: () => W.forEach(w => w.kill()) };
};
