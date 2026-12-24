// =========================================================
// ミニゲーム：5カードドロー（12/17）
// 常連5人と6人卓。リミット：アンティ 5、交換前の賭け 20、交換後 40、1回の賭けはベット＋レイズ3回まで。交換は1回（0〜5枚）
// コインでチップを買って座り（500／1,000／2,000）、立つときに残ったチップをコインに戻す。場代なし
// 記録：座るとき net −買った額、立つとき net ＋残ったチップ（kind:'mini', game:'draw'）。座っている間のチップはこの iPhone に保存
// オールインを作らないため、あなたは 1ハンドの最大の負け（245）以上のチップがないと次のハンドに入れない。CPU は 300 を切ったら 1,000 に戻す
// app.js の後に読む（cardHTML・faceOf・ROSTER・eval7・newDeck・getCoins・setCoins・pushMini・lsGet・lsSet を使う）
// =========================================================
const DR_ANTE = 5, DR_BET = [20, 40], DR_CAP = 4, DR_MIN = DR_ANTE + DR_BET[0] * DR_CAP + DR_BET[1] * DR_CAP, DR_BUYINS = [500, 1000, 2000];
const LS_DRAW = 'pokerDrawSeat';
let DR = null, drTok = 0;
const drWait = (fn, ms) => { const t = drTok; setTimeout(() => { if (t === drTok) fn(); }, ms * (typeof DR_SPEED === 'number' ? DR_SPEED : 1)); };   // DR_SPEED は確かめる道具用
const drRank = (r) => (r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : String(r));

// ---------- 手の強さ ----------
function drEval(cards) { return eval7(cards); }   // { v, cat }（cat は HAND_NAMES の番号）
// 交換の前：今の手と、交換で伸びる見込みから 0〜1 の強さ
function drPreStrength(h) {
  const e = drEval(h), cnt = {}; h.forEach(c => cnt[c.r] = (cnt[c.r] || 0) + 1);
  if (e.cat >= 4) return 0.92 + e.cat * 0.008;
  if (e.cat === 3) return 0.86;
  if (e.cat === 2) return 0.76;
  if (e.cat === 1) { const p = +Object.keys(cnt).find(r => cnt[r] === 2); return 0.3 + (p - 2) / 12 * 0.38; }   // 2のペア 0.30 〜 Aのペア 0.68
  const d = drDrawInfo(h);
  if (d.flush4) return 0.44; if (d.oesd) return 0.38; if (d.gut) return 0.2;
  const hi = Math.max(...h.map(c => c.r)); return hi >= 14 ? 0.18 : hi >= 13 ? 0.14 : 0.08;
}
function drDrawInfo(h) {   // 4枚フラッシュ・両面のストレート・片側のストレートの見込み
  const bySuit = [[], [], [], []]; h.forEach((c, i) => bySuit[c.s].push(i));
  const f = bySuit.find(a => a.length === 4);
  const rs = [...new Set(h.map(c => c.r))]; if (rs.includes(14)) rs.push(1);
  let oesd = null, gut = null;
  for (let lo = 1; lo <= 10; lo++) {
    const need = [0, 1, 2, 3, 4].map(k => lo + k), have = need.filter(r => rs.includes(r));
    if (have.length === 4) {
      const miss = need.find(r => !rs.includes(r));
      const keep = h.map((c, i) => i).filter(i => need.includes(h[i].r) || (h[i].r === 14 && need.includes(1)));
      const uniq = []; const seen = new Set(); for (const i of keep) { const r = h[i].r === 14 && need.includes(1) ? 1 : h[i].r; if (!seen.has(r)) { seen.add(r); uniq.push(i); } }
      if ((miss === lo || miss === lo + 4) && lo + 4 <= 14 && lo > 1) oesd = oesd || uniq; else gut = gut || uniq;
    }
  }
  return { flush4: f || null, oesd, gut };
}
// 交換の後：役で 0〜1
function drPostStrength(h) {
  const e = drEval(h), cnt = {}; h.forEach(c => cnt[c.r] = (cnt[c.r] || 0) + 1);
  if (e.cat >= 7) return 0.99; if (e.cat === 6) return 0.96; if (e.cat === 5) return 0.92; if (e.cat === 4) return 0.88; if (e.cat === 3) return 0.8;
  if (e.cat === 2) { const top = Math.max(...Object.keys(cnt).filter(r => cnt[r] === 2).map(Number)); return 0.6 + (top - 3) / 11 * 0.12; }
  if (e.cat === 1) { const p = +Object.keys(cnt).find(r => cnt[r] === 2); return 0.22 + (p - 2) / 12 * 0.26; }
  const hi = Math.max(...h.map(c => c.r)); return 0.04 + (hi - 7) / 7 * 0.1;
}

