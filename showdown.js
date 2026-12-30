// ショーダウンの演出（12/29）：ディーラーの視点に切り替わり、カードが同時にめくれ、勝ち負けが大きく出る
// 見た目だけを受け持つ。勝敗・持ち点・記録は app.js の showdown() / endHand() が先に決め、ここはその結果を見せるだけ
// 卓（#table）の上に #sdFx を重ねる。render() は卓を毎回見比べて直すが、#sdFx には触らず、sdvSync() で変わった所だけ足す
// 流れ：ふつう＝切替→ため（周りが暗くなり、伏せたカードがゆっくり浮く）→めくる→見比べる→決着／オールイン＝手札を開く所から先に入り（open）、残りの場札もこの視点でめくる

// ===== 調整する数字（ミリ秒）=====
// ため（hold）：切り替わりを目で追っている間にめくれてしまい、ドキドキしないので長くした（12/29。本格 0.3→1.0秒、簡単 なし→0.3秒）
const SDV_FULL = [['move', 500], ['hold', 1000], ['flip', 700], ['look', 800], ['end', 1000]];   // 本格：4.0秒
const SDV_LITE = [['move', 320], ['hold', 300], ['flip', 400], ['look', 370], ['end', 550]];      // 簡単：1.9秒
const SDV_LOOK3 = 300;       // 3人以上のとき、見比べる間を延ばす分（簡単では半分）
const SDV_BIG = 0.3;         // 自分の持ち点のこの割合以上を賭けていたら本格。オールインがあれば額によらず本格。自分が降りていれば、いつも簡単
const SDV_AFTER_SKIP = 400;  // 飛ばした直後の2度押しで「次のハンド」まで押さないように待つ

const SDV = { on: false, tok: 0, ps: [], phase: '', full: true, skip: false, done: null, el: null, base: null, eq: null };
// 横に4人以上並ぶときは狭いので、役の名前を2行にする（4人以上のとき、自分は手前の別の段）
const sdvNarrow = () => SDV.ps.length - (SDV.ps.length > 3 && SDV.ps.some(p => p.human) ? 1 : 0) >= 4;
const sdvK = (p) => (p.id - ME + NSEAT) % NSEAT;

// だれとも勝負していない「はみ出した分」を除いた、実際に争っている額
function sdvPot() {
  const t = G.players.map(p => p.total).sort((a, b) => b - a);
  return t.reduce((s, x) => s + Math.min(x, t[1]), 0);
}
function sdvIsFull() {
  const me = G.players[ME]; if (me.folded) return false;
  if (inHand().some(p => p.allIn)) return true;
  const t = G.players.map(p => p.total).sort((a, b) => b - a);
  return Math.min(me.total, t[1]) >= G.hist.hero.start * SDV_BIG;
}
// 役の札の文字。数字（A・K・10 など）だけ、明朝体で大きくする（12/30）
// 札の幅に入らない長い名前は、切りのいい所で2行にする（12/31。「ストレートフラッシュ（5まで）」などが隣と重なっていた）
function sdvSplit(t, i) {
  const n = SDV.ps.length, mi = SDV.ps.findIndex(p => p.human), deep = n > 3, m = deep && mi >= 0 ? n - 1 : n;
  if (t.includes('\n') || (deep && i === mi)) return t;
  const el = SDV.el, u = Math.min(el.clientWidth, el.clientHeight * .62) / 100, w = (m === 2 ? 49 : Math.min(32.6, 98 / m)) * (m < 4 ? .74 : .8) * u - (m > 3 ? 14 : 22);
  if (w / t.length >= 11) return t;
  return t.includes('（') ? t.replace('（', '\n（') : t.includes('の') ? t.replace('の', 'の\n') : t.replace(/(.)フラッシュ$/, '$1\nフラッシュ');
}
const sdvTagSet = (t, txt) => { t.innerHTML = txt.replace(/10|[2-9AKQJ]/g, '<i>$&</i>'); };
// 並び（左から）：2人＝自分が左、3人＝自分が真ん中、4人以上＝相手が奥・自分は手前（いちばん後ろに入れる）
function sdvOrder() {
  const live = G.players.filter(p => !p.folded && p.cards.length), me = live.find(p => p.human);
  const ops = live.filter(p => !p.human).sort((a, b) => sdvK(a) - sdvK(b));
  if (!me) return ops;
  return live.length === 2 ? [me, ops[0]] : live.length === 3 ? [ops[0], me, ops[1]] : [...ops, me];
}

