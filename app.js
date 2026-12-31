'use strict';
const APP_VERSION = '20261231150837';
// iPhone のホーム画面アプリは古い版を覚えていることがあるので、開いたときに新しい版があれば読み直す
(async () => {
  try {
    const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' });
    const v = (await r.text()).trim();
    if (r.ok && v && v !== APP_VERSION && !location.search.includes('v=' + v)) location.replace(location.pathname + '?v=' + v);
  } catch (e) { }
})();
/* =========================================================
   自分専用ポーカー（テキサスホールデム・6人卓・キャッシュゲーム）
   設計メモ：Notion「日常 / 自作アプリ / ポーカー（仮）」
   ========================================================= */

// ---------- 基本設定 ----------
let SB = 50, BB = 100;                       // トーナメントではレベルごとに変わる（12/17）
const START_STACK = 10000, NSEAT = 6;
// トーナメント（実戦モード）のブラインド：10ハンドごとに約1.5倍（12/17 決定）
const LEVELS = [[50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [400, 800], [600, 1200],
  [800, 1600], [1000, 2000], [1500, 3000], [2000, 4000], [3000, 6000], [4000, 8000], [6000, 12000]];
const HANDS_PER_LEVEL = 10;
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
// 遊ぶ人ごとに置き場所を分ける（12/25）：a＝作った本人（poker-data）、b＝彼女（poker-data-partner）。どちらかは、鍵を保存するときに「その鍵で開ける場所」で決まる。
// 段級位・コイン・分析は全部ハンドの記録から計算するので、記録が混ざらなければ全部別々になる
const DATA_REPOS = { a: 'kodama708/poker-data', b: 'kodama708/poker-data-partner' };
const LS_TOKEN = 'pokerDataToken', LS_TABLE = 'pokerPreflop', LS_WHO = 'pokerWho';
const dataApi = (path) => 'https://api.github.com/repos/' + (DATA_REPOS[lsGet(LS_WHO)] || DATA_REPOS.a) + path;
const dataUrl = (path) => dataApi('/contents/' + path);
// トーナメントで持ち点が少ないときのプッシュ・オア・フォールドの表（自分たちで計算、tools/pushfold/）（12/17）
let PF = null;
async function loadPushFold() {
  try { const r = await fetch('pushfold.json?v=' + APP_VERSION); setPushFold(await r.json()); } catch (e) { PF = null; }
}
function setPushFold(j) {
  {
    const cls = j.classes.split(' '), idx = {}; cls.forEach((c, i) => idx[c] = i);
    const bits = (hx) => { const a = new Uint8Array(169); for (let q = 0; q < hx.length; q++) { const v = parseInt(hx[q], 16); for (let b = 0; b < 4; b++) if (q * 4 + b < 169) a[q * 4 + b] = (v >> (3 - b)) & 1; } return a; };
    const t = {}; for (const n in j.tables) { t[n] = {}; for (const s in j.tables[n]) { t[n][s] = {}; for (const k in j.tables[n][s]) t[n][s][k] = bits(j.tables[n][s][k]); } }
    PF = { idx, t };
  }
}
loadPushFold();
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
    const r = await fetch(dataUrl('preflop.json'), { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' });
    if (r.status === 404 && lsGet(LS_WHO) === 'b') { updateTableStatus('細かい表がまだ置かれていません'); return; }   // 彼女の表は後から置く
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
  { name: '慎重',     part: [1, 15],  agg: [10, 40], bluff: [5, 25],  stick: [5, 30],  size: [20, 60] },
  { name: '堅実',     part: [40, 60], agg: [60, 85], bluff: [25, 50], stick: [35, 60], size: [40, 70] },
  { name: 'ついてくる', part: [70, 95], agg: [10, 40], bluff: [5, 30],  stick: [70, 95], size: [20, 60] },
  { name: '荒らす',   part: [55, 80], agg: [80, 100], bluff: [60, 90], stick: [40, 70], size: [50, 90] },
];

// ---------- 小さな道具 ----------
const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fmtBB = (c) => { const v = Math.round(c / BB * 10) / 10; return (Number.isInteger(v) ? v : v.toFixed(1)); };   // 分析・採点用（BB 単位）
const fmtC = (c) => Math.round(c).toLocaleString('ja-JP');   // 卓の画面はチップの枚数で出す（12/17。BB 単位だとブラインドが上がっても最低の賭け金が 1 のままで分かりにくいため）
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

// 画面に出す役の名前。A まで続くストレートフラッシュは「ロイヤルフラッシュ」（強さの計算と記録の名前は今までどおりストレートフラッシュ）
const isRoyal = (res) => res.cat === 8 && res.v === score(8, [14]);
const handNameOf = (res) => isRoyal(res) ? 'ロイヤルフラッシュ' : HAND_NAMES[res.cat];

// ショーダウンで見せる、くわしい役の名前と、役を作っているカード（12/29）。「ワンペア」どうしでも、どちらが強いか分かるようにする
// a＋b が名前（狭いときは2行に分ける）、core＝光らせるカード、order＝比べる順に並べた数字
const rankName = (r) => RANKS[r - 2] === 'T' ? '10' : RANKS[r - 2];
function handDetail(p) {
  const five = bestFive(p.cards.concat(G.board)), cnt = {}; five.forEach(c => { cnt[c.r] = (cnt[c.r] || 0) + 1; });
  const order = Object.keys(cnt).map(Number).sort((x, y) => cnt[y] - cnt[x] || y - x), [x, y] = order, cat = p.res.cat, name = handNameOf(p.res);
  const wheel = (cat === 4 || cat === 8) && x === 14 && y === 5;   // A・2・3・4・5 は「5まで」
  const of = (...rs) => five.filter(c => rs.includes(c.r));
  if (cat === 0) return { five, order, a: name, b: `（${rankName(x)}）`, core: of(x) };
  if (cat === 1 || cat === 3 || cat === 7) return { five, order, a: rankName(x) + 'の', b: name, core: of(x) };
  if (cat === 2 || cat === 6) return { five, order, a: `${rankName(x)}と${rankName(y)}の`, b: name, core: of(x, y) };
  if (cat === 4 || (cat === 8 && !isRoyal(p.res))) return { five, order: [wheel ? 5 : x], a: name, b: `（${rankName(wheel ? 5 : x)}まで）`, core: five };
  if (cat === 5) return { five, order, a: name, b: `（${rankName(x)}）`, core: five };
  return { five, order, a: '', b: name, core: five };
}

// 7枚の中から、役に使う5枚を探す（勝ち役のカードを光らせるため）
// ショーダウンで、選んだ人の役に使った5枚を光らせる
function setSdFocus(id) {
  G.sdFocus = id;
  const p = G.players[id];
  G.winCards = new Set(bestFive(p.cards.concat(G.board)).map(ck));
}
function bestFive(cards) {
  let best = null, bestV = -1;
  for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) {
    const five = cards.filter((_, i) => i !== a && i !== b);
    const v = eval7(five).v;
    if (v > bestV) { bestV = v; best = five; }
  }
  return best || cards;
}
const ck = (c) => c.r * 4 + c.s;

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

// ---- ベットしてきた相手の手を絞って勝率を出す（12/17）----
// 今までの equity は相手の手をランダムとみていたので、ベットされても勝率が高く出て、CPU がほとんど降りなかった。
// ここでは「ベットしてくる手」を、今のボードで強い順の上位（＋一部のブラフ）とみて、その中から相手の手を配る。
// 大きいベットほど上位に絞る。数字は CPU 同士で「ベットされて降りる割合」を測って合わせる（tools/fold-rate.js）
const BET_READ = { top0: 0.35, topK: 0.20, topMin: 0.15, bluffW: 0.05 };   // CPU 同士で測って、ベットされて降りる割合が人間の目安（4〜5割）に近くなるように合わせた
const RANK_CACHE = new Map();
function boardRanks(board, lite) {   // 今のボードで、相手が持ちうる手（2枚）を全部並べて強さの順位（0＝一番弱い〜1＝一番強い）をつける
  // lite：採点のシミュレーションの中では、全部（約1000通り）ではなく 1/4 だけ使って軽くする
  const key = (lite ? 'L' : '') + board.map(c => c.r * 4 + c.s).join(',');
  let r = RANK_CACHE.get(key); if (r) return r;
  const used = new Set(board.map(c => c.r * 4 + c.s)), rest = [];
  for (let k = 0; k < 52; k++) if (!used.has(k)) rest.push(k);
  const list = [];
  for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) {
    if (lite && Math.random() >= 0.25) continue;
    const a = { r: (rest[i] >> 2), s: rest[i] & 3 }, b = { r: (rest[j] >> 2), s: rest[j] & 3 };
    list.push({ a: rest[i], b: rest[j], v: eval7([a, b].concat(board)).v });
  }
  list.sort((x, y) => x.v - y.v);
  for (let i = 0; i < list.length;) { let j = i; while (j < list.length && list[j].v === list[i].v) j++; const pct = (i + j - 1) / 2 / (list.length - 1); for (let k = i; k < j; k++) list[k].pct = pct; i = j; }
  if (RANK_CACHE.size > 200) RANK_CACHE.clear();
  RANK_CACHE.set(key, list); return list;
}
function equityVsBet(hole, board, nOpp, betRatio, iters = 300) {
  const top = clamp(BET_READ.top0 - BET_READ.topK * betRatio, BET_READ.topMin, BET_READ.top0);
  const mine = new Set(hole.map(c => c.r * 4 + c.s));
  const list = boardRanks(board, iters < 100).filter(x => !mine.has(x.a) && !mine.has(x.b));
  const cum = []; let sum = 0;
  for (const x of list) { sum += x.pct >= 1 - top ? 1 : BET_READ.bluffW; cum.push(sum); }
  const used = new Set([...hole, ...board].map(c => c.r * 4 + c.s));
  const restAll = []; for (let k = 0; k < 52; k++) if (!used.has(k)) restAll.push(k);
  let win = 0;
  for (let it = 0; it < iters; it++) {
    // ベットしてきた人の手を、重みつきで1つ選ぶ
    let x = Math.random() * sum, lo = 0, hi = cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; }
    const bh = list[lo];
    const rest = restAll.filter(k => k !== bh.a && k !== bh.b).map(k => ({ r: k >> 2, s: k & 3 }));
    const need = (nOpp - 1) * 2 + (5 - board.length);
    for (let i = 0; i < need; i++) { const j = i + Math.floor(Math.random() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const fb = board.concat(rest.slice((nOpp - 1) * 2, need));
    const me = eval7(hole.concat(fb)).v;
    const opps = [[{ r: bh.a >> 2, s: bh.a & 3 }, { r: bh.b >> 2, s: bh.b & 3 }]];
    for (let o = 0; o < nOpp - 1; o++) opps.push([rest[o * 2], rest[o * 2 + 1]]);
    let ties = 0, lose = false;
    for (const h of opps) { const v = eval7(h.concat(fb)).v; if (v > me) { lose = true; break; } if (v === me) ties++; }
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
// ---- 常連（12/17）：16 人から5人を選んで座らせる。性格の数字は人ごとに固定で、毎回少しだけ揺れる ----
// 仙人が座る確率：あなたの段級位が上がるほど高い（10級 3% → 初段 13% → 九段 28%）
const senninRate = (idx) => 0.03 + 0.25 * Math.pow(idx / 18, 1.5);
function seatRegulars(table, picks) {
  // picks：練習モードで自分で選んだ相手（席1〜5の順に id か null。null はランダム）。選んだ人はその席に座り、残りをランダムで埋める（12/17）
  picks = picks || [];
  const picked = new Set(picks.filter(Boolean));
  const sennin = ROSTER.find(r => r.type === '仙人');
  const need = 5 - picked.size;
  // 卓の重みで、空いている席の分だけ選ぶ（重いほど選ばれやすい。同じ人は1回だけ）
  const left = ROSTER.filter(r => r !== sennin && !picked.has(r.id) && (table ? table.weight(r) : 1) > 0), pool = [];
  while (pool.length < need && left.length) { const w = left.map(r => table ? table.weight(r) : 1), tot = w.reduce((a, b) => a + b); let x = Math.random() * tot, i = 0; while ((x -= w[i]) > 0) i++; pool.push(left.splice(Math.min(i, left.length - 1), 1)[0]); }
  if (sennin && need > 0 && !picked.has(sennin.id) && Math.random() < senninRate(getRank().idx)) pool.splice(rndInt(0, pool.length - 1), 1, sennin);
  let k = 0, s = 0;
  for (const p of G.players) if (!p.human) { const id = picks[s++]; setRegular(p, id ? ROSTER.find(r => r.id === id) : pool[k++]); }
}
function setRegular(p, r) {
  p.who = r.id; p.name = r.name; p.type = r.type;
  const j = (v) => clamp(v + rnd(-4, 4), 1, 100);
  p.prm = { part: j(r.prm.part), agg: j(r.prm.agg), bluff: j(r.prm.bluff), stick: j(r.prm.stick), size: j(r.prm.size) };
  if (r.prm.g) p.prm = { ...(G.mode === 'real' && r.prmTour ? r.prmTour : r.prm) };   // 仙人は育てた数字のまま（揺らさない）。トーナメントではトーナメント用に育てた数字（12/18）
}
// 常連の顔（12/24）：Gemini で描いた似顔絵。元の画像は faces/、表示用に縮めたものは faces/small/（400px の JPEG）
// 読めなかったときは、前の SVG の顔（faces.js の illustSVG）を代わりに出す
const FACE_VER = '1';   // 絵を差し替えたら上げる（iPhone に新しい絵を読ませるため）
const faceSrc = (id) => `faces/small/${id}.jpg?v=${FACE_VER}`;
const FACE_IMG = {}, FACE_BAD = {};
// 先に読み込んで持っておく。卓は何度も描き直すので、そのたびに顔がちらつくのを防ぐ
if (typeof Image === 'function') ROSTER.forEach(r => { const im = FACE_IMG[r.id] = new Image(); im.onerror = () => { FACE_BAD[r.id] = true; }; im.src = faceSrc(r.id); });
// ネオンと、黒と金の台の画像も先に読み込む（台が変わる瞬間に、絵が遅れて出るのを防ぐ。style.css の ?v= とそろえる）（12/24）
const TABLE_IMG = typeof Image === 'function' ? ['neon_top.jpg', 'neon_mid.jpg', 'neon_bottom.jpg', 'gold_top.jpg', 'gold_mid.jpg', 'gold_bottom.jpg', 'gold_emblem.jpg', 'tilt_neon.webp', 'room_neon.jpg', 'tilt_gold.webp', 'room_gold.jpg'].map(n => { const im = new Image(); im.src = `table/${n}?v=1`; return im; }) : [];
const DUEL_IMG = typeof Image === 'function' ? ['duel_sword.webp', 'duel_spark.jpg', 'city.jpg', 'city_off.jpg'].map(n => { const im = new Image(); im.src = `fx/${n}?v=1`; return im; }) : [];   // 一騎打ちと賞金圏の演出の絵
const WIN_IMG = typeof Image === 'function' ? new Image() : {}; WIN_IMG.src = 'fx/win.jpg?v=1';   // 優勝の場面の絵（元は fx/win_original.png）
function faceSVG(id) { const r = ROSTER.find(x => x.id === id); return r ? illustSVG({ id, ...r.look }, 100) : ''; }
function faceErr(img, id) { FACE_BAD[id] = true; if (img.parentNode) img.outerHTML = faceSVG(id); }
function faceOf(who) {
  if (!ROSTER.some(x => x.id === who)) return '';
  return FACE_BAD[who] ? faceSVG(who) : `<img class="faceP" src="${faceSrc(who)}" alt="" decoding="sync" draggable="false" onerror="faceErr(this,'${who}')">`;
}
function assignType(p) {
  const t = TYPES[rndInt(0, TYPES.length - 1)];
  p.type = t.name;
  p.prm = { part: rnd(...t.part), agg: rnd(...t.agg), bluff: rnd(...t.bluff), stick: rnd(...t.stick), size: rnd(...t.size) };
}
// T：コンピューターの判断が読む卓。ふだんは G、シミュレーション（採点の目安）の間だけ仮の卓に差し替える
let T = G;
// 席の名前。抜けた人（out）を飛ばして、残りの人数に合わせて付ける（12/17）
const POS_BY_N = { 6: ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'], 5: ['SB', 'BB', 'HJ', 'CO', 'BTN'], 4: ['SB', 'BB', 'CO', 'BTN'], 3: ['SB', 'BB', 'BTN'], 2: ['BB', 'SB'] };
function posOf(i) {
  const ps = T.players; if (!ps[i] || ps[i].out) return '';
  const act = []; for (let k = 1; k <= NSEAT; k++) { const j = (T.button + k) % NSEAT; if (!ps[j].out) act.push(j); }
  const names = POS_BY_N[act.length]; return names ? names[act.indexOf(i)] : POS_NAMES[(i - T.button + NSEAT) % NSEAT];
}
function nextActive(i) { for (let k = 1; k <= NSEAT; k++) { const j = (i + k) % NSEAT; if (!G.players[j].out) return j; } return i; }
function activeCount() { return G.players.filter(p => !p.out).length; }
function next(i) { return (i + 1) % NSEAT; }
function inHand() { return T.players.filter(p => !p.folded); }
function canAct(p) { return !p.folded && !p.allIn; }
function potTotal() { return T.players.reduce((s, p) => s + p.total, 0); }

function newDeck() {
  const d = []; for (let r = 2; r <= 14; r++) for (let s = 0; s < 4; s++) d.push({ r, s });
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

function startGame(mode, tbl = 0, picks = null) {
  if (mode === 'real') {   // 参加費を払う（足りなければ初級卓だけ無料で、賞金は半分）
    const t = TABLES[tbl], free = getCoins() < t.fee;
    G.table = tbl; G.tableFree = free; if (!free) setCoins(getCoins() - t.fee);
  } else { G.table = null; G.tableFree = false; }
  G.token++; G.mode = mode; G.showType = false; updateTypeBtn(); G.handNo = 0;
  document.body.classList.toggle('mode-real', mode === 'real');   // トーナメントは採点の欄を出さない
  G.players = Array.from({ length: NSEAT }, (_, i) => newPlayer(i));
  seatRegulars(mode === 'real' ? TABLES[G.table] : TABLES[0], mode === 'real' ? null : picks);
  G.button = rndInt(0, NSEAT - 1);
  G.reads = typeof readsNew === 'function' ? readsNew() : null;   // 相手のクセを数える（席ごと・卓ごとにゼロから。reads.js。読み込まない測定用の道具では数えない）
  G.tourId = mode === 'real' ? Date.now().toString(36) : null; G.maxStack = START_STACK; G.tourOver = false; G.tourHists = [];
  shownStage = null;   // 台の段階は、最初の描画で演出なしに合わせる
  G.champFx = false; $('table').classList.remove('champing');
  $('endBox').classList.add('hidden');
  $('start').classList.add('hidden'); $('game').classList.remove('hidden'); G.rankRes = null;
  evPurge();
  startHand(true);
}

function startHand(first) {
  evStop();   // 採点の計算が残っていたら、次にハンドが終わるまで待つ
  if (hasSdv()) sdvClose();
  if (!first) G.button = nextActive(G.button);
  G.handNo++;
  // ブラインド：練習モードは 50/100 のまま。トーナメントは 10 ハンドごとに上がる
  if (G.mode === 'real') { const lv = Math.min(Math.floor((G.handNo - 1) / HANDS_PER_LEVEL), LEVELS.length - 1); [SB, BB] = LEVELS[lv]; G.level = lv + 1; }
  else { SB = 50; BB = 100; G.level = 0; }
  updateModeLabel();
  // 補充（練習モードだけ）
  if (G.mode === 'practice') for (const p of G.players) if (p.stack < START_STACK) p.stack = START_STACK;
  animReset();
  G.deck = newDeck(); G.board = []; G.street = 0; G.handOver = false;
  G.potOpened = false; G.humanActedPre = false; G.preActs = [];
  G.winCards = null; G.sdFocus = null; G.equity = null; G.reserve = null; updateReserveBtn();
  for (const p of G.players) {
    Object.assign(p, { bet: 0, total: 0, folded: false, allIn: false, acted: false, cards: [], last: p.note || '', win: 0, back: 0, sdr: null, showCards: false });
    p.note = '';
    if (p.out) { p.folded = true; p.last = ''; }
    else if (p.stack <= 0) { p.folded = true; p.last = '休み'; }
  }
  for (const p of G.players) if (!p.folded) p.cards = [G.deck.pop(), G.deck.pop()];
  // ブラインド
  // 1対1では、ボタンの人が SB
  const sbI = activeCount() === 2 ? G.button : nextActive(G.button), bbI = nextActive(sbI);
  postChips(G.players[sbI], SB);
  postChips(G.players[bbI], BB);
  G.currentBet = BB; G.minRaise = BB;
  G.toAct = next(bbI);
  // ハンド履歴（自分の分析用）
  const me = G.players[ME];
  G.hist = G.curHist = {
    v: 1, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: new Date().toISOString(),
    mode: G.mode, handNo: G.handNo, blinds: [SB, BB],
    tour: G.mode === 'real' ? { id: G.tourId, level: G.level, players: activeCount(), table: G.table, fee: TABLES[G.table].fee, free: G.tableFree || undefined } : undefined,
    seats: G.players.map(p => ({ seat: p.id, pos: posOf(p.id), me: p.human, type: p.human ? null : p.type, who: p.who,
      start: p.stack + p.total, sitOut: p.folded && !p.cards.length, out: p.out || undefined })),
    hero: { seat: ME, pos: posOf(ME), cards: me.cards.map(cardStr), start: me.stack + me.total },
    actions: [
      { st: 0, seat: sbI, pos: posOf(sbI), act: 'sb', amt: G.players[sbI].bet },
      { st: 0, seat: bbI, pos: posOf(bbI), act: 'bb', amt: G.players[bbI].bet },
    ],
    board: [], result: null, grade: null,
  };
  if (G.mode === 'real') (G.tourHists = G.tourHists || []).push(G.hist);
  G.scoreMain = G.preLine = ''; setScore('', ''); $('msg').textContent = '';
  hideControls();                                   // 自分の番が来るまでボタンは押せない
  render();
  const hold = G.stageHold || 0; G.stageHold = 0;   // 台が変わる演出の間は待つ
  saveTour();   // 配った時点で控える（閉じて配り直すことができないように）
  later(loop, 300 + hold);
}

// ---------- トーナメントの続き（12/25）：閉じても、次に開いたとき同じ所から遊べる ----------
// 卓が落ち着くたび（配り終わり・だれかの行動のあと・次のカード・決着）に、卓の状態を丸ごとこの端末に控える。山札も入れるので、このあと出るカードも変わらない
// 理由：ハンドの最初から配り直す形だと、負けそうなときに閉じてやり直せてしまい、段級位の意味が薄れるため
const LS_TOUR = 'pokerTour';
const TOUR_KEYS = ['showType', 'handNo', 'players', 'button', 'deck', 'board', 'street', 'currentBet', 'minRaise', 'toAct', 'potOpened', 'humanActedPre', 'preActs',
  'handOver', 'level', 'table', 'tableFree', 'tourId', 'maxStack', 'reads', 'equity', 'sdFocus', 'overText'];
function saveTour() {
  if (G.mode !== 'real' || G.tourOver || !G.hist || typeof localStorage === 'undefined') return;
  const o = { v: 1, hist: G.hist }; for (const k of TOUR_KEYS) o[k] = G[k];
  // 終わったハンドは、終了画面の振り返りに使う分だけ
  o.hists = G.tourHists.filter(h => h !== G.hist).map(h => ({ id: h.id, handNo: h.handNo, hero: { cards: h.hero.cards }, grades: h.grades }));
  lsSet(LS_TOUR, JSON.stringify(o));
}
function loadTour() {
  try { const o = JSON.parse(lsGet(LS_TOUR)); return o && o.v === 1 && o.players.length === NSEAT && o.hist && TABLES[o.table] ? o : null; } catch (e) { return null; }
}
// 控えたあとで採点が終わったら、控えのほうにも入れる
function gradeToTour(id, add) {
  const o = loadTour(); if (!o) return;
  const x = o.hist.id === id ? o.hist : o.hists.find(y => y.id === id); if (!x) return;
  add(x); lsSet(LS_TOUR, JSON.stringify(o));
}
function resumeTour() {
  const o = loadTour(); if (!o) return showTables();
  evStop();
  // アプリを閉じずにモード選択へ戻っていただけなら、画面の中の記録をそのまま使う
  const past = G.tourId === o.tourId && G.tourHists || [], live = (h) => past.find(x => x.id === h.id) || h;
  if (hasSdv()) sdvClose();
  G.token++; G.mode = 'real';
  for (const k of TOUR_KEYS) G[k] = o[k];
  G.hist = G.curHist = live(o.hist); G.tourHists = o.hists.map(live).concat([G.hist]);
  G.tourOver = false; G.rankRes = null; G.reserve = null; G.winCards = null; G.runSlow = null; G.stageHold = 0; G.champFx = false;
  [SB, BB] = LEVELS[G.level - 1];
  document.body.classList.add('mode-real'); $('table').classList.remove('champing');
  animReset(); shownStage = null;
  $('endBox').classList.add('hidden'); $('start').classList.add('hidden'); $('game').classList.remove('hidden');
  updateTypeBtn(); updateModeLabel(); setScore('', ''); $('msg').textContent = '';
  if (G.handOver) {
    if (G.street === 4 && G.sdFocus != null) setSdFocus(G.sdFocus);
    render(); if (G.street === 4 && hasSdv()) sdvStill(); return showAfterHand();
  }
  $('afterBtns').classList.add('hidden'); $('bRebuy').classList.add('hidden'); hideControls();
  if (G.equity) applyEquity(exactEquity(inHand()));   // オールインの途中：今の場のカードで勝率を出し直す
  G.eqSwap = null; render(); if (G.equity && hasSdv()) sdvStill(); later(loop, 700);
}
// ホームの「実戦」：続きがあれば「続きから」に変える
function updateResume() {
  const o = loadTour(); clearTimeout(updateResume.t);
  $('realT').textContent = o ? '続きから' : '実戦';
  $('realS').textContent = o ? `${TABLES[o.table].name}　Lv${o.level}　残り${o.players.filter(p => !p.out).length}人` : 'トーナメント';
  $('btnGiveUp').parentNode.classList.toggle('resume', !!o);
  $('btnGiveUp').classList.toggle('hidden', !o); $('btnGiveUp').textContent = 'あきらめる'; $('btnGiveUp').classList.remove('sure');
}
function giveUp() {   // 押し間違えないように、2回押したらやめる。参加費は戻らず、段級位は動かない
  const b = $('btnGiveUp');
  if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = '本当にやめる'; updateResume.t = setTimeout(updateResume, 4000); return; }
  lsDel(LS_TOUR); updateResume();
}

function cardStr(c) { return RANKS[c.r - 2] + 'shdc'[c.s]; }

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
// 待っている分を覚えておき、オールインの演出を飛ばすときは flushLater() で順に今すぐ動かす（12/29）
let WAITS = [];
function later(fn, ms) {
  const t = G.token, w = { at: Date.now() + ms };
  w.run = () => { WAITS = WAITS.filter(x => x !== w); if (t === G.token) fn(); };
  WAITS.push(w); w.id = setTimeout(w.run, hasSdv() && SDV.skip ? 0 : ms);
}
function flushLater() { const q = WAITS.slice().sort((a, b) => a.at - b.at); q.forEach(w => clearTimeout(w.id)); q.forEach(w => w.run()); }
// ショーダウンの演出（showdown.js）。測定用の道具は app.js だけを読むので、無いときは演出なしで進む
const hasSdv = () => typeof SDV !== 'undefined';

// drawn：呼ぶ直前に描いたばかりなら true。手番の人が変わらなければ、同じ形をもう一度描かない（12/29）
function loop(drawn) {
  if (G.handOver) return;
  saveTour();
  if (inHand().length === 1) return finishByFold();
  const actors = G.players.filter(canAct);
  // 動ける人が1人以下で、その人が額をそろえていれば、残りのカードを開くだけ
  if (actors.length <= 1 && (actors.length === 0 || actors[0].bet >= G.currentBet)) {
    if (!G.equity && inHand().length >= 2 && G.street < 3) {
      const ms = hasSdv() ? sdvAllIn() : 1400;   // 手札が開く瞬間に、ディーラーの視点へ切り替える（卓を描き直す前に、今の位置を測る）
      inHand().forEach(p => p.showCards = true); G.eqSwap = null; applyEquity(exactEquity(inHand())); render();
      return later(nextStreet, ms);
    }
    return nextStreet();
  }
  if (roundDone()) return nextStreet();
  let p = G.players[G.toAct], guard = 0;
  while (!canAct(p) && guard++ < NSEAT) { G.toAct = next(G.toAct); p = G.players[G.toAct]; drawn = false; }
  if (drawn !== true) render();
  if (p.human) showControls();
  else { hideControls(); later(() => cpuAct(p), CPU_DELAY); }
}

function doAction(p, kind, raiseTo) {
  const toCall = G.currentBet - p.bet, betBefore = G.currentBet;
  p.actN = (p.actN || 0) + 1;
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
    p.last = p.allIn ? 'オールイン' : (wasBet ? 'ベット' : 'レイズ') + ' ' + fmtC(raiseTo);
    if (G.street === 0) G.potOpened = true;
  }
  if (G.street === 0 && kind !== 'fold' && !(kind === 'call' && toCall <= 0)) G.preActs.push({ id: p.id, kind });
  if (G.hist) {
    const act = kind === 'fold' ? 'fold' : kind === 'call' ? (toCall <= 0 ? 'check' : 'call') : (betBefore === 0 ? 'bet' : 'raise');
    G.hist.actions.push({ st: G.street, seat: p.id, pos: posOf(p.id), act, to: p.bet, allIn: p.allIn || undefined });
  }
  p.acted = true;
  G.toAct = next(G.players.indexOf(p));
  render();
  loop(true);
}

// 各席の前のチップを真ん中のポットへ動かしてから、次へ進む
function collectThen(fn) {
  const chips = document.querySelectorAll('.betchip');
  if (!chips.length) return fn();
  requestAnimationFrame(() => chips.forEach(c => { c.style.left = '50%'; c.style.top = isTilt() ? tiltPct(TILT.mid) + '%' : '50%'; c.style.opacity = '0'; }));
  later(fn, 420);
}

// 全員の手札が見えている状態で、残りのカードを全部試して勝率を出す（プリフロップは試す回数を絞る）
function exactEquity(live) {
  const used = new Set([...G.board, ...live.flatMap(p => p.cards)].map(ck));
  const rest = []; for (let r = 2; r <= 14; r++) for (let s = 0; s < 4; s++) if (!used.has(r * 4 + s)) rest.push({ r, s });
  const need = 5 - G.board.length, eq = live.map(() => 0);
  let n = 0;
  const score = (board) => {
    const vs = live.map(p => eval7(p.cards.concat(board)).v), m = Math.max(...vs);
    const ws = vs.filter(v => v === m).length;
    vs.forEach((v, i) => { if (v === m) eq[i] += 1 / ws; }); n++;
  };
  if (need === 0) score(G.board);
  else if (need <= 2) {
    for (let i = 0; i < rest.length; i++) {
      if (need === 1) { score(G.board.concat([rest[i]])); continue; }
      for (let j = i + 1; j < rest.length; j++) score(G.board.concat([rest[i], rest[j]]));
    }
  } else {
    for (let it = 0; it < 3000; it++) {
      for (let k = 0; k < need; k++) { const j = k + Math.floor(Math.random() * (rest.length - k)); [rest[k], rest[j]] = [rest[j], rest[k]]; }
      score(G.board.concat(rest.slice(0, need)));
    }
  }
  return live.map((p, i) => ({ id: p.id, eq: eq[i] / n }));
}

function nextStreet() { collectThen(nextStreetNow); }
// 勝率を入れ替える。先頭の人が変わったら（逆転）、その席の勝率の札を光らせる
function applyEquity(eq) {
  const lead = (list) => { if (!list) return null; const m = Math.max(...list.map(e => e.eq)); const t = list.filter(e => e.eq === m); return t.length === 1 ? t[0].id : null; };
  const before = lead(G.equity), after = lead(eq);
  G.equity = eq;
  if (before != null && after != null && before !== after) G.eqSwap = `${G.handNo}-${G.street}`;
}
function nextStreetNow() {
  for (const p of G.players) { p.bet = 0; p.acted = false; }
  G.currentBet = 0; G.minRaise = BB;
  G.street++;
  if (G.street === 1) { G.deck.pop(); G.board.push(G.deck.pop(), G.deck.pop(), G.deck.pop()); }
  else if (G.street === 2 || G.street === 3) { G.deck.pop(); G.board.push(G.deck.pop()); }
  else return showdown();
  for (const p of G.players) if (!p.folded && !p.allIn) p.last = '';
  G.toAct = next(G.button);
  const actors = G.players.filter(canAct);
  const runout = actors.length <= 1 && inHand().length >= 2;
  G.runSlow = null;
  if (runout) {
    inHand().forEach(p => p.showCards = true);
    const eq = exactEquity(inHand());
    // オールインの勝負（12/21）：ターンとリバーは少しためてめくり、めくり終わってから勝率を更新する
    if (G.equity && !REDUCED) { G.runSlow = G.street; later(() => { applyEquity(eq); render(); }, G.street === 1 ? 500 : 1150); }
    else applyEquity(eq);
  }
  render(); saveTour();
  later(loop, runout ? (G.street >= 2 && !REDUCED ? 2300 : 1700) : 350);
}

// ---------- 決着 ----------
function finishByFold() { collectThen(finishByFoldNow); }
function finishByFoldNow() {
  for (const p of G.players) p.bet = 0;
  const w = inHand()[0];
  const pot = potTotal();
  w.stack += pot; w.win = pot;
  endHand(`${w.human ? 'あなた' : w.name} が ${fmtC(pot)} を獲得（ほかの全員がフォールド）`);
}

function showdown() {
  if (hasSdv() && !SDV.on) sdvOpen();   // 卓を描き直す前に、今の位置を測っておく（オールインなら、もう切り替わっている）
  G.street = 4;
  const live = inHand();
  live.forEach(p => { p.showCards = true; p.res = eval7(p.cards.concat(G.board)); p.last = handNameOf(p.res); });
  G.equity = null;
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
    // 相手の持ち点を超えて賭けた分は、だれとも勝負していないので、戻るだけ（勝ちに数えない。12/24）
    if (contributors.length === 1) { contributors[0].stack += amount; contributors[0].back = amount; continue; }
    const best = Math.max(...elig.map(p => p.res.v));
    const winners = elig.filter(p => p.res.v === best);
    const share = Math.floor(amount / winners.length / 50) * 50;
    let rest = amount - share * winners.length;
    // 端数はボタンの左から近い勝者へ
    const order = winners.slice().sort((a, b) => ((a.id - G.button - 1 + NSEAT) % NSEAT) - ((b.id - G.button - 1 + NSEAT) % NSEAT));
    for (const w of order) { const add = share + (rest > 0 ? rest : 0); rest = 0; w.stack += add; w.win += add; }
  }
  // 勝ち負けは役の強さで決める。いちばん強い人が勝ち（同じなら引き分け）、ほかの人は点が一部入っても負け（12/24）
  const top = Math.max(...live.map(p => p.res.v)), tops = live.filter(p => p.res.v === top);
  live.forEach(p => { p.sdr = p.res.v !== top ? 'lose' : tops.length > 1 ? 'tie' : 'win'; });
  const ws = G.players.filter(p => p.win > 0).sort((a, b) => b.res.v - a.res.v);
  setSdFocus(ws[0].id);   // 勝った人の役の5枚を光らせる
  const txt = ws.map(w => `${w.human ? 'あなた' : w.name}（${handNameOf(w.res)}）${w.sdr === 'lose' ? '別のポット' : ''}+${fmtC(w.win)}`).join('、');
  endHand('ショーダウン：' + txt);
}

function endHand(text) {
  G.handOver = true;
  if (G.mode === 'real') tourAfterHand();
  recordHand();
  G.overText = text; if (G.tourOver) lsDel(LS_TOUR); else saveTour();
  render();
  // ショーダウンは演出を見せ終わってから、次へ進むボタンを出す（12/29）
  if (G.street === 4 && hasSdv()) { hideControls(); sdvFinish(afterHand); } else afterHand();
}
function afterHand() {
  showAfterHand();
  if (G.tourOver && G.tourOver.place === 1 && !REDUCED) champFx();   // 優勝：紙吹雪・「優勝」・王冠のあと終了画面へ（12/21）
  else if (G.tourOver) later(showTourEnd, 1500);   // ポットが動くのを見せてから終了画面へ
}
function showAfterHand() {
  hideControls();
  $('msg').textContent = hasSdv() ? '' : G.overText;   // 結果は、真ん中の表示とショーダウンの演出で出す（12/29）
  $('mainBtns').classList.add('hidden');
  $('afterBtns').classList.remove('hidden');
  $('bRebuy').classList.add('hidden');
  $('bNext').disabled = !!G.tourOver;
  showSimGrades();
  if (!G.tourOver) evStart(REDUCED ? 100 : G.street === 4 ? 300 : 1400);   // 全員が降りて決まったときは、チップが動き終わるのを待つ
}

// ---- 優勝の演出（12/21）：チップが全部流れ込む → 金色の紙吹雪 → 大きく「優勝」、あなたの席に金の王冠 → 終了画面（3〜4秒、タップで飛ばせる）----
const CROWN_SVG = `<svg class="crown" viewBox="0 0 40 28" aria-hidden="true"><path d="M5 24L3 7L12 15L20 3L28 15L37 7L35 24Z" fill="#e6c674" stroke="#6b4c16" stroke-width="1.6" stroke-linejoin="round"/><rect x="5" y="22" width="30" height="5" rx="1" fill="#c9a24a" stroke="#6b4c16" stroke-width="1.4"/><circle cx="20" cy="24.5" r="1.6" fill="#a3202c"/><circle cx="3" cy="6.5" r="2" fill="#e6c674" stroke="#6b4c16"/><circle cx="20" cy="3" r="2.2" fill="#e6c674" stroke="#6b4c16"/><circle cx="37" cy="6.5" r="2" fill="#e6c674" stroke="#6b4c16"/></svg>`;
function champFx() {
  const t = G.token;
  let done = false;
  const fx = $('champFx');
  const finish = () => { if (done || t !== G.token) return; done = true; fx.classList.remove('run'); fx.innerHTML = ''; $('table').classList.remove('champing'); showTourEnd(); };
  setTimeout(() => {
    if (t !== G.token) return;
    G.champFx = true; $('table').classList.add('champing'); render();
    let conf = '';
    for (let k = 0; k < 46; k++) {
      const col = ['#e6c674', '#c9a24a', '#f3dc9a', '#fff3c8', '#b38a3e'][k % 5];
      conf += `<i style="left:${Math.round(Math.random() * 100)}%;background:${col};animation-delay:${700 + Math.round(Math.random() * 1500)}ms;animation-duration:${1800 + Math.round(Math.random() * 1200)}ms;--r:${Math.round(Math.random() * 720 - 360)}deg;--x:${Math.round(Math.random() * 60 - 30)}px"></i>`;
    }
    fx.innerHTML = `<div class="champPic"></div><div class="champGlow"></div>${conf}<div class="champText"><b>優勝</b><small>${TABLES[G.table || 0].name}</small></div>`;
    fx.classList.add('run');
    fx.onclick = finish;
    setTimeout(finish, 4600);   // 絵が浮かび上がる（約1秒）→ 文字と紙吹雪（12/24）
  }, 700);   // まず最後のポットが流れ込むのを見せる
}

// ---- トーナメント：ハンドの終わりに、持ち点がなくなった人を抜けさせ、終わりかどうかを決める（12/17）----
function tourAfterHand() {
  const me = G.players[ME];
  G.maxStack = Math.max(G.maxStack, me.stack);
  const before = activeCount();
  // 同じハンドで何人も飛んだら、ハンドの始めの持ち点が多い人を上の順位にする
  const busted = G.players.filter(p => !p.out && p.stack <= 0).sort((a, b) => (b.stack + b.total) - (a.stack + a.total));
  busted.forEach((p, k) => { p.out = true; p.place = before - busted.length + 1 + k; p.note = ''; });
  const left = activeCount();
  if (me.out || left === 1) {
    if (!me.out) me.place = 1;
    const champ = G.players.find(p => !p.out);
    const prize = prizeOf(TABLES[G.table].fee, me.place, G.tableFree);
    G.tourOver = { place: me.place, of: NSEAT, hands: G.handNo, maxStack: G.maxStack, level: G.level, champion: champ ? champ.id : null, table: G.table, prize };
    const before = getRank(), res = applyPlace(before, me.place);
    G.rankRes = { before, after: res.st, delta: res.delta, change: res.change };
    lsSet(LS_RANK, JSON.stringify(res.st));
    // コイン：賞金と、はじめての昇級／昇段のごほうび（控えに足す。正本は記録から計算）
    let bonus = 0; const seenMax = +(lsGet('pokerRankMax') || 0); for (let i = seenMax + 1; i <= res.st.idx; i++) bonus += rankUpCoins(i);
    if (res.st.idx > seenMax) lsSet('pokerRankMax', String(res.st.idx));
    G.rankRes.bonus = bonus; setCoins(getCoins() + prize + bonus);
    if (G.hist) G.hist.tourEnd = G.tourOver;
  }
}
function showTourEnd() {
  const t = G.tourOver; if (!t) return;
  $('endTitle').textContent = t.place === 1 ? '優勝！' : `${t.of}人中 ${t.place}位`;
  const tb = TABLES[t.table || 0], fee = G.tableFree ? 0 : tb.fee;
  $('endCoins').innerHTML = `${tb.name}　<span class="nw">参加費 −${fee.toLocaleString()}</span>　<span class="nw">賞金 ${t.prize ? '＋' + t.prize.toLocaleString() : '0'}</span>` +
    (G.rankRes && G.rankRes.bonus ? `　<span class="nw">昇級・昇段 ＋${G.rankRes.bonus.toLocaleString()}</span>` : '') + `<br>🪙 <b id="endCoinNum">${getCoins().toLocaleString()}</b> コイン`;
  // 賞金があれば、コインが数え上がる（12/21）
  if (t.prize > 0 && !REDUCED) {
    const el = $('endCoinNum'), to = getCoins(), from = to - t.prize, t0 = performance.now() + 450;
    el.textContent = from.toLocaleString(); el.classList.add('counting');
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / 1100));
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))).toLocaleString();
      if (k < 1) requestAnimationFrame(step); else el.classList.remove('counting');
    };
    requestAnimationFrame(step);
  }
  $('endBody').innerHTML = `<div><small>ハンド数</small><b>${t.hands}</b></div><div><small>最高の持ち点</small><b>${t.maxStack.toLocaleString()}</b></div><div><small>最後のレベル</small><b>Lv${t.level}</b></div>`;
  $('endReview').innerHTML = tourReviewHTML();
  const rr = G.rankRes;
  if (rr) {
    const msg = rr.change === 'up' ? `<p class="rankUp">${RANK_NAMES[rr.after.idx]}に${rr.after.idx === 10 ? 'なりました' : rr.after.idx > 10 ? '昇段' : '昇級'}！</p>` :
      rr.change === 'down' ? `<p class="rankDown">${RANK_NAMES[rr.after.idx]}に降段…</p>` : '';
    $('endRank').innerHTML = msg + `<div class="rankDelta ${rr.delta > 0 ? 'plus' : rr.delta < 0 ? 'minus' : ''}">${rr.delta > 0 ? '＋' : rr.delta < 0 ? '−' : '±'}${Math.abs(rr.delta)} ポイント</div>` + rankHTML(rr.after);
  } else $('endRank').innerHTML = '';
  $('endBox').classList.remove('hidden');
  evStart(REDUCED ? 100 : 1700);   // コインが数え上がるのを待ってから、残りの採点を計算する
}
// 判断の振り返り：このトーナメントの採点をまとめる（表の採点＋計算の目安）
function tourReviewHTML() {
  const cnt = { '◎': 0, '○': 0, '✕': 0 }, bad = []; let running = 0;
  for (const h of (G.tourHists || [])) {
    running += evLeft(h.id);
    for (const g of (h.grades || [])) {
      if (!g || !g.mark) continue; cnt[g.mark]++;
      const cards = h.hero.cards.map(c => (c[0] === 'T' ? '10' : c[0]) + ({ s: '♠', h: '♥', d: '♦', c: '♣' })[c[1]]).join(' ');
      if (g.spot === 'sim' && g.loss > 0) bad.push({ loss: g.loss, txt: `ハンド${h.handNo}（${cards}）${STREET_JA[g.street]}の${g.label || kindLabel(g.kind)}：一番いい行動より ${g.loss}BB 損` });
      else if (g.spot !== 'sim' && g.mark === '✕') bad.push({ loss: 2.5, txt: `ハンド${h.handNo}（${g.hand}、${g.pos}）プリフロップの${kindLabel(g.kind)}：${g.why ? '表では' + g.why : '表とちがう'}` });
    }
  }
  const tot = cnt['◎'] + cnt['○'] + cnt['✕'];
  if (!tot && running) return '<h4>判断の振り返り</h4><p class="status">計算中です…</p>';
  if (!tot) return '<p class="status">採点できた行動はありませんでした</p>';
  bad.sort((a, b) => b.loss - a.loss);
  return `<h4>判断の振り返り</h4><div class="endMarks"><span class="good">◎ ${cnt['◎']}</span><span class="ok">○ ${cnt['○']}</span><span class="bad">✕ ${cnt['✕']}</span></div>` +
    (bad.length ? `<p class="endBadTitle">見直したい判断</p><ol class="endBad">${bad.slice(0, 3).map(b => `<li>${b.txt}</li>`).join('')}</ol>` : '<p class="status">大きな損はありませんでした</p>') +
    (running ? '<p class="status">残りの判断を計算中です…</p>' : '');
}
function kindLabel(k) { return k === 'fold' ? 'フォールド' : k === 'call' ? 'コール' : 'レイズ'; }
function updateModeLabel() {
  if (G.mode !== 'real') { $('modeLabel').textContent = '練習モード'; return; }
  const left = HANDS_PER_LEVEL - ((G.handNo - 1) % HANDS_PER_LEVEL);
  $('modeLabel').innerHTML = `Lv${G.level} ${SB}/${BB}${G.level < LEVELS.length ? `<small> あと${left}</small>` : ''}`;
}

