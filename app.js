'use strict';
/* =========================================================
   自分専用ポーカー（テキサスホールデム・6人卓・キャッシュゲーム）
   設計メモ：Notion「日常 / 自作アプリ / ポーカー（仮）」
   ========================================================= */

// ---------- 基本設定 ----------
const SB = 50, BB = 100, START_STACK = 10000, NSEAT = 6;
const CPU_DELAY = 650;
const RANKS = '23456789TJQKA';          // index+2 = 数値
const SUITS = ['♠', '♥', '♦', '♣'];
const POS_NAMES = ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO']; // ボタンからの距離順

// ---------- 採点用のレンジ表（自分が最初に参加する場面） ----------
// 出典：PokerTube「How to Use a Preflop Chart in Poker」6-max キャッシュ 100bb
// （PokerCoaching の 6-max 100bb オープンレンジとして紹介されているもの）
// SB は「レイズかコール」の戦略として載っている
const RFI_CHART = {
  UTG: '66+ A3s+ K8s+ Q9s+ J9s+ T9s ATo+ KJo+ QJo',
  HJ:  '55+ A2s+ K6s+ Q9s+ J9s+ T9s 98s 87s 76s ATo+ KTo+ QTo+',
  CO:  '33+ A2s+ K3s+ Q6s+ J8s+ T7s+ 97s+ 87s 76s A8o+ KTo+ QTo+ JTo',
  BTN: '33+ A2s+ K2s+ Q3s+ J4s+ T6s+ 96s+ 85s+ 75s+ 64s+ 53s+ A4o+ K8o+ Q9o+ J9o+ T8o+ 98o',
  SB:  '22+ A2s+ K2s+ Q2s+ J2s+ T3s+ 94s+ 84s+ 74s+ 63s+ 53s+ 43s A2o+ K4o+ Q5o+ J7o+ T7o+ 96o+ 86o+ 76o',
};