// ---------- CPU の判断（性格の数字 prm：part 参加の広さ・agg 強気さ・bluff ブラフ・stick 粘り強さ）----------
function drCpuBet(p) {
  const P = p.prm, rd = DR.round, toCall = DR.cur - p.bet, bets = DR.nBets;
  const opp = DR.players.filter(q => !q.folded && q !== p).length;
  let s, tPlay, tRaise;
  if (rd === 0) {
    s = drPreStrength(p.cards);
    tPlay = 0.44 - (P.part - 50) / 220 + 0.06 * Math.max(0, bets - 1) - (P.stick - 50) / 500;
    tRaise = 0.72 - (P.agg - 50) / 260 + 0.05 * Math.max(0, bets - 1);
  } else {
    s = drPostStrength(p.cards);
    const pat = DR.players.some(q => q !== p && !q.folded && q.drew === 0) ? 0.12 : 0;   // 交換しなかった相手は強いとみる
    tPlay = 0.4 + 0.08 * Math.max(0, bets - 1) + 0.03 * (opp - 1) + pat - (P.stick - 50) / 300;
    tRaise = 0.66 - (P.agg - 50) / 300 + 0.08 * Math.max(0, bets - 1) + pat;
  }
  s += (Math.random() - 0.5) * 0.06;   // 少し揺らす
  const canRaise = bets < DR_CAP;
  if (toCall <= 0) {   // チェックかベット
    if (canRaise && s >= (rd === 0 ? 0.52 - (P.agg - 50) / 250 : tRaise - 0.08)) return 'raise';   // 先に賭ける：交換前は J 以上のペアくらいから
    if (canRaise && s < 0.2 && Math.random() < P.bluff / (rd === 0 ? 900 : 350) * (rd === 1 && p.drew === 0 ? 2 : 1)) return 'raise';
    return 'call';
  }
  if (canRaise && s >= tRaise) return 'raise';
  if (canRaise && s < 0.2 && Math.random() < P.bluff / 1500) return 'raise';
  if (s >= tPlay) return 'call';
  return 'fold';
}
function drCpuDiscard(p) {   // 捨てるカードの番号の配列
  const h = p.cards, e = drEval(h), cnt = {}; h.forEach(c => cnt[c.r] = (cnt[c.r] || 0) + 1);
  const all = [0, 1, 2, 3, 4], keepIf = (f) => all.filter(i => !f(h[i], i));
  if (e.cat >= 4) return [];
  if (e.cat === 7 || e.cat === 3) return keepIf(c => cnt[c.r] >= 3);
  if (e.cat === 2) return keepIf(c => cnt[c.r] === 2);
  if (e.cat === 1) return keepIf(c => cnt[c.r] === 2);
  const d = drDrawInfo(h);
  if (Math.random() < p.prm.bluff / 600) return [];   // ハッタリで交換しない
  if (d.flush4) return all.filter(i => !d.flush4.includes(i));
  if (d.oesd) return all.filter(i => !d.oesd.includes(i));
  const order = all.slice().sort((a, b) => h[b].r - h[a].r);
  if (h[order[0]].r >= 13) return order.slice(1);   // A か K を1枚残して4枚
  return all;
}

