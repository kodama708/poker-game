// 自分の席（0番）に prm の人を座らせてトーナメントを打たせ、クセを数える（別のプロセスとして動く）
const { engine, count, zero } = require('./lib'); const c = engine(process.argv[2], require('./patch'));
process.on('message', ({ prm, from, n }) => {
  const S = zero(); let bad = 0; const place = [0, 0, 0, 0, 0, 0, 0];
  c.onHand = (h) => { const s = h.seats.find(x => x.seat === 0); if (s && !s.out && !s.sitOut && s.start / h.blinds[1] >= 25) count(S, h, 0); };
  for (let t = 0; t < n; t++) {
    c.seed(from + t); c.q.length = 0; c.startGame('real', 0); c.G.eqIters = 60; c.G.players[0].prm = prm; c.G.players[0].type = '似た人'; let g = 0;
    while (!c.G.tourOver && g++ < 3000) { let k = 0; while (c.q.length && k++ < 50000) c.q.shift()(); if (c.G.tourOver) break;
      if (c.G.handOver) { if (c.G.players.reduce((a, p) => a + p.stack, 0) !== 60000) bad++; c.startHand(false); } else if (!c.q.length) { bad++; break; } }
    if (c.G.tourOver) place[c.G.tourOver.place]++;
  }
  process.send({ S, bad, place });
});
