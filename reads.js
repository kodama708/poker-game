// 相手のクセを数える（12/17）
// その卓の席ごとに数える。誰が座っていたか（名前）は使わない。卓が始まるたびにゼロから
// 数えるもの：参加率（VPIP）・レイズ率（PFR）・3ベット率・Cベット率・ベットされて降りる割合
// 入力はハンドの記録（G.hist と同じ形。poker-data の hands にあるものも同じ）
const READ_KEYS = ['hands', 'vpip', 'pfr', 'threeOpp', 'three', 'cbetOpp', 'cbet', 'faceBet', 'foldBet'];

function readsNew() { return {}; }   // { 席番号: { hands, vpip, ... } }

function readsSeat(R, seat) {
  return R[seat] || (R[seat] = Object.fromEntries(READ_KEYS.map(k => [k, 0])));
}

// 1ハンド分を足す（ハンドが終わってから呼ぶ）
function readsAdd(R, h) {
  if (!h || !h.seats || !h.actions) return R;
  const acts = h.actions;
  const pre = acts.filter(a => a.st === 0 && a.act !== 'sb' && a.act !== 'bb');
  // プリフロップで最後にレイズした人（Cベットの判定に使う）
  let lastRaiser = null; for (const a of pre) if (a.act === 'raise') lastRaiser = a.seat;
  for (const st of h.seats) {
    if (st.sitOut || st.out) continue;
    const s = readsSeat(R, st.seat); s.hands++;
    // プリフロップ
    const mine = pre.filter(a => a.seat === st.seat);
    if (mine.some(a => a.act === 'call' || a.act === 'raise')) s.vpip++;
    if (mine.some(a => a.act === 'raise')) s.pfr++;
    if (mine.length) {   // 3ベット：最初に動いた時点で、前にレイズがちょうど1回
      const before = pre.slice(0, pre.indexOf(mine[0])).filter(a => a.act === 'raise').length;
      if (before === 1) { s.threeOpp++; if (mine[0].act === 'raise') s.three++; }
    }
    // Cベット：プリフロップで最後にレイズした人が、フロップで先にベットされずに動いたとき
    if (lastRaiser === st.seat) {
      const flop = acts.filter(a => a.st === 1), i = flop.findIndex(a => a.seat === st.seat);
      if (i >= 0 && !flop.slice(0, i).some(a => a.act === 'bet' || a.act === 'raise')) {
        s.cbetOpp++; if (flop[i].act === 'bet' || flop[i].act === 'raise') s.cbet++;
      }
    }
    // フロップ以降でベット（レイズ）を受けたとき、降りたか
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i]; if (a.seat !== st.seat || a.st < 1) continue;
      const facing = acts.slice(0, i).some(x => x.st === a.st && (x.act === 'bet' || x.act === 'raise'));
      if (facing && a.act !== 'check') { s.faceBet++; if (a.act === 'fold') s.foldBet++; }
    }
  }
  return R;
}

// 割合にして返す（回数が0なら null）。n は「何回見たか」で、どこまで信じるかの判断に使う
function readsOf(R, seat) {
  const s = readsSeat(R, seat), r = (a, b) => b ? a / b : null;
  return {
    hands: s.hands,
    vpip: r(s.vpip, s.hands), pfr: r(s.pfr, s.hands),
    three: r(s.three, s.threeOpp), threeN: s.threeOpp,
    cbet: r(s.cbet, s.cbetOpp), cbetN: s.cbetOpp,
    foldBet: r(s.foldBet, s.faceBet), foldBetN: s.faceBet,
  };
}

if (typeof module !== 'undefined') module.exports = { readsNew, readsAdd, readsOf };