// ---------- 卓 ----------
function drSave() { if (DR) lsSet(LS_DRAW, JSON.stringify({ chips: DR.players[0].chips, buyin: DR.buyin, cpus: DR.players.slice(1).map(p => ({ id: p.id, chips: p.chips })), dealer: DR.dealer, handNo: DR.handNo })); else lsSet(LS_DRAW, ''); }
function drSaved() { try { return JSON.parse(lsGet(LS_DRAW) || 'null'); } catch (e) { return null; } }
function drSit(buyin) {
  const saved = drSaved();
  if (!saved) {
    if (getCoins() < buyin) return;
    pushMini({ v: 1, kind: 'mini', game: 'draw', step: 'buyin', id: Date.now().toString(36) + 'db', t: new Date().toISOString(), net: -buyin });
    setCoins(getCoins() - buyin);
  }
  const pool = ROSTER.filter(r => r.type !== '仙人').sort(() => Math.random() - 0.5);
  const cpus = saved ? saved.cpus.map(c => ({ r: ROSTER.find(x => x.id === c.id), chips: c.chips })) : pool.slice(0, 5).map(r => ({ r, chips: 1000 }));
  DR = { pot: 0, buyin: saved ? saved.buyin : buyin, dealer: saved ? saved.dealer : Math.floor(Math.random() * 6), handNo: saved ? saved.handNo : 0,
    players: [{ id: 'me', name: 'あなた', human: true, chips: saved ? saved.chips : buyin }]
      .concat(cpus.map(c => ({ id: c.r.id, name: c.r.name, prm: c.r.prm, chips: c.chips }))) };
  drSave();
  $('mini').classList.add('hidden'); $('draw').classList.remove('hidden');
  drBetween('');
}
function drStand() {
  if (!DR || DR.phase !== 'between') return;
  const chips = DR.players[0].chips;
  pushMini({ v: 1, kind: 'mini', game: 'draw', step: 'cashout', id: Date.now().toString(36) + 'dc', t: new Date().toISOString(), net: chips, hands: DR.handNo });
  setCoins(getCoins() + chips);
  DR = null; drTok++; drSave();
  $('draw').classList.add('hidden'); $('mini').classList.remove('hidden'); renderDrawLobby();
  toast(`🪙 チップ ${chips.toLocaleString()} をコインに戻しました`);
}
function drBetween(msg) {
  DR.phase = 'between';
  for (const p of DR.players.slice(1)) if (p.chips < 300) { DR.refill = (DR.refill || 0) + 1000 - p.chips; p.chips = 1000; }   // CPU は減ったら戻す
  drSave(); drRender(msg);
}
function drNewHand() {
  const me = DR.players[0];
  if (me.chips < DR_MIN) { drRender(`チップが ${DR_MIN} 未満なので、次のハンドに入れません。立ってコインに戻してください`); return; }
  drTok++; DR.handNo++;
  DR.dealer = (DR.dealer + 1) % 6; DR.deck = newDeck(); DR.muck = []; DR.pot = 0; DR.round = 0; DR.winners = null;
  for (const p of DR.players) { p.cards = DR.deck.splice(0, 5); p.folded = false; p.bet = 0; p.drew = null; p.last = ''; p.won = 0; p.chips -= DR_ANTE; DR.pot += DR_ANTE; p.disc = []; }
  drSave();   // アンティを払った状態で保存
  drStartRound();
}
function drStartRound() {
  for (const p of DR.players) { p.bet = 0; p.acted = false; if (!p.folded) p.last = DR.round === 1 && p.drew !== null ? (p.drew ? `${p.drew}枚交換` : '交換なし') : p.last; }
  DR.cur = 0; DR.nBets = 0; DR.phase = 'bet'; DR.turn = (DR.dealer + 1) % 6;
  drNext();
}
function drAlive() { return DR.players.filter(p => !p.folded); }
function drNext() {
  if (drAlive().length === 1) return drShowdown();
  // 全員が動いて、賭け額がそろったら終わり
  if (drAlive().every(p => p.acted && p.bet === DR.cur)) {
    for (const p of DR.players) { DR.pot += p.bet; p.bet = 0; }
    if (DR.round === 0) return drStartDraw();
    return drShowdown();
  }
  while (DR.players[DR.turn].folded) DR.turn = (DR.turn + 1) % 6;
  const p = DR.players[DR.turn];
  if (p.human) { drRender(); return; }
  drRender();
  drWait(() => { drAct(p, drCpuBet(p)); }, 450);
}
function drAct(p, kind) {
  const size = DR_BET[DR.round], toCall = DR.cur - p.bet;
  if (kind === 'fold' && toCall <= 0) kind = 'call';
  if (kind === 'raise' && DR.nBets >= DR_CAP) kind = 'call';
  if (kind === 'fold') { p.folded = true; p.last = 'フォールド'; DR.muck.push(...p.cards); }
  else if (kind === 'call') { p.chips -= toCall; p.bet += toCall; p.last = toCall > 0 ? `コール ${toCall}` : 'チェック'; }
  else { const to = DR.cur + size, add = to - p.bet; p.chips -= add; p.bet = to; DR.cur = to; DR.nBets++; p.last = (DR.nBets === 1 ? 'ベット ' : 'レイズ ') + to;
    for (const q of DR.players) if (q !== p && !q.folded) q.acted = false; }
  p.acted = true;
  if (p.human) drSave();   // 途中で閉じても、出したチップは戻らない（開き直すとそのハンドは降りた扱い）
  DR.turn = (DR.turn + 1) % 6;
  drNext();
}
function drStartDraw() {
  DR.phase = 'draw'; DR.turn = (DR.dealer + 1) % 6; DR.drawn = 0;
  drDrawNext();
}
function drTake(n) { const out = []; for (let i = 0; i < n; i++) { if (!DR.deck.length) { DR.deck = DR.muck.sort(() => Math.random() - 0.5); DR.muck = []; } out.push(DR.deck.shift()); } return out; }
function drDrawNext() {
  if (DR.drawn >= 6) { DR.round = 1; return drStartRound(); }
  const p = DR.players[DR.turn];
  if (p.folded) { DR.turn = (DR.turn + 1) % 6; DR.drawn++; return drDrawNext(); }
  if (p.human) { p.disc = []; drRender(); return; }
  drRender();
  drWait(() => { drDoDraw(p, drCpuDiscard(p)); }, 400);
}
function drDoDraw(p, idx) {
  const out = idx.map(i => p.cards[i]); DR.muck.push(...out);
  const neu = drTake(idx.length); let k = 0;
  p.cards = p.cards.map((c, i) => idx.includes(i) ? neu[k++] : c);
  p.drew = idx.length; p.last = idx.length ? `${idx.length}枚交換` : '交換なし';
  DR.turn = (DR.turn + 1) % 6; DR.drawn++;
  drDrawNext();
}
function drShowdown() {
  const alive = drAlive(); let winners;
  if (alive.length === 1) winners = alive;
  else { const vs = alive.map(p => drEval(p.cards).v), best = Math.max(...vs); winners = alive.filter((p, i) => vs[i] === best); }
  for (const p of DR.players) { DR.pot += p.bet; p.bet = 0; }
  const share = Math.floor(DR.pot / winners.length); let rest = DR.pot - share * winners.length;
  for (const w of winners) { w.chips += share + (rest > 0 ? 1 : 0); w.won = share + (rest-- > 0 ? 1 : 0); }
  DR.winners = winners; DR.showdown = alive.length > 1;
  const me = DR.players[0];
  const names = winners.map(w => w.human ? 'あなた' : w.name).join('・');
  const hand = DR.showdown ? `（${HAND_NAMES[drEval(winners[0].cards).cat]}）` : '';
  const msg = `${names}${hand} が ${DR.pot.toLocaleString()} を獲得${winners.includes(me) ? '' : ''}`;
  drBetween(msg);
}