// ---------- 採点用の表（ART/GTO）は非公開リポジトリ poker-data から読む ----------
// 規約が「自分の勉強と遊びのため」なので、公開の poker-game には置かない
const DATA_URL = 'https://api.github.com/repos/kodama708/poker-data/contents/preflop.json';
const LS_TOKEN = 'pokerDataToken', LS_TABLE = 'pokerPreflop';
let PREFLOP = null;                     // { rfi: {UTG:{raise:{AKs:1,...}}}, vsOpen: {'BB_vs_BTN':{raise:{},call:{}}} }
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { } }
async function loadTable(force) {
  const cached = lsGet(LS_TABLE);
  if (cached && !PREFLOP) { try { PREFLOP = JSON.parse(cached); } catch (e) { } }
  const token = lsGet(LS_TOKEN);
  if (!token) { updateTableStatus(); return; }
  if (PREFLOP && !force) { updateTableStatus(); }
  try {
    const r = await fetch(DATA_URL, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const txt = await r.text();
    PREFLOP = JSON.parse(txt); lsSet(LS_TABLE, txt);
    updateTableStatus();
  } catch (e) { updateTableStatus('読み込みに失敗（' + e.message + '）'); }
}
function updateTableStatus(err) {
  const el = document.getElementById('tableStatus'); if (!el) return;
  if (err && !PREFLOP) el.textContent = '表：' + err + '。いまは PokerTube の表で、最初に参加する場面だけ採点します';
  else if (PREFLOP) el.textContent = '表：ART/GTO を読み込み済み（最初に参加する場面と、1人のレイズを受けた場面を採点）' + (err ? '。最新への更新は失敗' : '');
  else el.textContent = '表：鍵が未設定。いまは PokerTube の表で、最初に参加する場面だけ採点します';
}

// ---------- 相手の型（パラメーターの範囲。数字は遊びながら調整する） ----------
// 参加の広さ / 強気さ / ブラフの多さ / 粘り強さ / 賭ける額の大きさ（各 1〜100）
const TYPES = [
  { name: '慎重',     part: [10, 35], agg: [10, 40], bluff: [5, 25],  stick: [10, 40], size: [20, 60] },
  { name: '堅実',     part: [40, 60], agg: [60, 85], bluff: [25, 50], stick: [35, 60], size: [40, 70] },
  { name: 'ついてくる', part: [70, 95], agg: [10, 40], bluff: [5, 30],  stick: [70, 95], size: [20, 60] },
  { name: '荒らす',   part: [70, 95], agg: [70, 95], bluff: [60, 90], stick: [40, 70], size: [50, 90] },
];

// ---------- 小さな道具 ----------
const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fmtBB = (c) => { const v = Math.round(c / BB * 10) / 10; return (Number.isInteger(v) ? v : v.toFixed(1)); };
const round50 = (c) => Math.round(c / 50) * 50;

// =========================================================
// 手札の分類（AKs / AKo / AA）と強さの順番
// =========================================================
function handClass(c1, c2) {
  const hi = Math.max(c1.r, c2.r), lo = Math.min(c1.r, c2.r);
  const H = RANKS[hi - 2], L = RANKS[lo - 2];
  if (hi === lo) return H + L;
  return H + L + (c1.s === c2.s ? 's' : 'o');
}
function expandToken(t) {
  const out = [];
  const plus = t.endsWith('+');
  const core = plus ? t.slice(0, -1) : t;
  const a = RANKS.indexOf(core[0]), b = RANKS.indexOf(core[1]);
  if (core.length === 2) {                    // ペア
    if (!plus) return [core];
    for (let r = a; r < 13; r++) out.push(RANKS[r] + RANKS[r]);
    return out;
  }
  const suf = core[2];
  if (!plus) return [core];
  for (let k = b; k < a; k++) out.push(RANKS[a] + RANKS[k] + suf);
  return out;
}
function parseChart(str) { const s = new Set(); str.split(/\s+/).forEach(t => expandToken(t).forEach(h => s.add(h))); return s; }
const CHART_SETS = {}; for (const k in RFI_CHART) CHART_SETS[k] = parseChart(RFI_CHART[k]);

// 169通りを強い順に並べる（Chen の式で順番をつける）
function chenScore(h) {
  const v = (ch) => ({ A: 10, K: 8, Q: 7, J: 6 }[ch] ?? (RANKS.indexOf(ch) + 2) / 2);
  const hi = RANKS.indexOf(h[0]) + 2, lo = RANKS.indexOf(h[1]) + 2;
  let s = v(h[0]);
  if (hi === lo) return Math.max(5, s * 2) + hi / 100;
  if (h[2] === 's') s += 2;
  const gap = hi - lo - 1;
  s -= [0, 1, 2, 4][gap] ?? 5;
  if (gap <= 1 && hi < 12) s += 1;
  return s + hi / 100 + lo / 1000;
}
const ALL_CLASSES = (() => {
  const a = [];
  for (let i = 12; i >= 0; i--) for (let j = i; j >= 0; j--) {
    if (i === j) a.push(RANKS[i] + RANKS[j]);
    else { a.push(RANKS[i] + RANKS[j] + 's'); a.push(RANKS[i] + RANKS[j] + 'o'); }
  }
  return a.sort((x, y) => chenScore(y) - chenScore(x));
})();
const CLASS_PCT = {}; ALL_CLASSES.forEach((h, i) => CLASS_PCT[h] = i / ALL_CLASSES.length); // 0 が最強

// 「参加の広さ」でずらした、その人の参加範囲
function personalRange(pos, part) {
  const base = CHART_SETS[pos];
  if (!base) return null;
  const n = base.size;
  const target = Math.round(n * Math.pow(2, (part - 50) / 50)); // 50 で表どおり、0 で半分、100 で倍
  const set = new Set(base);
  if (target > n) {
    for (const h of ALL_CLASSES) { if (set.size >= target) break; set.add(h); }
  } else if (target < n) {
    const inside = ALL_CLASSES.filter(h => base.has(h)).reverse(); // 弱い順
    for (const h of inside) { if (set.size <= target) break; set.delete(h); }
  }
  return set;
}

// =========================================================
// 役の判定（7枚から一番強い5枚）
// =========================================================
const HAND_NAMES = ['ハイカード', 'ワンペア', 'ツーペア', 'スリーカード', 'ストレート', 'フラッシュ', 'フルハウス', 'フォーカード', 'ストレートフラッシュ'];
function straightTop(mask) { // mask: bit r (2..14)
  if (mask & (1 << 14)) mask |= 1 << 1;
  for (let t = 14; t >= 5; t--) {
    let ok = true; for (let k = 0; k < 5; k++) if (!(mask & (1 << (t - k)))) { ok = false; break; }
    if (ok) return t;
  }
  return 0;
}
function score(cat, ks) { let s = cat; for (let i = 0; i < 5; i++) s = s * 15 + (ks[i] || 0); return s; }
function eval7(cards) {
  const cnt = new Array(15).fill(0), bySuit = [[], [], [], []];
  let mask = 0;
  for (const c of cards) { cnt[c.r]++; bySuit[c.s].push(c.r); mask |= 1 << c.r; }
  for (const s of bySuit) if (s.length >= 5) {
    let m = 0; s.forEach(r => m |= 1 << r);
    const sf = straightTop(m);
    if (sf) return { v: score(8, [sf]), cat: 8 };
    const top = s.sort((a, b) => b - a).slice(0, 5);
    var flush = { v: score(5, top), cat: 5 };
  }
  const quads = [], trips = [], pairs = [], singles = [];
  for (let r = 14; r >= 2; r--) {
    if (cnt[r] === 4) quads.push(r); else if (cnt[r] === 3) trips.push(r);
    else if (cnt[r] === 2) pairs.push(r); else if (cnt[r] === 1) singles.push(r);
  }
  if (quads.length) { const k = [...trips, ...pairs, ...singles].sort((a, b) => b - a)[0]; return { v: score(7, [quads[0], k]), cat: 7 }; }
  if (trips.length && (trips.length > 1 || pairs.length)) {
    const p = Math.max(trips[1] || 0, pairs[0] || 0); return { v: score(6, [trips[0], p]), cat: 6 };
  }
  if (flush) return flush;
  const st = straightTop(mask); if (st) return { v: score(4, [st]), cat: 4 };
  if (trips.length) return { v: score(3, [trips[0], ...singles.slice(0, 2)]), cat: 3 };
  if (pairs.length >= 2) { const k = [...pairs.slice(2), ...singles].sort((a, b) => b - a)[0]; return { v: score(2, [pairs[0], pairs[1], k]), cat: 2 }; }
  if (pairs.length) return { v: score(1, [pairs[0], ...singles.slice(0, 3)]), cat: 1 };
  return { v: score(0, singles.slice(0, 5)), cat: 0 };
}

// 勝率の見積もり（相手は手札不明としてランダムに配って試す）
function equity(hole, board, nOpp, iters = 300) {
  const used = new Set([...hole, ...board].map(c => c.r * 4 + c.s));
  const rest = []; for (let r = 2; r <= 14; r++) for (let s = 0; s < 4; s++) if (!used.has(r * 4 + s)) rest.push({ r, s });
  let win = 0;
  for (let it = 0; it < iters; it++) {
    const need = nOpp * 2 + (5 - board.length);
    for (let i = 0; i < need; i++) { const j = i + Math.floor(Math.random() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const fb = board.concat(rest.slice(nOpp * 2, need));
    const me = eval7(hole.concat(fb)).v;
    let best = 0, ties = 0, lose = false;
    for (let o = 0; o < nOpp; o++) {
      const v = eval7([rest[o * 2], rest[o * 2 + 1]].concat(fb)).v;
      if (v > me) { lose = true; break; } if (v === me) ties++;
    }
    if (!lose) win += 1 / (ties + 1);
  }
  return win / iters;
}

// =========================================================
// ゲームの状態
// =========================================================
const G = {
  mode: 'practice', showType: true, handNo: 0,
  players: [], button: 0, deck: [], board: [], street: 0, // 0 pre 1 flop 2 turn 3 river 4 showdown
  currentBet: 0, minRaise: BB, toAct: 0, potOpened: false, humanActedPre: false,
  busy: false, handOver: false, token: 0,
};
const ME = 0;

function newPlayer(i) {
  const p = { id: i, human: i === ME, stack: START_STACK };
  if (!p.human) assignType(p);
  return p;
}
function assignType(p) {
  const t = TYPES[rndInt(0, TYPES.length - 1)];
  p.type = t.name;
  p.prm = { part: rnd(...t.part), agg: rnd(...t.agg), bluff: rnd(...t.bluff), stick: rnd(...t.stick), size: rnd(...t.size) };
}
function posOf(i) { return POS_NAMES[(i - G.button + NSEAT) % NSEAT]; }
function next(i) { return (i + 1) % NSEAT; }
function inHand() { return G.players.filter(p => !p.folded); }
function canAct(p) { return !p.folded && !p.allIn; }
function potTotal() { return G.players.reduce((s, p) => s + p.total, 0); }

function newDeck() {
  const d = []; for (let r = 2; r <= 14; r++) for (let s = 0; s < 4; s++) d.push({ r, s });
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

function startGame(mode) {
  G.token++; G.mode = mode; G.showType = false; updateTypeBtn(); G.handNo = 0;
  G.players = Array.from({ length: NSEAT }, (_, i) => newPlayer(i));
  G.button = rndInt(0, NSEAT - 1);
  $('start').classList.add('hidden'); $('game').classList.remove('hidden');
  $('modeLabel').textContent = mode === 'practice' ? '練習モード' : '実戦モード';
  startHand(true);
}

function startHand(first) {
  if (!first) G.button = next(G.button);
  G.handNo++;
  // 補充
  for (const p of G.players) {
    if (G.mode === 'practice') { if (p.stack < START_STACK) p.stack = START_STACK; }
    else if (!p.human && p.stack <= 0) { p.stack = START_STACK; assignType(p); p.note = '補充して戻ってきた'; }
  }
  G.deck = newDeck(); G.board = []; G.street = 0; G.handOver = false;
  G.potOpened = false; G.humanActedPre = false; G.preActs = [];
  for (const p of G.players) {
    Object.assign(p, { bet: 0, total: 0, folded: false, allIn: false, acted: false, cards: [], last: p.note || '', win: 0, showCards: false });
    p.note = '';
    if (p.stack <= 0) { p.folded = true; p.last = '休み'; }
  }
  for (const p of G.players) if (!p.folded) p.cards = [G.deck.pop(), G.deck.pop()];
  // ブラインド
  const sbI = next(G.button), bbI = next(sbI);
  postChips(G.players[sbI], SB);
  postChips(G.players[bbI], BB);
  G.currentBet = BB; G.minRaise = BB;
  G.toAct = next(bbI);
  G.scoreMain = ''; setScore('', ''); $('msg').textContent = '';
  render();
  later(loop, 300);
}

function postChips(p, amt) {
  const a = Math.min(amt, p.stack);
  p.stack -= a; p.bet += a; p.total += a;
  if (p.stack === 0) p.allIn = true;
  return a;
}

// ---------- 進行 ----------
function roundDone() {
  const actors = G.players.filter(canAct);
  return actors.every(p => p.acted && p.bet === G.currentBet);
}

// 前のゲームの予約が、新しいゲームに紛れ込まないようにする
function later(fn, ms) { const t = G.token; setTimeout(() => { if (t === G.token) fn(); }, ms); }

function loop() {
  if (G.handOver) return;
  if (inHand().length === 1) return finishByFold();
  const actors = G.players.filter(canAct);
  // 動ける人が1人以下で、その人が額をそろえていれば、残りのカードを開くだけ
  if (actors.length <= 1 && (actors.length === 0 || actors[0].bet >= G.currentBet)) return nextStreet();
  if (roundDone()) return nextStreet();
  let p = G.players[G.toAct], guard = 0;
  while (!canAct(p) && guard++ < NSEAT) { G.toAct = next(G.toAct); p = G.players[G.toAct]; }
  render();
  if (p.human) showControls();
  else { hideControls(); later(() => cpuAct(p), CPU_DELAY); }
}

function doAction(p, kind, raiseTo) {
  const toCall = G.currentBet - p.bet;
  if (kind === 'fold') { p.folded = true; p.last = 'フォールド'; }
  else if (kind === 'call') {
    if (toCall <= 0) p.last = 'チェック';
    else { postChips(p, toCall); p.last = p.allIn ? 'オールイン' : 'コール'; if (G.street === 0) G.potOpened = true; }
  } else if (kind === 'raise') {
    const maxTo = p.bet + p.stack;
    raiseTo = Math.min(raiseTo, maxTo);
    const inc = raiseTo - G.currentBet;
    postChips(p, raiseTo - p.bet);
    if (inc >= G.minRaise) G.minRaise = inc;
    const wasBet = G.currentBet === 0;
    if (raiseTo > G.currentBet) {
      G.currentBet = raiseTo;
      for (const o of G.players) if (o !== p && canAct(o)) o.acted = false;
    }
    p.last = p.allIn ? 'オールイン' : (wasBet ? 'ベット' : 'レイズ') + ' ' + fmtBB(raiseTo);
    if (G.street === 0) G.potOpened = true;
  }
  if (G.street === 0 && kind !== 'fold' && !(kind === 'call' && toCall <= 0)) G.preActs.push({ id: p.id, kind });
  p.acted = true;
  G.toAct = next(G.players.indexOf(p));
  render();
  loop();
}

// 各席の前のチップを真ん中のポットへ動かしてから、次へ進む
function collectThen(fn) {
  const chips = document.querySelectorAll('.betchip');
  if (!chips.length) return fn();
  requestAnimationFrame(() => chips.forEach(c => { c.style.left = '50%'; c.style.top = '50%'; c.style.opacity = '0'; }));
  later(fn, 420);
}

function nextStreet() { collectThen(nextStreetNow); }
function nextStreetNow() {
  for (const p of G.players) { p.bet = 0; p.acted = false; }
  G.currentBet = 0; G.minRaise = BB;
  G.street++;
  if (G.street === 1) { G.deck.pop(); G.board.push(G.deck.pop(), G.deck.pop(), G.deck.pop()); }
  else if (G.street === 2 || G.street === 3) { G.deck.pop(); G.board.push(G.deck.pop()); }
  else return showdown();
  for (const p of G.players) if (!p.folded && !p.allIn) p.last = '';
  G.toAct = next(G.button);
  render();
  const actors = G.players.filter(canAct);
  later(loop, actors.length <= 1 ? 700 : 350);
}

// ---------- 決着 ----------
function finishByFold() { collectThen(finishByFoldNow); }
function finishByFoldNow() {
  for (const p of G.players) p.bet = 0;
  const w = inHand()[0];
  const pot = potTotal();
  w.stack += pot; w.win = pot;
  endHand(`${w.human ? 'あなた' : posOf(w.id)} が ${fmtBB(pot)}BB を獲得（ほかの全員がフォールド）`);
}

function showdown() {
  G.street = 4;
  const live = inHand();
  live.forEach(p => { p.showCards = true; p.res = eval7(p.cards.concat(G.board)); p.last = HAND_NAMES[p.res.cat]; });
  // サイドポットを含めて配る
  const levels = [...new Set(G.players.filter(p => p.total > 0).map(p => p.total))].sort((a, b) => a - b);
  let prev = 0; const lines = [];
  for (const lv of levels) {
    const contributors = G.players.filter(p => p.total >= lv);
    const amount = (lv - prev) * contributors.length;
    const elig = contributors.filter(p => !p.folded);
    prev = lv;
    if (!amount) continue;
    if (!elig.length) { contributors[0].stack += amount; continue; }
    const best = Math.max(...elig.map(p => p.res.v));
    const winners = elig.filter(p => p.res.v === best);
    const share = Math.floor(amount / winners.length / 50) * 50;
    let rest = amount - share * winners.length;
    // 端数はボタンの左から近い勝者へ
    const order = winners.slice().sort((a, b) => ((a.id - G.button - 1 + NSEAT) % NSEAT) - ((b.id - G.button - 1 + NSEAT) % NSEAT));
    for (const w of order) { const add = share + (rest > 0 ? rest : 0); rest = 0; w.stack += add; w.win += add; }
  }
  const ws = G.players.filter(p => p.win > 0);
  const txt = ws.map(w => `${w.human ? 'あなた' : posOf(w.id)}（${HAND_NAMES[w.res.cat]}）+${fmtBB(w.win)}BB`).join('、');
  endHand('ショーダウン：' + txt);
}

function endHand(text) {
  G.handOver = true;
  render();
  hideControls();
  $('msg').textContent = text;
  $('mainBtns').classList.add('hidden');
  $('afterBtns').classList.remove('hidden');
  const me = G.players[ME];
  const broke = G.mode === 'real' && me.stack <= 0;
  $('bRebuy').classList.toggle('hidden', !broke);
  $('bNext').disabled = broke;
}

// =========================================================
// コンピューターの打ち方（パラメーター 1〜100 で決まる）
// =========================================================
function cpuAct(p) {
  if (G.handOver) return;
  const d = G.street === 0 ? cpuPreflop(p) : cpuPostflop(p);
  if (d.kind === 'raise' && !d.to) d.kind = 'call';   // 持ち点が足りずレイズできないとき
  doAction(p, d.kind, d.to);
}

function legalRaiseTo(p, to) {
  const minTo = G.currentBet + G.minRaise, maxTo = p.bet + p.stack;
  if (maxTo <= G.currentBet) return null;           // レイズできない（コールでオールイン）
  return clamp(round50(to), Math.min(minTo, maxTo), maxTo);
}

function cpuPreflop(p) {
  const P = p.prm, h = handClass(p.cards[0], p.cards[1]), pos = posOf(p.id);
  const toCall = G.currentBet - p.bet, pct = CLASS_PCT[h];
  const raised = G.currentBet > BB;
  const sizeMul = 1 + P.size / 100;                  // 1.0〜2.0
  if (!raised) {
    if (pos === 'BB') {                              // 誰もレイズしていない BB
      if (pct < 0.12 && Math.random() < P.agg / 100) return { kind: 'raise', to: legalRaiseTo(p, BB * (2.5 + sizeMul)) };
      return { kind: 'call' };                       // チェック
    }
    const range = personalRange(pos, P.part);
    const inRange = range && range.has(h);
    const openTo = BB * (1.5 + sizeMul);             // 2.5〜3.5BB
    if (inRange) {
      if (Math.random() < 0.5 + P.agg / 200) return { kind: 'raise', to: legalRaiseTo(p, openTo) };
      return { kind: 'call' };
    }
    if (Math.random() < P.bluff / 400 && pct < 0.6) return { kind: 'raise', to: legalRaiseTo(p, openTo) };
    if (pos === 'SB' && pct < 0.45 * Math.pow(2, (P.part - 50) / 50) && Math.random() < 0.5) return { kind: 'call' };
    return { kind: 'fold' };
  }
  // レイズされている
  const loose = Math.pow(2, (P.part - 50) / 50);
  const r = toCall / BB;
  const sizeF = clamp(Math.sqrt(3 / Math.max(r, 1)), 0.3, 1.3);
  let cont = 0.16 * loose * (0.6 + P.stick / 125) * sizeF;
  const reraises = G.currentBet / BB;
  if (reraises > 12) cont = Math.min(cont, 0.05);    // 何度もレイズし合っている
  if (pct < cont) {
    const legal = legalRaiseTo(p, G.currentBet * (2.5 + P.size / 100));
    if (legal && pct < cont * (0.12 + P.agg / 300)) return { kind: 'raise', to: legal };
    return { kind: 'call' };
  }
  const legal = legalRaiseTo(p, G.currentBet * 3);
  if (legal && Math.random() < P.bluff / 700 && pct < 0.5 && reraises < 8) return { kind: 'raise', to: legal };
  return { kind: 'fold' };
}

function betFraction(P) {
  const fr = [1 / 3, 1 / 2, 2 / 3, 1];
  const i = clamp(Math.round(P.size / 100 * 3 + rnd(-0.7, 0.7)), 0, 3);
  return fr[i];
}

function cpuPostflop(p) {
  const P = p.prm, toCall = G.currentBet - p.bet;
  const nOpp = inHand().length - 1;
  const eq = equity(p.cards, G.board, nOpp, 250);
  const pot = potTotal();
  if (toCall <= 0) {
    const valueTh = 0.75 - P.agg / 400;              // 0.5〜0.75
    const frac = betFraction(P);
    if (eq > valueTh && Math.random() < 0.5 + P.agg / 200) return { kind: 'raise', to: legalRaiseTo(p, Math.max(BB, pot * frac)) };
    if (Math.random() < P.bluff / 300 / Math.max(1, nOpp - 0.5)) return { kind: 'raise', to: legalRaiseTo(p, Math.max(BB, pot * frac)) };
    return { kind: 'call' };                          // チェック
  }
  const odds = toCall / (pot + toCall);
  const need = odds * (1.2 - P.stick / 125);         // 粘り強いほど低い勝率でもついていく
  const frac = betFraction(P);
  const raiseTo = legalRaiseTo(p, G.currentBet + (pot + toCall) * frac);
  if (raiseTo && eq > 0.8 - P.agg / 500 && Math.random() < P.agg / 120) return { kind: 'raise', to: raiseTo };
  if (eq >= need) return { kind: 'call' };
  if (raiseTo && Math.random() < P.bluff / 900) return { kind: 'raise', to: raiseTo };
  return { kind: 'fold' };
}

// =========================================================
// 採点（練習モード・自分が最初に参加する場面だけ）
// =========================================================
function setScore(main, sub) {
  if (main !== undefined) G.scoreMain = main;
  G.scoreSub = sub || '';
  $('score').innerHTML = G.scoreMain ? `<div class="srow">${G.scoreMain}</div>` + (G.scoreSub ? `<div class="ssub">${G.scoreSub}</div>` : '') : '';
}

const ACT_JA = { raise: 'レイズ', call: 'コール', fold: 'フォールド' };
const markOf = (f) => f >= 0.9 ? ['◎', 'good'] : f >= 0.1 ? ['○', 'ok'] : ['✕', 'bad'];
const pctTxt = (f) => Math.round(f * 100) + '%';

function gradePreflop(kind) {
  if (G.mode !== 'practice') return;
  const me = G.players[ME], pos = posOf(ME), h = handClass(me.cards[0], me.cards[1]);
  if (G.humanActedPre) return;
  G.humanActedPre = true;
  const tag = '<span class="tag">プリフロップ</span>';
  const none = (why) => setScore(`${tag}<span class="none">採点なし（${why}）</span>`);
  const acts = G.preActs;                                   // 自分より前の、自分から参加した行動
  const raises = acts.filter(a => a.kind === 'raise'), calls = acts.filter(a => a.kind === 'call');

  // 1) 前の全員が降りて、自分が最初に参加する場面
  if (!acts.length) {
    if (pos === 'BB') return none('BB は表の対象外のため');
    if (PREFLOP && PREFLOP.rfi[pos]) {
      const fR = PREFLOP.rfi[pos].raise[h] || 0;
      const f = { raise: fR, call: 0, fold: 1 - fR }[kind];
      const [m, c] = markOf(f);
      return setScore(`${tag}<span class="mark ${c}">${m}</span><span>${pos} の ${h}：表ではレイズ ${pctTxt(fR)}・フォールド ${pctTxt(1 - fR)}` +
        (kind === 'call' ? '（表ではコールで入らない）' : '') + `</span>`);
    }
    // 表が読めていないときは、前の PokerTube の表で採点
    const inR = CHART_SETS[pos].has(h);
    const good = pos === 'SB' ? (inR ? kind !== 'fold' : kind === 'fold') : (inR ? kind === 'raise' : kind === 'fold');
    const why = inR ? (pos === 'SB' ? 'レイズかコールで参加する手' : 'レイズで参加する手') : 'フォールドする手';
    return setScore(`${tag}<span class="mark ${good ? 'good' : 'bad'}">${good ? '◎' : '✕'}</span><span>${pos} の ${h} は、表では${why}（PokerTube）</span>`);
  }

  // 2) 1人だけがレイズして、ほかは全員降りている場面
  if (raises.length === 1 && !calls.length) {
    const op = posOf(raises[0].id);
    const spot = PREFLOP && PREFLOP.vsOpen[`${pos}_vs_${op}`];
    if (!PREFLOP) return none('この場面の表は、鍵を設定すると使えます');
    if (!spot) return none(`${pos} が ${op} のレイズを受ける表がないため`);
    const fR = spot.raise[h] || 0, fC = spot.call[h] || 0, fF = Math.max(0, 1 - fR - fC);
    const f = { raise: fR, call: fC, fold: fF }[kind];
    const [m, c] = markOf(f);
    return setScore(`${tag}<span class="mark ${c}">${m}</span><span>${pos} の ${h}（${op} のレイズに対して）：` +
      `表ではレイズ ${pctTxt(fR)}・コール ${pctTxt(fC)}・フォールド ${pctTxt(fF)}</span>`);
  }
  return none(calls.length ? '前に参加した人がいるため' : '2回以上レイズされているため');
}

// =========================================================
// 自分の操作
// =========================================================
let raiseState = null;

function showControls() {
  const me = G.players[ME], toCall = G.currentBet - me.bet;
  $('mainBtns').classList.remove('hidden'); $('afterBtns').classList.add('hidden');
  $('raisePanel').classList.add('hidden');
  $('bFold').disabled = toCall <= 0; $('bCall').disabled = false;
  const after = fmtBB(potTotal() + Math.min(toCall, me.stack));
  $('bCall').innerHTML = toCall <= 0 ? 'チェック' : (toCall >= me.stack ? `オールイン ${fmtBB(me.stack + me.bet)}` : `コール ${fmtBB(toCall)}`) +
    (toCall > 0 ? `<small>合計 ${after}BB</small>` : '');
  const canRaise = me.bet + me.stack > G.currentBet;
  $('bRaise').disabled = !canRaise;
  $('bRaise').textContent = G.currentBet === 0 ? 'ベット' : 'レイズ';
  [$('bFold'), $('bCall'), $('bRaise')].forEach(b => b.style.visibility = 'visible');
  $('msg').textContent = 'あなたの番です';
}
function hideControls() {
  $('raisePanel').classList.add('hidden'); if (!G.handOver) $('mainBtns').classList.remove('hidden');
  ['bFold', 'bCall', 'bRaise'].forEach(id => $(id).disabled = true);
  if (!G.handOver) $('msg').textContent = '';
}

function raiseOptions() {
  const me = G.players[ME], pot = potTotal(), toCall = G.currentBet - me.bet;
  const opts = [];
  if (G.street === 0) {
    if (G.currentBet <= BB) [2, 2.5, 3, 4].forEach(x => opts.push({ label: x + 'BB', to: BB * x }));
    else [3, 4].forEach(x => opts.push({ label: '×' + x, to: G.currentBet * x }));
  } else {
    [[1 / 3, '1/3'], [1 / 2, '1/2'], [2 / 3, '2/3'], [1, 'ポット']].forEach(([f, l]) =>
      opts.push({ label: l, to: G.currentBet + (pot + toCall) * f }));
  }
  const maxTo = me.bet + me.stack, minTo = Math.min(G.currentBet + G.minRaise, maxTo);
  const seen = new Set(), out = [];
  for (const o of opts) {
    const to = clamp(round50(o.to), minTo, maxTo);
    if (to >= maxTo || seen.has(to)) continue; seen.add(to); out.push({ label: o.label, to });
  }
  out.push({ label: 'オールイン', to: maxTo });
  return { out, minTo, maxTo };
}

function openRaise() {
  const { out, minTo, maxTo } = raiseOptions();
  raiseState = { to: out[0].to, minTo, maxTo };
  const box = $('raiseChoices'); box.innerHTML = '';
  out.forEach(o => {
    const b = document.createElement('button');
    b.textContent = o.label; b.dataset.to = o.to;
    b.onclick = () => setRaise(o.to);
    box.appendChild(b);
  });
  const s = $('rSlider'); s.min = minTo; s.max = maxTo; s.step = 50;
  setRaise(out[0].to);
  $('raisePanel').classList.remove('hidden'); $('mainBtns').classList.add('hidden');
}
function setRaise(to) {
  raiseState.to = clamp(round50(to), raiseState.minTo, raiseState.maxTo);
  if (to >= raiseState.maxTo) raiseState.to = raiseState.maxTo;
  $('rSlider').value = raiseState.to;
  $('rAmt').textContent = (raiseState.to === raiseState.maxTo ? 'オールイン ' : '') + fmtBB(raiseState.to) + 'BB';
  [...$('raiseChoices').children].forEach(b => b.classList.toggle('sel', +b.dataset.to === raiseState.to));
}

function kindName(kind) {
  const toCall = G.currentBet - G.players[ME].bet;
  if (kind === 'fold') return 'フォールド';
  if (kind === 'call') return toCall > 0 ? 'コール' : 'チェック';
  return G.currentBet === 0 ? 'ベット' : 'レイズ';
}

function humanAct(kind, to) {
  if (G.handOver) return;
  const me = G.players[ME];
  if (G.players[G.toAct] !== me) return;
  if (G.mode === 'practice') {
    if (G.street === 0 && !G.humanActedPre) gradePreflop(kind);
    else if (G.scoreMain) setScore(undefined, `この行動（${kindName(kind)}）は採点なし：` +
      (G.street === 0 ? 'レイズし返された後の場面は対象外' : 'フロップ以降は対象外'));
  }
  hideControls();
  doAction(me, kind, to);
}

// =========================================================
// 画面の描画
// =========================================================
const SEAT_XY = [[50, 88], [13, 70], [13, 30], [50, 12], [87, 30], [87, 70]];   // 自分から時計回り（%）
const BET_XY  = [[50, 66], [30, 62], [30, 38], [50, 33], [70, 38], [70, 62]];
const BTN_XY  = [[62, 76], [24, 80], [24, 20], [62, 24], [76, 20], [76, 80]];

function cardHTML(c, extra = '') {
  if (extra === 'back') return `<div class="card back"></div>`;
  if (!c) return `<div class="card empty ${extra}"></div>`;
  const red = c.s === 1 || c.s === 2;
  return `<div class="card ${red ? 'r' : ''} ${extra}"><span>${RANKS[c.r - 2] === 'T' ? '10' : RANKS[c.r - 2]}</span><span class="s">${SUITS[c.s]}</span></div>`;
}

// チップの絵：額が大きいほど枚数が増え、色も変わる
function chipColor(c) { return c < BB ? 'w' : c < 5 * BB ? 'r' : c < 20 * BB ? 'g' : c < 60 * BB ? 'k' : 'p'; }
function chipStack(c, big = false) {
  const n = c < BB ? 1 : c < 5 * BB ? 2 : c < 20 * BB ? 3 : c < 60 * BB ? 4 : 5;
  let h = '';
  for (let i = 0; i < n; i++) h += `<i class="chip ${chipColor(c)}" style="bottom:${i * (big ? 4 : 3)}px"></i>`;
  return `<span class="stack ${big ? 'big' : ''}" style="height:${(big ? 24 : 18) + (n - 1) * (big ? 4 : 3)}px">${h}</span>`;
}
function collectedPot() { return G.players.reduce((s, p) => s + p.total - p.bet, 0); }

function render() {
  $('handNo').textContent = `ハンド ${G.handNo}`;
  $('board').innerHTML = [0, 1, 2, 3, 4].map(i => cardHTML(G.board[i])).join('');
  const me = G.players[ME];
  $('myHand').innerHTML = me.cards.length ? me.cards.map(c => cardHTML(c)).join('') : cardHTML(null) + cardHTML(null);

  const seats = $('seats'); let html = '';
  G.players.forEach((p, i) => {
    const k = (i - ME + NSEAT) % NSEAT;
    const [x, y] = SEAT_XY[k];
    const cls = ['seat', p.human ? 'me' : '', p.folded ? 'folded' : '', (G.handOver && p.win > 0) ? 'winner' : '', (!G.handOver && G.toAct === i && canAct(p)) ? 'turn' : ''].join(' ');
    let mini = '';
    if (!p.human && !p.folded && p.cards.length) mini = `<div class="mini">${p.showCards ? p.cards.map(c => cardHTML(c)).join('') : cardHTML(null, 'back') + cardHTML(null, 'back')}</div>`;
    html += `<div class="${cls}" style="left:${x}%;top:${y}%">
      ${(G.handOver && p.win > 0) ? `<div class="bubble win">勝ち ＋${fmtBB(p.win)}</div>` : (p.last ? `<div class="bubble">${p.last}</div>` : '')}
      <div class="pos">${posOf(i)}</div>
      <div class="stk">${fmtBB(p.stack)}</div>
      ${!p.human && G.showType ? `<div class="typ">${p.type}</div>` : (p.human ? '<div class="typ">あなた</div>' : '')}
      ${mini}</div>`;
    if (p.bet > 0) { const [bx, by] = BET_XY[k]; html += `<div class="betchip" style="left:${bx}%;top:${by}%">${chipStack(p.bet)}<b>${fmtBB(p.bet)}</b></div>`; }
    if (i === G.button) { const [dx, dy] = BTN_XY[k]; html += `<div class="dealer" style="left:${dx}%;top:${dy}%">D</div>`; }
  });
  const cp = collectedPot();
  const winners = G.handOver ? G.players.filter(p => p.win > 0) : [];
  if (winners.length) {
    const rows = winners.map(w => `<div class="wrow"><b>${w.human ? 'あなた' : posOf(w.id)} の勝ち</b>` +
      `<span>${w.res && G.street === 4 ? HAND_NAMES[w.res.cat] + '　' : ''}＋${fmtBB(w.win)}BB</span></div>`).join('');
    html += `<div class="potBox result">${chipStack(winners.reduce((a, w) => a + w.win, 0), true)}<div>${rows}</div></div>`;
  } else {
    html += `<div class="potBox">${cp > 0 ? chipStack(cp, true) : ''}<div><small>ポット</small><b>${fmtBB(cp)}</b></div></div>`;
  }
  seats.innerHTML = html;
}

// =========================================================
// ボタンの割り当て
// =========================================================
$('btnKey').onclick = () => $('keyBox').classList.toggle('hidden');
$('btnKeySave').onclick = () => { const v = $('keyInput').value.trim(); if (!v) return; lsSet(LS_TOKEN, v); $('keyInput').value = ''; $('keyBox').classList.add('hidden'); loadTable(true); };
$('btnKeyDel').onclick = () => { lsDel(LS_TOKEN); lsDel(LS_TABLE); PREFLOP = null; $('keyBox').classList.add('hidden'); updateTableStatus(); };
loadTable(false);
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => startGame(b.dataset.mode));
$('btnBack').onclick = () => { G.token++; G.handOver = true; $('game').classList.add('hidden'); $('start').classList.remove('hidden'); };
function updateTypeBtn() { $('btnType').textContent = G.showType ? '型を隠す' : '型を見る'; $('btnType').classList.toggle('on', G.showType); }
$('btnType').onclick = () => { G.showType = !G.showType; updateTypeBtn(); render(); };
$('bFold').onclick = () => humanAct('fold');
$('bCall').onclick = () => humanAct('call');
$('bRaise').onclick = () => openRaise();
$('rCancel').onclick = () => { $('raisePanel').classList.add('hidden'); $('mainBtns').classList.remove('hidden'); };
$('rOk').onclick = () => humanAct('raise', raiseState.to);
$('rSlider').oninput = (e) => setRaise(+e.target.value);
$('rMinus').onclick = () => setRaise(raiseState.to - 50);
$('rPlus').onclick = () => setRaise(raiseState.to + 50);
$('bNext').onclick = () => { $('afterBtns').classList.add('hidden'); $('mainBtns').classList.remove('hidden'); startHand(false); };
$('bRebuy').onclick = () => { G.players[ME].stack = START_STACK; $('bRebuy').classList.add('hidden'); $('bNext').disabled = false; render(); };