// ---------- 作る ----------
// 始まりの位置は、いま画面に出ている卓・カードの位置をそのまま測って使う
function sdvOpen() {
  const el = SDV.el = $('sdFx'), box = $('table').getBoundingClientRect(), felt = document.querySelector('#table .feltImg').getBoundingClientRect();
  Object.assign(SDV, { on: true, ps: sdvOrder(), full: sdvIsFull(), phase: 'table', skip: false, done: null, eq: null });
  SDV.tok++;
  el.style.setProperty('--flip', (SDV.full ? SDV_FULL : SDV_LITE).find(s => s[0] === 'flip')[1] + 'ms');   // めくる動きの長さを、段階の長さにそろえる
  el.className = 'cut' + (SDV.full ? '' : ' lite') + (sdvNarrow() ? ' narrow' : '') + (SDV.ps.length > 3 ? ' deep' : '');
  const o = { x: box.left - 6, y: box.top - 2 };   // #sdFx は卓の余白（上2・横6・下4）まで広げてある
  const at = (n) => { const r = n && n.getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2 - o.x, y: r.top + r.height / 2 - o.y, w: n.offsetWidth } : null; };
  SDV.base = { felt: { x: felt.left + felt.width / 2 - o.x, y: felt.top + felt.height / 2 - o.y, w: felt.width, h: felt.height },
    board: [...document.querySelectorAll('#board .card')].map(at),
    hands: SDV.ps.map(p => p.human ? [...document.querySelectorAll('#myHand .card')].map(at) : [...document.querySelectorAll(`#seats .seat[data-who="${p.who}"] .mini .card`)].map(at)) };
  el.innerHTML = `${isTilt() ? '<div class="tlBg"></div>' : ''}<div class="sdRoom"><div class="sdPlane"><div class="feltImg"><i class="t"></i><i class="m"></i><i class="b"></i></div><div class="feltEm"></div></div></div>
    <div class="sdGhost">${$('seats').innerHTML}</div><div class="sdDark"></div><div class="sdRay"></div>
    ${SDV.ps.some(p => p.human) ? '<div class="sdMat"></div>' : ''}
    ${SDV.ps.map(p => p.human ? '<div class="sdWho me"><div class="pic">あなた</div><b><i class="pct"></i></b></div>' : `<div class="sdWho" data-who="${p.who}"><div class="pic">${faceOf(p.who)}</div><b>${p.name}<i class="pct"></i></b></div>`).join('')}
    <div class="sdPot"><small>ポット</small>${fmtC(sdvPot())}</div>
    <div class="sdChips">${isTilt() ? pot3(sdvPot()) : chipStack(sdvPot(), true)}</div>
    ${[0, 1, 2, 3, 4].map(() => '<div class="sdSlot"></div>').join('')}<div class="sdHush"></div><div class="sdCards"></div>
    ${SDV.ps.map(() => '<div class="sdTag"></div>').join('')}${SDV.ps.map(() => '<div class="sdSide"></div>').join('')}
    <div class="sdRes"><div></div><p></p></div>`;
  G.board.forEach((c, i) => sdvAddCard(c, 'b', i, false));
  SDV.ps.forEach((p, i) => p.cards.forEach((c, j) => sdvAddCard(c, 'h', i * 2 + j, !p.human)));
  $('game').classList.add('sdv'); $('bSkip').classList.remove('hidden');
  sdvLayout(); void el.offsetWidth; el.classList.remove('cut');
}
function sdvAddCard(c, kind, i, down) {
  const d = document.createElement('div');
  d.className = `sdC ${kind}${down ? ' down' : ''}`; d.dataset.i = i; d.dataset.ck = ck(c);
  d.innerHTML = `<div class="in"><div class="sdF cards big">${cardHTML(c)}</div><div class="sdB">${cardHTML(null, 'back')}</div></div>`;
  SDV.el.querySelector('.sdCards').appendChild(d);
  return d;
}