// =========================================================
// ハンド履歴の保存（まず iPhone に未送信として置き、まとめて poker-data へ送る）
// =========================================================
const LS_PENDING = 'pokerPending', LS_HANDCACHE = 'pokerHandCache';
const SEND_EVERY = 10;
function getPending() { try { return JSON.parse(lsGet(LS_PENDING) || '[]'); } catch (e) { return []; } }
function setPending(a) { lsSet(LS_PENDING, JSON.stringify(a)); updatePendingLabel(); }
// ---- 常連ごとの記録と二つ名（12/17）----
// 正本は poker-data（GitHub）のハンドの記録。各席に「誰が座っていたか（who）」が入っているので、そこから集計し直す。
// この iPhone の中の集計は、すぐ表示するための控え（消えても、次に開いたときに作り直される）
const LS_BOOK = 'pokerBook', LS_NICKSEEN = 'pokerNickSeen', NICK_AT = 40;   // 二つ名は、同じ卓で 40 ハンド打ったらつく
function getBook() { try { return JSON.parse(lsGet(LS_BOOK) || '{}'); } catch (e) { return {}; } }
function getNickSeen() { try { return JSON.parse(lsGet(LS_NICKSEEN) || '{}'); } catch (e) { return {}; } }
// ---- 段級位（12/17）：トーナメントの順位でポイントが動く。10級〜九段。級は30ポイントで上がる。段は降格あり（初段からは落ちない）----
const RANK_NAMES = ['10級', '9級', '8級', '7級', '6級', '5級', '4級', '3級', '2級', '1級', '初段', '二段', '三段', '四段', '五段', '六段', '七段', '八段', '九段'];
const KYU_PT = [0, 40, 25, 15, 5, 0, 0], KYU_NEED = 30, LS_RANK = 'pokerRank';
const danNeed = (d) => 100 + 50 * (d - 1);                         // d 段から次の段へ必要なポイント
const danPt = (place, d) => [0, 40, 25, 10, 0, -(10 + 5 * d), -(20 + 5 * d)][place];
function applyPlace(st, place) {   // st = { idx: 0〜18, pts } → 新しい st と、ポイントの増減・昇段／降段
  let { idx, pts } = st, delta, change = null;
  if (idx < 10) {
    delta = KYU_PT[place] || 0; pts += delta;
    while (pts >= KYU_NEED && idx < 10) { pts -= KYU_NEED; idx++; change = 'up'; if (idx === 10) { pts = danNeed(1) / 2; break; } }
  } else {
    const d = idx - 9; delta = danPt(place, d); pts += delta;
    if (idx < 18 && pts >= danNeed(d)) { idx++; pts = danNeed(d + 1) / 2; change = 'up'; }
    else if (pts < 0) { if (d > 1) { idx--; pts = danNeed(d - 1) / 2; change = 'down'; } else pts = 0; }
  }
  return { st: { idx, pts }, delta, change };
}
function rankNeed(st) { return st.idx < 10 ? KYU_NEED : st.idx < 18 ? danNeed(st.idx - 9) : null; }
function getRank() { try { return JSON.parse(lsGet(LS_RANK)) || { idx: 0, pts: 0 }; } catch (e) { return { idx: 0, pts: 0 }; } }
function rankFromHands(hands) {
  let st = { idx: 0, pts: 0 };
  for (const h of hands) if (h.tourEnd && h.mode === 'real') st = applyPlace(st, h.tourEnd.place).st;
  return st;
}
function rankHTML(st) {
  const need = rankNeed(st);
  return `<div class="rankName">${RANK_NAMES[st.idx]}</div>` + (need ? `<div class="rankBar"><i style="width:${Math.round(clamp(st.pts / need, 0, 1) * 100)}%"></i></div><div class="rankPts">${st.pts} / ${need} ポイント</div>` : '<div class="rankPts">最高位</div>');
}
function updateRankBox() { const el = $('rankBox'); if (el) el.innerHTML = `<small>あなたの段級位</small>` + rankHTML(getRank()); }

// ---- コインと卓（12/17）----
// コインはずっと貯まる持ち物（アプリの中だけ）。トーナメントの参加費を払い、3位までが賞金をもらう（1位 50%・2位 30%・3位 20%）
// 入り口：実績のごほうび・毎日のボーナス（遊んだ日ごと）・昇級／昇段（はじめてその段級位になったとき）
// 正本は GitHub のハンドの記録（各トーナメントの参加費と結果）。アプリを開くたびに計算し直す
const START_COINS = 1000, DAILY_COINS = 100, PRIZE_SHARE = [0.5, 0.3, 0.2], LS_COINS = 'pokerCoins';
// 上の卓ほど強い人が座りやすい（6万ハンドの測定で勝っていた順。tools/type-strength.js）
const STRONG10 = ['kuroki', 'mori', 'matsumoto', 'fujita', 'yamamoto', 'ogawa', 'yoshida', 'nakamura', 'takahashi', 'ishii'];
const TABLES = [
  { name: '初級卓', fee: 100, minRank: 0, weight: () => 1 },
  { name: '中級卓', fee: 500, minRank: 9, weight: (r) => r.type === 'ついてくる' ? 0.5 : 1 },
  { name: '上級卓', fee: 2000, minRank: 12, weight: (r) => STRONG10.includes(r.id) ? 1 : 0.1 },
  { name: '名人卓', fee: 10000, minRank: 15, weight: (r) => STRONG10.slice(0, 6).includes(r.id) ? 1 : 0 },
];
const ACH_COINS = { t1: 200, t2: 500, t3: 1000, t4: 500, t5: 500, r1: 300, r2: 500, r3: 1000, r4: 2000, r5: 5000, h1: 300, h2: 500, h3: 1000,
  b1: 300, b2: 300, b3: 300, p1: 500, p2: 500, p3: 500, p4: 1000, n1: 300, n2: 500, n3: 1000, n4: 500 };
