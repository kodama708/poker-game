// 段階6：似た人だけに効くのか、誰にでも効くのか。新しいカードで、似た人の卓とふつうの常連の卓の両方で測る
const C = require('./cmp')(process.argv[2]), V = require('./s5');
const f = (n) => { const v = V.find(x => x[0] === n); if (!v) throw new Error(n); return v[1]; };
(async () => { const N = +process.argv[3], z = Array(8).fill(0), o = { pushW: .7, callW: 1 }, h = f('ブラフを半分に'), c = f('オールインを狭く受ける');
  for (const tb of ['like', 'reg']) { const B = await C.run(z, 'read', tb, 90000001, N, o); console.log(tb, '土台', B.mean.toFixed(4), '止まった回数', B.bad);
    for (const [nm, x] of [['ブラフを半分に', h], ['オールインを狭く受ける', c], ['両方', { ...h, ...c }]]) { const R = await C.run(z, 'read', tb, 90000001, N, { ...o, ...x }), [d, s] = C.diff(R, B); console.log('  ', nm, R.mean.toFixed(4), '差', (d >= 0 ? '+' : '') + d.toFixed(4), '±', s.toFixed(4), '止まった回数', R.bad); } }
  console.log('おわり'); C.end(); process.exit(); })();