// ---------- 置く ----------
function sdvLayout() {
  const el = SDV.el, W = el.clientWidth, H = el.clientHeight, u = Math.min(W, H * .62) / 100, cx = W / 2, B = SDV.base;
  const far = SDV.phase !== 'table', end = SDV.phase === 'end', n = SDV.ps.length, mi = SDV.ps.findIndex(p => p.human);
  const q = (s) => el.querySelector(s), all = (s) => [...el.querySelectorAll(s)], Y = (p) => H * p / 100;
  const put = (e, x, y, o) => Object.assign(e.style, { left: x + 'px', top: y + 'px' }, o);
  // 台：真上から見た形を、横に回して奥へ倒す
  const f = B.felt, pl = q('.sdPlane');
  put(pl, f.x - f.w / 2, f.y - f.h / 2, { width: f.w + 'px', height: f.h + 'px',
    transform: far ? `translate3d(${W / 2 - f.x}px,${H * .655 - f.y}px,0) rotateX(50deg) rotateZ(90deg) scale(${H * 1.34 / f.w},${W * 1.5 / f.h})` : isTilt() ? 'translate3d(0px,0px,0) rotateX(42deg) rotateZ(0deg) scale(1.25,1.7)' : 'translate3d(0px,0px,0) rotateX(0deg) rotateZ(0deg) scale(1,1)' });
  const cw = 21 * u, ch = cw * 1.4;
  // 人ごとの場所。奥の列（row）の人数で、列の間隔とカードの大きさが決まる
  const deep = n > 3, m = deep && mi >= 0 ? n - 1 : n, gap = m === 2 ? 49 : Math.min(32.6, 98 / m), hz = m === 2 ? .98 : gap / 32.6 * .7;
  const spots = SDV.ps.map((p, i) => {
    if (deep && i === mi) return { x: cx, y: Y(53.5), z: .62, wx: cx - 28 * u, wy: Y(53.5), wz: 15 * u, tx: cx + 28 * u, ty: Y(53.5), tw: 26, sy: Y(53.5) + 6 * u };
    const x = cx + (i - (m - 1) / 2) * gap * u, y = Y(deep ? 34.5 : 41), ty = y + ch * hz * .61;
    return { x, y, z: hz, wx: x, wy: Y(deep ? 17 : m === 2 ? 20 : 21), wz: Math.min((m === 2 ? 25 : 21) * u, gap * .78 * u, H * (deep ? .14 : .17)), tx: x, ty, tw: gap * (m < 4 ? .74 : .8), sy: ty + 6.6 * u };
  });
  all('.sdWho').forEach((e, i) => { const s = spots[i]; put(e, s.wx, s.wy, { width: s.wz + 'px', height: s.wz + 'px', fontSize: Math.max(11, s.wz * .2) + 'px' }); });
  all('.sdTag').forEach((e, i) => { const s = spots[i], len = Math.max(4, ...e.textContent.split('\n').map(t => t.length));
    put(e, s.tx, s.ty + (e.textContent.includes('\n') ? 2.9 * u : 0), { fontSize: Math.max(10, Math.min(m === 2 ? 4.7 * u : 3.7 * u, s.tw * u / len * (m === 3 ? .92 : 1))) + 'px', padding: m === 2 && !deep ? '' : m > 3 ? '3px 7px' : '4px 11px' }); });
  all('.sdSide').forEach((e, i) => put(e, spots[i].tx, spots[i].sy));
  if (mi >= 0) { const s = spots[mi]; put(q('.sdMat'), s.x, s.y, { width: 47 * s.z / .98 * u + 'px', height: ch * s.z * 1.15 + 'px' }); }
  // カード：いちばん大きいときの大きさで作って縮める（拡大するとぼやけるため）
  all('.sdC').forEach((e) => {
    const i = +e.dataset.i; let x, y, z, rx = 0, rz = 0;
    if (e.classList.contains('b')) {
      const b = B.board[i];
      if (far || !b) { x = cx + (i - 2) * 19.4 * u; y = Y(70.5); z = .9; rx = 16; } else { x = b.x; y = b.y; z = b.w / cw; }
    } else {
      const s = spots[i >> 1], j = i & 1, b = B.hands[i >> 1][j];
      if (far || !b) { x = s.x + (j - .5) * 22.2 * s.z * u; y = s.y; z = s.z; rx = 20; if ((SDV.phase === 'hold' && e.classList.contains('down')) || SDV.phase === 'flip') { y -= 2.5 * u; z *= 1.07; } }
      else { x = b.x; y = b.y; z = b.w / cw; rz = SDV.ps[i >> 1].human ? (j ? 5 : -6) : (j ? 6 : -6); }
    }
    if (end && e.classList.contains('hit')) { y -= 2.6 * u; z *= 1.05; rx = 0; }
    Object.assign(e.style, { width: cw + 'px', height: ch + 'px', transform: `translate(${x - cw / 2}px,${y - ch / 2}px) perspective(700px) rotateX(${rx}deg) rotate(${rz}deg) scale(${z})` });
    e.style.setProperty('--n', cw * .4 + 'px');
  });
  all('.sdSlot').forEach((e, i) => put(e, cx + (i - 2) * 19.4 * u, Y(70.5), { width: cw * .9 + 'px', height: ch * .9 + 'px' }));
  // チップ：真ん中から、勝った人の顔の横へ（引き分けなら分かれて流れる）
  const tops = SDV.ps.map((p, i) => i).filter(i => SDV.ps[i].sdr && SDV.ps[i].sdr !== 'lose');
  const mid = deep ? [cx - 43 * u, Y(56)] : [cx, spots[0].ty + (m === 2 ? 7.5 : 12) * u];
  all('.sdChips').forEach((e, k) => {
    const i = tops[k], s = spots[i], go = end && s;
    const side = !s ? 0 : deep && i === mi ? -1 : i < m - 1 ? 1 : -1, to = go ? [s.wx + side * (s.wz * .5 + (deep && i === mi ? 9 : 5.5) * u), s.wy + 3.5 * u] : mid;
    e.style.transform = `translate(${to[0]}px,${to[1]}px) scale(${go || deep ? .6 : 1})`;
  });
  put(q('.sdPot'), cx, Y(5), { fontSize: Math.max(20, 6 * u) + 'px' });
  q('.sdRay').style.top = Y(88) + 'px'; q('.sdRes').style.top = Y(89) + 'px';
  const big = q('.sdRes div'), len = big.textContent.length;
  big.style.fontSize = Math.min(Math.max(32, 12.2 * u), W * .94 / Math.max(6, len) * 1.25) + 'px';
}