// ---------- 画面 ----------
function drRender(msg) {
  if (!DR) return;
  const me = DR.players[0], toCall = DR.phase === 'bet' ? DR.cur - me.bet : 0, myTurn = DR.players[DR.turn] === me;
  $('drChips').innerHTML = `チップ <b>${me.chips.toLocaleString()}</b>`;
  const showAll = DR.phase === 'between' && DR.showdown;
  $('drOpps').innerHTML = DR.players.slice(1).map((p, k) => {
    const i = k + 1, act = DR.phase !== 'between' && DR.turn === i && !p.folded, win = DR.phase === 'between' && DR.winners && DR.winners.includes(p);
    const cards = !p.cards ? '' : (showAll && !p.folded ? p.cards.map(c => cardHTML(c)).join('') : p.folded ? '' : '<div class="card back"></div>'.repeat(5));
    return `<div class="drOpp ${p.folded ? 'fold' : ''} ${act ? 'act' : ''} ${win ? 'win' : ''}">
      <div class="drFace">${faceOf(p.id)}</div><div class="drName">${DR.dealer === i ? '<i>D</i>' : ''}${p.name}</div>
      <div class="drStk">${p.chips.toLocaleString()}</div><div class="drLast">${win ? '勝ち ＋' + p.won : p.last || '&nbsp;'}${p.bet ? `<b>${p.bet}</b>` : ''}</div>
      <div class="drCards">${cards}</div></div>`;
  }).join('');
  const phaseTxt = DR.phase === 'between' ? (DR.handNo ? `ハンド ${DR.handNo} 終了` : '準備OK') : DR.phase === 'draw' ? '交換' : DR.round === 0 ? '1回目の賭け（20）' : '2回目の賭け（40）';
  $('drPot').innerHTML = `<small>${phaseTxt}</small><b>ポット ${(DR.pot + DR.players.reduce((a, p) => a + (p.bet || 0), 0)).toLocaleString()}</b>`;
  const drawing = DR.phase === 'draw' && myTurn;
  $('drMine').innerHTML = (me.cards || [null, null, null, null, null]).map((c, i) => {
    if (!c) return `<div class="vpSlot">${cardHTML(null, 'back')}</div>`;
    const d = drawing && me.disc.includes(i);
    return `<div class="vpSlot ${d ? 'disc' : ''} ${me.folded ? 'fold' : ''}" data-dri="${i}">${cardHTML(c)}<small>${d ? '捨てる' : ''}</small></div>`;
  }).join('');
  const meWin = DR.phase === 'between' && DR.winners && DR.winners.includes(me);
  $('drMe').innerHTML = `${DR.dealer === 0 ? '<i>D</i>' : ''}あなた　${me.cards && !me.folded ? HAND_NAMES[drEval(me.cards).cat] : ''}　<span>${meWin ? '勝ち ＋' + me.won : me.last || ''}${me.bet ? `（場に ${me.bet}）` : ''}</span>`;
  // ボタン
  let html = '';
  if (DR.phase === 'between') html = `<button id="drStand" class="act fold">立つ</button><button id="drDeal" class="act call">${DR.handNo ? '次のハンド' : '配る'}</button>`;
  else if (DR.phase === 'bet' && myTurn) {
    const size = DR_BET[DR.round], can = DR.nBets < DR_CAP;
    html = `<button class="act fold" data-dra="fold">フォールド</button><button class="act call" data-dra="call">${toCall > 0 ? 'コール ' + toCall : 'チェック'}</button>` +
      `<button class="act raise" data-dra="raise" ${can ? '' : 'disabled'}>${DR.nBets === 0 ? 'ベット ' : 'レイズ '}${DR.cur + size}</button>`;
  } else if (drawing) html = `<button id="drDraw" class="act raise">${me.disc.length ? me.disc.length + '枚交換する' : '交換しない'}</button>`;
  else html = `<p class="drWait">${me.folded ? '降りました。ハンドの終わりを待っています' : '相手の番です'}</p>`;
  $('drBtns').innerHTML = html;
  if (msg !== undefined) $('drMsg').innerHTML = msg;
  else $('drMsg').innerHTML = drawing ? '捨てるカードをタップ' : DR.phase === 'bet' && myTurn ? 'あなたの番です' : '';
  if ($('drStand')) $('drStand').onclick = drStand;
  if ($('drDeal')) $('drDeal').onclick = drNewHand;
  if ($('drDraw')) $('drDraw').onclick = () => drDoDraw(me, me.disc.slice().sort());
  document.querySelectorAll('[data-dra]').forEach(b => b.onclick = () => { if (DR.players[DR.turn] === me) drAct(me, b.dataset.dra); });
}
function renderDrawLobby() {
  const saved = drSaved(), coins = getCoins();
  $('chCoins').innerHTML = `🪙 <b>${coins.toLocaleString()}</b> コイン`;
  $('drLobby').innerHTML = saved
    ? `<p class="chMsg">座ったままの卓があります（チップ ${saved.chips.toLocaleString()}）</p><button class="act call drSitBtn" data-drsit="0">続きから</button>`
    : `<p class="chMsg">コインでチップを買って座ります</p><div class="chBets">${DR_BUYINS.map(b => `<button class="ghost pill" data-drsit="${b}" ${coins < b ? 'disabled' : ''}>${b.toLocaleString()}</button>`).join('')}</div>`;
}
$('drLobby').addEventListener('click', (e) => { const b = e.target.closest('[data-drsit]'); if (!b || b.disabled) return; drSit(+b.dataset.drsit); });
$('drMine').addEventListener('click', (e) => {
  const el = e.target.closest('[data-dri]'); if (!el || !DR || DR.phase !== 'draw' || !DR.players[DR.turn].human) return;
  const me = DR.players[0], i = +el.dataset.dri; me.disc = me.disc.includes(i) ? me.disc.filter(x => x !== i) : me.disc.concat(i); drRender();
});
