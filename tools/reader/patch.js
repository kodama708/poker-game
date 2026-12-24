// アプリのコードに足りない「似た人」用の数字を、道具の中だけで足す（12/24。アプリに入れるときは app.js に書く）
// P.re：レイズを受けたときにレイズし返す割合の上乗せ／g.dist：賭ける額の分布 [[ポットの何倍, 確率], …]（99 はオールイン）／g.cbetMul：自分が最後にレイズした人のときの賭けやすさ
module.exports = (code) => {
  const r = (a, b) => { if (code.split(a).length !== 2) throw new Error('差し替えの場所が見つからない: ' + a); code = code.replace(a, () => b); };
  r('const sizeOf = (k) => g ?', 'const pick=()=>{let x=Math.random();for(const [f,w] of g.dist){x-=w;if(x<0)return f;}return 1;};\n  const sizeOf = (k) => g && g.dist ? pick() : g ?');
  r('share = clamp(share + (P.agg - NEUTRAL.agg) / 100, 0, 1)', 'share = clamp(share + (P.agg - NEUTRAL.agg) / 100 + (P.re || 0), 0, 1)');
  r('const betP = g ? g.betProb :', 'const cb = g && g.cbetMul && T === G && T.street === 1 && (() => { const a = actionsOf(T).filter(x => x.st === 0 && x.act === "raise"); return a.length && a[a.length - 1].seat === p.id; })() ? g.cbetMul : 1;\n    const betP = g ? g.betProb * cb :');
  r('const bluffP = g ? g.bluffBet /', 'const bluffP = g ? g.bluffBet * cb /');
  return code + require('./fast');
};
