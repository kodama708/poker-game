// 段階5：s5 で一番良かったものだけを、使っていないカードで測り直す（偶然の一番でないかの確かめ）
const C = require('./cmp')(process.argv[2]), best = require('./s5.json')[0];
(async () => { const N = +process.argv[3], z = Array(8).fill(0), o = { pushW: .7, callW: 1 };
  const B = await C.run(z, 'read', 'like', 50000001, N, o), R = await C.run(z, 'read', 'like', 50000001, N, { ...o, ...best.x }), [d, s] = C.diff(R, B);
  console.log(best.nm, JSON.stringify(best.x), '\n選んだとき', best.d.toFixed(4), '±', best.s.toFixed(4), '\n別のカード', N + '回', B.mean.toFixed(4), '→', R.mean.toFixed(4), '差', d.toFixed(4), '±', s.toFixed(4), '止まった回数', B.bad + R.bad); C.end(); process.exit(); })();
