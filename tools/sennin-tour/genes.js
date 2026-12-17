// トーナメント用の仙人の遺伝子（25個）。[名前, 最小, 最大]。0〜1 の値から実際の数字に直す
const GENES = [
  // 性格の5つ（プリフロップ、持ち点が多いとき）
  ['part', 1, 100], ['agg', 1, 100], ['bluff', 1, 100], ['stick', 1, 100], ['size', 1, 100],
  // フロップ以降：誰も賭けていないとき
  ['valueTh', .40, .85], ['betProb', .2, 1], ['bluffBet', 0, .5], ['sizeBet', 0, 1],   // 賭ける額は本気・ブラフ・ドローで同じ1つの数字（12/18、額で手が読める穴をふさぐため。前はブラフ用の額 sizeBluff が別にあった）
  // フロップ以降：賭けられたとき
  ['callMul', .5, 1.6], ['riverMul', .8, 1.6], ['betDisc', 0, .6], ['raiseEq', .5, .95], ['raiseProb', 0, 1], ['bluffRaise', 0, .2], ['sizeRaise', 0, 1],
  // ドロー（12/18）
  ['drawBet', 0, 1], ['drawRaise', 0, .6], ['riverBluff', 0, .6],
  // 位置（12/18）
  ['ipMul', .5, 2], ['oopCall', .8, 1.5],
  // 持ち点が少ないとき（25BB 未満）：オールインとコールの広さ、相手より多いときの上乗せ、負けたら飛ぶコールの慎重さ（12/18）
  ['pushW', .5, 2.5], ['callW', .5, 2.5], ['coverBonus', 0, 1], ['bustTight', 0, .8],
];
const PERS = 5;
function toPrm(v) {
  const o = {}; GENES.forEach(([n, a, b], i) => o[n] = a + (b - a) * v[i]);
  const prm = { part: o.part, agg: o.agg, bluff: o.bluff, stick: o.stick, size: o.size, g: {} };
  GENES.slice(PERS).forEach(([n]) => prm.g[n] = +o[n].toFixed(4));
  ['part', 'agg', 'bluff', 'stick', 'size'].forEach(k => prm[k] = +prm[k].toFixed(2));
  return prm;
}
module.exports = { GENES, toPrm };
