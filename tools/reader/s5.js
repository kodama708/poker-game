// 段階4：「似た人」5人の卓で、どの突き方が効くかを1つずつ両方向で測る（読みは使わず、数字を直接ずらす）
const C = require('./cmp')(process.argv[2]), fs = require('fs'), b = require('./lib').engine(process.argv[2], require('./reader')).ROSTER.find(r => r.id === 'kimura').prmTour, g = b.g;
const m = (keys, k, hi = 1) => Object.fromEntries(keys.map(x => [x, Math.min(hi, g[x] * k)]));
const BL = ['bluffBet', 'drawBet', 'riverBluff', 'bluffRaise'];
const V = [
  ['ブラフを半分に', m(BL, .5)], ['ブラフを1.6倍に', m(BL, 1.6)],
  ['レイズし返されても広く受ける', { callMul: g.callMul * .8, riverMul: g.riverMul * .85 }], ['賭けられたら厳しく降りる', { callMul: g.callMul * 1.25, riverMul: g.riverMul * 1.15 }],
  ['相手の賭けをあまり信じない', { betDisc: g.betDisc * .5 }], ['相手の賭けを強く信じる', { betDisc: g.betDisc * 1.6 }],
  ['盗み・参加を広く', { P: { part: Math.min(100, b.part + 20) } }], ['盗み・参加を狭く', { P: { part: Math.max(0, b.part - 20) } }],
  ['本気の賭けを広く', { valueTh: g.valueTh - .06 }], ['本気の賭けを狭く', { valueTh: g.valueTh + .06 }],
  ['大きく賭ける', { sizeBet: Math.min(1, g.sizeBet + .5) }],
  ['強い手でレイズし返す', { raiseProb: Math.min(1, g.raiseProb * 1.6), raiseEq: g.raiseEq - .05 }], ['レイズし返さず受ける', { raiseProb: g.raiseProb * .4 }],
  ['オールインを広く', { pushW: 1 }], ['オールインを狭く', { pushW: .5 }], ['オールインを広く受ける', { callW: 1.4 }], ['オールインを狭く受ける', { callW: .7 }],
];
module.exports = V;
if (require.main === module) (async () => { const N = +process.argv[3], z = Array(8).fill(0), o = { pushW: .7, callW: 1 }, B = await C.run(z, 'read', 'like', 2000001, N, o), out = [];
  console.log('土台', B.mean.toFixed(4), '止まった回数', B.bad);
  for (const [nm, x] of V) { const R = await C.run(z, 'read', 'like', 2000001, N, { ...o, ...x }), [d, s] = C.diff(R, B); out.push({ nm, x, d, s }); console.log((d >= 0 ? '+' : '') + d.toFixed(4), '±', s.toFixed(4), nm); }
  out.sort((p, q) => q.d - p.d); fs.writeFileSync(__dirname + '/s5.json', JSON.stringify(out)); console.log('一番：', out[0].nm); C.end(); process.exit(); })();