const rankUpCoins = (idx) => idx < 10 ? 50 : 200 * (idx - 9);      // 昇級 50、d 段に初めて上がったとき 200×d
const jstDay = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const prizeOf = (fee, place, free) => place <= 3 ? Math.round(6 * fee * PRIZE_SHARE[place - 1] * (free ? 0.5 : 1)) : 0;
function coinsFrom(hands, got) {   // hands：古い順
  let c = START_COINS; const days = new Set(), tours = new Set(); let st = { idx: 0, pts: 0 }, mx = 0;
  for (const h of hands) {
    days.add(jstDay(h.t));
    if (h.mode === 'real' && h.tour && h.tour.fee !== undefined && !tours.has(h.tour.id)) { tours.add(h.tour.id); if (!h.tour.free) c -= h.tour.fee; }
    if (h.tourEnd && h.mode === 'real') {
      c += h.tourEnd.prize || 0;
      st = applyPlace(st, h.tourEnd.place).st; while (mx < st.idx) { mx++; c += rankUpCoins(mx); }
    }
  }
  c += days.size * DAILY_COINS;
  for (const k in got) c += ACH_COINS[k] || 0;
  for (const m of allMinis()) c += m.net || 0;   // ミニゲームの増減（12/17）
  return c;
}
// ---- ミニゲーム（12/17）：コインを賭けて遊ぶ。記録はハンドと同じ道（未送信→poker-data の hands/）で送り、kind:'mini' で区別する ----
// ハンドの集計は result のある記録だけを使うので、ミニゲームの記録はそちらに混ざらない
function allMinis() {
  const all = [].concat(...Object.values(getHandCache()), getPending()), seen = new Set();
  return all.filter(m => m && m.kind === 'mini' && !seen.has(m.id) && seen.add(m.id));
}
const CH = { bets: [50, 100, 500, 1000], bet: 100, busy: false, tera: 0.04 };   // 丁半：当たったら儲けから寺銭 4 分（本来の丁半の原則）
function diceSVG(n) {
  const P = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] }[n];
  return `<svg viewBox="0 0 100 100"><rect x="4" y="4" width="92" height="92" rx="18" fill="#f6efe0" stroke="#bba77e" stroke-width="3"/>${P.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${n === 1 ? 13 : 9}" fill="${n === 1 ? '#b3261e' : '#2a1d12'}"/>`).join('')}</svg>`;
}
function showMini() { $('start').classList.add('hidden'); $('mini').classList.remove('hidden'); showMiniMenu(); }
function renderChohan(msg) {
  const coins = getCoins();
  const shown = CH.busy ? CH.before - CH.bet : coins;   // 壺を開けるまでは、賭け金を払っただけの数を見せる（結果が先に分からないように）
  if (CH.bet > coins) CH.bet = [...CH.bets].reverse().find(b => b <= coins) || CH.bets[0];
  $('chCoins').innerHTML = `🪙 <b>${shown.toLocaleString()}</b> コイン`;
  $('chBets').innerHTML = CH.bets.map(b => `<button class="ghost pill ${b === CH.bet ? 'on' : ''}" data-chbet="${b}" ${b > coins ? 'disabled' : ''}>${b.toLocaleString()}</button>`).join('');
  const win = CH.bet + Math.round(CH.bet * (1 - CH.tera));
  $('chNote').textContent = coins < CH.bets[0] ? 'コインが足りません' : `当たると ${win.toLocaleString()}（賭け金 ${CH.bet.toLocaleString()} ＋ 儲けから寺銭 4 分を引いた ${(win - CH.bet).toLocaleString()}）`;
  if (msg !== undefined) $('chMsg').innerHTML = msg;
  const hist = allMinis().filter(m => m.game === 'chohan' && !(CH.busy && m.id === CH.cur)).slice(-8).reverse();
  $('chHist').innerHTML = hist.map(m => `<span class="${m.net > 0 ? 'plus' : 'minus'}">${m.dice[0]}・${m.dice[1]} ${(m.dice[0] + m.dice[1]) % 2 ? '半' : '丁'}</span>`).join('');
  document.querySelectorAll('[data-pickch]').forEach(b => b.disabled = CH.busy || coins < CH.bets[0]);
}
function resetChohan() {
  CH.done = false; $('chResult').classList.add('hidden'); $('mini').classList.remove('chDone');
  $('chBowl').classList.remove('open'); $('chDice').classList.add('hide'); $('chDice').innerHTML = '';
  renderChohan('賭けるコインを選んで、丁か半を押す');
}
function playChohan(pick) {
  if (CH.busy || CH.done) return; const bet = CH.bet;
  if (getCoins() < bet) return;
  CH.busy = true; CH.before = getCoins();
  const d = [rndInt(1, 6), rndInt(1, 6)], han = (d[0] + d[1]) % 2 === 1, hit = (pick === '半') === han;
  const net = hit ? Math.round(bet * (1 - CH.tera)) : -bet;
  // 先に記録してからコインを動かす（途中でアプリを閉じても記録が残るように）
  const rec = { v: 1, kind: 'mini', game: 'chohan', id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: new Date().toISOString(), bet, pick, dice: d, net };
  CH.cur = rec.id;
  const a = getPending(); a.push(rec); setPending(a); if (a.length >= SEND_EVERY) sendPending();
  setCoins(getCoins() + net);
  $('chMsg').innerHTML = `「${pick}」に ${bet.toLocaleString()}`;
  const bowl = $('chBowl'); bowl.classList.remove('open'); bowl.classList.add('shake'); $('chDice').classList.add('hide');
  $('chDice').innerHTML = diceSVG(d[0]) + diceSVG(d[1]);
  renderChohan();
  setTimeout(() => {
    bowl.classList.remove('shake'); bowl.classList.add('open'); $('chDice').classList.remove('hide');
    const sum = d[0] + d[1], name = d[0] === d[1] ? 'ゾロ目' : '';
    setTimeout(() => {
      CH.busy = false; CH.done = true; renderChohan('');
      // 結果を画面の真ん中に大きく出す。「もう一回」で最初の状態に戻る（12/17）
      $('chResult').innerHTML = `<div class="chRes ${hit ? 'win' : 'lose'}"><small>${d[0]}・${d[1]}（${sum}）${name ? ' ' + name : ''}　${han ? '半' : '丁'}</small>
        <b>${hit ? '当たり' : 'はずれ'}</b><span>${hit ? '＋' + net.toLocaleString() : '−' + bet.toLocaleString()} コイン</span>
        <button id="chAgain" class="act call">もう一回</button></div>`;
      $('chResult').classList.remove('hidden'); $('mini').classList.add('chDone');
      $('chAgain').onclick = resetChohan;
    }, 450);
  }, 900);
}

// ---- ミニゲーム：ビデオポーカー（ジャックス・オア・ベター 9/6、12/17）----
// 払い戻しは賭け金の何倍か（賭け金込み）。全 2,598,960 通りを計算して、最善の打ち方で戻り率 99.54%（tools/videopoker/vp.c）
const VP_PAY = [['ロイヤルフラッシュ', 800], ['ストレートフラッシュ', 50], ['フォーカード', 25], ['フルハウス', 9], ['フラッシュ', 6], ['ストレート', 4], ['スリーカード', 3], ['ツーペア', 2], ['ジャックス・オア・ベター', 1]];
const VP = { bet: 100, phase: 'bet', hand: [], hold: [false, false, false, false, false], deck: [] };
function vpCat(h) {   // 返すのは VP_PAY の番号（役なしは -1）
  const cnt = {}, suits = new Set(h.map(c => c.s)); let mask = 0;
  for (const c of h) { cnt[c.r] = (cnt[c.r] || 0) + 1; mask |= 1 << c.r; }
  const v = Object.values(cnt).sort((a, b) => b - a), fl = suits.size === 1;
  let st = false; if (v.length === 5) { const lo = Math.min(...h.map(c => c.r)), hi = Math.max(...h.map(c => c.r)); st = hi - lo === 4 || mask === ((1 << 14) | (1 << 2) | (1 << 3) | (1 << 4) | (1 << 5)); }
  if (st && fl) return mask === (0x1F << 10) ? 0 : 1;
  if (v[0] === 4) return 2; if (v[0] === 3 && v[1] === 2) return 3; if (fl) return 4; if (st) return 5; if (v[0] === 3) return 6;
  if (v[0] === 2 && v[1] === 2) return 7;
  if (v[0] === 2 && Object.keys(cnt).some(r => cnt[r] === 2 && +r >= 11)) return 8;
  return -1;
}
function pushMini(rec) { const a = getPending(); a.push(rec); setPending(a); if (a.length >= SEND_EVERY) sendPending(); }
function renderVP(msg) {
  const coins = getCoins();
  if (VP.phase === 'bet' && VP.bet > coins) VP.bet = [...CH.bets].reverse().find(b => b <= coins) || CH.bets[0];
  $('chCoins').innerHTML = `🪙 <b>${coins.toLocaleString()}</b> コイン`;
  const hit = VP.phase === 'done' ? vpCat(VP.hand) : null;
  $('vpPay').innerHTML = VP_PAY.map(([n, m], i) => `<div class="${hit === i ? 'hit' : ''}"><span>${n}</span><b>${(m * VP.bet).toLocaleString()}</b></div>`).join('');
  $('vpCards').innerHTML = [0, 1, 2, 3, 4].map(i => {
    const c = VP.hand[i]; if (!c) return `<div class="vpSlot">${cardHTML(null, 'back')}</div>`;
    return `<div class="vpSlot ${VP.hold[i] ? 'held' : ''}" data-vpi="${i}">${cardHTML(c)}<small>${VP.hold[i] ? '残す' : VP.phase === 'draw' ? '' : ''}</small></div>`;
  }).join('');
  $('vpBets').innerHTML = CH.bets.map(b => `<button class="ghost pill ${b === VP.bet ? 'on' : ''}" data-vpbet="${b}" ${b > coins || VP.phase !== 'bet' ? 'disabled' : ''}>${b.toLocaleString()}</button>`).join('');
  $('vpGo').textContent = VP.phase === 'draw' ? '交換する' : '配る';
  $('vpGo').disabled = VP.phase === 'bet' && coins < VP.bet;
  if (msg !== undefined) $('vpMsg').innerHTML = msg;
}
function vpGo() {
  if (VP.phase === 'bet') {
    const bet = VP.bet; if (getCoins() < bet) return;
    VP.deck = newDeck(); VP.hand = VP.deck.splice(0, 5); VP.hold = [false, false, false, false, false]; VP.phase = 'draw';
    VP.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    // 賭け金は配った時点で記録して払う（途中で閉じても戻らない）
    pushMini({ v: 1, kind: 'mini', game: 'vp', step: 'bet', id: VP.id + 'b', t: new Date().toISOString(), bet, net: -bet });
    setCoins(getCoins() - bet);
    const now = vpCat(VP.hand);
    renderVP(now >= 0 ? `今の役：<b>${VP_PAY[now][0]}</b>。残すカードをタップして「交換する」` : '残すカードをタップして「交換する」');
    $('vpCards').classList.remove('deal'); void $('vpCards').offsetWidth; $('vpCards').classList.add('deal');
  } else if (VP.phase === 'draw') {
    const first = VP.hand.slice();
    VP.hand = VP.hand.map((c, i) => VP.hold[i] ? c : VP.deck.shift());
    const k = vpCat(VP.hand), mult = k >= 0 ? VP_PAY[k][1] : 0, win = mult * VP.bet;
    pushMini({ v: 1, kind: 'mini', game: 'vp', step: 'draw', id: VP.id + 'd', t: new Date().toISOString(), bet: VP.bet,
      first: first.map(c => c.r * 4 + c.s), hold: VP.hold.map(x => x ? 1 : 0), final: VP.hand.map(c => c.r * 4 + c.s), cat: k, net: win });
    if (win) setCoins(getCoins() + win);
    VP.phase = 'done'; renderVP('');
    $('vpResult').innerHTML = `<div class="chRes ${win > VP.bet ? 'win' : win === VP.bet ? 'even' : 'lose'}"><b>${k >= 0 ? VP_PAY[k][0] : '役なし'}</b>
      <span>${win ? `${win.toLocaleString()} 戻り（${win - VP.bet >= 0 ? '＋' : '−'}${Math.abs(win - VP.bet).toLocaleString()}）` : `−${VP.bet.toLocaleString()} コイン`}</span>
      <button id="vpAgain" class="act call">もう一回</button></div>`;
    $('vpResult').classList.remove('hidden'); $('mini').classList.add('vpDone');
    $('vpAgain').onclick = resetVP;
  }
}
function resetVP() { VP.phase = 'bet'; VP.hand = []; $('vpResult').classList.add('hidden'); $('mini').classList.remove('vpDone'); renderVP('賭けるコインを選んで「配る」'); }
// ミニゲームを選ぶ画面（12/24）：ホームからは必ずここに来る。ゲームを足すときは、ここに1行足す
const MINIS = [
  { id: 'chohan', name: '丁半', sub: 'サイコロ2つの合計が<br>偶数か奇数かを当てる', art: () => `<span class="aDie a1">${diceSVG(3)}</span><span class="aDie a2">${diceSVG(5)}</span><i class="aBowl"></i>` },
  { id: 'vp', name: 'ビデオポーカー', sub: '1人で遊ぶ<br>1回交換して役を作る', art: () => miniFan([[14, 1], [13, 1], [12, 1], [11, 1], [10, 1]]) },
  { id: 'draw', name: '5カードドロー', sub: '常連5人と勝負<br>1回交換して役をくらべる', art: () => ['kuroki', 'saito', 'ogawa'].map((w, i) => `<span class="aFace f${i}">${faceOf(w)}</span>`).join('') },
];
const miniFan = (cs) => `<span class="aFan">${cs.map(([r, s], i) => `<span style="--i:${i - (cs.length - 1) / 2}">${cardHTML({ r, s })}</span>`).join('')}</span>`;
function showMiniMenu() {
  MG = null;
  $('miniTitle').textContent = 'ミニゲーム'; $('btnMiniBack').textContent = '‹ ホーム';
  ['chPanel', 'vpPanel', 'drPanel'].forEach(id => $(id).classList.add('hidden')); $('mgMenu').classList.remove('hidden');
  $('chCoins').innerHTML = `🪙 <b>${getCoins().toLocaleString()}</b> コイン`;
  const seat = typeof drSaved === 'function' ? drSaved() : null;
  $('mgMenu').innerHTML = MINIS.map(g => `<button class="mgCard ${g.id}" data-mg="${g.id}"><span class="mgArt">${g.art()}</span><span class="mgTxt"><b>${g.name}</b><small>${g.sub}</small>${g.id === 'draw' && seat ? '<em>座ったままの卓があります</em>' : ''}</span></button>`).join('');
}
let MG = null;   // 今開いているミニゲーム（null は選ぶ画面）
function showMiniGame(g) {
  const def = MINIS.find(m => m.id === g); if (!def || CH.busy) return;
  MG = g;
  if (CH.done) resetChohan(); if ($('mini').classList.contains('vpDone')) resetVP();
  $('miniTitle').textContent = def.name; $('btnMiniBack').textContent = '‹ ミニゲーム'; $('mgMenu').classList.add('hidden');
  $('chPanel').classList.toggle('hidden', g !== 'chohan'); $('vpPanel').classList.toggle('hidden', g !== 'vp'); $('drPanel').classList.toggle('hidden', g !== 'draw');
  if (g === 'draw') $('drArt').innerHTML = def.art();
  if (g === 'vp') renderVP(); else if (g === 'draw') renderDrawLobby(); else renderChohan();
}

function getCoins() { const v = +lsGet(LS_COINS); return isFinite(v) && lsGet(LS_COINS) !== null ? v : START_COINS; }
function setCoins(v) { lsSet(LS_COINS, String(v)); updateCoinBox(); }
function updateCoinBox() { const el = $('coinBox'); if (el) el.innerHTML = `<i class="gCoin"></i><b>${getCoins().toLocaleString()}</b>`; }
// ---- 練習モードの相手を選ぶ（12/17）：二つ名がついた人だけ指名できる。指名しない席はランダム ----
const LS_PICK = 'pokerPick';
const PK = { picks: [null, null, null, null, null], slot: null };
function getLastPick() { try { const a = JSON.parse(lsGet(LS_PICK) || 'null'); return Array.isArray(a) && a.length === 5 ? a : null; } catch (e) { return null; } }
function showPicker() { PK.picks = [null, null, null, null, null]; PK.slot = null; renderPicker(); $('pickBox').classList.remove('hidden'); }
function renderPicker() {
  const book = getBook();
  $('pickSeats').innerHTML = PK.picks.map((id, i) => {
    const r = id && ROSTER.find(x => x.id === id), b = id && book[id];
    return `<button class="pkSeat ${PK.slot === i ? 'on' : ''}" data-slot="${i}">${r ? `<span class="pkFace">${faceOf(r.id)}</span><b>${r.name}</b>` : '<span class="pkFace pkRand">？</span><b>ランダム</b>'}</button>`;
  }).join('');
  const last = getLastPick();
  $('pickLast').disabled = !last || !last.some(Boolean);
  if (PK.slot === null) { $('pickList').innerHTML = '<p class="pkHint">席をタップすると、その席に座る人を選べます。選ばなかった席はランダムです</p>'; return; }
  const items = ROSTER.map(r => {
    const b = book[r.id] || { hands: 0 }, open = !!b.nick, used = PK.picks.includes(r.id) && PK.picks[PK.slot] !== r.id;
    if (open) return `<button class="pkItem ${used ? 'used' : ''}" data-pick="${r.id}" ${used ? 'disabled' : ''}><span class="pkFace">${faceOf(r.id)}</span><b>${r.name}</b><small>${b.nick}${r.name}</small></button>`;
    if (b.hands > 0) return `<button class="pkItem lock" disabled><span class="pkFace">${faceOf(r.id)}</span><b>${r.name}</b><small>あと ${Math.max(0, NICK_AT - b.hands)} ハンド</small></button>`;
    return '<button class="pkItem lock" disabled><span class="pkFace pkRand">？</span><b>？？</b><small>未対戦</small></button>';
  });
  $('pickList').innerHTML = `<button class="pkItem" data-pick=""><span class="pkFace pkRand">？</span><b>ランダム</b><small>&nbsp;</small></button>` + items.join('');
}
function startPicked() {
  lsSet(LS_PICK, JSON.stringify(PK.picks));
  $('pickBox').classList.add('hidden');
  startGame('practice', 0, PK.picks.slice());
}

function showTables() {
  const rank = getRank().idx, coins = getCoins();
  $('tableList').innerHTML = TABLES.map((t, i) => {
    const okRank = rank >= t.minRank, okCoin = coins >= t.fee, free = i === 0 && !okCoin;
    const why = !okRank ? `${RANK_NAMES[t.minRank]}以上で入れます` : !okCoin && !free ? 'コインが足りません' : free ? 'コインが足りないので無料で入れます（賞金は半分）' : '';
    return `<button class="tbl ${okRank && (okCoin || free) ? '' : 'lock'}" data-tbl="${i}" ${okRank && (okCoin || free) ? '' : 'disabled'}>
      <b>${t.name}</b><span>参加費 ${free ? '<s>' + t.fee.toLocaleString() + '</s> 0' : t.fee.toLocaleString()}　1位 ${prizeOf(t.fee, 1, free).toLocaleString()}</span>${why ? `<small>${why}</small>` : ''}</button>`;
  }).join('');
  $('tableBox').classList.remove('hidden');
}

// ---- 実績（12/17）：GitHub のハンドの記録から計算する。もらえたら画面の上にお知らせ ----
const ACH = [
  ['t1', 'トーナメント', 'はじめの一歩', 'トーナメントを1回終える'],
  ['t2', 'トーナメント', '初優勝', 'トーナメントで優勝する'],
  ['t3', 'トーナメント', '常勝', 'トーナメントで5回優勝する'],
  ['t4', 'トーナメント', '安定感', '3回続けて3位以内に入る'],
  ['t5', 'トーナメント', 'チップリーダー', 'トーナメントで持ち点 30,000 に届く'],
  ['r1', '段級位', '1級', '1級になる'], ['r2', '段級位', '初段', '初段になる'], ['r3', '段級位', '三段', '三段になる'], ['r4', '段級位', '五段', '五段になる'], ['r5', '段級位', '九段', '九段になる'],
  ['h1', '役', '満員御礼', 'フルハウスで勝つ'], ['h2', '役', '四枚そろい', 'フォーカードで勝つ'], ['h3', '役', '奇跡の並び', 'ストレートフラッシュで勝つ'],
  ['b1', '勝負', '大きな山', '100BB 以上のポットをとる'], ['b2', '勝負', 'ハッタリ成功', '役なしでリバーに賭けて、相手を降ろす'], ['b3', '勝負', 'それもポーカー', 'AA で負ける'],
  ['p1', '練習', '百の◎', '◎を 100 個とる'], ['p2', '練習', '十連◎', '◎を 10 回続けてとる'], ['p3', '練習', '千ハンド', '1,000 ハンド遊ぶ'], ['p4', '練習', '五千ハンド', '5,000 ハンド遊ぶ'],
  ['n1', '常連', 'はじめての二つ名', '常連のだれかに二つ名がつく'], ['n2', '常連', '人を見る目', '8人の二つ名を見つける'], ['n3', '常連', '全員知っている', '16 人全員の二つ名を見つける'], ['n4', '常連', '腐れ縁', '同じ人と 200 ハンド打つ'],
];
const LS_ACH = 'pokerAch';
const parseCard = (t) => ({ r: RANKS.indexOf(t[0]) + 2, s: 'shdc'.indexOf(t[1]) });
function computeAch(hands, book, rankMax) {
  const got = {}, on = (id) => { got[id] = 1; };
  let tours = 0, wins = 0, top3run = 0, circles = 0, circleRun = 0;
  for (const h of hands) {
    const me = h.hero.seat, r = h.result, bb = (h.blinds && h.blinds[1]) || 100;
    if (h.tourEnd && h.mode === 'real') { tours++; if (h.tourEnd.place === 1) wins++; top3run = h.tourEnd.place <= 3 ? top3run + 1 : 0; if (top3run >= 3) on('t4'); if (h.tourEnd.maxStack >= 30000) on('t5'); }
    const myWin = r.winners.find(w => w.seat === me);
    const myHand = (r.handNames && r.handNames[me]) || (myWin && myWin.hand);
    if (myWin && r.showdown) { if (myHand === 'フルハウス') on('h1'); if (myHand === 'フォーカード') on('h2'); if (myHand === 'ストレートフラッシュ') on('h3'); }
    if (myWin && myWin.amt >= 100 * bb) on('b1');
    if (r.heroWent === 'won' && h.board.length === 5) {
      const lastAggr = h.actions.filter(a => a.st === 3 && (a.act === 'bet' || a.act === 'raise')).pop();
      if (lastAggr && lastAggr.seat === me && eval7(h.hero.cards.concat(h.board).map(parseCard)).cat === 0) on('b2');
    }
    if (h.hero.cards[0][0] === 'A' && h.hero.cards[1][0] === 'A' && r.showdown && !myWin) on('b3');
    for (const g of (h.grades || [])) { if (!g || !g.mark) continue; if (g.mark === '◎') { circles++; circleRun++; } else circleRun = 0; if (circleRun >= 10) on('p2'); }
  }
  if (tours >= 1) on('t1'); if (wins >= 1) on('t2'); if (wins >= 5) on('t3');
  if (rankMax >= 9) on('r1'); if (rankMax >= 10) on('r2'); if (rankMax >= 12) on('r3'); if (rankMax >= 14) on('r4'); if (rankMax >= 18) on('r5');
  if (circles >= 100) on('p1'); if (hands.length >= 1000) on('p3'); if (hands.length >= 5000) on('p4');
  const nicks = Object.values(book).filter(b => b.nick).length;
  if (nicks >= 1) on('n1'); if (nicks >= 8) on('n2'); if (nicks >= 16) on('n3');
  if (Object.values(book).some(b => b.hands >= 200)) on('n4');
  return got;
}
function rankMaxFrom(hands) { let st = { idx: 0, pts: 0 }, mx = 0; for (const h of hands) if (h.tourEnd && h.mode === 'real') { st = applyPlace(st, h.tourEnd.place).st; mx = Math.max(mx, st.idx); } return mx; }
// hands：記録（古い順）。quiet：お知らせを出さない（アプリを開いたときの作り直し）
function updateAch(hands, quiet) {
  const book = getBook(), got = computeAch(hands, book, rankMaxFrom(hands));
  let old = {}; try { old = JSON.parse(lsGet(LS_ACH) || '{}'); } catch (e) { }
  const fresh = Object.keys(got).filter(k => !old[k]);
  lsSet(LS_ACH, JSON.stringify(got)); updateAchBtn();
  if (!quiet) { fresh.forEach((id, k) => { const a = ACH.find(x => x[0] === id); later(() => toast(`🏅 実績「<b>${a[2]}</b>」をもらいました（🪙＋${ACH_COINS[id]}）`), 600 + k * 2600); });
    if (fresh.length) setCoins(coinsFrom(hands, got)); }
}
function localHands() {
  const all = [].concat(...Object.values(getHandCache()), getPending()); const seen = new Set();
  return all.filter(h => h && h.result && !seen.has(h.id) && seen.add(h.id)).sort((a, b) => (a.t < b.t ? -1 : 1));
}
function updateAchBtn() { let n = 0; try { n = Object.keys(JSON.parse(lsGet(LS_ACH) || '{}')).length; } catch (e) { } const b = $('btnAch'); if (b) { const sm = b.querySelector('small'); if (sm) sm.textContent = `${n}/${ACH.length}`; } }
function showAch() {
  let got = {}; try { got = JSON.parse(lsGet(LS_ACH) || '{}'); } catch (e) { }
  const groups = [...new Set(ACH.map(a => a[1]))];
  $('achBody').innerHTML = groups.map(g => `<h3>${g}</h3><div class="achGrid">` + ACH.filter(a => a[1] === g).map(a =>
    `<div class="ach ${got[a[0]] ? 'on' : ''}"><div class="achIcon">${got[a[0]] ? '🏅' : '🔒'}</div><b>${a[2]}</b><small>${a[3]}</small></div>`).join('') + '</div>').join('');
  $('start').classList.add('hidden'); $('ach').classList.remove('hidden');
}

// GitHub の記録（と、まだ送っていない分）から作り直す。アプリを開いたときに呼ぶ
async function rebuildBook() {
  try {
    const { hands } = await loadAllHands();
    hands.sort((a, b) => (a.t < b.t ? -1 : 1));
    lsSet(LS_RANK, JSON.stringify(rankFromHands(hands))); updateRankBox();
    const book = {}; for (const h of hands) addHandToBook(book, h);
    const seen = getNickSeen(); for (const k in book) if (book[k].nick) seen[k] = 1;   // 作り直しで見つかった二つ名は、お知らせを出さない
    lsSet(LS_BOOK, JSON.stringify(book)); lsSet(LS_NICKSEEN, JSON.stringify(seen));
    updateAch(hands, true);
    let got = {}; try { got = JSON.parse(lsGet(LS_ACH) || '{}'); } catch (e) { }
    // 続きのあるトーナメントで、参加費の入った記録（最初のハンド）がまだなければ、ここで引いておく
    const o = loadTour(), fee = o && !o.tableFree && !hands.some(h => h.tour && h.tour.id === o.tourId) ? TABLES[o.table].fee : 0;
    setCoins(coinsFrom(hands, got) - fee);
    lsSet('pokerRankMax', String(rankMaxFrom(hands)));
  } catch (e) { }
}
// 1ハンド終わるごとの更新（控えに足すだけ。正本はハンドの記録）
function bookAfterHand(h) {
  const book = getBook(), seen = getNickSeen();
  addHandToBook(book, h);
  const earned = h.seats.filter(st => st.who && book[st.who] && book[st.who].nick && !seen[st.who]).map(st => st.who);
  earned.forEach(w => seen[w] = 1);
  lsSet(LS_BOOK, JSON.stringify(book)); lsSet(LS_NICKSEEN, JSON.stringify(seen));
  earned.forEach((who, k) => { const r = ROSTER.find(x => x.id === who); later(() => toast(`${r.name}さんに二つ名がつきました：<b>${book[who].nick}${r.name}</b>`), 900 + k * 2600); });
}
function addHandToBook(book, h) {
  if (!h || !h.seats || !h.result) return;
  const shownWho = h.result.shown || {};
  for (const st of h.seats) {
    if (st.me || !st.who || st.sitOut || st.out) continue;
    const b = book[st.who] || (book[st.who] = { hands: 0, vpip: 0, pfr: 0, aggr: 0, calls: 0, faceBet: 0, foldBet: 0, sd: 0, bluff: 0, heroW: 0, heroL: 0 });
    b.hands++;
    const mine = h.actions.filter(a => a.seat === st.seat);
    const pre = mine.filter(a => a.st === 0 && a.act !== 'sb' && a.act !== 'bb');
    if (pre.some(a => a.act === 'call' || a.act === 'raise')) b.vpip++;
    if (pre.some(a => a.act === 'raise')) b.pfr++;
    for (let i = 0; i < h.actions.length; i++) {
      const a = h.actions[i]; if (a.seat !== st.seat || a.st < 1) continue;
      if (a.act === 'bet' || a.act === 'raise') b.aggr++; else if (a.act === 'call') b.calls++;
      const facing = h.actions.slice(0, i).some(x => x.st === a.st && (x.act === 'bet' || x.act === 'raise'));
      if (facing && a.act !== 'check') { b.faceBet++; if (a.act === 'fold') b.foldBet++; }
    }
    // ショーダウン：リバーで最後に賭けたのに役なしなら「ブラフが見えた」。自分（あなた）との勝ち負けも数える
    if (h.result && h.result.showdown && shownWho[st.seat]) {
      b.sd++;
      const lastAggr = h.actions.filter(a => a.st === 3 && (a.act === 'bet' || a.act === 'raise')).pop();
      const w = h.result.winners.some(x => x.seat === st.seat);
      const myHand = (h.result.handNames || {})[st.seat];
      if (lastAggr && lastAggr.seat === st.seat && myHand === 'ハイカード') b.bluff++;
      if (h.result.heroWent === 'showdown') { if (h.result.winners.some(x => x.seat === h.hero.seat)) b.heroW++; else if (w) b.heroL++; }
    }
    b.nick = b.hands >= NICK_AT ? nickOf(b, st.who) : null;
  }
}
// 実際の打ち方の数字から、一番目立つくせを二つ名にする（型そのものは見ない）
function nickOf(b, who) {
  if (who === 'kimura') return '仙人';   // 仙人だけは、くせではなく正体が二つ名になる
  const vp = b.vpip / b.hands, pf = b.pfr / b.hands, af = b.aggr / Math.max(1, b.calls), ftb = b.faceBet >= 8 ? b.foldBet / b.faceBet : null;
  const c = [
    ['石橋の', (0.17 - vp) * 6],
    ['底なしの', vp > 0.3 && pf < 0.14 ? (vp - 0.3) * 4 + (0.14 - pf) * 4 + 0.1 : -1],
    ['火の玉の', (pf - 0.25) * 6],
    ['ハッタリの', b.bluff >= 2 ? 0.25 + b.bluff * 0.08 : -1],
    ['逃げ足の', ftb !== null ? (ftb - 0.6) * 3 : -1],
    ['鉄の心臓の', ftb !== null ? (0.25 - ftb) * 3 : -1],
    ['仕掛け人の', af > 2.5 ? (af - 2.5) * 0.3 : -1],
  ].sort((a, b) => b[1] - a[1]);
  return c[0][1] > 0 ? c[0][0] : '職人の';
}
function toast(html) { const t = $('toast'); t.innerHTML = html; t.classList.remove('hidden'); t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); clearTimeout(G.toastT); G.toastT = setTimeout(() => t.classList.add('hidden'), 2400); }
function showProfile(who) {
  const r = ROSTER.find(x => x.id === who); if (!r) return;
  const b = getBook()[who] || { hands: 0 };
  const pcs = (a, n) => n ? Math.round(a / n * 100) + '%' : '—';
  const nick = b.nick ? `<p class="profNick">「${b.nick}${r.name}」</p>` : `<p class="profNick dim">二つ名：あと ${Math.max(0, NICK_AT - b.hands)} ハンドで分かります</p>`;
  $('profBody').innerHTML = `<div class="profFace">${faceOf(who)}</div><h3>${r.name}</h3>${nick}
    ${G.showType ? `<p class="profType">型：${r.type === '仙人' ? '？' : r.type}</p>` : ''}
    <div class="profGrid">
      <div><small>同じ卓で</small><b>${b.hands}</b><small>ハンド</small></div>
      <div><small>参加率</small><b>${pcs(b.vpip, b.hands)}</b></div>
      <div><small>レイズ率</small><b>${pcs(b.pfr, b.hands)}</b></div>
      <div><small>ベットに降りる</small><b>${pcs(b.foldBet, b.faceBet)}</b></div>
      <div><small>見えたブラフ</small><b>${b.bluff || 0}</b><small>回</small></div>
      <div><small>ショーダウンで</small><b>${b.heroW || 0}勝${b.heroL || 0}敗</b><small>あなたから見て</small></div>
    </div>`;
  $('profBox').classList.remove('hidden');
}

function recordHand() {
  const h = G.hist; if (!h || h.result) return;
  h.board = G.board.map(cardStr);
  h.result = {
    showdown: G.street === 4,
    winners: G.players.filter(p => p.win > 0).map(p => ({ seat: p.id, pos: posOf(p.id), amt: p.win, hand: p.res && G.street === 4 ? HAND_NAMES[p.res.cat] : null })),
    shown: G.street === 4 ? Object.fromEntries(G.players.filter(p => p.showCards && !p.human).map(p => [p.id, p.cards.map(cardStr)])) : {},
    heroNet: G.players[ME].stack - h.hero.start,
    heroWent: G.players[ME].folded ? 'fold' : (G.street === 4 ? 'showdown' : 'won'),
    handNames: G.street === 4 ? Object.fromEntries(G.players.filter(p => p.res && !p.folded).map(p => [p.id, HAND_NAMES[p.res.cat]])) : undefined,
  };
  if (G.reads) try { readsAdd(G.reads, h); } catch (e) { }
  try { bookAfterHand(h); } catch (e) { }
  later(() => { try { const hs = localHands(); if (!hs.some(x => x.id === h.id)) hs.push(h); updateAch(hs, false); } catch (e) { } }, 50);
  // 採点の計算がまだでも、先に採点なしで控える（12/25）。計算を待つ間にアプリを閉じると、そのハンド（トーナメントの最後なら順位と賞金も）が残らなかったため
  if (evLeft(h.id)) { GRADING.add(h.id); keepHist(h); } else queueHist(h);
}
// 採点を待っているハンドの id。採点が付くまで GitHub へは送らない。途中で閉じた分は、次に開いたとき evRestore() が戻す
const GRADING = new Set();
// 未送信の控えに入れる。同じハンドがもうあれば差し替える
function keepHist(h) {
  const copy = Object.assign({}, h); delete copy._queued;
  const a = getPending(), i = a.findIndex(x => x.id === h.id);
  if (i < 0) a.push(copy); else a[i] = copy;
  setPending(a); return a;
}
function queueHist(h) {
  if (h._queued) return; h._queued = true;
  GRADING.delete(h.id);
  if (keepHist(h).length >= SEND_EVERY) sendPending();
}
let sending = false;
async function sendPending() {
  const a = getPending().filter(h => !GRADING.has(h.id)); const token = lsGet(LS_TOKEN);
  if (!a.length || !token || sending) return;
  sending = true; updatePendingLabel('送信中…');
  try {
    const name = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '') + '_' + a[0].id + '.json';
    const body = JSON.stringify(a);
    let bin = ''; for (const b of new TextEncoder().encode(body)) bin += String.fromCharCode(b);
    const b64 = btoa(bin);
    const r = await fetch(dataUrl('hands/' + name), {
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      body: JSON.stringify({ message: `ハンド履歴 ${a.length}ハンド`, content: b64 }),
    });
    if (!r.ok) throw new Error(r.status === 403 || r.status === 404 ? '鍵に書き込みの許可がありません' : 'HTTP ' + r.status);
    // 送れた分だけ消す（送っている間に増えた分は残す）
    const sentIds = new Set(a.map(h => h.id));
    setPending(getPending().filter(h => !sentIds.has(h.id)));
    const cache = getHandCache(); cache[name] = a; setHandCache(cache);
    sending = false; updatePendingLabel();
  } catch (e) { sending = false; updatePendingLabel('送信できず：' + e.message); }
}
function updatePendingLabel(extra) {
  const n = getPending().length;
  const txt = (n ? `未送信 ${n}ハンド` : '') + (extra ? (n ? '・' : '') + extra : '');
  ['pendingTop', 'pendingStart'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = txt; });
}
// ---- 記録の控え（12/19）：GitHub の記録（ファイル名 → ハンドの配列）の控えは IndexedDB に置く ----
// localStorage（1サイト約5MB）に置いていたら満杯になり、未送信のハンドが黙って保存できず消えたため。
// 開いたときに IndexedDB から HC（メモリ上の控え）へ読み込み、以後は HC を読む。新しいファイルだけ IndexedDB に書き足す（ファイルは後から変わらない）
let HC = {}, hcDB = null;
const hcSaved = new Set();
function idbOpen() {
  return new Promise((ok, ng) => {
    const r = indexedDB.open('poker', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('hands');
    r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error);
  });
}
function hcWrite() {
  const keys = Object.keys(HC).filter(k => !hcSaved.has(k));
  if (!hcDB || !keys.length) return Promise.resolve();
  return new Promise(ok => {
    const tx = hcDB.transaction('hands', 'readwrite'), st = tx.objectStore('hands');
    for (const k of keys) st.put(HC[k], k);
    tx.oncomplete = () => { keys.forEach(k => hcSaved.add(k)); ok(); };
    tx.onerror = tx.onabort = () => ok();   // 書けなくても HC には残る（次に開いたとき GitHub から取り直す）
  });
}
const hcReady = (async () => {
  try {
    hcDB = await idbOpen();
    await new Promise((ok, ng) => {
      const tx = hcDB.transaction('hands'), rq = tx.objectStore('hands').openCursor();
      rq.onsuccess = () => { const c = rq.result; if (c) { if (!(c.key in HC)) HC[c.key] = c.value; hcSaved.add(c.key); c.continue(); } };
      tx.oncomplete = ok; tx.onerror = () => ng(tx.error);
    });
  } catch (e) { hcDB = null; }
  // 前の版の控え（localStorage）を IndexedDB へ移してから消し、localStorage を空ける
  try { const old = JSON.parse(lsGet(LS_HANDCACHE) || '{}'); for (const k in old) if (!(k in HC)) HC[k] = old[k]; } catch (e) { }
  await hcWrite();
  lsDel(LS_HANDCACHE);
})();
function getHandCache() { return HC; }
function setHandCache(c) { HC = c; hcWrite(); }

// =========================================================
// 分析（自分がどういうプレイヤーか）
// =========================================================
async function loadAllHands() {
  await hcReady;   // IndexedDB の控えを読み終わってから（読む前だと全部取り直してしまう）
  const token = lsGet(LS_TOKEN); const cache = getHandCache(); let note = '';
  if (token) {
    try {
      // 一覧は Git Trees API で取る（12/25）。contents の一覧は1フォルダ1,000件までしか返らず、それを超えると新しいスマホで記録が欠けるため（こちらは10万件まで）
      const r = await fetch(dataApi('/git/trees/HEAD:hands'), { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (r.status === 404) { /* まだ1回も送っていない */ }
      else if (!r.ok) throw new Error('HTTP ' + r.status);
      else {
        const j = await r.json();
        if (j.truncated) note = '記録が多すぎて、一部を読めていません';
        for (const f of j.tree) {
          if (!f.path.endsWith('.json') || cache[f.path]) continue;
          const g = await fetch(dataUrl('hands/' + f.path), { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' } });
          if (g.ok) cache[f.path] = JSON.parse(await g.text());
        }
        setHandCache(cache);
      }
    } catch (e) { note = 'GitHub から読めなかったので、この iPhone にある分だけで計算しています（' + e.message + '）'; }
  } else note = '鍵が未設定なので、この iPhone にある分だけで計算しています';
  const all = [].concat(...Object.values(cache), getPending());
  const seen = new Set(); const hands = all.filter(h => h && h.result && !seen.has(h.id) && seen.add(h.id));
  return { hands, note };
}

function analyze(hands) {
  const S = { n: hands.length, vpip: 0, pfr: 0, opp3: 0, did3: 0, sawFlop: 0, wtsd: 0, wsd: 0, aggr: 0, calls: 0, net: 0,
    marks: { '◎': 0, '○': 0, '✕': 0 }, graded: 0, misses: {}, simMarks: { '◎': 0, '○': 0, '✕': 0 }, simGraded: 0 };
  for (const h of hands) {
    const mine = h.actions.filter(a => a.seat === h.hero.seat && a.st === 0 && a.act !== 'sb' && a.act !== 'bb');
    if (mine.some(a => a.act === 'call' || a.act === 'raise' || a.act === 'bet')) S.vpip++;
    if (mine.some(a => a.act === 'raise')) S.pfr++;
    // 3ベット：自分の最初の行動の前に、ちょうど1回レイズがあった
    const pre = h.actions.filter(a => a.st === 0 && a.act !== 'sb' && a.act !== 'bb');
    const firstIdx = pre.findIndex(a => a.seat === h.hero.seat);
    if (firstIdx >= 0) {
      const raisesBefore = pre.slice(0, firstIdx).filter(a => a.act === 'raise').length;
      if (raisesBefore === 1) { S.opp3++; if (pre[firstIdx].act === 'raise') S.did3++; }
    }
    const foldedPre = mine.some(a => a.act === 'fold');
    if (!foldedPre && h.board.length >= 3) {
      S.sawFlop++;
      if (h.result.heroWent === 'showdown') { S.wtsd++; if (h.result.winners.some(w => w.seat === h.hero.seat)) S.wsd++; }
    }
    for (const a of h.actions) if (a.seat === h.hero.seat && a.st >= 1) { if (a.act === 'bet' || a.act === 'raise') S.aggr++; else if (a.act === 'call') S.calls++; }
    S.net += h.result.heroNet / ((h.blinds && h.blinds[1]) || 100);   // BB 単位（トーナメントはハンドごとに BB がちがう）
    for (const g of (h.grades || (h.grade ? [h.grade] : []))) {
      if (!g || !g.mark) continue;
      if (g.spot === 'sim') { S.simGraded++; S.simMarks[g.mark]++; continue; }
      S.graded++; S.marks[g.mark]++;
      if (g.mark === '✕') { const k = `${g.pos} の ${g.hand}`; S.misses[k] = (S.misses[k] || 0) + 1; }
    }
  }
  return S;
}

const pc = (a, b) => b ? Math.round(a / b * 100) : null;
const pcTxt = (a, b) => b ? pc(a, b) + '%' : '—';

async function showStats() {
  $('start').classList.add('hidden'); $('stats').classList.remove('hidden');
  $('statsBody').innerHTML = '<p class="status">読み込み中…</p>';
  await sendPending();
  const { hands, note } = await loadAllHands();
  G.statsHands = hands;
  renderStats();
  $('statsNote').textContent = note;
}

// トーナメントの成績（12/17）
function tourStatsHTML(hands) {
  const ends = hands.filter(h => h.tourEnd).map(h => h.tourEnd);
  if (!ends.length) return '';
  const n = ends.length, avg = ends.reduce((a, t) => a + t.place, 0) / n, wins = ends.filter(t => t.place === 1).length;
  const per = [1, 2, 3, 4, 5, 6].map(k => ends.filter(t => t.place === k).length), mx = Math.max(...per, 1);
  const hs = ends.map(t => t.hands).sort((a, b) => a - b);
  return `<h3>トーナメントの成績</h3>
    <div class="sgrid">
      <div class="scard"><small>回数</small><b>${n}</b></div>
      <div class="scard"><small>平均の順位</small><b>${avg.toFixed(2)}位</b><small>6人なので、ふつうは 3.5位</small></div>
      <div class="scard"><small>1位の割合</small><b>${pcTxt(wins, n)}</b><small>ふつうは 17%</small></div>
      <div class="scard"><small>終わるまでのハンド数</small><b>${hs[hs.length >> 1]}</b><small>中央の値</small></div>
      <div class="scard"><small>最高の持ち点</small><b>${Math.max(...ends.map(t => t.maxStack)).toLocaleString()}</b><small>最初は 10,000</small></div>
    </div>
    <div class="placebars">${per.map((c, k) => `<div><i style="height:${Math.round(c / mx * 100)}%"></i><b>${c}</b><small>${k + 1}位</small></div>`).join('')}</div>`;
}
// ---- 分析画面（12/21 作り直し）：結論（次に直すこと）→ 根拠（通信簿・間違える手）→ 詳しい数字 ----
// 上手い人の物差し：参加率・レイズ率・3ベット率は、ART/GTO の表どおりに6人全員が打つ卓を20万ハンド回して数えた値（tools/gto-stats.py）。
// ショーダウンまで行く率は表から出せないので、BlackRain79 の6人卓の目安（人間相手のオンライン）。
const AN_TARGET = {
  vpip: { name: '参加率', t: 24, src: '表どおり', wide: ['少し広い', '広すぎ', '少し狭い', '狭すぎ'] },
  pfr: { name: 'レイズ率', t: 19, src: '表どおり', wide: ['少し多い', '多すぎ', '少し少ない', '少なすぎ'] },
  three: { name: '3ベット率', t: 9, src: '表どおり', wide: ['少し多い', '多すぎ', '少し少ない', '少なすぎ'] },
  wtsd: { name: 'ショーダウンまで行く率', t: 27, src: '勝っている人の目安', wide: ['少し多い', '行きすぎ', '少し少ない', '降りすぎ'] },
};
const AN_MIN = 30;   // これより少ない回数では判断しない
const AN_TITLE = { vpip: ['参加する手が広い', '参加する手が狭い'], pfr: ['レイズで入りすぎ', 'レイズで入る回数が少ない'], three: ['3ベットが多すぎ', '3ベットが少ない'], wtsd: ['ショーダウンまで行きすぎ', '降りるのが早すぎ'] };
const PF_WHY = { '降りる手': 'フォールド', 'オールインする手': 'オールイン', 'コールする手': 'コール' };
const AN_TIP = {
  vpip: ['参加する手を絞る。席ごとの表の外の手は降りる。', '参加する手を広げる。特に後ろの席（CO・BTN）で。'],
  pfr: ['レイズで入る手が多い。表で「混ぜる手」はコールや降りも使う。', '参加するときは、コールよりレイズで入る。'],
  three: ['相手のレイズに、レイズし返す手を絞る。', '強い手と一部のブラフで、レイズし返す回数を増やす。'],
  wtsd: ['フロップを見たハンドの多くで最後まで行っている。ターン・リバーで勝ち目の薄い手は、降りる場面を増やす。', '降りるのが早すぎる。勝ち目のある手は最後まで見る。'],
};
function anJudge(key, a, b) {
  const T = AN_TARGET[key];
  if (b < AN_MIN) return { key, T, v: b ? Math.round(a / b * 100) : null, n: b, few: true, sev: 0 };
  const v = a / b * 100, r = v / T.t, hi = r >= 1, d = Math.abs(Math.log(r));
  const sev = d < Math.log(1.12) ? 0 : d < Math.log(1.35) ? 1 : 2;
  const word = sev === 0 ? 'ちょうどいい' : T.wide[(hi ? 0 : 2) + (sev - 1)];
  return { key, T, v: Math.round(v), n: b, hi, sev, d, word };
}
const AN_POS = new Set(['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB']);
const AN_ACT = { RFI: 'レイズ', call: 'コール', fold: 'フォールド', '3bet': '3ベット', '4bet': '4ベット', '5bet': '5ベット', '6bet': '6ベット' };
function spotJa(spot) {   // 'BB|HJ_RFI_BTN_call' → 'HJ レイズ → BTN コール'
  const h = (spot || '').split('|')[1] || '';
  if (!h) return '最初に参加する場面';
  const out = []; let cur = null;
  for (const t of h.split('_')) {
    if (AN_POS.has(t)) { cur = [t]; out.push(cur); }
    else if (cur && t !== 'small') cur.push(AN_ACT[t] || t);
  }
  return out.map(x => x.join(' ')).join(' → ') + ' のあと';
}
function frTxt(fr) {
  const r = fr.raise || 0, c = fr.call || 0, f = Math.max(0, 1 - r - c);
  return [['レイズ', r], ['コール', c], ['フォールド', f]].filter(x => x[1] >= 0.005).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join('・');
}
function missRows(hands) {
  const g = {};
  for (const h of hands) for (const x of (h.grades || (h.grade ? [h.grade] : []))) {
    if (!x || x.mark !== '✕' || x.spot === 'sim' || !x.hand) continue;
    const k = x.pos + ' ' + x.hand; (g[k] = g[k] || []).push(x);
  }
  return Object.entries(g).sort((a, b) => b[1].length - a[1].length).slice(0, 5).map(([k, xs]) => {
    const most = (arr, f) => { const c = {}; for (const a of arr) c[f(a)] = (c[f(a)] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; };
    // プッシュ・オア・フォールドの採点（持ち点が少ないとき）は、表の割合の代わりに「降りる手」などで記録している
    const isPF = (x) => x.spot === 'pushfold';
    const sk = (x) => isPF(x) ? 'pf:' + (x.scene || '') : x.spot;
    const tab = (x) => isPF(x) ? (PF_WHY[x.why] || x.why || '—') : frTxt(x.fr || {});
    const youJa = (x) => isPF(x) && x.kind === 'raise' ? 'オールイン' : (ACT_JA[x.kind] || x.kind);
    const top = xs.find(x => sk(x) === most(xs, sk));
    const spots = {}; for (const x of xs) (spots[sk(x)] = spots[sk(x)] || []).push(x);
    return { pos: xs[0].pos, hand: xs[0].hand, n: xs.length, you: most(xs, youJa), table: tab(top).split('・')[0],
      detail: Object.values(spots).sort((a, b) => b.length - a.length).map(ys => ({ ja: isPF(ys[0]) ? (ys[0].scene || '持ち点が少ない場面') : spotJa(ys[0].spot), fr: tab(ys[0]), you: [...new Set(ys.map(youJa))].join('・'), n: ys.length })) };
  });
}
function anBar(j, max) {
  if (j.v == null) return '';
  const pos = (v) => clamp(v, 0, max) / max * 100;
  const cls = j.few ? 'few' : j.sev === 0 ? 'good' : j.sev === 1 ? 'warn' : 'bad';
  return `<div class="anStat">
      <div class="anStatTop"><span>${j.T.name}</span><span><b>${j.v}%</b><em class="${cls}">${j.few ? 'まだ少ない' : j.word}</em></span></div>
      <div class="anTrack"><i class="anGoal" style="left:${pos(j.T.t)}%"></i><i class="anDot ${cls}" style="left:${pos(j.v)}%"></i></div>
      <small>${j.T.src} ${j.T.t}%${j.few ? `（まだ ${j.n} 回なので判定しない）` : ''}</small>
    </div>`;
}
function markBar(m, n) {
  const w = (k) => n ? m[k] / n * 100 : 0;
  return `<div class="anMarks"><i class="g" style="width:${w('◎')}%"></i><i class="o" style="width:${w('○')}%"></i><i class="b" style="width:${w('✕')}%"></i></div>
    <div class="anMarkTxt"><span>◎ ${pcTxt(m['◎'], n)}</span><span>○ ${pcTxt(m['○'], n)}</span><span>✕ ${pcTxt(m['✕'], n)}</span></div>`;
}
function renderStats() {
  const f = G.statsFilter || 'practice';
  document.querySelectorAll('[data-sf]').forEach(b => b.classList.toggle('on', b.dataset.sf === f));
  const hands = (G.statsHands || []).filter(h => h.mode === f);
  const S = analyze(hands);
  if (!S.n) { $('statsBody').innerHTML = `<p class="status">${f === 'real' ? 'トーナメント' : '練習'}の記録がまだありません。遊ぶと、1ハンドごとに記録されます。</p>`; return; }
  // 表は100BB の前提なので、トーナメントは持ち点 25BB 以上のハンドだけで比べる（短いときはプッシュ・オア・フォールド）
  const deep = f === 'real' ? hands.filter(h => !h.hero || !h.blinds || h.hero.start / h.blinds[1] >= SHORT_BB) : hands;
  const D = f === 'real' ? analyze(deep) : S;
  const J = { vpip: anJudge('vpip', D.vpip, D.n), pfr: anJudge('pfr', D.pfr, D.n), three: anJudge('three', D.did3, D.opp3), wtsd: anJudge('wtsd', D.wtsd, D.sawFlop) };
  const flags = Object.values(J).filter(j => !j.few && j.sev > 0).sort((a, b) => b.d - a.d).slice(0, 2);
  const fixHTML = flags.length ? flags.map((j, i) => `<div class="anFix ${i ? '' : 'first'}">
      <small>${i ? '2' : '1　一番の弱点'}</small>
      <b class="anFixT">${AN_TITLE[j.key][j.hi ? 0 : 1]}</b>
      <div class="anFixV"><span>${j.v}%</span><em>${j.T.src} ${j.T.t}%</em></div>
      <p>${AN_TIP[j.key][j.hi ? 0 : 1]}</p>
      ${j.hi && (j.key === 'wtsd' || j.key === 'three') ? `<button class="anLink" data-hf="${j.key === 'wtsd' ? 'sdlose' : 'three'}">当てはまるハンドを見る ›</button>` : ''}
    </div>`).join('') : `<div class="anFix"><b class="anFixT">大きく外れている数字はありません</b><p>下の「よく間違える手」から直していきましょう。</p></div>`;
  const misses = missRows(hands);
  const missHTML = misses.length ? `<div class="anMiss">
      <div class="anMissHead"><span>手・席</span><span>あなた</span><span>表では</span><span>✕</span></div>
      ${misses.map(m => `<details><summary><span><b>${m.hand}</b><small>${m.pos}</small></span><span class="minus">${m.you}</span><span class="plus">${m.table}</span><span class="n">${m.n}</span></summary>
        ${m.detail.map(d => `<div class="anMissD"><small>${d.ja}（✕ ${d.n}回）</small><div>表：${d.fr}</div><div>あなた：${d.you}</div></div>`).join('')}
        <button class="anLink anMissL" data-hf="miss:${m.pos} ${m.hand}">このハンドを見返す ›</button>
      </details>`).join('')}
    </div>` : '<p class="status">まだありません</p>';
  const vp = pc(S.vpip, S.n), ratio = S.vpip ? S.pfr / S.vpip : 0;
  const loose = vp >= 25, aggr = ratio >= 0.6;
  const type = loose ? (aggr ? '荒らす' : 'ついてくる') : (aggr ? '堅実' : '慎重');
  const typeTxt = { 荒らす: '広く参加し、入るときはレイズが多い。', ついてくる: '広く参加し、コールで入ることが多い。', 堅実: '参加は絞り、入るときはレイズが多い。', 慎重: '参加は絞り、コールで入ることが多い。' }[type];
  const x = clamp(clamp(vp, 0, 60) / 60 * 100, 8, 92), y = clamp((1 - clamp(ratio, 0, 1)) * 100, 10, 90);
  const af = S.calls ? (S.aggr / S.calls).toFixed(1) : (S.aggr ? '∞' : '—');
  const bb100 = (S.net / S.n * 100).toFixed(1), net = (S.net >= 0 ? '+' : '') + (Math.round(S.net * 10) / 10);
  $('statsBody').innerHTML = `
    <button class="anOpen" data-hf="">ハンドを見返す ›</button>
    <h3 class="anH">次に直すこと</h3>
    ${fixHTML}
    <h3>よく間違える手<small>✕ が多い順。押すと場面ごとの表が出る</small></h3>
    ${missHTML}
    <h3>数字の通信簿<small>金色の線＝上手い人の物差し。点があなた</small></h3>
    <div class="anCard">
      ${anBar(J.vpip, 60)}${anBar(J.pfr, 60)}${anBar(J.three, 60)}${anBar(J.wtsd, 60)}
      <div class="anRow"><span>ショーダウンでの勝率</span><span><b>${pcTxt(S.wsd, S.wtsd)}</b><em>目安はまだ</em></span></div>
      <div class="anRow"><span>強気さ（フロップ以降）</span><span><b>${af}</b><em>目安はまだ</em></span></div>
      ${f === 'real' ? `<small class="anNote">表は持ち点100BBの前提なので、持ち点 25BB 以上の ${D.n} ハンドで比べています</small>` : ''}
    </div>
    <h3>採点</h3>
    <div class="anCard">
      <div class="anRow"><span>プリフロップ（表と比べて）</span><span class="mut">${S.graded.toLocaleString()} 回</span></div>
      ${S.graded ? markBar(S.marks, S.graded) : '<small class="anNote">まだありません</small>'}
      <div class="anRow" style="margin-top:12px"><span>フロップ以降（目安・このアプリの相手に対して）</span><span class="mut">${S.simGraded.toLocaleString()} 回</span></div>
      ${S.simGraded ? markBar(S.simMarks, S.simGraded) : '<small class="anNote">まだありません</small>'}
    </div>
    ${f === 'real' ? tourStatsHTML(hands) : ''}
    <h3>あなたの型${S.n < 50 ? '<small>（まだ ' + S.n + 'ハンドなので目安）</small>' : ''}</h3>
    <div class="anCard anType">
      <div class="anMini"><i class="dot" style="left:${x}%;top:${y}%"></i></div>
      <div><b>${type}</b><p>${typeTxt}</p></div>
    </div>
    <details class="anAll"><summary>すべての数字を見る</summary>
      <div class="sgrid">
        <div class="scard"><small>ハンド数</small><b>${S.n}</b></div>
        <div class="scard"><small>収支</small><b class="${S.net >= 0 ? 'plus' : 'minus'}">${net}BB</b><small>100ハンドあたり ${bb100}BB</small></div>
        <div class="scard"><small>参加率（VPIP）</small><b>${pcTxt(S.vpip, S.n)}</b></div>
        <div class="scard"><small>レイズ率（PFR）</small><b>${pcTxt(S.pfr, S.n)}</b></div>
        <div class="scard"><small>3ベット率</small><b>${pcTxt(S.did3, S.opp3)}</b><small>機会 ${S.opp3}回</small></div>
        <div class="scard"><small>強気さ（フロップ以降）</small><b>${af}</b><small>ベット・レイズ ÷ コール</small></div>
        <div class="scard"><small>ショーダウンまで行く率</small><b>${pcTxt(S.wtsd, S.sawFlop)}</b><small>フロップを見た ${S.sawFlop}回のうち</small></div>
        <div class="scard"><small>ショーダウンでの勝率</small><b>${pcTxt(S.wsd, S.wtsd)}</b></div>
      </div>
      <p class="status">型の境目（参加率25%・参加したときのレイズの割合60%）は仮の数字です。</p>
    </details>
    <p class="anFoot">収支 ${net}BB（100ハンドあたり ${bb100}BB）・${S.n.toLocaleString()} ハンド</p>`;
}

// =========================================================
// ハンドを見返す（12/21）：一覧（絞り込み）→ 1ハンドの画面（ラウンドごとの行動・採点・✕ の理由）
// =========================================================
const HV = { filter: 'all', extra: null, list: [], shown: 30, idx: -1 };
const ST_JA = ['プリフロップ', 'フロップ', 'ターン', 'リバー'];
const SUIT_OF = { s: 0, h: 1, d: 2, c: 3 };
function chipCard(c, big) {   // 'Jd' → 小さな白いカード
  const s = SUIT_OF[c[1]], red = s === 1 || s === 2;
  return `<b class="hvC ${big ? 'big' : ''} ${red ? 'r' : ''}">${c[0] === 'T' ? '10' : c[0]}${SUITS[s]}</b>`;
}
function boardTxt(cs) { return cs.map(c => { const s = SUIT_OF[c[1]]; return `<b class="${s === 1 || s === 2 ? 'r' : ''}">${c[0] === 'T' ? '10' : c[0]}${SUITS[s]}</b>`; }).join(''); }
const fmtT = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const hvBB = (h) => (h.blinds && h.blinds[1]) || 100;
const nameOfSeat = (h, seat) => { if (seat === h.hero.seat) return 'あなた'; const st = h.seats.find(x => x.seat === seat); const r = st && st.who && ROSTER.find(x => x.id === st.who); return r ? r.name : (st ? st.pos : '?'); };
const hvGrades = (h) => (h.grades || (h.grade ? [h.grade] : [])).filter(Boolean);
function hvMarks(h) { return hvGrades(h).filter(g => g.mark).map(g => g.mark === '✕' ? '<span class="minus">✕</span>' : g.mark).join(' '); }
function hvEnd(h) {
  const r = h.result, me = h.hero.seat;
  if (r.heroWent === 'fold') { const f = h.actions.find(a => a.seat === me && a.act === 'fold'); return `${ST_JA[f ? f.st : 0]}で降りた`; }
  if (r.heroWent === 'won') return '相手が降りて勝ち';
  const win = r.winners.some(w => w.seat === me), nm = r.handNames && r.handNames[me];
  // 一部のポットだけ取って、全体では負けたとき（サイドポットなど）
  const word = win && r.heroNet < 0 ? '負け（一部のポットだけ取った）' : win ? '勝ち' : '負け';
  return `ショーダウンで${word}${nm ? '・' + nm : ''}`;
}
function did3bet(h) {
  const pre = h.actions.filter(a => a.st === 0 && a.act !== 'sb' && a.act !== 'bb');
  let raises = 0;
  for (const a of pre) { if (a.seat === h.hero.seat && a.act === 'raise' && raises === 1) return true; if (a.act === 'raise') raises++; }
  return false;
}
const HV_FILTERS = {
  all: { name: '全部', f: () => true },
  miss: { name: '✕ があった', f: (h) => hvGrades(h).some(g => g.mark === '✕') },
  sd: { name: 'ショーダウン', f: (h) => h.result.heroWent === 'showdown' },
  big: { name: '大きな勝ち負け', f: (h) => Math.abs(h.result.heroNet) >= 30 * hvBB(h) },
};
function hvExtra(key) {   // 分析画面から来たときだけの絞り込み
  if (key === 'sdlose') return { name: 'ショーダウンまで行って負けた', f: (h) => h.result.heroWent === 'showdown' && !h.result.winners.some(w => w.seat === h.hero.seat) };
  if (key === 'three') return { name: '自分が3ベットした', f: did3bet };
  if (key && key.startsWith('miss:')) { const [pos, hand] = key.slice(5).split(' '); return { name: `${pos} の ${hand} で ✕`, f: (h) => hvGrades(h).some(g => g.mark === '✕' && g.pos === pos && g.hand === hand) }; }
  return null;
}
function openHands(extraKey) {
  HV.extra = hvExtra(extraKey); HV.filter = 'all'; HV.shown = 30;
  $('stats').classList.add('hidden'); $('hand').classList.add('hidden'); $('hands').classList.remove('hidden');
  renderHands(); $('handsBody').scrollTop = 0;
}
function renderHands() {
  const f = G.statsFilter || 'practice';
  document.querySelectorAll('[data-hsf]').forEach(b => b.classList.toggle('on', b.dataset.hsf === f));
  const flt = HV_FILTERS[HV.filter];
  HV.list = (G.statsHands || []).filter(h => h.mode === f && h.actions && flt.f(h) && (!HV.extra || HV.extra.f(h))).sort((a, b) => b.t < a.t ? -1 : 1);
  const chips = Object.entries(HV_FILTERS).map(([k, v]) => `<button class="hvChip ${k === HV.filter ? 'on' : ''}" data-hvf="${k}">${v.name}</button>`).join('');
  const band = HV.extra ? `<div class="hvBand"><span>絞り込み：${HV.extra.name}</span><button data-hvx="1" aria-label="絞り込みを外す">×</button></div>` : '';
  const rows = HV.list.slice(0, HV.shown).map((h, i) => {
    const net = h.result.heroNet, bad = h.result.heroWent === 'showdown' && net < 0 && Math.abs(net) >= 30 * hvBB(h);
    return `<button class="hvRow ${bad ? 'bad' : ''}" data-hi="${i}">
      <div class="hvTop"><span>${fmtT(h.t)}・${h.hero.pos}</span><span>${hvMarks(h)}</span></div>
      <div class="hvMid"><span class="hvHole">${h.hero.cards.map(c => chipCard(c)).join('')}</span><span class="hvBoard">${h.board.length ? boardTxt(h.board) : '<i>フロップなし</i>'}</span>
        <span class="hvNet ${net > 0 ? 'plus' : net < 0 ? 'minus' : ''}">${net > 0 ? '+' : net < 0 ? '−' : '±'}${fmtC(Math.abs(net))}</span></div>
      <div class="hvEnd">${hvEnd(h)}</div></button>`;
  }).join('');
  $('handsBody').innerHTML = band + `<div class="hvChips">${chips}</div><p class="status">${HV.list.length.toLocaleString()} ハンド・新しい順</p>` +
    (rows || '<p class="status">当てはまるハンドがありません</p>') +
    (HV.list.length > HV.shown ? `<button class="hvMore" data-hvm="1">もっと見る（残り ${HV.list.length - HV.shown}）</button>` : '');
}
function hvGradeHTML(g) {
  if (!g || !g.mark) return '';
  if (g.spot === 'sim') {
    const evs = (g.evs || []).slice().sort((a, b) => b.ev - a.ev); if (!evs.length) return '';
    const best = evs[0].ev, mine = best - (g.loss || 0);
    let mi = 0; evs.forEach((e, i) => { if (Math.abs(e.ev - mine) < Math.abs(evs[mi].ev - mine)) mi = i; });
    const sg = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1) + 'BB';
    return `<small>目安の損得（このアプリの相手に対して、何百回も回した平均）</small>` +
      evs.map((e, i) => `<div class="hvEv ${i === mi ? 'me' : ''}"><span>${e.a}${i === mi ? '（あなた）' : ''}</span><b class="${i === 0 ? 'plus' : ''}">${sg(e.ev)}${i === 0 ? '　いちばん良い' : ''}</b></div>`).join('') +
      (g.loss > 0 ? `<div class="hvLoss">いちばん良い手より ${g.loss.toFixed(1)}BB 損</div>` : '');
  }
  if (g.spot === 'pushfold') return `<small>${g.scene || '持ち点が少ない場面'}（プッシュ・オア・フォールドの表）</small><div>表：${PF_WHY[g.why] || g.why || '—'}</div>`;
  if (g.fr) return `<small>${spotJa(g.spot)}（ART/GTO の表）</small><div>表：${frTxt(g.fr)}</div>`;
  return '';
}
function openHand(i) {
  HV.idx = i; const h = HV.list[i]; if (!h) return;
  $('hands').classList.add('hidden'); $('hand').classList.remove('hidden');
  $('handTitle').textContent = `${fmtT(h.t)}・${h.mode === 'real' ? 'トーナメント' : '練習'}`;
  const me = h.hero.seat, r = h.result, net = r.heroNet;
  // 採点を自分の行動に当てる：プリフロップは表・プッシュ・オア・フォールド・採点なし、フロップ以降は目安（sim）を、それぞれ順番に
  const gs = hvGrades(h), pre = gs.filter(g => g.spot !== 'sim'), post = gs.filter(g => g.spot === 'sim');
  let pi = 0; const used = new Set();
  const gradeFor = (a) => {
    if (a.st === 0) return pre[pi++];
    const k = post.findIndex((g, j) => !used.has(j) && g.street === a.st); if (k < 0) return null; used.add(k); return post[k];
  };
  const contrib = {}; let pot = 0;
  const secs = [];
  for (let st = 0; st <= 3; st++) {
    const acts = h.actions.filter(a => a.st === st);
    if (st > 0 && h.board.length < st + 2) break;   // そのラウンドまで行かなかった
    for (const k in contrib) contrib[k] = 0;
    const potStart = pot;
    const lines = []; let folds = [];
    const flush = () => { if (folds.length) { lines.push(`<div class="hvFolds">${folds.join('・')} フォールド</div>`); folds = []; } };
    const blinds = [];
    for (const a of acts) {
      if (a.act === 'sb' || a.act === 'bb') { contrib[a.seat] = a.amt; pot += a.amt; blinds.push(`${a.act.toUpperCase()} ${nameOfSeat(h, a.seat)}`); continue; }
      const add = Math.max(0, (a.to || 0) - (contrib[a.seat] || 0)); if (a.act !== 'fold') { pot += add; contrib[a.seat] = a.to || contrib[a.seat] || 0; }
      const txt = a.act === 'fold' ? 'フォールド' : a.act === 'check' ? 'チェック' : a.allIn ? `オールイン ${fmtC(a.to)}` : `${ACT_JA[a.act] || (a.act === 'bet' ? 'ベット' : a.act)} ${fmtC(a.to)}`;
      if (a.seat !== me) {
        if (a.act === 'fold') { folds.push(nameOfSeat(h, a.seat)); continue; }
        flush(); lines.push(`<div class="hvAct"><span>${nameOfSeat(h, a.seat)} ${a.pos}</span><span>${txt}</span></div>`); continue;
      }
      flush();
      const g = gradeFor(a), mk = g && g.mark, body = hvGradeHTML(g);
      const cls = mk === '✕' ? 'bad' : '';
      const head = `<span class="me">あなた ${a.pos}</span><span>${txt}</span><span class="mk ${mk === '✕' ? 'minus' : mk === '◎' ? 'plus' : ''}">${mk || ''}</span>`;
      lines.push(body ? `<details class="hvMe ${cls}" ${mk === '✕' ? 'open' : ''}><summary>${head}</summary><div class="hvWhy">${body}</div></details>` : `<div class="hvMe ${cls}"><div class="hvMeRow">${head}</div></div>`);
    }
    flush();
    // 返ってきた（コールされなかった）分は最後に差し引かれるので、ポットの表示はラウンドの始まりの額
    const bc = st === 0 ? '' : `<span class="hvBC">${boardTxt(st === 1 ? h.board.slice(0, 3) : [h.board[st + 1]])}</span>`;
    const right = st === 0 ? `ブラインド ${fmtC(h.blinds ? h.blinds[0] : 50)} / ${fmtC(hvBB(h))}` : `ポット ${fmtC(potStart)}`;
    secs.push(`<section class="hvSec"><div class="hvSecH"><span><b>${ST_JA[st]}</b>${bc}</span><span>${right}</span></div><div class="hvSecB">${st === 0 && blinds.length ? `<div class="hvFolds">${blinds.join('・')}</div>` : ''}${lines.join('') || '<div class="hvFolds">行動なし（オールインのあと）</div>'}</div></section>`);
  }
  // 結果
  const potEnd = r.winners.reduce((a, w) => a + w.amt, 0);
  const shownSeats = [...new Set([...Object.keys(r.shown || {}).map(Number), ...(r.heroWent === 'showdown' ? [me] : [])])];
  const resRows = r.heroWent === 'showdown' ? shownSeats.map(seat => {
    const cards = seat === me ? h.hero.cards : r.shown[seat], w = r.winners.find(x => x.seat === seat);
    return `<div class="hvAct"><span class="${seat === me ? 'me' : ''}">${nameOfSeat(h, seat)}</span><span class="hvHole">${cards.map(c => chipCard(c)).join('')}</span><span>${(r.handNames && r.handNames[seat]) || ''}</span><b class="${w ? 'plus' : 'minus'}">${w ? '勝ち +' + fmtC(w.amt) : '負け'}</b></div>`;
  }).join('') : r.winners.map(w => `<div class="hvAct"><span class="${w.seat === me ? 'me' : ''}">${nameOfSeat(h, w.seat)}</span><span>${w.seat === me ? '相手が全員降りた' : 'ほかが降りた'}</span><b class="plus">+${fmtC(w.amt)}</b></div>`).join('');
  secs.push(`<section class="hvSec"><div class="hvSecH"><span><b>結果</b></span><span>ポット ${fmtC(potEnd)}</span></div><div class="hvSecB">${resRows}</div></section>`);
  const opp = r.heroWent === 'showdown' ? Object.keys(r.shown || {}).map(Number).filter(s => s !== me).map(s => `${nameOfSeat(h, s)}（${h.seats.find(x => x.seat === s).pos}）${r.shown[s].map(c => c[0] + SUITS[SUIT_OF[c[1]]]).join(' ')}${r.handNames && r.handNames[s] ? ' ' + r.handNames[s] : ''}`).join('、') : '';
  const cnt = (m) => gs.filter(g => g.mark === m).length;
  const big = net < 0 && Math.abs(net) >= 30 * hvBB(h);
  $('handBody').innerHTML = `
    <div class="hvSum ${big ? 'bad' : ''}">
      <div class="hvSumTop"><span class="mut">あなた・${h.hero.pos}</span><span class="hvHole">${h.hero.cards.map(c => chipCard(c, true)).join('')}</span>
        <div class="hvSumNet"><b class="${net > 0 ? 'plus' : net < 0 ? 'minus' : ''}">${net > 0 ? '+' : net < 0 ? '−' : '±'}${fmtC(Math.abs(net))}</b><small>${hvEnd(h)}</small></div></div>
      ${h.board.length ? `<div class="hvHole">${h.board.map(c => chipCard(c)).join('')}</div>` : ''}
      ${opp ? `<div class="hvOpp">相手：${opp}</div>` : ''}
      ${cnt('◎') + cnt('○') + cnt('✕') ? `<div class="hvCnt"><span>採点</span><span class="minus">✕ ${cnt('✕')}</span><span>○ ${cnt('○')}</span><span>◎ ${cnt('◎')}</span></div>` : ''}
    </div>
    ${secs.join('')}
    <div class="hvNav"><button data-hvn="-1" ${i <= 0 ? 'disabled' : ''}>‹ 新しいハンド</button><button data-hvn="1" ${i >= HV.list.length - 1 ? 'disabled' : ''}>古いハンド ›</button></div>`;
  $('handBody').scrollTop = 0;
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
  const minTo = T.currentBet + T.minRaise, maxTo = p.bet + p.stack;
  if (maxTo <= T.currentBet) return null;           // レイズできない（コールでオールイン）
  return clamp(round50(to), Math.min(minTo, maxTo), maxTo);
}

// ---- 持ち点が少ないとき（実質 25BB 未満）のプリフロップ（12/17）----
// プッシュ・オア・フォールドの表を土台に、型でずらす。表を引くときの持ち点を、ゆるい人ほど小さく見せる（＝広くオールイン）
const SHORT_BB = 25;
function effStackBB(p) {   // 自分と、まだ降りていない一番持ち点の多い相手の、少ない方（BB 単位）
  let mx = 0; for (const o of T.players) if (o !== p && !o.folded && !o.out) mx = Math.max(mx, o.stack + o.bet);
  return Math.min(p.stack + p.bet, mx) / BB;
}
function pfLookup(n, S, key, h) {
  const tn = PF && PF.t[Math.min(6, Math.max(2, n))]; if (!tn) return null;
  const row = tn[clamp(Math.round(S), 1, 25)]; const a = row && row[key]; return a ? a[PF.idx[h]] === 1 : null;
}
function cpuShortPreflop(p, h, pos, eff) {
  const shove = () => (p.stack + p.bet > T.currentBet ? { kind: 'raise', to: p.stack + p.bet } : { kind: 'call' });
  const P = p.prm, n = T.players.filter(o => !o.out).length;
  // 型の差をはっきり出すため、100BB のときより強く効かせる（堅実の真ん中＝表どおり）
  let loose = Math.pow(2, (P.part - 50) / 40 + (P.agg - 72) / 80);   // オールインの広さ：参加の広さと強気さ
  let stick = Math.pow(2, (P.stick - 50) / 40 + (P.part - 50) / 80); // コールの広さ：粘り強さと参加の広さ
  const g = P.g && P.g.pushW !== undefined ? P.g : null;              // トーナメント用の仙人（12/18）：育てた広さと、点数差の見方
  if (g) {
    const mine = p.stack + p.bet;
    let mxBehind = 0; for (const o of T.players) if (o !== p && !o.folded && !o.out) mxBehind = Math.max(mxBehind, o.stack + o.bet);
    loose = g.pushW * (mine > mxBehind ? 1 + g.coverBonus : 1);       // 残っている全員より多ければ、飛ばされないので広げる
    stick = g.callW;
  }
  const allInTo = p.stack + p.bet;
  const acts = actionsOf(T).filter(a => a.st === 0 && a.act === 'raise');
  if (T.currentBet <= BB) {
    // 誰もレイズしていない（前は全員降りたか、リンプ）
    if (pos === 'BB') return { kind: 'call' };                         // チェック
    const push = pfLookup(n, eff / loose, pos, h);
    if (push === null) return null;
    if (push) {
      // ついてくる人は、持ち点にまだ余裕があれば、オールインの代わりにリンプしたがる
      if (p.type === 'ついてくる' && eff >= 8 && Math.random() > P.agg / 100) return { kind: 'call' };
      return shove();
    }
    // ブラフの多い人（荒らす人）は、表の外の手でもときどきオールインする
    if (P.bluff > 45 && CLASS_PCT[h] < 0.8 && Math.random() < (P.bluff - 45) / 150) return shove();
    // ついてくる人は、表の外でもそこそこの手ならリンプする
    if (p.type === 'ついてくる' && eff >= 8 && CLASS_PCT[h] < 0.35 * loose) return { kind: 'call' };
    return { kind: 'fold' };
  }
  // レイズかオールインを受けている：最後にレイズした人の席から、コールの表を引く
  const last = acts[acts.length - 1]; if (!last) return null;
  const raiser = T.players[last.seat];
  const S = Math.min(p.stack + p.bet, raiser.stack + raiser.bet) / BB;
  if (g && raiser.stack + raiser.bet >= p.stack + p.bet) stick *= 1 - g.bustTight * (n === 4 ? 1 : 0.5);   // 負けたら飛ぶコール（あと1人で賞金の4人のときは特に）は狭める
  let ok = pfLookup(n, S / stick, `${posOf(last.seat)}>${pos}`, h);
  if (ok === null) ok = pfLookup(2, S / stick, 'SB>BB', h);               // 表にない並び（リンプのあとなど）は1対1の表で代わりにする
  if (!ok) return { kind: T.currentBet - p.bet <= 0 ? 'call' : 'fold' };
  // 相手がまだオールインでなければ、オールインで返す（ついてくる人はコールだけのことも）
  if (!raiser.allIn && T.currentBet < allInTo && !(p.type === 'ついてくる' && Math.random() > P.agg / 100)) return shove();
  return { kind: 'call' };
}

function cpuPreflop(p) {
  const P = p.prm, h = handClass(p.cards[0], p.cards[1]), pos = posOf(p.id);
  const eff = effStackBB(p);
  if (eff < SHORT_BB && PF) { const d = cpuShortPreflop(p, h, pos, eff); if (d) return d; }
  const tp = tableProbs(p, pos, h, actionsOf(T));
  if (tp) {
    const x = Math.random();
    if (x < tp.r) {
      const to = tp.facing ? T.currentBet * (2.8 + P.size / 100 * 1.2) : (pos === 'SB' ? 3 * BB : BB * (2 + P.size / 100));
      return { kind: 'raise', to: legalRaiseTo(p, to) };
    }
    if (x < tp.r + tp.c) return { kind: 'call' };
    return { kind: T.currentBet - p.bet <= 0 ? 'call' : 'fold' };
  }
  const toCall = T.currentBet - p.bet, pct = CLASS_PCT[h];
  const raised = T.currentBet > BB;
  const sizeMul = 1 + P.size / 100;                  // 1.0〜2.0
  if (!raised) {
    if (pos === 'BB') {                              // 誰もレイズしていない BB
      if (pct < 0.12 && Math.random() < P.agg / 100) return { kind: 'raise', to: legalRaiseTo(p, BB * (2.5 + sizeMul)) };
      return { kind: 'call' };                       // チェック
    }
    const range = personalRange(pos, P.part);
    const inRange = range && range.has(h);
    const openTo = BB * (1.5 + sizeMul);             // 2.5〜3.5BB
    // リンプ（最低額だけで参加）は「ついてくる人」だけ。12/16 から練習モードでもする（コーリングステーションらしさを優先）
    const canLimp = p.type === 'ついてくる';
    if (inRange) {
      if (!canLimp || Math.random() < P.agg / 250) return { kind: 'raise', to: legalRaiseTo(p, openTo) };
      return { kind: 'call' };
    }
    if (Math.random() < P.bluff / 400 && pct < 0.6) return { kind: 'raise', to: legalRaiseTo(p, openTo) };
    if (canLimp && pos === 'SB' && pct < 0.45 * Math.pow(2, (P.part - 50) / 50) && Math.random() < 0.5) return { kind: 'call' };
    return { kind: 'fold' };
  }
  // レイズされている
  const loose = Math.pow(2, (P.part - 50) / 50);
  const r = toCall / BB;
  const sizeF = clamp(Math.sqrt(3 / Math.max(r, 1)), 0.3, 1.3);
  let cont = 0.16 * loose * (0.6 + P.stick / 125) * sizeF;
  const reraises = T.currentBet / BB;
  if (reraises > 12) cont = Math.min(cont, 0.05);    // 何度もレイズし合っている
  if (pct < cont) {
    const legal = legalRaiseTo(p, T.currentBet * (2.5 + P.size / 100));
    if (legal && pct < cont * (0.12 + P.agg / 300)) return { kind: 'raise', to: legal };
    return { kind: 'call' };
  }
  const legal = legalRaiseTo(p, T.currentBet * 3);
  if (legal && Math.random() < P.bluff / 700 && pct < 0.5 && reraises < 8) return { kind: 'raise', to: legal };
  return { kind: 'fold' };
}

// ---- コンピューターのプリフロップを ART/GTO の表に基づかせる（12/15）----
// 「堅実な人」の真ん中の数字なら表どおり。ほかの型は、パラメーターで表からずらす
const NEUTRAL = { part: 50, agg: 72, bluff: 37, stick: 47 };
function spotPlay(sp) {
  if (sp._play === undefined) {
    let t = 0; for (const k of ALL_CLASSES) t += ((sp.r[k] || 0) + (sp.c[k] || 0)) / 100 * (k.length === 2 ? 6 : k[2] === 's' ? 4 : 12);
    sp._play = t / 1326;
  }
  return sp._play;
}
function actionsOf(st) { return st === G ? (G.hist ? G.hist.actions : []) : (st.actions || []); }
function tableProbs(p, pos, h, actions) {
  if (!PREFLOP || !PREFLOP.spots) return null;
  const H = preflopHistory(actions); if (H.limp) return null;
  let sp = null; for (const k of H.keys) { sp = PREFLOP.spots[pos + '|' + k]; if (sp) break; }
  if (!sp) return null;
  const P = p.prm, facing = H.raises > 0;
  const r0 = (sp.r[h] || 0) / 100, c0 = (sp.c[h] || 0) / 100, play = r0 + c0, pct = CLASS_PCT[h];
  // 参加の広さ（レイズを受けたときは粘り強さも）：表より広く／狭く
  const loose = Math.pow(2, (P.part - NEUTRAL.part) / 50) * (facing ? Math.pow(2, (P.stick - NEUTRAL.stick) / 60) : 1);
  const base = spotPlay(sp);
  let np;
  if (loose >= 1) np = play + (1 - play) * (pct < Math.min(0.95, base * loose) ? Math.min(1, loose - 1) : 0);
  else np = play * (pct < base * loose ? 1 : loose * loose);       // 狭くするときは弱い手から落とす
  // 強気さ：参加するときのレイズの割合を寄せる（最初に参加する場面はレイズだけ）
  let share = play > 0 ? r0 / play : (facing ? 0.3 : 1);
  if (facing) share = clamp(share + (P.agg - NEUTRAL.agg) / 100, 0, 1); else share = 1;
  let R = np * share, C = np * (1 - share);
  // ブラフの多さ：表の外の手で、たまにレイズ
  R += Math.max(0, P.bluff - NEUTRAL.bluff) / 400 * (1 - np) * (pct < 0.7 ? 1 : 0);
  // リンプは「ついてくる人」だけ（12/16 から練習モードでも）。強気さ 10〜40 なら、最初に参加する手の 4〜16% だけをレイズ、残りはリンプ
  if (!facing && p.type === 'ついてくる') { const lim = R * (1 - P.agg / 250); R -= lim; C += lim; }
  R = clamp(R, 0, 1); C = clamp(C, 0, 1 - R);
  return { r: R, c: C, facing };
}

function betFraction(P) {
  const fr = [1 / 3, 1 / 2, 2 / 3, 1];
  const i = clamp(Math.round(P.size / 100 * 3 + rnd(-0.7, 0.7)), 0, 3);
  return fr[i];
}

// ---- トーナメント用の仙人（12/18）が使う判断の材料 ----
// 強いドロー：フラッシュまであと1枚（同じマーク4枚、手札が1枚以上入る）か、両側が空いたストレートまであと1枚。すでに出来ている役は除く
function strongDraw(hole, board) {
  const all = hole.concat(board);
  for (let s = 0; s < 4; s++) { const n = all.filter(c => c.s === s).length; if (n === 4 && hole.some(c => c.s === s)) return true; }
  const has = new Set(all.map(c => c.r)), hr = new Set(hole.map(c => c.r));
  if (has.has(14)) has.add(1);
  for (let lo = 1; lo <= 10; lo++) { let k = 0; for (let r = lo; r < lo + 5; r++) if (has.has(r)) k++; if (k === 5) return false; }   // ストレートが出来ている
  for (let lo = 2; lo <= 10; lo++) {   // lo〜lo+3 の4枚がそろい、lo-1 と lo+4 のどちらでもよい（両側が空いている）
    let ok = true, mine = false; for (let r = lo; r < lo + 4; r++) { if (!has.has(r)) ok = false; if (hr.has(r)) mine = true; }
    if (ok && mine && lo + 4 <= 14) return true;
  }
  return false;
}
// 後ろの位置：まだ降りておらずオールインでもない人の中で、このストリートで最後に打つ人
function isLastToAct(p) {
  const order = (i) => (i - T.button - 1 + NSEAT * 2) % NSEAT;
  return !T.players.some(o => o !== p && !o.folded && !o.out && !o.allIn && order(o.id) > order(p.id));
}

function cpuPostflop(p) {
  const P = p.prm, toCall = T.currentBet - p.bet;
  const nOpp = inHand().length - 1;
  // 仙人（遺伝的アルゴリズムで育てた人）だけは、判断の数字を遺伝子 P.g から使う。ほかの人は今までの式のまま（12/17）
  const g = P.g || null;
  const eq = (toCall <= 0 || g) ? equity(p.cards, T.board, nOpp, T.eqIters || 250) : null;   // ベットを受けた仙人以外は下の equityVsBet を使う
  const pot = potTotal();
  const sizeOf = (k) => g ? [1 / 3, 1 / 2, 2 / 3, 1][clamp(Math.round(k * 3 + rnd(-0.4, 0.4)), 0, 3)] : betFraction(P);
  // トーナメント用の仙人（12/18）だけ：位置とドローを見る。ほかの人と今の仙人は今までどおり
  const v2 = !!(g && g.drawBet !== undefined);
  const ip = v2 && isLastToAct(p), pm = ip ? g.ipMul : 1;
  const draw = v2 && (T.board.length === 3 || T.board.length === 4) && strongDraw(p.cards, T.board);
  if (toCall <= 0) {
    const valueTh = g ? g.valueTh : 0.75 - P.agg / 400;              // 0.5〜0.75
    const betP = g ? g.betProb : 0.5 + P.agg / 200;
    const bluffP = g ? g.bluffBet / Math.max(1, nOpp - 0.5) : P.bluff / 300 / Math.max(1, nOpp - 0.5);
    const frac = sizeOf(g ? g.sizeBet : 0);
    const bluffTo = () => legalRaiseTo(p, Math.max(BB, pot * (g && g.sizeBluff !== undefined ? sizeOf(g.sizeBluff) : frac)));   // ブラフ用の額を持たない仙人（12/18〜）は本気と同じ額（額で手が読めないように）
    if (eq > valueTh && Math.random() < Math.min(1, betP * pm)) return { kind: 'raise', to: legalRaiseTo(p, Math.max(BB, pot * frac)) };
    if (v2) {   // トーナメント用の仙人：ドローで賭ける／リバーで外れたドローでブラフ
      if (draw && Math.random() < Math.min(1, g.drawBet * pm)) return { kind: 'raise', to: bluffTo() };
      if (T.board.length === 5 && !(eq > valueTh) && strongDraw(p.cards, T.board.slice(0, 4)) && Math.random() < Math.min(1, g.riverBluff * pm) / Math.max(1, nOpp - 0.5)) return { kind: 'raise', to: bluffTo() };
    }
    if (Math.random() < Math.min(1, bluffP * pm)) return { kind: 'raise', to: bluffTo() };
    return { kind: 'call' };                          // チェック
  }
  // ベットを受けたとき：仙人以外は、ベットしてきた相手の手を絞った勝率で考える（12/17）
  const eqB = g ? eq : equityVsBet(p.cards, T.board, nOpp, toCall / Math.max(1, pot - toCall), T.eqIters || 250);
  const odds = toCall / (pot + toCall);
  let need = odds * (g ? g.callMul * (T.street === 3 ? g.riverMul : 1) : 1.2 - P.stick / 125);   // 粘り強いほど低い勝率でもついていく
  if (v2 && !ip) need *= g.oopCall;   // 前の位置では、ついていく基準を変える
  const eqF = g ? eq - g.betDisc * toCall / pot : eqB;   // 賭けてきた相手の手は、ランダムより強いとみなす（仙人は育てた割引、ほかは手を絞った勝率）
  const frac = sizeOf(g ? g.sizeRaise : 0);
  const raiseTo = legalRaiseTo(p, T.currentBet + (pot + toCall) * frac);
  if (raiseTo && eqF > (g ? g.raiseEq : 0.8 - P.agg / 500) && Math.random() < (g ? g.raiseProb : P.agg / 120)) return { kind: 'raise', to: raiseTo };
  if (raiseTo && draw && Math.random() < g.drawRaise) return { kind: 'raise', to: raiseTo };   // ドローでレイズし返す
  if (eqF >= need) return { kind: 'call' };
  if (raiseTo && Math.random() < (g ? g.bluffRaise : P.bluff / 900)) return { kind: 'raise', to: raiseTo };
  return { kind: 'fold' };
}

// =========================================================
// シミュレーションによる採点の目安（ロールアウト）
// 自分の番で「フォールド／コール／レイズ」をそれぞれ選んだことにして、相手の手札は範囲から配り直し、
// そのあとをコンピューターの打ち方で最後まで進める。これを何百回もやって、平均の損得を比べる
// =========================================================
const HERO_PRM = { part: 50, agg: 72, bluff: 37, stick: 47, size: 55 };   // シミュレーションの中の「自分のその後の打ち方」（堅実の真ん中）
const SIM_EQ_ITERS = 30;                                                     // シミュレーションの中のコンピューターの勝率見積もりの回数（軽くするため）

function simPost(p, a) { a = Math.min(a, p.stack); p.stack -= a; p.bet += a; p.total += a; if (p.stack === 0) p.allIn = true; }
function simApply(st, p, kind, raiseTo) {
  const toCall = st.currentBet - p.bet, betBefore = st.currentBet;
  if (kind === 'fold') p.folded = true;
  else if (kind === 'call') { if (toCall > 0) simPost(p, toCall); }
  else {
    raiseTo = Math.min(raiseTo, p.bet + p.stack);
    const inc = raiseTo - st.currentBet;
    simPost(p, raiseTo - p.bet);
    if (inc >= st.minRaise) st.minRaise = inc;
    if (raiseTo > st.currentBet) { st.currentBet = raiseTo; for (const o of st.players) if (o !== p && canAct(o)) o.acted = false; }
  }
  if (st.actions && st.street === 0) {
    const act = kind === 'fold' ? 'fold' : kind === 'call' ? (toCall <= 0 ? 'check' : 'call') : (betBefore === 0 ? 'bet' : 'raise');
    st.actions.push({ st: 0, seat: p.id, pos: posOf(p.id), act, to: p.bet, allIn: p.allIn || undefined });
  }
  p.acted = true;
  st.toAct = next(p.id);
}
function simAward(st) {
  const live = st.players.filter(p => !p.folded);
  if (live.length === 1) { live[0].stack += st.players.reduce((s, p) => s + p.total, 0); return; }
  for (const p of live) p.v = eval7(p.cards.concat(st.board)).v;
  const levels = [...new Set(st.players.filter(p => p.total > 0).map(p => p.total))].sort((a, b) => a - b);
  let prev = 0;
  for (const lv of levels) {
    const con = st.players.filter(p => p.total >= lv), amount = (lv - prev) * con.length; prev = lv;
    const elig = con.filter(p => !p.folded); if (!amount) continue;
    if (!elig.length) { con[0].stack += amount; continue; }
    const best = Math.max(...elig.map(p => p.v)), ws = elig.filter(p => p.v === best);
    for (const w of ws) w.stack += amount / ws.length;
  }
}
function simRun(st) {
  for (let guard = 0; guard < 300; guard++) {
    if (st.players.filter(p => !p.folded).length === 1) return simAward(st);
    const actors = st.players.filter(canAct);
    const done = actors.every(p => p.acted && p.bet === st.currentBet) || (actors.length <= 1 && (actors.length === 0 || actors[0].bet >= st.currentBet));
    if (done) {
      for (const p of st.players) { p.bet = 0; p.acted = false; }
      st.currentBet = 0; st.minRaise = BB; st.street++;
      if (st.street === 1) st.board.push(st.deck.pop(), st.deck.pop(), st.deck.pop());
      else if (st.street <= 3) st.board.push(st.deck.pop());
      else return simAward(st);
      st.toAct = next(st.button); continue;
    }
    let p = st.players[st.toAct];
    for (let g = 0; !canAct(p) && g < NSEAT; g++) { st.toAct = next(st.toAct); p = st.players[st.toAct]; }
    const d = st.street === 0 ? cpuPreflop(p) : cpuPostflop(p);
    if (d.kind === 'raise' && !d.to) d.kind = 'call';
    simApply(st, p, d.kind, d.to);
  }
  simAward(st);
}

// ---- 相手の範囲の逆算：相手の打ち方と同じ式で、記録された行動の起こりやすさを掛け合わせる ----
function actionContexts(actions, players) {
  const bets = {}, total = {}, folded = new Set(), out = [];
  let cb = 0, street = 0;
  for (const a of actions) {
    if (a.st !== street) { street = a.st; for (const k in bets) bets[k] = 0; cb = 0; }
    if (a.act === 'sb' || a.act === 'bb') { bets[a.seat] = a.amt; total[a.seat] = a.amt; cb = Math.max(cb, a.amt); continue; }
    const before = bets[a.seat] || 0, pot = Object.values(total).reduce((x, y) => x + y, 0);
    out.push({ a, prior: actions.slice(0, actions.indexOf(a)), street, cb, before, pot, nOpp: NSEAT - folded.size - 1 - (players.filter(p => p.stack + p.total === 0).length) });
    if (a.act === 'fold') folded.add(a.seat);
    else if (a.act !== 'check') { const add = a.to - before; bets[a.seat] = a.to; total[a.seat] = (total[a.seat] || 0) + add; if (a.to > cb) cb = a.to; }
  }
  return out;
}
function actProb(o, ctx, h, eqAt, mode) {
  const P = o.prm, a = ctx.a, pos = a.pos;
  const want = (a.act === 'raise' || a.act === 'bet') ? 'r' : (a.act === 'fold' ? 'f' : 'c');
  let pr = 0, pc = 0;
  const tp = ctx.street === 0 ? tableProbs(o, pos, h, ctx.prior) : null;
  if (tp) { pr = tp.r; pc = tp.c; }
  else if (ctx.street === 0) {
    const pct = CLASS_PCT[h], toCall = ctx.cb - ctx.before;
    if (ctx.cb <= BB) {
      if (pos === 'BB') { pr = pct < 0.12 ? P.agg / 100 : 0; pc = 1 - pr; }
      else {
        const canLimp = o.type === 'ついてくる';
        if (o.range.has(h)) { pr = canLimp ? 0.5 + P.agg / 200 : 1; pc = 1 - pr; }
        else {
          pr = pct < 0.6 ? P.bluff / 400 : 0;
          pc = canLimp && pos === 'SB' && pct < 0.45 * Math.pow(2, (P.part - 50) / 50) ? 0.5 * (1 - pr) : 0;
        }
      }
    } else {
      const loose = Math.pow(2, (P.part - 50) / 50), r = toCall / BB;
      let cont = 0.16 * loose * (0.6 + P.stick / 125) * clamp(Math.sqrt(3 / Math.max(r, 1)), 0.3, 1.3);
      if (ctx.cb / BB > 12) cont = Math.min(cont, 0.05);
      if (pct < cont) { pr = pct < cont * (0.12 + P.agg / 300) ? 1 : 0; pc = 1 - pr; }
      else pr = (pct < 0.5 && ctx.cb / BB < 8) ? P.bluff / 700 : 0;
    }
  } else {
    const eq = eqAt, toCall = ctx.cb - ctx.before, n = Math.max(1, ctx.nOpp);
    if (toCall <= 0) {
      const v = eq > 0.75 - P.agg / 400 ? 0.5 + P.agg / 200 : 0;
      pr = v + (1 - v) * (P.bluff / 300 / Math.max(1, n - 0.5)); pc = 1 - pr;
    } else {
      const need = toCall / (ctx.pot + toCall) * (1.2 - P.stick / 125);
      const v = eq > 0.8 - P.agg / 500 ? P.agg / 120 : 0;
      pr = v + (1 - v) * (eq >= need ? 0 : P.bluff / 900); pc = (1 - v) * (eq >= need ? 1 : 0);
    }
  }
  const p = want === 'r' ? pr : want === 'c' ? pc : 1 - pr - pc;
  return Math.max(0.02, p);   // 式どおりでなくても、少しは残す（逆算の式は近似なので）
}
function buildRanges(snap) {
  const dead = new Set([...snap.players[ME].cards, ...snap.board].map(ck));
  const combos = [];
  for (let i = 0; i < 52; i++) for (let j = i + 1; j < 52; j++) {
    if (dead.has(i + 8) || dead.has(j + 8)) continue;   // ck = r*4+s（r は 2〜14）なので 8〜59
    combos.push([{ r: (i >> 2) + 2, s: i & 3 }, { r: (j >> 2) + 2, s: j & 3 }]);
  }
  const ctxs = actionContexts(snap.actions, snap.players);
  // フロップ以降は、その時点の場のカードでの強さの順位を勝率の代わりに使う
  const strengthAt = {};
  for (const n of [3, 4, 5]) {
    if (snap.board.length < n) continue;
    const b = snap.board.slice(0, n), vs = combos.map(c => eval7(c.concat(b)).v);
    const sorted = vs.slice().sort((x, y) => x - y);
    strengthAt[n] = vs.map(v => { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < v) lo = m + 1; else hi = m; } return lo / sorted.length; });
  }
  const ranges = {};
  for (const o of snap.players) {
    if (o.human || o.folded || !o.cards.length) continue;
    o.range = personalRange(snap.posAt[o.id], o.prm.part) || new Set();
    const mine = ctxs.filter(c => c.a.seat === o.id);
    const w = combos.map((c, idx) => {
      const h = handClass(c[0], c[1]); let x = 1;
      for (const ctx of mine) {
        const nb = ctx.street === 1 ? 3 : ctx.street === 2 ? 4 : 5;
        const eq = ctx.street ? Math.pow(strengthAt[nb][idx], Math.max(1, ctx.nOpp)) : 0;
        x *= actProb(o, ctx, h, eq, snap.mode);
      }
      return x;
    });
    let sum = 0; const cum = w.map(v => (sum += v));
    ranges[o.id] = { cum, sum };
  }
  return { combos, ranges };
}
function sampleHands(snap, R) {
  const used = new Set([...snap.players[ME].cards, ...snap.board].map(ck)), out = {};
  for (const id in R.ranges) {
    const { cum, sum } = R.ranges[id];
    for (let t = 0; t < 50; t++) {
      const x = Math.random() * sum; let lo = 0, hi = cum.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; }
      const c = R.combos[lo];
      if (used.has(ck(c[0])) || used.has(ck(c[1]))) continue;
      used.add(ck(c[0])); used.add(ck(c[1])); out[id] = c; break;
    }
    if (!out[id]) return null;
  }
  const deck = []; for (let r = 2; r <= 14; r++) for (let s = 0; s < 4; s++) if (!used.has(r * 4 + s)) deck.push({ r, s });
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return { hands: out, deck };
}

// 今の卓（自分の番、行動する前）を写し取る
function snapshotForEval(kind, to) {
  const me = G.players[ME];
  return {
    players: G.players.map(p => ({ id: p.id, human: p.human, out: p.out, stack: p.stack, bet: p.bet, total: p.total, folded: p.folded, allIn: p.allIn,
      acted: p.acted, cards: p.cards.slice(), prm: p.prm, type: p.type })),
    posAt: G.players.map(p => posOf(p.id)), button: G.button, board: G.board.slice(), street: G.street, currentBet: G.currentBet,
    minRaise: G.minRaise, blinds: [SB, BB], mode: G.mode, actions: G.hist ? G.hist.actions.slice() : [], chosen: { kind, to }, toCall: G.currentBet - me.bet,
  };
}
function evalOptions(snap) {
  const me = snap.players[ME], opts = [];
  if (snap.toCall > 0) opts.push({ kind: 'fold', label: 'フォールド' });
  opts.push({ kind: 'call', label: snap.toCall > 0 ? 'コール' : 'チェック' });
  if (me.bet + me.stack > snap.currentBet) {
    const pot = snap.players.reduce((s, p) => s + p.total, 0);
    const std = snap.street === 0 ? (snap.currentBet <= BB ? 2.5 * BB : snap.currentBet * 3) : snap.currentBet + (pot + snap.toCall) * 2 / 3;
    const minTo = snap.currentBet + snap.minRaise, maxTo = me.bet + me.stack;
    const to = clamp(round50(std), Math.min(minTo, maxTo), maxTo);
    const lab = snap.currentBet === 0 ? 'ベット' : 'レイズ';
    opts.push({ kind: 'raise', to, label: `${lab} ${fmtC(to)}` });
    if (snap.chosen.kind === 'raise' && snap.chosen.to !== to) opts.push({ kind: 'raise', to: snap.chosen.to, label: `${lab} ${fmtC(snap.chosen.to)}` });
  }
  return opts;
}
// n 回のシミュレーションで、行動ごとの平均の損得（チップ）を出す。
// 返り値の step(ms) を呼ぶたびに ms ミリ秒ぶんだけ進み、終わったら結果を返す（途中なら null）。続きはいつでも再開できる（12/29）
function evalJob(snap, n) {
  let R = null, opts, sums, sq, k = 0;
  return (ms) => {
    // ハンドが終わってから計算するので、卓もブラインドも、行動したときの値（snap）に差し替える
    const saveT = T, saveB = [SB, BB], end = performance.now() + ms;
    if (snap.blinds) [SB, BB] = snap.blinds;
    try {
      if (!R) { R = buildRanges(snap); opts = evalOptions(snap); sums = opts.map(() => 0); sq = opts.map(() => 0); }
      for (; k < n && performance.now() < end; k++) {
        const smp = sampleHands(snap, R); if (!smp) continue;
        opts.forEach((o, oi) => {
          const st = {
            players: snap.players.map(p => Object.assign({}, p, { cards: p.human ? p.cards.slice() : (smp.hands[p.id] || p.cards).slice(),
              prm: p.human ? HERO_PRM : p.prm, type: p.human ? '堅実' : p.type })),
            button: snap.button, board: snap.board.slice(), street: snap.street, currentBet: snap.currentBet, minRaise: snap.minRaise,
            mode: snap.mode, deck: smp.deck.slice(), eqIters: SIM_EQ_ITERS, toAct: ME, actions: snap.actions.slice(),
          };
          T = st;
          const hero = st.players[ME], start = hero.stack + 0;
          simApply(st, hero, o.kind, o.to);
          simRun(st);
          const res = hero.stack - start - (snap.players[ME].stack - start);   // 行動する前の持ち点からの増減
          sums[oi] += res; sq[oi] += res * res;
        });
      }
    } finally { T = saveT; [SB, BB] = saveB; }
    if (k < n) return null;
    return opts.map((o, i) => ({ ...o, ev: sums[i] / k, se: Math.sqrt(Math.max(0, sq[i] / k - (sums[i] / k) ** 2) / k) }));
  };
}
function evaluateDecision(snap, n) { return evalJob(snap, n)(Infinity); }   // 一度に最後まで（tools/measure-sim.js 用）

// =========================================================
// 採点（練習モード・自分が最初に参加する場面だけ）
// =========================================================
function setScore(main, sub) {
  if (G.mode === 'real') { G.scoreMain = ''; $('score').innerHTML = ''; return; }   // トーナメント中は採点を出さない
  if (main !== undefined) G.scoreMain = main;
  G.scoreSub = sub || '';
  $('score').classList.remove('open');
  $('score').innerHTML = G.scoreMain ? `<div class="srow">${G.scoreMain}</div>` + (G.scoreSub ? `<div class="ssub">${G.scoreSub}</div>` : '') : '';
}

const ACT_JA = { raise: 'レイズ', call: 'コール', fold: 'フォールド' };
const markOf = (f) => f >= 0.9 ? ['◎', 'good'] : f >= 0.1 ? ['○', 'ok'] : ['✕', 'bad'];
const pctTxt = (f) => Math.round(f * 100) + '%';

// プリフロップの流れを、表の名前の形（例：UTG_RFI_BTN_3bet）にする
const LV = ['RFI', '3bet', '4bet', '5bet', '6bet'];
const LV_JA = { RFI: 'レイズ', '3bet': '3ベット', '4bet': '4ベット', '5bet': '5ベット', '5bet_small': '5ベット', '6bet': '6ベット' };
function preflopHistory(actions) {
  const acts = (actions || (G.hist ? G.hist.actions : [])).filter(a => a.st === 0 && a.act !== 'sb' && a.act !== 'bb');
  const toks = [], ja = [], acted = new Set(); let raises = 0, limp = false;
  for (const a of acts) {
    if (a.act === 'fold') { if (acted.has(a.seat)) { toks.push([`${a.pos}_fold`]); ja.push(`${a.pos} フォールド`); } continue; }
    if (a.act === 'check') continue;
    acted.add(a.seat);
    if (a.act === 'call') { if (!raises) limp = true; toks.push([`${a.pos}_call`]); ja.push(`${a.pos} コール`); continue; }
    raises++;
    const lv = LV[raises - 1] || '6bet';
    // 5ベットは「オールイン」と「小さめ」の2種類の表がある
    toks.push(lv === '5bet' ? (a.allIn ? [`${a.pos}_5bet`, `${a.pos}_5bet_small`] : [`${a.pos}_5bet_small`, `${a.pos}_5bet`]) : [`${a.pos}_${lv}`]);
    ja.push(`${a.pos} ${LV_JA[lv]}`);
  }
  // 候補の組み合わせ（5ベットの種類の違い）を全部作る
  let keys = [''];
  for (const t of toks) keys = keys.flatMap(k => t.map(x => k ? k + '_' + x : x));
  return { keys, ja: ja.join(' → '), limp, raises };
}
function findSpot(pos) {
  const H = preflopHistory();
  if (!PREFLOP || !PREFLOP.spots) return { H, spot: null };
  for (const k of H.keys) { const sp = PREFLOP.spots[pos + '|' + k]; if (sp) return { H, spot: sp, key: pos + '|' + k }; }
  return { H, spot: null };
}

// 持ち点が少ないとき（25BB 未満）の採点：プッシュ・オア・フォールドの表と比べる（トーナメント、12/17）
function gradePushFold(kind, to) {
  const me = G.players[ME], pos = posOf(ME), h = handClass(me.cards[0], me.cards[1]);
  const n = activeCount(), eff = effStackBB(me), allInTo = me.stack + me.bet;
  const shove = kind === 'raise' && (to || 0) >= allInTo;
  const rec = (mark, spot, why) => { if (!G.hist) return; const g = { spot: 'pushfold', mark, kind, hand: h, pos, eff: Math.round(eff * 10) / 10, scene: spot, why };
    (G.hist.grades = G.hist.grades || []).push(g); if (!G.hist.grade || (!G.hist.grade.mark && mark)) G.hist.grade = g; };
  const H = preflopHistory(); 
  if (G.currentBet <= BB) {
    if (H.limp) return rec(null, 'limp', 'リンプが入った場面は対象外');
    if (pos === 'BB') return rec(null, 'bb', 'BB は対象外');
    const push = pfLookup(n, eff, pos, h); if (push === null) return rec(null, 'none', '表がない');
    if (push) return rec(shove ? '◎' : kind === 'raise' ? '○' : '✕', `${pos} 最初に参加 ${Math.round(eff)}BB`, 'オールインする手');
    return rec(kind === 'fold' ? '◎' : '✕', `${pos} 最初に参加 ${Math.round(eff)}BB`, '降りる手');
  }
  const acts = actionsOf(G).filter(a => a.st === 0 && a.act === 'raise'), last = acts[acts.length - 1];
  if (!last) return rec(null, 'none', '表がない');
  const raiser = G.players[last.seat], S = Math.min(allInTo, raiser.stack + raiser.bet) / BB, key = `${posOf(last.seat)}>${pos}`;
  let ok = pfLookup(n, S, key, h); if (ok === null) ok = pfLookup(2, S, 'SB>BB', h);
  const scene = `${posOf(last.seat)} のオールイン（レイズ）を受けた ${Math.round(S)}BB`;
  if (ok) return rec(kind === 'fold' ? '✕' : (raiser.allIn || shove || kind === 'call') ? (raiser.allIn || shove ? '◎' : '○') : '○', scene, 'コールする手');
  return rec(kind === 'fold' ? '◎' : '✕', scene, '降りる手');
}

function gradePreflop(kind, to) {
  const me = G.players[ME], pos = posOf(ME), h = handClass(me.cards[0], me.cards[1]);
  if (G.mode === 'real' && PF && effStackBB(me) < SHORT_BB) return gradePushFold(kind, to);
  const first = !G.humanActedPre; G.humanActedPre = true;
  const tag = '<span class="tag">プリフロップ</span>';
  const rec = (spot, mark, fr) => {
    if (!G.hist) return;
    const g = { spot, mark, kind, hand: h, pos, fr };
    (G.hist.grades = G.hist.grades || []).push(g);
    if (!G.hist.grade || (!G.hist.grade.mark && mark)) G.hist.grade = g;
  };
  const show = (html) => { G.preLine = html; setScore(html, ''); };   // 採点は最新の行動の分だけを出す（12/17）
  const none = (why) => { rec('none', null); return show(`${tag}<span class="none">採点なし（${why}）</span>`); };
  const { H, spot, key } = findSpot(pos);
  const scene = H.ja ? `（${H.ja} のあと）` : '';

  if (!PREFLOP || !PREFLOP.spots) {
    // 表が読めていないときは、前の PokerTube の表で「最初に参加する場面」だけ採点
    if (H.ja || pos === 'BB' || !first) return none(lsGet(LS_TOKEN) ? 'この場面の表は、まだ入っていません' : 'この場面の表は、鍵を設定すると使えます');
    const inR = CHART_SETS[pos].has(h);
    const good = pos === 'SB' ? (inR ? kind !== 'fold' : kind === 'fold') : (inR ? kind === 'raise' : kind === 'fold');
    const why = inR ? (pos === 'SB' ? 'レイズかコールで参加する手' : 'レイズで参加する手') : 'フォールドする手';
    rec('rfi-pokertube', good ? '◎' : '✕');
    return show(`${tag}<span class="mark ${good ? 'good' : 'bad'}">${good ? '◎' : '✕'}</span><span>${pos} の ${h} は、表では${why}（PokerTube）</span>`);
  }
  if (H.limp) return none('リンプ（最低額だけで参加）が入った場面の表はないため');
  if (!H.ja && pos === 'BB') return none('BB は表の対象外のため');
  if (!spot) return none(`この流れ（${H.ja || '最初に参加'}）の表がないため`);
  // 自分がその前にとった行動が、表では「ほぼしない」ものだったら、この先は表の外
  const prev = G.hist.grades && G.hist.grades.length ? G.hist.grades[G.hist.grades.length - 1] : null;
  if (prev && prev.fr && prev.mark === '✕') return none('前の行動が表と違うので、この場面は表の外です');
  const fR = (spot.r[h] || 0) / 100, fC = (spot.c[h] || 0) / 100, fF = Math.max(0, 1 - fR - fC);
  const f = { raise: fR, call: fC, fold: fF }[kind];
  const [m, c] = markOf(f); rec(key, m, { raise: fR, call: fC });
  const parts = [`レイズ ${pctTxt(fR)}`]; if (H.ja) parts.push(`コール ${pctTxt(fC)}`); parts.push(`フォールド ${pctTxt(fF)}`);
  return show(`${tag}<span class="mark ${c}">${m}</span><span>${pos} の ${h}${scene}：表では${parts.join('・')}` +
    (!H.ja && kind === 'call' ? '（表ではコールで入らない）' : '') + `</span>`);
}

// =========================================================
// 自分の操作
// =========================================================
let raiseState = null;

function updateReserveBtn() {
  const b = document.getElementById('bReserve'); if (!b) return;
  const me = G.players[ME];
  const show = !G.handOver && me && !me.folded && !me.allIn && G.players[G.toAct] !== me;
  b.classList.toggle('hidden', !show);
  b.classList.toggle('on', !!G.reserve);
  b.textContent = G.reserve ? '予約中：チェック／フォールド（押すと取り消し）' : '予約：チェック／フォールド';
}

function showControls() {
  const me = G.players[ME], toCall = G.currentBet - me.bet;
  // 予約があれば、自分の番が来たらすぐ実行する（賭けがなければチェック、あればフォールド）
  if (G.reserve) {
    G.reserve = null; updateReserveBtn();
    $('msg').textContent = '予約どおりに行動します';
    return later(() => humanAct(toCall <= 0 ? 'call' : 'fold'), 350);
  }
  $('bReserve').classList.add('hidden');
  $('mainBtns').classList.remove('hidden'); $('afterBtns').classList.add('hidden');
  $('raisePanel').classList.add('hidden');
  $('bFold').disabled = toCall <= 0; $('bCall').disabled = false;
  const after = fmtC(potTotal() + Math.min(toCall, me.stack));
  // 丸いボタンに収まるよう、名前と額は改行して出す（12/18、ボタンを右下に集めた）
  $('bCall').innerHTML = toCall <= 0 ? 'チェック' : (toCall >= me.stack ? `オールイン<em>${fmtC(me.stack)}</em>` : `コール<em>${fmtC(toCall)}</em>`) +
    (toCall > 0 ? `<small>合計 ${after}</small>` : '');
  const canRaise = me.bet + me.stack > G.currentBet;
  $('bRaise').disabled = !canRaise;
  $('bRaise').textContent = G.currentBet === 0 ? 'ベット' : 'レイズ';
  [$('bFold'), $('bCall'), $('bRaise')].forEach(b => b.style.visibility = 'visible');
  $('msg').textContent = 'あなたの番です';
}
function hideControls() {
  $('raisePanel').classList.add('hidden'); if (!G.handOver) $('mainBtns').classList.remove('hidden');
  updateReserveBtn();
  ['bFold', 'bCall', 'bRaise'].forEach(id => $(id).disabled = true);
  if (!G.handOver) $('msg').textContent = '';
}

function raiseOptions() {
  const me = G.players[ME], pot = potTotal(), toCall = G.currentBet - me.bet;
  const opts = [];
  if (G.street === 0) {
    if (G.currentBet <= BB) [2, 2.5, 3, 4].forEach(x => opts.push({ label: '×' + x, to: BB * x }));   // 今の賭け金（＝ビッグブラインド）の何倍か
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
    b.innerHTML = `${o.label}<small>${fmtC(o.to)}</small>`;
    b.dataset.to = o.to;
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
  $('rAmt').textContent = (raiseState.to === raiseState.maxTo ? 'オールイン ' : '') + fmtC(raiseState.to);
  [...$('raiseChoices').children].forEach(b => b.classList.toggle('sel', +b.dataset.to === raiseState.to));
}

function kindName(kind) {
  const toCall = G.currentBet - G.players[ME].bet;
  if (kind === 'fold') return 'フォールド';
  if (kind === 'call') return toCall > 0 ? 'コール' : 'チェック';
  return G.currentBet === 0 ? 'ベット' : 'レイズ';
}

// フロップ以降：1,000回のシミュレーションで「一番いい行動と比べて何BB損したか」を出す
const SIM_N = 1000, SIM_OK = 1, SIM_BAD = 3;   // 境目：1BB 以内 ◎、3BB まで ○、それより多く損 ✕
const STREET_JA = ['プリフロップ', 'フロップ', 'ターン', 'リバー'];
// 行動したときは、その場面を控えるだけ。計算は、ハンドが終わって画面が止まっている間にする（12/29）
// 理由：行動の直後に計算すると、チップやカードの動きと重なって、動きがかたつくため
function gradeBySim(kind, to) {
  const h = G.hist; if (!h) return;
  EVQ.push({ id: h.id, h, street: G.street, kind, to, label: kindName(kind), snap: snapshotForEval(kind, to) });
  evSave();
}
const LS_EVQ = 'pokerEvalQueue';
const EV_SLICE = 10;    // 続けて計算する時間（ミリ秒）。区切りの間に、ボタンを押したのを受け付ける
let EVQ = [], evTimer = null;
const evLeft = (id) => EVQ.filter(j => j.id === id).length;
// まだの分は端末に控える（途中でアプリを閉じても、次に開いたときに続きから計算できる）
function evSave() { lsSet(LS_EVQ, JSON.stringify(EVQ.map(({ h, run, ...j }) => j))); }
// 開いたとき：控えてあった分を戻す。もう使わない分（途中でやめた練習のハンドなど）は捨てる
function evRestore() {
  try { EVQ = JSON.parse(lsGet(LS_EVQ) || '[]'); } catch (e) { EVQ = []; }
  const ids = new Set(getPending().map(h => h.id));
  EVQ.forEach(j => { if (ids.has(j.id)) GRADING.add(j.id); });
  evPurge();
}
function evPurge() {
  const n = EVQ.length, o = n && loadTour(), cur = o && !o.hist.result ? o.hist.id : null;
  EVQ = EVQ.filter(j => GRADING.has(j.id) || j.id === cur);
  if (EVQ.length !== n) evSave();
}
// 計算してよいとき：ハンドが終わって結果が出ている間か、ホーム画面にいる間
const evOk = () => !$('start').classList.contains('hidden') || (!$('game').classList.contains('hidden') && G.handOver && !(hasSdv() && SDV.done));
function evStop() { if (evTimer) clearTimeout(evTimer); evTimer = null; }
function evStart(wait) { evStop(); if (EVQ.length) evTimer = setTimeout(evStep, wait); }
function evStep() {
  evTimer = null;
  const ready = EVQ.filter(x => GRADING.has(x.id)), j = ready.find(x => G.hist && x.id === G.hist.id) || ready[0];   // 終わったハンドの分だけ。いま結果が出ているハンドを先にする
  if (!j || !evOk()) return;
  let res = null;
  try { j.run = j.run || evalJob(j.snap, SIM_N); res = j.run(EV_SLICE); } catch (e) { res = []; }   // 計算できない場面は、採点なしで先へ進む
  if (res) { EVQ.splice(EVQ.indexOf(j), 1); evDone(j, res); }
  evStart(res ? 30 : 4);
}
function evDone(j, res) {
  const best = res.length && res.reduce((a, b) => b.ev > a.ev ? b : a);
  const mine = res.find(o => o.kind === j.kind && (j.kind !== 'raise' || o.to === j.to)) || res.find(o => o.kind === j.kind);
  if (mine) {
    const bb = j.snap.blinds[1], loss = Math.max(0, (best.ev - mine.ev) / bb), m = loss <= SIM_OK ? '◎' : loss <= SIM_BAD ? '○' : '✕';
    const g = { spot: 'sim', street: j.street, mark: m, kind: j.kind, label: j.label, loss: Math.round(loss * 10) / 10,
      evs: res.map(o => ({ a: o.label, ev: Math.round(o.ev / bb * 10) / 10 })) };
    // 同じハンドの記録は、画面の中・未送信の控え・トーナメントの続きの控えにあるので、全部に入れる
    const add = (h) => { (h.grades = h.grades || []).push(g); };
    new Set([j.h, G.hist, ...(G.tourHists || [])].filter(h => h && h.id === j.id)).forEach(add);
    const a = getPending(), p = a.find(h => h.id === j.id); if (p) { add(p); setPending(a); }
    gradeToTour(j.id, add);
  }
  evSave();
  if (!evLeft(j.id)) { GRADING.delete(j.id); if (getPending().length >= SEND_EVERY || !$('start').classList.contains('hidden')) sendPending(); }
  if (G.hist && G.hist.id === j.id) showSimGrades();
  if (!$('endBox').classList.contains('hidden')) $('endReview').innerHTML = tourReviewHTML();
}
// 練習モード：ハンドが終わったあとに、フロップ以降の採点をまとめて出す。たたむと印だけ、開くと詳しい数字
function showSimGrades() {
  const h = G.hist; if (G.mode === 'real' || !h || !G.handOver) return;
  const gs = (h.grades || []).filter(g => g.spot === 'sim'), left = evLeft(h.id); if (!gs.length && !left) return;
  const cls = { '◎': 'good', '○': 'ok', '✕': 'bad' }, pre = (h.grades || []).filter(g => g.spot !== 'sim' && g.mark).pop();
  const one = (name, m) => `<span class="gMark">${name}<b class="mark ${cls[m]}">${m}</b></span>`;
  const open = $('score').classList.contains('open');
  const f1 = (v) => (v >= 0 ? '+' : '') + v.toFixed(1);
  setScore('<span class="tag">採点</span>' + (pre ? one('プリ', pre.mark) : '') + gs.map(g => one(STREET_JA[g.street], g.mark)).join('') + (left ? `<span class="none">計算中…</span>` : ''),
    (pre && G.preLine ? `<div class="gLine">${G.preLine}</div>` : '') + gs.map(g => `<div class="gLine"><b class="mark ${cls[g.mark]}">${g.mark}</b><span>${STREET_JA[g.street]}の${g.label}：一番いい行動との差 ${g.loss.toFixed(1)}BB<br><small>${g.evs.map(o => `${o.a} ${f1(o.ev)}`).join('・')}</small></span></div>`).join('') + (gs.length ? '<small class="gNote">フロップ以降は、このアプリの相手に対する目安（数字は BB）</small>' : ''));
  $('score').classList.toggle('open', open);   // 開いて読んでいる途中なら、開いたままにする
}

function humanAct(kind, to) {
  if (G.handOver) return;
  const me = G.players[ME];
  if (G.players[G.toAct] !== me) return;
  // 練習モードはその場で採点を出す。トーナメントは画面に出さずに裏で採点し、終了画面でまとめて見せる（12/17）
  if (G.street === 0) gradePreflop(kind, to);
  else gradeBySim(kind, to);
  hideControls();
  doAction(me, kind, to);
}

// =========================================================
// 画面の描画
// =========================================================
// 席の位置（自分から時計回り、%）。自分は左下、真ん中の下は自分の手札の場所
const SEAT_XY = [[17, 89], [10.5, 44], [10.5, 18.5], [50, 10.5], [89.5, 18.5], [89.5, 44]];   // 常連の顔が手札で隠れすぎないように、手札を下へずらしたぶん席を調整（12/17）   // 上の席を少し下げた（12/17、吹き出しがヘッダーに当たらないように）
const BET_XY  = [[42, 76], [26, 37.4], [27, 30], [50, 24.4], [73, 30], [74, 37.4]];   // 6人とも賭けても、賭けた額どうし・顔の下の札・ポットと重ならない位置（12/29）
// 斜めから見た台（12/30、緑の台だけ）：席・賭けた額・ボタンの位置。#table の %。台の絵 table/tilt_green.webp など と一緒に決めた
// 縦は「卓の上の端から画面の下の端まで」を 719 としたときの位置（お手本の画面の寸法に合わせた。12/30）
const TILT = { seat: [[14.3, 508], [10.5, 238], [10.5, 115], [50, 62], [89.5, 115], [89.5, 238]],
  bet: [[14.5, 425], [29.5, 257], [32.5, 194], [50, 166], [67.5, 194], [70.5, 257]],
  btn: [[28.6, 490], [21.6, 257], [22.6, 156], [61, 132], [77.4, 156], [78.4, 257]], mid: 262, hand: 622 };
// 部屋の絵の置き方：[絵の中の目印の高さ（0〜1）, それを画面のどこ（719 のうち）に置くか]。0＝会員制の部屋（壁の明かり）、1＝夜の街のラウンジ（窓の光）、2＝黒と金の特別室（壁の明かり）
const TILT_ROOM = { 0: [.35, 106], 1: [.5, 152], 2: [.41, 108] };
const TILT_H = 719, tiltA = () => $('table').clientHeight + 152;   // 152：下の操作の欄の高さ
const tiltPct = (y) => y * tiltA() / TILT_H / $('table').clientHeight * 100;   // #table の % に直す
const isTilt = () => $('table').classList.contains('tl');
// 部品の大きさを、卓の高さに合わせてそろえて縮める（--s）。基準は 378×616
function fitTilt() {
  const g = $('game'), t = $('table'), on = isTilt(); if (!t.clientHeight) return;
  const H = t.clientHeight, A = tiltA();
  g.style.maxWidth = on && innerWidth > 480 ? Math.round(Math.max(340, Math.min(480, A / 1.82 + 12))) + 'px' : '';   // 横に広い窓では、卓が横に間のびしないよう幅を抑える
  if (!on) return;
  const W = t.clientWidth, w = W / 378, r = A / TILT_H / w;   // r：基準の形より縦が短いと 1 より小さい
  const s = Math.min(1.1, w * (.4 + .6 * Math.min(1.08, r))), k = Math.max(.84, Math.min(1.04, r));   // 部品は縮めすぎない。台は縦と同じだけ細くする
  // 台の絵は、画面の下の端までしか敷かない（はみ出すと画面がスクロールしてしまう）
  const y0 = -70 * A / TILT_H, set = (n, v) => t.style.setProperty(n, v);
  set('--s', s.toFixed(3)); set('--A', A + 'px'); set('--imW', Math.round((W + 12) * 520 / 390 * k) + 'px'); set('--imH', Math.round(1000 * A / TILT_H) + 'px'); set('--imY', Math.round(y0) + 'px'); set('--bgH', Math.floor(innerHeight - t.getBoundingClientRect().top - y0) + 'px');
  // 部屋の絵：壁の明かり（絵の上から35%）が、正面の人と奥の左右の人の間に来る高さに置く
  const rw = (W + 12) * 1.02, rm = TILT_ROOM[t.classList.contains('st2') ? 2 : t.classList.contains('st1') ? 1 : 0]; set('--rmW', Math.round(rw) + 'px'); set('--rmY', Math.round(rm[1] * A / TILT_H - rw * rm[0]) + 'px');
  g.classList.toggle('low', r < .82);   // 縦が短い画面：ボタンを小さくして、場のカードに重ねない
  g.style.setProperty('--A', A + 'px'); g.style.setProperty('--H', H + 'px');
}
const BTN_XY  = [[31, 81], [25.5, 54.2], [23.5, 28.6], [66.5, 17.5], [76.5, 28.6], [74.5, 54.2]];

// ---------- アニメーション（12/17、テンポ重視：1つ 0.2〜0.3 秒） ----------
// 動きごとに「始まった時刻」を覚えておき、部品が作り直されても途中から続ける（animation-delay を負にする）
// --a は動きの名札。patchHTML() が見て、同じ動きの途中の部品には触らず、新しい動きのときだけ部品を作り直す
let ANIM = {}, animGen = 0;
function animReset() { ANIM = {}; animGen++; }
const REDUCED = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
function anim(key, delay, dur) {
  if (REDUCED) return null;
  const now = performance.now(); if (ANIM[key] === undefined) ANIM[key] = now;
  const el = now - ANIM[key]; if (el > delay + dur + 30) return null;
  return `--a:${animGen}_${key};animation-delay:${Math.round(delay - el)}ms;`;
}
// カードの html に動きのクラスと style を足す
function withAnim(html, cls, style) { return style == null ? html : html.replace('<div class="card', `<div style="${style}" class="${cls} card`); }