// ---------- 進める ----------
function sdvPhase(p) {
  SDV.phase = p; const c = SDV.el.classList;
  c.toggle('far', p !== 'table'); c.toggle('hold', p === 'hold'); c.toggle('flip', p === 'flip'); c.toggle('named', p === 'look' || p === 'end'); c.toggle('done', p === 'end');
  const down = p === 'move' || p === 'hold';   // 本格では、自分のカードも一度伏せて、全員同時にめくる
  SDV.el.querySelectorAll('.sdC.h').forEach(e => { if (!SDV.ps[e.dataset.i >> 1].human || SDV.full) e.classList.toggle('down', down); });
  sdvLayout();
}
const sdvWait = (ms) => new Promise(r => setTimeout(r, ms));
async function sdvRun(steps, then) {
  const my = ++SDV.tok, t = G.token;
  for (const [p, ms] of steps) {
    sdvPhase(p); if (p === 'end') sdvCelebrate();
    await sdvWait(ms); if (my !== SDV.tok || t !== G.token) return;
  }
  then();
}
function sdvCut(p) { SDV.tok++; const c = SDV.el.classList; c.add('cut'); c.remove('play'); sdvPhase(p); void SDV.el.offsetWidth; c.remove('cut'); }

// オールイン：手札が開く瞬間に視点を切り替える。残りの場札は、app.js の進みに合わせて sdvSync() がめくる
// 返り値＝次のカードへ進むまでの時間（めくり終わってから、勝率を見る間を1秒ほど取る）
function sdvAllIn() {
  sdvOpen();
  if (REDUCED) { sdvCut('open'); return 1400; }
  const st = (SDV.full ? SDV_FULL : SDV_LITE).filter(s => s[0] !== 'look' && s[0] !== 'end');
  SDV.el.classList.add('play');
  sdvRun(st, () => { sdvPhase('open'); sdvSync(); });
  return st.reduce((s, x) => s + x[1], 0) + 1000;
}
// render() のたびに呼ばれる：新しい場札をめくり、勝率を書き換える
function sdvSync() {
  if (!SDV.on) return;
  const el = SDV.el, have = el.querySelectorAll('.sdC.b').length;
  for (let i = have; i < G.board.length; i++) {
    const still = REDUCED || SDV.skip, d = sdvAddCard(G.board[i], 'b', i, !still), slow = G.runSlow >= 2;
    el.classList.add('cut'); sdvLayout(); void el.offsetWidth; el.classList.remove('cut');
    if (still) continue;
    const a = d.querySelector('.in'); a.style.transition = slow ? 'transform .57s cubic-bezier(.4,0,.2,1) .4s' : `transform .3s ease-in-out ${(i - have) * 80}ms`;
    if (slow) d.classList.add('lift');
    d.classList.remove('down');
  }
  if (SDV.phase !== 'open') return;
  const eq = !G.handOver && G.equity;
  el.classList.toggle('eq', !!eq);
  if (!eq) return;
  // 役はカードの下の札、勝率は名札に出す（12/30）。どちらも、勝率が新しくなったとき＝場札をめくり終わったときだけ変える（先に変えると、伏せたカードの中身が分かってしまう）
  if (eq === SDV.eq) return;
  const first = !SDV.eq; SDV.eq = eq;
  const top = Math.max(...eq.map(e => e.eq)), who = el.querySelectorAll('.sdWho'), two = sdvNarrow();
  el.querySelectorAll('.sdTag').forEach((t, i) => {
    const p = SDV.ps[i], e = eq.find(x => x.id === p.id); if (!e) return;
    const lead = e.eq === top, was = t.classList.contains('lead'), w = handWord(p.cards.concat(G.board)), txt = sdvSplit(w[0] + (two && !p.human && w[0] ? '\n' : '') + w[1], i), old = t.textContent;
    sdvTagSet(t, txt); t.classList.toggle('lead', lead); who[i].classList.toggle('lead', lead);
    who[i].querySelector('.pct').innerHTML = Math.round(e.eq * 100) + '<small>%</small>';
    // 役が変わった人と、逆転して先頭になった人の札を光らせる
    if (!first && (txt !== old || (lead && !was))) { t.classList.remove('swap'); void t.offsetWidth; t.classList.add('swap'); }
  });
  sdvLayout();
}

// 決着：勝敗が決まったあとに呼ぶ。then＝見せ終わったあと（「次のハンド」を出す・終了画面へ）
function sdvFinish(then) {
  sdvFill();
  const t = G.token, finish = () => { if (t !== G.token) return; SDV.done = null; SDV.skip = false; $('bSkip').classList.add('hidden'); then(); };
  SDV.done = finish;
  const last = (ms) => { SDV.done = null; $('bSkip').classList.add('hidden'); sdvCut('end'); sdvStack(1); later(finish, ms); };
  if (REDUCED) return last(0);
  if (SDV.skip) { SDV.skip = false; return last(SDV_AFTER_SKIP); }
  const extra = SDV.ps.length > 2 ? (SDV.full ? SDV_LOOK3 : SDV_LOOK3 / 2) : 0;
  let st = (SDV.full ? SDV_FULL : SDV_LITE).map(([p, ms]) => [p, p === 'look' ? ms + extra : ms]);
  if (SDV.phase !== 'table') st = st.filter(s => s[0] === 'look' || s[0] === 'end');
  SDV.el.classList.add('play');
  sdvRun(st, finish);
}
// 役の名前・勝った5枚・自分の結果を書き込む（見えるのは、その段階になってから）
function sdvFill() {
  const el = SDV.el, q = (s) => el.querySelector(s), top = SDV.ps.filter(p => p.sdr !== 'lose'), me = G.players[ME], inIt = !me.folded;
  // 光らせるのは、勝った人の役を作っているカードだけ（hit）。残りの、比べるときに使うカードは少し落ち着かせる（kick）
  const info = new Map(SDV.ps.map(p => [p, handDetail(p)])), hit = new Set(), used = new Set();
  // 役の名前まで同じなら、差がついた数字も出す（例：9のワンペア＋A と 9のワンペア＋K）
  const w0 = info.get(top[0]), same = (d) => d.a + d.b === w0.a + w0.b;
  SDV.ps.filter(p => p.sdr === 'lose' && same(info.get(p))).sort((a, b) => a.res.v - b.res.v).forEach(p => {
    const d = info.get(p), i = d.order.findIndex((r, j) => r !== w0.order[j]); if (i < 0) return;
    d.plus = '＋' + rankName(d.order[i]); top.forEach(t => { const x = info.get(t); x.plus = '＋' + rankName(x.order[i]); x.key = x.order[i]; });
  });
  top.forEach(p => { const d = info.get(p); d.five.forEach(c => used.add(ck(c))); d.core.concat(d.five.filter(c => c.r === d.key)).forEach(c => hit.add(ck(c))); });
  const mi = SDV.ps.indexOf(me), narrow = sdvNarrow();
  const label = (p, i) => { const d = info.get(p); return sdvSplit(d.a + (narrow && i !== mi && d.a ? '\n' : '') + d.b + (d.plus || ''), i); };
  el.classList.remove('eq');
  el.querySelectorAll('.sdC').forEach(e => { const own = e.classList.contains('h') ? SDV.ps[e.dataset.i >> 1].sdr !== 'lose' : true, h = own && hit.has(+e.dataset.ck); const k = own && !h && used.has(+e.dataset.ck); e.classList.toggle('hit', h); e.classList.toggle('kick', k); e.classList.toggle('miss', !h && !k); });
  el.querySelectorAll('.sdWho,.sdTag').forEach((e, i) => { const p = SDV.ps[i % SDV.ps.length], w = p.sdr !== 'lose'; e.classList.remove('lead', 'swap'); e.classList.toggle('win', w); e.classList.toggle('lose', !w); if (e.classList.contains('sdTag')) sdvTagSet(e, label(p, i % SDV.ps.length)); });
  el.querySelectorAll('.sdSide').forEach((e, i) => { const p = SDV.ps[i]; e.textContent = p.sdr === 'lose' && p.win > 0 ? '別ポット ＋' + fmtC(p.win) : ''; });
  // 引き分けは、勝った人数だけチップの山を用意する
  const chips = q('.sdChips'); const pile = (c) => isTilt() ? pot3(c) : chipStack(c, true); chips.innerHTML = pile(top[0].win || sdvPot());
  top.slice(1).forEach(p => { const d = document.createElement('div'); d.className = 'sdChips'; d.innerHTML = pile(p.win); chips.after(d); });
  // 大きな文字は自分の結果だけ。額は「持ち点が実際に増減した額」（ポットの額ではない）
  const net = me.stack - G.hist.hero.start, sg = (v) => (v > 0 ? '＋' : v < 0 ? '−' : '±') + fmtC(Math.abs(v));
  let cls, txt;
  if (!inIt) { cls = 'isOut'; txt = top.length > 1 ? '引き分け' : `${top[0].name}の勝ち`; }
  else if (me.sdr === 'tie') { cls = 'isTie'; txt = `引き分け ${sg(net)}`; }
  else if (me.sdr === 'win') { cls = 'isWin'; txt = `勝ち ${sg(net)}`; }
  else if (net > 0) { cls = 'isTie'; txt = `別ポット ${sg(net)}`; }   // 一番強い人には負けたが、別のポットを取って増えた
  else { cls = 'isLose'; txt = `負け ${sg(net)}`; }
  el.classList.add(cls); q('.sdRes div').textContent = txt;
  q('.sdRes p').innerHTML = (!inIt && net ? `あなた ${sg(net)}　` : '') + '持ち点 <b></b>';
  sdvStack(inIt ? 0 : 1);
}
function sdvStack(k) { const a = G.hist.hero.start, b = G.players[ME].stack, e = SDV.el.querySelector('.sdRes p b'); if (e) e.textContent = fmtC(a + (b - a) * k); }
function sdvCelebrate() {
  const my = SDV.tok, t0 = performance.now() + (SDV.full ? 200 : 60), dur = SDV.full ? 550 : 300;
  if (!G.players[ME].folded) {
    const step = (t) => { if (my !== SDV.tok || !SDV.on) return; const k = Math.min(1, Math.max(0, (t - t0) / dur)); sdvStack(1 - Math.pow(1 - k, 3)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  if (!SDV.full || !SDV.el.classList.contains('isWin')) return;
  const W = SDV.el.clientWidth, H = SDV.el.clientHeight;
  for (let i = 0; i < 26; i++) {
    const e = document.createElement('i'); e.className = 'sdSp'; e.style.cssText = `left:${W / 2}px;top:${H * .88}px`; SDV.el.appendChild(e);
    const a = Math.PI * (1.05 + Math.random() * .9), r = W * (.25 + Math.random() * .4);
    if (!e.animate) { e.remove(); continue; }
    e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * r * 1.1}px,${Math.sin(a) * r * .8 + 30}px)`, opacity: 0 }],
      { duration: 700 + Math.random() * 400, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'forwards' }).onfinish = () => e.remove();
  }
}

// スキップ：決着を見せている途中なら、すぐ結果へ。オールインの途中なら、残りの場札も一気に開いて結果へ
function sdvSkip() {
  if (!SDV.on || SDV.skip) return;
  $('bSkip').classList.add('hidden');
  if (SDV.done) { const f = SDV.done; SDV.done = null; sdvCut('end'); sdvStack(1); later(f, SDV_AFTER_SKIP); return; }
  SDV.skip = true; sdvCut('open'); flushLater();
}
// 続きから開いたとき：動きなしで、その時点の形だけを出す
function sdvStill() {
  sdvOpen(); $('bSkip').classList.add('hidden');
  if (G.handOver) { sdvFill(); sdvCut('end'); sdvStack(1); }
  else { sdvCut('open'); sdvSync(); $('bSkip').classList.remove('hidden'); }
}
function sdvClose() {
  if (!SDV.on) return;
  SDV.on = false; SDV.skip = false; SDV.done = null; SDV.tok++;
  $('sdFx').innerHTML = ''; $('sdFx').className = ''; $('game').classList.remove('sdv'); $('bSkip').classList.add('hidden');
}
$('bSkip').onclick = sdvSkip;
$('sdFx').addEventListener('click', (e) => { const f = e.target.closest('[data-who]'); if (f && f.classList.contains('sdWho') && G.handOver) showProfile(f.dataset.who); });
window.addEventListener('resize', () => { if (!SDV.on) return; const c = SDV.el.classList; c.add('cut'); sdvLayout(); void SDV.el.offsetWidth; c.remove('cut'); });