// 卓の描き直し（12/29）：全部を消して作り直すと、行動のたびに画面の更新が抜けて、動きがかたつく。
// 新しい html と今の画面を見比べて、変わった部品だけを直す（変わっていない顔・カード・チップには触らない）
// 部品の見分け方：data-k、なければタグ名と最初のクラス名（a- で始まる動きのクラスは除く）が同じもの。同じ名前が並ぶときは何番目かで合わせる
const pKey = (n) => n.nodeType !== 1 ? '#' + n.nodeType : n.getAttribute('data-k') || n.localName + '.' + ((n.getAttribute('class') || '').split(/\s+/).find(c => c && !c.startsWith('a-')) || '');
const pStyle = (n) => n._st !== undefined ? n._st : n.getAttribute('style') || '';   // 最後に描いたときの style（チップを動かすときなど、あとから直に変えた分は含めない）
const pAnim = (n) => { const m = n.nodeType === 1 && /--a:([^;]+)/.exec(pStyle(n)); return m ? m[1] : ''; };
function patchHTML(el, html) {
  if (!el.childNodes) { el.innerHTML = html; return; }   // 測定用の道具（tools/）には本物の画面がない
  const t = document.createElement('template'); t.innerHTML = html;
  patchKids(el, t.content);
}
function patchKids(el, src) {
  const names = (list) => { const cnt = {}; return list.map(n => { const k = pKey(n); cnt[k] = (cnt[k] || 0) + 1; return k + '|' + cnt[k]; }); };
  const want = [...src.childNodes], wk = names(want), old = [...el.childNodes], ok = names(old), have = new Map(old.map((n, i) => [ok[i], n]));
  // 使い回せる部品を決める。新しい動きが始まる部品は、最初から動かすために作り直す
  const use = want.map((n, i) => { const o = have.get(wk[i]); return o && o.nodeType === n.nodeType && (!pAnim(n) || pAnim(n) === pAnim(o)) ? o : null; });
  const keep = new Set(use); old.forEach(n => { if (!keep.has(n)) n.remove(); });
  let at = el.firstChild;
  want.forEach((n, i) => {
    const o = use[i];
    if (!o) { if (n.nodeType === 1) [n, ...n.querySelectorAll('[style]')].forEach(x => { x._st = x.getAttribute('style') || ''; }); el.insertBefore(n, at); return; }
    if (o === at) at = at.nextSibling; else el.insertBefore(o, at);
    if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
    const moving = pAnim(n), st = n.getAttribute('style') || '';
    for (const a of n.attributes) if (a.name !== 'style' && o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
    for (const a of [...o.attributes]) if (a.name !== 'style' && !n.hasAttribute(a.name)) o.removeAttribute(a.name);
    if (!moving && pStyle(o) !== st) { if (st) o.setAttribute('style', st); else o.removeAttribute('style'); o._st = st; }
    if (n.dataset && n.dataset.cu && o._cu === n.dataset.cu) return;   // 数え上げている途中の数字には触らない
    patchKids(o, n);
  });
}

function cardHTML(c, extra = '') {
  if (extra === 'back') return `<div class="card back"></div>`;
  if (!c) return `<div class="card empty ${extra}"></div>`;
  const red = c.s === 1 || c.s === 2;
  const rk = RANKS[c.r - 2];
  // 絵札（J・Q・K）は絵を重ねる。大きいカードでだけ絵を見せ、小さいカードは今までどおり数字とマークだけ（courts.js、12/21）
  const court = 'JQK'.includes(rk) ? ` court ${rk}${c.s}` : '';
  const ace = c.r === 14 ? ` ace${c.s === 0 ? ' sp' : ''}` : '';   // A はマークを大きく。スペードの A だけ飾りつき（12/24）
  // 大きいカードでは、数字と小さなマークを左上に、大きなマーク（.bs）を右下に出す
  return `<div class="card ${red ? 'r' : ''}${court}${ace} ${extra}">${court ? '<i class="art"></i>' : ''}<span>${rk === 'T' ? '10' : rk}</span><span class="s">${SUITS[c.s]}</span>${court ? '' : `<i class="bs">${SUITS[c.s]}</i>`}</div>`;
}

// チップの絵（12/21）：本物のカジノのように、額を色ごとに分けて積む
// 白 25・赤 100・緑 500・黒 1,000・紫 5,000。額の大きい色から左へ並べる。
// 1山は最大8枚。山が多すぎるときは、小さい色を大きい色に両替したように見せてまとめる（数字の表示は正確なまま）
const CHIP_DENOMS = [[5000, 'p'], [1000, 'k'], [500, 'g'], [100, 'r'], [25, 'w']];
const PILE_MAX = 8;
function chipPiles(c, maxPiles) {
  let rest = Math.max(0, Math.round(c));
  const cnt = CHIP_DENOMS.map(([d]) => { const n = Math.floor(rest / d); rest -= n * d; return n; });
  if (cnt.every(n => n === 0)) cnt[cnt.length - 1] = 1;
  const piles = () => cnt.reduce((s, n) => s + Math.ceil(n / PILE_MAX), 0);
  // 小さい色から順に、ひとつ上の色へまとめる
  for (let i = cnt.length - 1; i > 0 && piles() > maxPiles; i--) {
    if (!cnt[i]) continue;
    const up = Math.max(1, Math.floor(cnt[i] * CHIP_DENOMS[i][0] / CHIP_DENOMS[i - 1][0]));
    cnt[i - 1] += up; cnt[i] = 0;
  }
  const out = [];
  CHIP_DENOMS.forEach(([, col], i) => { let n = cnt[i]; while (n > 0) { out.push([col, Math.min(n, PILE_MAX)]); n -= PILE_MAX; } });
  return out.slice(0, maxPiles);
}
function chipStack(c, big = false, max = big ? 6 : 4) {
  const size = big ? 24 : 18, step = big ? 4 : 3;
  const piles = chipPiles(c, max);
  const tall = Math.max(...piles.map(([, n]) => n));
  const h = piles.map(([col, n]) => {
    let s = '';
    for (let i = 0; i < n; i++) s += `<i class="chip ${col}" style="bottom:${i * step}px"></i>`;
    return `<span class="stack ${big ? 'big' : ''}" style="height:${size + (tall - 1) * step}px">${s}</span>`;
  }).join('');
  return `<span class="piles">${h}</span>`;
}
// 斜めから見たチップ（12/30）：色ごとに絵を1枚ずつ作り、重ねて積む
const CHIP3 = { p: ['#5b2f86', '#efe6d6', '#371a55'], k: ['#26262a', '#e9e4d8', '#0d0d10'], g: ['#1f7a4d', '#f1ead8', '#0f4a2d'], r: ['#b3282c', '#f4ecdc', '#6e1316'], w: ['#e6e0d2', '#8d8a86', '#aaa498'] };
function chip3SVG([a, b, dk], rot) {
  const R = 17, K = .64, T = 5.2, cy = R * K, at = (r, d) => [r * Math.cos(d * Math.PI / 180), r * Math.sin(d * Math.PI / 180)], f = (n) => n.toFixed(2);
  let side = '', top = '';
  for (let i = 0; i < 6; i++) {
    const t0 = rot + i * 60 - 11, up = [];
    for (let j = 0; j <= 6; j++) { const [x, y] = at(R, t0 + j * 22 / 6); if (y >= 0) up.push([R + x, cy + y * K]); }
    if (up.length > 1) side += `<polygon points="${up.concat(up.map(([x, y]) => [x, y + T]).reverse()).map(([x, y]) => f(x) + ',' + f(y)).join(' ')}" fill="${b}" opacity=".85"/>`;
    const [p, q, r, s] = [at(R, t0), at(R, t0 + 22), at(R * .76, t0 + 22), at(R * .76, t0)].map(([x, y]) => f(x) + ' ' + f(y));
    top += `<path d="M${p}A${R} ${R} 0 0 1 ${q}L${r}A${R * .76} ${R * .76} 0 0 0 ${s}z" fill="${b}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 26.96"><defs><linearGradient id="s"><stop offset="0" stop-color="${dk}"/><stop offset=".45" stop-color="${a}"/><stop offset="1" stop-color="${dk}"/></linearGradient><linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>` +
    `<path d="M0 ${cy}v${T}a${R} ${cy} 0 0 0 34 0v-${T}z" fill="url(#s)"/>${side}<ellipse cx="17" cy="${cy}" rx="17" ry="${cy}" fill="${a}"/><g transform="translate(17 ${cy}) scale(1 ${K})">${top}<circle r="11.2" fill="none" stroke="${b}" stroke-width=".7" opacity=".7"/><circle r="8.5" fill="${dk}" opacity=".45"/></g>` +
    `<ellipse cx="17" cy="${cy}" rx="16.6" ry="${f(cy - .4)}" fill="url(#h)" stroke="#fff" stroke-opacity=".28" stroke-width=".6"/></svg>`;
}
if (document.head) {
  const st = document.createElement('style');
  st.textContent = Object.entries(CHIP3).map(([c, v]) => [20, 43].map((r, i) => `.c3.${c}${i}{background-image:url("data:image/svg+xml,${encodeURIComponent(chip3SVG(v, r))}")}`).join('')).join('');
  document.head.appendChild(st);
}
// 額をチップに分ける。min 枚より少なければ、大きいチップを崩して増やす（合計は同じ）。max 枚を超える分は、小さい色から省く（絵だけの話で、額は数字で出す）
function chips3(c, min, max) {
  let rest = Math.max(0, Math.round(c)); const V = CHIP_DENOMS.map(d => d[0]);
  const n = V.map(d => { const k = Math.floor(rest / d); rest -= k * d; return k; }), sum = () => n.reduce((x, y) => x + y, 0);
  if (!sum()) n[4] = 1;
  const kinds = () => n.filter(x => x).length;
  while (sum() < min) {
    const i = n.findIndex(x => x), k = kinds(); if (i > 3) break;
    n[i]--; n[i + 1] += V[i] / V[i + 1];
    if (k > 1 && kinds() < 2) { n[i]++; n[i + 1] -= V[i] / V[i + 1]; break; }   // 1色だけになる崩し方はしない
  }
  for (let i = 4; i > 0 && sum() > max; i--) n[i] = Math.max(sum() - n[i] >= 1 ? 0 : 1, n[i] - (sum() - max));
  n[0] = Math.min(n[0], Math.max(1, max - (sum() - n[0])));   // 大きな額でも、山の高さは max 枚まで
  return n;
}
const pile3 = (list) => `<span class="c3p" style="--n:${list.length - 1}">${list.map((c, i) => `<i class="c3 ${c}${i % 2}" style="--i:${i}"></i>`).join('')}</span>`;
const flat3 = (n) => n.flatMap((k, i) => Array(k).fill(CHIP_DENOMS[i][1]));
const bet3 = (c, max = 8) => `<span class="c3s">${pile3(flat3(chips3(c, 1, max)))}</span>`;
// ポットの山：色ごとに3つまでの山に分けて寄せる。いちばん高い山を右奥、2番目を左奥、残りを手前に置く
function pot3(c) {
  let g = chips3(c, 6, 14).map((k, i) => Array(k).fill(CHIP_DENOMS[i][1])).filter(l => l.length);
  while (g.length > 3) { const l = g.pop(); g[g.length - 1].push(...l); }
  g = g.flatMap(l => l.length > 7 ? [l.slice(0, 7), l.slice(7)] : [l]).sort((x, y) => y.length - x.length).slice(0, 3);
  return `<span class="c3s pot3 n${g.length}">${g.map(pile3).join('')}</span>`;
}
function collectedPot() { return G.players.reduce((s, p) => s + p.total - p.bet, 0); }

// 台の段階（12/21）：トーナメントの残り人数で台を変える。6〜4人と練習モード＝深緑のフェルト、3人＝ネオンの台、2人＝黒と金の台
// 段階が上がったときだけ、照明が落ちて「賞金圏」「一騎打ち」の文字 → 新しい台が浮かび上がる（約2秒）
let shownStage = null, stageTimers = [];
function tableStage() {
  if (G.mode !== 'real') return 0;
  const alive = G.players.filter(p => !p.out).length;
  return alive <= 2 ? 2 : alive <= 3 ? 1 : 0;
}
function setStageClass(st) {
  const t = $('table'); t.classList.remove('st1', 'st2'); if (st) t.classList.add('st' + st); t.classList.toggle('tl', !!TILT_ROOM[st]); fitTilt();
}
function updateStage() {
  if (G.handOver && shownStage != null) return;   // 飛んだ人が出たハンドの結果を見せている間は待ち、次のハンドで切り替える
  const st = tableStage();
  if (st === shownStage) return;
  const prev = shownStage; shownStage = st;
  stageTimers.forEach(clearTimeout); stageTimers = [];
  const fx = $('stageFx');
  if (prev == null || st < prev || REDUCED) { setStageClass(st); fx.classList.remove('run'); return; }
  // 画面いっぱいの演出（12/24）。終わるまで次の人の行動を待つ
  // 一騎打ち：2本の剣が左右から飛び込んでぶつかり、火花が散る／賞金圏：夜の街のネオンが手前から奥へ灯っていく
  const duel = st === 2;
  fx.innerHTML = duel ? '<div class="dlIn"><div class="dlSpark"></div><i class="dlSword l"></i><i class="dlSword r"></i><div class="dlHit"></div><div class="dlTxt"><b>一騎打ち</b><small>残り2人</small></div></div>'
    : '<div class="ctPic"><div class="off"></div><div class="on l"></div><div class="on r"></div><div class="end"></div></div><div class="ctTxt"><b>賞金圏</b><small>残り3人</small></div>';
  fx.classList.toggle('duel', duel); fx.classList.toggle('city', !duel); G.stageHold = 2500;
  fx.classList.remove('run'); void fx.offsetWidth; fx.classList.add('run');
  const felt = document.querySelector('#table .felt');
  felt.classList.remove('lightup');
  stageTimers.push(setTimeout(() => { setStageClass(st); render(); }, 1500));                                       // 隠れている間に台を入れ替える
  stageTimers.push(setTimeout(() => felt.classList.add('lightup'), 2250));                           // 幕が上がるのに合わせて台が浮かび上がる
  stageTimers.push(setTimeout(() => { fx.classList.remove('run'); fx.innerHTML = ''; }, 2800));
  stageTimers.push(setTimeout(() => felt.classList.remove('lightup'), 3600));
}

// 今の役（12/25、役を覚えている途中の人のため）：2〜7枚から一番強い5枚を選び、役になっているカードだけを返す（ワンペアなら2枚。余りのカードは入れない）
function nowHand(cards) {
  const n = cards.length, k = Math.min(5, n);
  let best = cards, bv = -1;
  const pick = (i, a) => { if (a.length === k) { const v = eval7(a).v; if (v > bv) { bv = v; best = a; } return; } for (let j = i; j < n; j++) pick(j + 1, a.concat(cards[j])); };
  pick(0, []);
  const res = eval7(best), cat = res.cat, same = (c) => best.filter(o => o.r === c.r).length;
  const use = cat === 0 ? [] : [1, 2, 3, 7].includes(cat) ? best.filter(c => same(c) >= 2) : best;
  return { cat, lv: isRoyal(res) ? 9 : cat, name: handNameOf(res), use: new Set(use.map(ck)) };
}
// オールインの途中経過で見せる役の名前（12/30）。[前半, 後半]（狭いときは2行に分ける）。途中なので「ハイカード」は数字を出さない
function handWord(cards) {
  const h = nowHand(cards), cnt = {}; cards.filter(c => h.use.has(ck(c))).forEach(c => { cnt[c.r] = (cnt[c.r] || 0) + 1; });
  const [x, y] = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a] || b - a);
  if ([1, 3, 7].includes(h.cat)) return [rankName(x) + 'の', h.name];
  if (h.cat === 2 || h.cat === 6) return [`${rankName(x)}と${rankName(y)}の`, h.name];
  return ['', h.name];
}
// 表示のオン・オフ（ホームのメニュー）。選んでいなければオン（12/31、自分もオンから始めることにした）
const LS_HANDHELP = 'pokerHandHelp';
const handHelpOn = () => { const v = lsGet(LS_HANDHELP); return v ? v === '1' : true; };
function updateHandHelpBtn() { const b = $('btnHandHelp'), on = handHelpOn(); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }
let hbKey = null;
const HB_Q = '<i class="q">?</i>';
function showHandBadge(nh) {   // 左下の「今の役」。役が変わったときだけ描き直して光らせる（render は何度も走るため）。押すと強さの一覧
  const el = $('handBadge'), key = nh ? G.handNo + ':' + nh.lv : 'pill';
  G.nowCat = nh ? nh.lv : null;
  if (key === hbKey) return;
  hbKey = key;
  if (!nh) { el.className = 'pill2'; el.innerHTML = `役の強さ${HB_Q}`; return; }
  const name = nh.cat ? nh.name : 'まだ役なし';
  el.innerHTML = `<b>${name.length > 6 ? name.replace(/フラッシュ$/, '<br>$&') : name}</b><span class="gems">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<i class="${n <= nh.lv ? 'on' : ''}${n === nh.lv ? ' top' : ''}"></i>`).join('')}${HB_Q}</span>`;
  el.className = nh.cat ? 'up' + (name.length > 6 ? ' l' : name.length > 5 ? ' m' : name.length > 4 ? ' s5' : '') : 'none';
}
// 役とカードの強さの一覧。[役の番号, 例の5枚, 役になっている枚数, 一言]
const RK_ROWS = [
  [9, 'As Ks Qs Js Ts', 5, '同じマークの A K Q J 10'],
  [8, '9h 8h 7h 6h 5h', 5, '同じマークで数字が続く'], [7, 'Qs Qh Qd Qc 5s', 4, '同じ数字が4枚'], [6, 'Ks Kh Kd 8c 8h', 5, '3枚＋2枚'],
  [5, 'As Js 8s 6s 3s', 5, '5枚とも同じマーク'], [4, '9c 8h 7s 6d 5c', 5, '数字が5つ続く'], [3, '7s 7h 7d Kc 4s', 3, '同じ数字が3枚'],
  [2, 'Js Jd 5h 5c As', 4, 'ペアが2組'], [1, 'Th Tc As 6d 3h', 2, '同じ数字が2枚'], [0, 'As Jd 9c 6h 2s', 1, '役なし。一番大きい札で勝負']];
function openRanks() {
  const card = (t, on) => { const q = SUIT_OF[t[1]]; return `<i class="${q === 1 || q === 2 ? 'r' : ''} ${on ? '' : 'off'}">${t[0] === 'T' ? '10' : t[0]}<u>${SUITS[q]}</u></i>`; };
  const cur = G.nowCat;
  $('rkBody').innerHTML = `<h3>役の強さ</h3><div class="rkList">` + RK_ROWS.map(([c, ex, n, note]) =>
    `<div class="rkRow ${c === cur ? 'cur' : ''}"><div class="rkName"><b>${c === 9 ? 'ロイヤルフラッシュ' : HAND_NAMES[c]}</b><small>${c === cur ? '<em>今ここ</em>' : ''}${note}</small></div><div class="rkEx">${ex.split(' ').map((t, k) => card(t, k < n)).join('')}</div></div>`).join('') +
    `</div><h3>カードの強さ</h3><div class="rkNums">${'A K Q J 10 9 8 7 6 5 4 3 2'.split(' ').map((r, k) => `<i style="--k:${k}">${r}</i>`).join('')}</div>
    <p>左ほど強い。マーク（♠♥♦♣）に強弱はなし<br>A は「5・4・3・2・A」のストレートでは 1 として使える<br>同じ役なら、役の数字 → 残りの札の順に大きいほうが勝ち</p>`;
  $('rkBox').classList.remove('hidden');
}

// 席の上の小さな札（12/29）：席の名前（BTN など）と、最後の行動。額はすぐ横のチップの数字で見せるので、ここには出さない。降りた人は顔が暗くなるので出さない
const lastWord = (t) => (t || '').replace(/ [\d,]+$/, '');
const actTag = (p, i, a) => p.folded ? '' : `<div class="bubble${p.last ? ' a-pop' : ''}" style="${p.last ? a : ''}"><i>${posOf(i)}</i>${p.last ? `<span>${lastWord(p.last)}</span>` : ''}</div>`;
// 顔の下の帯（12/29、中継風）：名前と持ち点
const infoTag = (name, val) => `<div class="info"><small>${name}</small><b>${val}</b></div>`;
// 斜めの台では、名前は顔の下のほう、点数だけを札に入れる（12/30）
const nameTag = (name, val) => isTilt() ? `<div class="nm">${name}</div><div class="info"><b>${val}</b></div>` : infoTag(name, val);
// 席の番号（自分から時計回り）。3人・2人の台では、残った相手を左右対称の席へ座り直させる（並び順は変えない。12/31）
// このハンドで飛んだ人（total がある）は、次のハンドまで席に残す。決着を見ている途中で席が動かないようにするため
const seated = (p) => !p.out || p.total > 0;
function seatK(few) {
  const k0 = (i) => (i - ME + NSEAT) % NSEAT; if (!few) return k0;
  const ops = G.players.filter(p => seated(p) && !p.human).map(p => p.id).sort((a, b) => k0(a) - k0(b)), to = ops.length === 1 ? [3] : ops.length === 2 ? [2, 4] : null;
  return (i) => !to || ops.indexOf(i) < 0 ? k0(i) : to[ops.indexOf(i)];
}
function render() {
  updateStage();
  const tl = isTilt(), tp = (l) => l.map(([x, y]) => [x, tiltPct(y)]); fitTilt();
  const SEAT = tl ? tp(TILT.seat) : SEAT_XY, BET = tl ? tp(TILT.bet) : BET_XY, BTN = tl ? tp(TILT.btn) : BTN_XY, cY = tl ? tiltPct(TILT.mid) : 48;
  $('handNo').textContent = `ハンド ${G.handNo}`;
  const wc = G.winCards;
  const me0 = G.players[ME];
  const nh = handHelpOn() && !G.handOver && G.street !== 4 && me0.cards.length && !me0.folded ? nowHand(me0.cards.concat(G.board)) : null;
  const now = (c) => nh && c && nh.use.has(ck(c)) ? 'now' : '';
  const hl = (c) => !wc || !c ? now(c) : (wc.has(ck(c)) ? 'win' : 'dim');
  showHandBadge(nh);
  const TW = $('table').clientWidth || 380, TH = $('table').clientHeight || 500, hn = G.handNo;
  const fromC = (x, y) => `--dx:${Math.round((50 - x) / 100 * TW)}px;--dy:${Math.round((cY - y) / 100 * TH)}px;`;   // 卓の真ん中から見た位置
  const dealOrd = (i) => (i - G.button - 1 + NSEAT) % NSEAT;   // SB から順に配る
  // B：場のカードをめくる（フロップは3枚を少しずつずらす）
  patchHTML($('board'), [0, 1, 2, 3, 4].map(i => {
    const c = G.board[i], h = cardHTML(c, hl(c));
    if (c && G.runSlow >= 2 && i === G.runSlow + 1) return withAnim(h, 'a-slow', anim(`b${hn}-${i}`, 100, 950));
    return c ? withAnim(h, 'a-flip', anim(`b${hn}-${i}`, i < 3 ? i * 80 : 0, 240)) : h;
  }).join(''));
  const me = G.players[ME];
  // 手札の光らせ方：ショーダウンでは、選んだ人の手札だけ役の5枚を光らせ、ほかの人の手札は暗くしない（12/17）
  const sd = G.street === 4 && G.sdFocus != null;
  const handHl = (p, c) => sd ? (p.id === G.sdFocus ? hl(c) : '') : (p.win > 0 ? hl(c) : (wc ? 'dim' : now(c)));
  // A：配る（自分の手札も、真ん中から飛んでくる）
  patchHTML($('myHand'), me.cards.length ? me.cards.map((c, j) => withAnim(cardHTML(c, me.folded ? 'dim' : handHl(me, c)), 'a-deal',
    anim(`d${hn}-${ME}-${j}`, (j * NSEAT + dealOrd(ME)) * 35, 220) && ((tl ? fromC(50, tiltPct(TILT.hand)) : fromC(66, 89)) + anim(`d${hn}-${ME}-${j}`, (j * NSEAT + dealOrd(ME)) * 35, 220)))).join('') : cardHTML(null) + cardHTML(null));
  // オールインのあとの勝率バー
  if (false) {
    $('equity').innerHTML = G.equity.map(e => `<div class="eqrow"><span>${e.id === ME ? 'あなた' : posOf(e.id)}</span>` +
      `<div class="eqbar"><i style="width:${Math.round(e.eq * 100)}%"></i></div><b>${Math.round(e.eq * 100)}%</b></div>`).join('');
    $('equity').classList.remove('hidden');
  } else $('equity').classList.add('hidden');

  const seats = $('seats'); let html = '';
  // オールインの勝負：各席に勝率の札（12/21）。先頭の人は金色、逆転したら光る
  const eqTag = (i) => {
    if (!G.equity || G.handOver) return '';
    const e = G.equity.find(o => o.id === i); if (!e) return '';
    const lead = G.equity.every(o => o === e || o.eq < e.eq);
    const sw = lead && G.eqSwap ? anim(`eqs${G.eqSwap}-${i}`, 0, 700) : null;
    return `<div class="eqtag ${lead ? 'lead' : ''} ${sw ? 'swap' : ''}" style="${sw || ''}">${Math.round(e.eq * 100)}%</div>`;
  };
  // 大きなポット（BB の 50 倍以上）：チップの山が何度にも分かれて流れ、持ち点が数え上がる（12/21）
  const potWon = G.handOver ? G.players.reduce((a, p) => a + (p.win > 0 ? p.win : 0), 0) : 0;
  const bigPot = potWon >= 50 * BB;
  const stackNum = (p, i) => {
    const key = `cu${hn}-${i}`;
    if (!(bigPot && p.win > 0) || !anim(key, 250, 950)) return fmtC(p.stack);
    return `<span data-cu="${key}" data-from="${p.stack - p.win}" data-to="${p.stack}">${fmtC(p.stack - p.win)}</span>`;
  };
  const won = (p) => G.handOver && p.win > 0 && !(sd && p.sdr === 'lose');   // 負けた人が別のポットを取っただけなら、勝ちとは出さない
  const stg = $('table').classList.contains('st1') || $('table').classList.contains('st2'), kOf = seatK(tl && stg);
  G.players.forEach((p, i) => {
    if (tl && stg && !seated(p)) return;
    const k = kOf(i);
    const [x, y] = SEAT[k];
    // トーナメントで抜けた人は空席（順位を出す）
    if (p.out) { html += `<div data-k="seat${i}" class="seat out face d${Math.min(k,6-k)} ${k === 1 || k === 2 ? 'sl' : k > 3 ? 'sr' : 'st'}" style="left:${x}%;top:${y}%"><div class="faceImg">${faceOf(p.who)}</div>${nameTag(p.name || '', `${p.place}位`)}</div>`; return; }
    const cls = ['seat', p.human ? 'me' : '', p.human && p.stack >= 100000 ? 'long' : p.human && p.stack >= 10000 ? 'wide' : '', p.folded ? 'folded' : '', won(p) ? 'winner' : '', (sd && p.sdr === 'lose') ? 'loser' : '', sd ? 'insd' : '', (bigPot && won(p)) ? 'bigwin' : '', (p.human && G.champFx) ? 'champ' : '', (!G.handOver && G.toAct === i && canAct(p)) ? 'turn' : ''].join(' ');
    let mini = '';
    if (!p.human && !p.folded && p.cards.length) {
      const sidx = G.players.filter(o => o.showCards && !o.human && !o.folded).indexOf(p);
      mini = `<div class="mini ${p.showCards ? 'show' : ''}">${p.showCards
        // E：見せるときは1枚ずつめくる
        ? p.cards.map((c, j) => withAnim(cardHTML(c, handHl(p, c)), 'a-flip', anim(`s${hn}-${i}-${j}`, sidx * 120 + j * 60, 240))).join('')
        // A：配る
        : [0, 1].map(j => { const a = anim(`d${hn}-${i}-${j}`, (j * NSEAT + dealOrd(i)) * 35, 220); return withAnim(cardHTML(null, 'back'), 'a-deal', a && fromC(x, y) + a); }).join('')}</div>`;
    }
    // D：降りた人のカードが真ん中へ捨てられる
    let muck = '';
    if (!p.human && p.folded && p.last === 'フォールド') { const a = anim(`m${hn}-${i}`, 0, 300); if (a) muck = `<div class="muck" style="${fromC(x, y)}${a}">${cardHTML(null, 'back')}${cardHTML(null, 'back')}</div>`; }
    if (!p.human) {   // 常連は顔の絵。名前と持ち点は、丸の上の札に出す
      html += `<div data-k="seat${i}" class="${cls} face d${Math.min(k,6-k)} ${k === 1 || k === 2 ? 'sl' : k > 3 ? 'sr' : 'st'}" data-who="${p.who}" style="left:${x}%;top:${y}%">
      <div class="faceImg">${faceOf(p.who)}</div>
      ${won(p) ? `<div class="bubble win a-pop" style="${anim(`w${hn}-${i}`, 250, 200) || 'animation:none'}">${sd && p.sdr === 'tie' ? '引き分け' : '勝ち'}</div>` : sd && p.sdr === 'lose' ? `<div class="bubble lose">負け</div>` : actTag(p, i, p.last && anim(`u${hn}-${i}-${p.actN}-${p.last}`, 0, 200) || 'animation:none')}
      ${nameTag(p.name, stackNum(p, i))}${eqTag(i)}
      ${G.showType ? `<div class="typ">${p.type === '仙人' ? '？' : p.type}</div>` : ''}
      ${mini}${muck}</div>`;
    } else
    html += `<div data-k="seat${i}" class="${cls}" style="left:${x}%;top:${y}%">
      ${won(p) ? `<div class="bubble win a-pop" style="${anim(`w${hn}-${i}`, 250, 200) || 'animation:none'}">${sd && p.sdr === 'tie' ? '引き分け' : '勝ち'}</div>` : sd && p.sdr === 'lose' ? `<div class="bubble lose">負け</div>` : actTag(p, i, p.last && anim(`u${hn}-${i}-${p.actN}-${p.last}`, 0, 200) || 'animation:none')}
      ${infoTag('あなた', stackNum(p, i))}${eqTag(i)}${p.human && G.champFx ? CROWN_SVG : ''}
      ${!p.human && G.showType ? `<div class="typ">${p.type}</div>` : ''}
      ${mini}${muck}</div>`;
    if (p.bet > 0) { const [bx, by] = BET[k]; html += `<div data-k="bet${i}-${animGen}-${G.street}" class="betchip d${Math.min(k,6-k)} ${k === 1 || k === 2 ? 'sl' : k > 3 ? 'sr' : k ? '' : 'mine'}${p.bet >= 10000 ? ' long' : ''}" style="left:${bx}%;top:${by}%">${tl ? bet3(p.bet, k === 3 || $('game').classList.contains('low') ? 5 : 8) : chipStack(p.bet, false, k === 3 || !k ? 2 : 1)}<b>${fmtC(p.bet)}</b></div>`; }
    if (i === G.button) { const [dx, dy] = BTN[k]; html += `<div data-k="btn${i}" class="dealer" style="left:${dx}%;top:${dy}%">D</div>`; }
  });
  const cp = collectedPot();
  const winners = G.handOver ? G.players.filter(p => p.win > 0) : [];
  if (winners.length) {
    // 全員が降りて決まったとき（12/29）：額はポットの額ではなく、自分の持ち点が実際に増減した額。ショーダウンの大きな文字と意味をそろえる
    const net = G.players[ME].stack - G.hist.hero.start;
    const rows = winners.map(w => `<div class="wrow"><b>${w.human ? 'あなた' : w.name}の勝ち</b>` +
      (w.human ? `<span>＋${fmtC(net)}</span>` : net ? `<small>あなた −${fmtC(-net)}</small>` : '') + '</div>').join('');
    html += `<div class="potBox result">${tl ? pot3(winners.reduce((a, w) => a + w.win, 0)) : chipStack(winners.reduce((a, w) => a + w.win, 0), true)}<div>${rows}</div></div>`;
  } else {
    html += `<div class="potBox">${cp > 0 ? tl ? pot3(cp) : chipStack(cp, potTotal() < 10000, 2) : ''}<div><small>ポット</small><b>${fmtC(potTotal())}</b></div></div>`;
  }
  // C：真ん中のチップが、勝った人の席へ滑っていく
  winners.forEach(w => {
    const k = kOf(w.id), [x, y] = SEAT[k], a = anim(`p${hn}-${w.id}`, 100, 350);
    if (a) html += `<div data-k="fly${w.id}" class="flychip" style="left:${x}%;top:${y}%;${fromC(x, y)}${a}">${tl ? pot3(w.win) : chipStack(w.win, true)}</div>`;
    if (bigPot) [1, 2, 3].forEach(n => {   // 大きなポットは、山がいくつも続けて流れ込む
      const b = anim(`p${hn}-${w.id}-${n}`, 100 + n * 140, 350);
      if (b) html += `<div data-k="fly${w.id}-${n}" class="flychip" style="left:${x}%;top:${y}%;${fromC(x + (n - 2) * 6, y)}${b}">${tl ? pot3(w.win) : chipStack(w.win, true)}</div>`;
    });
  });
  patchHTML(seats, html);
  if (hasSdv()) sdvSync();
  seats.querySelectorAll('[data-cu]').forEach(el => {   // 持ち点を勢いよく数え上げる
    if (el._cu === el.dataset.cu) return; el._cu = el.dataset.cu;
    const from = +el.dataset.from, to = +el.dataset.to, t0 = ANIM[el.dataset.cu] + 250;
    const step = (t) => {
      if (!el.isConnected) return;
      const k = Math.min(1, Math.max(0, (t - t0) / 950));
      el.textContent = fmtC(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  // 動きが残っている間は、終わりまで描き直しを続ける（最後の形にそろえるため）
  if (Object.values(ANIM).some(t => performance.now() - t < 1200) && !G.animTick) {
    G.animTick = setTimeout(() => { G.animTick = null; render(); }, 1250);
  }
}

// =========================================================
// ボタンの割り当て
// =========================================================
$('btnMenu').onclick = () => { updateHandHelpBtn(); $('menuBox').classList.remove('hidden'); };
$('btnHandHelp').onclick = () => { lsSet(LS_HANDHELP, handHelpOn() ? '0' : '1'); updateHandHelpBtn(); };
$('menuClose').onclick = () => $('menuBox').classList.add('hidden');
$('menuBox').onclick = (e) => { if (e.target.id === 'menuBox') $('menuBox').classList.add('hidden'); };
// 鍵の保存（12/25）：開ける置き場所を確かめてから入れる。途中で別の人の鍵に替わると記録が混ざるので止める
async function saveKey(v) {
  const say = (t) => { const el = $('tableStatus'); if (el) el.textContent = t; };
  say('鍵を確かめています…');
  let who = null, last = 0;
  try {
    for (const k of ['a', 'b']) {
      const r = await fetch('https://api.github.com/repos/' + DATA_REPOS[k], { headers: { Authorization: 'Bearer ' + v, Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      last = r.status; if (r.ok) { who = k; break; }
      if (r.status === 401) break;
    }
  } catch (e) { return say('ネットにつながりませんでした。鍵はまだ入っていません'); }
  if (!who) return say(last === 401 ? '鍵が使えません。コピーし忘れや、期限切れがないか確かめてください' : '鍵の許可が合っていません（HTTP ' + last + '）');
  const old = lsGet(LS_WHO) || (lsGet(LS_TOKEN) ? 'a' : null);   // 前の版から使っている端末は a
  if (old && old !== who) return say('この端末には、もう1人の記録が入っています。混ざらないように、この鍵は入れませんでした');
  lsSet(LS_WHO, who); lsSet(LS_TOKEN, v); $('keyInput').value = '';
  await loadTable(true);
  await sendPending(); rebuildBook();   // 鍵なしで遊んだ分があれば、ここで控える
}
$('btnKeySave').onclick = () => { const v = $('keyInput').value.trim(); if (v) saveKey(v); };
$('btnKeyDel').onclick = () => { if (!lsGet(LS_WHO) && lsGet(LS_TOKEN)) lsSet(LS_WHO, 'a'); lsDel(LS_TOKEN); lsDel(LS_TABLE); PREFLOP = null; updateTableStatus(); };
loadTable(false);
evRestore(); evStart(3000);
updatePendingLabel(); sendPending().then(rebuildBook, rebuildBook);   // 送ってから、GitHub の記録で常連の集計を作り直す
$('btnStats').onclick = showStats;
$('btnAch').onclick = showAch;
$('btnMini').onclick = showMini;
$('mgMenu').addEventListener('click', (e) => { const b = e.target.closest('[data-mg]'); if (b) showMiniGame(b.dataset.mg); });
$('vpGo').onclick = vpGo;
$('vpCards').addEventListener('click', (e) => { const el = e.target.closest('[data-vpi]'); if (!el || VP.phase !== 'draw') return; const i = +el.dataset.vpi; VP.hold[i] = !VP.hold[i]; renderVP(); });
$('vpBets').addEventListener('click', (e) => { const b = e.target.closest('[data-vpbet]'); if (!b || b.disabled) return; VP.bet = +b.dataset.vpbet; renderVP(); });
$('btnMiniBack').onclick = () => { if (CH.busy || VP.phase === 'draw') return; if (MG) return showMiniMenu(); $('mini').classList.add('hidden'); $('start').classList.remove('hidden'); sendPending(); evStart(800); };
$('chBets').addEventListener('click', (e) => { const b = e.target.closest('[data-chbet]'); if (!b || b.disabled || CH.busy) return; CH.bet = +b.dataset.chbet; renderChohan(); });
document.querySelectorAll('[data-pickch]').forEach(b => b.onclick = () => playChohan(b.dataset.pickch));
$('btnAchBack').onclick = () => { $('ach').classList.add('hidden'); $('start').classList.remove('hidden'); };
updateAchBtn();
$('statsBody').addEventListener('click', (e) => { const b = e.target.closest('[data-hf]'); if (b) { e.preventDefault(); openHands(b.dataset.hf || null); } });
$('btnHandsBack').onclick = () => { $('hands').classList.add('hidden'); $('stats').classList.remove('hidden'); renderStats(); };
$('btnHandBack').onclick = () => { $('hand').classList.add('hidden'); $('hands').classList.remove('hidden'); };
document.querySelectorAll('[data-hsf]').forEach(b => b.onclick = () => { G.statsFilter = b.dataset.hsf; HV.shown = 30; renderHands(); });
$('handsBody').addEventListener('click', (e) => {
  const t = e.target.closest('[data-hvf],[data-hvx],[data-hvm],[data-hi]'); if (!t) return;
  if (t.dataset.hvf) { HV.filter = t.dataset.hvf; HV.shown = 30; renderHands(); }
  else if (t.dataset.hvx) { HV.extra = null; renderHands(); }
  else if (t.dataset.hvm) { HV.shown += 30; renderHands(); }
  else openHand(+t.dataset.hi);
});
$('handBody').addEventListener('click', (e) => { const t = e.target.closest('[data-hvn]'); if (t && !t.disabled) openHand(HV.idx + (+t.dataset.hvn)); });
$('btnStatsBack').onclick = () => { $('stats').classList.add('hidden'); $('start').classList.remove('hidden'); evStart(800); };
document.querySelectorAll('[data-sf]').forEach(b => b.onclick = () => { G.statsFilter = b.dataset.sf; renderStats(); });
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => b.dataset.mode === 'real' ? resumeTour() : showPicker());
$('pickSeats').addEventListener('click', (e) => { const b = e.target.closest('[data-slot]'); if (!b) return; const i = +b.dataset.slot; PK.slot = PK.slot === i ? null : i; renderPicker(); });
$('pickList').addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (!b || b.disabled || PK.slot === null) return; PK.picks[PK.slot] = b.dataset.pick || null; PK.slot = null; renderPicker(); });
$('pickRand').onclick = () => { PK.picks = [null, null, null, null, null]; PK.slot = null; renderPicker(); };
$('pickLast').onclick = () => { const a = getLastPick(), book = getBook(); if (!a) return; PK.picks = a.map(id => id && book[id] && book[id].nick ? id : null); PK.slot = null; renderPicker(); };
$('pickGo').onclick = startPicked;
$('pickClose').onclick = () => $('pickBox').classList.add('hidden');
$('tableList').addEventListener('click', (e) => { const b = e.target.closest('[data-tbl]'); if (!b || b.disabled) return; $('tableBox').classList.add('hidden'); startGame('real', +b.dataset.tbl); });
$('tableClose').onclick = () => $('tableBox').classList.add('hidden');
updateCoinBox(); $('miniArt').innerHTML = diceSVG(5) + diceSVG(1);   // ミニゲームのボタンのサイコロ（丁半と同じ絵）
updateRankBox();
updateResume(); $('btnGiveUp').onclick = giveUp;
$('btnBack').onclick = () => { updateRankBox(); updateResume(); G.token++; G.handOver = true; if (hasSdv()) sdvClose(); $('game').classList.add('hidden'); $('start').classList.remove('hidden'); sendPending(); evStart(800); };
function updateTypeBtn() { $('btnType').textContent = G.showType ? '型を隠す' : '型を見る'; $('btnType').classList.toggle('on', G.showType); }
$('btnType').onclick = () => { G.showType = !G.showType; updateTypeBtn(); render(); };
$('bReserve').onclick = () => { G.reserve = G.reserve ? null : 'checkfold'; updateReserveBtn(); };
$('bFold').onclick = () => humanAct('fold');
$('bCall').onclick = () => humanAct('call');
$('bRaise').onclick = () => openRaise();
$('rCancel').onclick = () => { $('raisePanel').classList.add('hidden'); $('mainBtns').classList.remove('hidden'); };
$('rOk').onclick = () => humanAct('raise', raiseState.to);
$('rSlider').oninput = (e) => setRaise(+e.target.value);
$('rMinus').onclick = () => setRaise(raiseState.to - 50);
$('rPlus').onclick = () => setRaise(raiseState.to + 50);
$('seats').addEventListener('click', (e) => {
  const f = e.target.closest('[data-who]'); if (f) showProfile(f.dataset.who);
});
$('endAgain').onclick = () => { $('endBox').classList.add('hidden'); showTables(); };
$('endBack').onclick = () => { $('endBox').classList.add('hidden'); $('btnBack').click(); };
$('score').addEventListener('click', () => { if ($('score').innerHTML) $('score').classList.toggle('open'); });
$('handBadge').onclick = openRanks;
$('rkClose').onclick = () => $('rkBox').classList.add('hidden');
$('rkBox').addEventListener('click', (e) => { if (e.target.id === 'rkBox') $('rkBox').classList.add('hidden'); });
$('profClose').onclick = () => $('profBox').classList.add('hidden');
$('profBox').addEventListener('click', (e) => { if (e.target.id === 'profBox') $('profBox').classList.add('hidden'); });
$('bNext').onclick = () => { $('afterBtns').classList.add('hidden'); $('mainBtns').classList.remove('hidden'); startHand(false); };
$('bRebuy').onclick = () => { G.players[ME].stack = START_STACK; $('bRebuy').classList.add('hidden'); $('bNext').disabled = false; render(); };

// アイコンから開いたとき、画面の高さが時計の分だけ短くなり、いちばん下に帯が残る iPhone では、ホームバーの余白はその帯で足りる。
// 二重にあけず、そのぶん卓を高くする（12/24）
function fitBottom() { document.body.classList.toggle('shortView', !!navigator.standalone && screen.height - innerHeight >= 40); }
if (typeof addEventListener === 'function') { addEventListener('resize', fitBottom); addEventListener('resize', fitTilt); fitBottom(); }
