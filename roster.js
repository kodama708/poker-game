// 常連 16 人（12/17）。型は各4人。性格の数字は型の範囲の中で1人ずつ固定（遊ぶたびに少し揺れる）
// 見た目は型と結びつきすぎないように混ぜている
const ROSTER = [
  // ---- 慎重（ニット）----
  { id: 'sato', name: '佐藤', type: '慎重', prm: { part: 6, agg: 22, bluff: 10, stick: 14, size: 35 },
    look: { skin: '#f0cfae', hair: 'bald', hairColor: '#cfc8bd', wrinkles: 1, glasses: '#8a6a2a', glassRound: 1, brow: 'worried', browColor: '#bdb3a4', eyeShape: 'sleepy', eyeColor: '#4a3a2a', mouth: 'flat', mustache: 1, cheek: 20, jaw: 14, chinY: 69, chinR: 5.5, coat: '#3b3f4a', collar: 'suit', shirt: '#f2ede2', tie: '#6a2632', bg: '#3a3a44' } },
  { id: 'ogawa', name: '小川', type: '慎重', prm: { part: 12, agg: 35, bluff: 18, stick: 22, size: 45 },
    look: { fem: 1, skin: '#f8e2cf', hair: 'bob', hairColor: '#5a3a28', eyeShape: 'normal', eyeColor: '#5a3a20', brow: 'worried', mouth: 'flat', lips: '#c46a6a', glasses: '#6a4a30', glassRound: 1, cheek: 18.5, jaw: 8, jawY: 58, chinY: 68, chinR: 3.4, fringe: 34, coat: '#8a7a5a', collar: 'turtle', bg: '#4a4030' } },
  { id: 'ishii', name: '石井', type: '慎重', prm: { part: 3, agg: 14, bluff: 6, stick: 9, size: 25 },
    look: { skin: '#e6c09c', hair: 'side', hairColor: '#2a2420', eyeShape: 'normal', eyeColor: '#3a2a1a', brow: 'angry', mouth: 'frown', bags: 1, cheek: 20, jaw: 15, jawY: 62, chinY: 70, chinR: 6, fringe: 30, coat: '#4a4a4a', collar: 'round', bg: '#333333' } },
  { id: 'yoshida', name: '吉田', type: '慎重', prm: { part: 9, agg: 30, bluff: 22, stick: 26, size: 55 },
    look: { fem: 1, skin: '#fde9d8', hair: 'long', hairColor: '#1c1820', eyeShape: 'sleepy', eyeColor: '#4a3a5a', brow: 'calm', mouth: 'flat', lips: '#d08a8a', blush: 1, cheek: 18, jaw: 7.5, jawY: 57, chinY: 68, chinR: 3, fringe: 33, coat: '#6a6a7a', collar: 'hoodie', bg: '#3a3a4a' } },
  // ---- 堅実（TAG）----
  { id: 'takahashi', name: '高橋', type: '堅実', prm: { part: 52, agg: 74, bluff: 38, stick: 48, size: 55 },
    look: { fem: 1, skin: '#fbe0cb', hair: 'wave', hairColor: '#7a3f22', eyeShape: 'tare', eyeColor: '#7a4a1c', brow: 'calm', mouth: 'smile', lips: '#d9606c', blush: 1, earrings: '#e9c46a', necklace: '#e9c46a', cheek: 19, jaw: 8, jawY: 58, chinY: 68, chinR: 3.6, fringe: 33, coat: '#6a1f2e', collar: 'v', bg: '#5a2a30' } },
  { id: 'nakamura', name: '中村', type: '堅実', prm: { part: 45, agg: 80, bluff: 30, stick: 42, size: 62 },
    look: { skin: '#eac4a2', hair: 'side', hairColor: '#3a2a20', eyeShape: 'normal', eyeColor: '#2a3a4a', brow: 'calm', mouth: 'flat', cheek: 19.5, jaw: 13, jawY: 61, chinY: 70, chinR: 5, fringe: 30, coat: '#2a3550', collar: 'suit', shirt: '#eef0f4', tie: '#2a5a7a', bg: '#2a3346' } },
  { id: 'yamamoto', name: '山本', type: '堅実', prm: { part: 58, agg: 66, bluff: 45, stick: 55, size: 48 },
    look: { fem: 1, skin: '#f2d2b6', hair: 'pony', hairColor: '#2a1c14', eyeShape: 'tsuri', eyeColor: '#3a2a1a', brow: 'up', mouth: 'smile', lips: '#b8545c', cheek: 18.5, jaw: 8, jawY: 58, chinY: 68, chinR: 3.4, fringe: 31, coat: '#3a4a3a', collar: 'round', earrings: '#d8d8e0', bg: '#2e3a2e' } },
  { id: 'matsumoto', name: '松本', type: '堅実', prm: { part: 48, agg: 84, bluff: 34, stick: 38, size: 66 },
    look: { skin: '#dcae88', hair: 'short', hairColor: '#1a1410', eyeShape: 'tsuri', eyeColor: '#2a1a10', brow: 'calm', mouth: 'smirk', stubble: 1, cheek: 20, jaw: 14, jawY: 62, chinY: 71, chinR: 5, fringe: 29, coat: '#5a4030', collar: 'v', bg: '#3a2a20' } },
  // ---- ついてくる（コーリングステーション）。木村は仙人になったので3人 ----
  { id: 'tanaka', name: '田中', type: 'ついてくる', prm: { part: 88, agg: 22, bluff: 12, stick: 90, size: 35 },
    look: { skin: '#e8b88e', hair: 'side', hairColor: '#4a2e1c', hat: 'cap', hatColor: '#2f6a50', eyeShape: 'normal', eyeColor: '#3a2412', brow: 'up', mouth: 'open', blush: 1, cheek: 22, jaw: 17, jawY: 63, chinY: 70, chinR: 7, coat: '#8a6a2a', collar: 'round', bg: '#4a3a1c' } },
  { id: 'ono', name: '小野', type: 'ついてくる', prm: { part: 80, agg: 30, bluff: 20, stick: 82, size: 45 },
    look: { fem: 1, skin: '#fde6d4', hair: 'pony', hairColor: '#c98a3a', eyeShape: 'normal', eyeColor: '#3f7a4a', brow: 'up', mouth: 'open', blush: 1, cheek: 18.5, jaw: 7, jawY: 57, chinY: 68, chinR: 3, fringe: 32, coat: '#2f6a4a', collar: 'hoodie', bg: '#2a4a3a' } },
  // 仙人：型にしばられない特別な人。遺伝的アルゴリズムで育てた数字（tools/sennin/、12/17）。どの卓にもたまに座り、あなたの段級位が上がるほど出やすい
  { id: 'kimura', name: '木村', type: '仙人', prm: {part: 96.9, agg: 16.4, bluff: 49.1, stick: 100, size: 73.2, g: {valueTh: 0.586, betProb: 1, bluffBet: 0.08, sizeBet: 1, sizeBluff: 0.478, callMul: 1.366, riverMul: 1.501, betDisc: 0.376, raiseEq: 0.632, raiseProb: 0.826, bluffRaise: 0.045, sizeRaise: 0.143}},
    // トーナメント用（12/18）：候補どうし＋殿堂で育てた数字（tools/sennin-tour、run5の2位。賭ける額は本気・ブラフ・ドローで同じ）。トーナメントではこちらで打つ
    prmTour: {part: 58.58, agg: 100, bluff: 28.16, stick: 65.24, size: 1, g: {valueTh: 0.7067,betProb: 0.5883,bluffBet: 0.4922,sizeBet: 0,callMul: 1.4374,riverMul: 0.8223,betDisc: 0.5742,raiseEq: 0.6056,raiseProb: 0.5819,bluffRaise: 0.031,sizeRaise: 0.9876,drawBet: 0.8683,drawRaise: 0.2816,riverBluff: 0.6,ipMul: 2,oopCall: 1.4338,pushW: 0.5019,callW: 1.8443,coverBonus: 0.1506,bustTight: 0.0223}},
    look: { skin: '#eccaa8', hair: 'sennin', hairColor: '#ece8e0', wrinkles: 1, beard: 'long', longBrows: 1, eyeShape: 'line', eyeColor: '#4a3a2a', brow: 'none', browColor: '#efebe4', mouth: 'smile', cheek: 20.5, jaw: 15, jawY: 62, chinY: 70, chinR: 6, coat: '#6a5a40', collar: 'v', bg: '#4a3e2e' } },
  { id: 'inoue', name: '井上', type: 'ついてくる', prm: { part: 76, agg: 36, bluff: 26, stick: 76, size: 52 },
    look: { fem: 1, skin: '#f6d8c0', hair: 'long', hairColor: '#8a5a3a', eyeShape: 'tare', eyeColor: '#6a4a2a', brow: 'worried', mouth: 'smile', lips: '#e07a80', blush: 1, necklace: '#e9e2d2', cheek: 19.5, jaw: 9, jawY: 58, chinY: 68, chinR: 4, fringe: 32, coat: '#c08a8a', collar: 'round', bg: '#5a3a3a' } },
  // ---- 荒らす（LAG）----
  { id: 'kuroki', name: '黒木', type: '荒らす', prm: { part: 72, agg: 94, bluff: 82, stick: 55, size: 82 },
    look: { skin: '#e2b08c', hair: 'slick', hairColor: '#16110e', eyeShape: 'tsuri', eyeColor: '#6a3a1a', eyeH: 2.6, brow: 'angry', mouth: 'smirk', stubble: 1, cheek: 19, jaw: 13, jawY: 62, chinY: 71, chinR: 5, nose: 'long', coat: '#15171d', collar: 'suit', shirt: '#2a2a30', tie: '#8a1c1c', bg: '#2a2228' } },
  { id: 'mori', name: '森', type: '荒らす', prm: { part: 64, agg: 88, bluff: 70, stick: 48, size: 74 },
    look: { fem: 1, sharp: 1, skin: '#f7dcc6', hair: 'bob', hairColor: '#1a1418', eyeShape: 'tsuri', eyeColor: '#3a4a7a', brow: 'sly', mouth: 'smirk', lips: '#a8324a', glasses: '#222', cheek: 19.5, jaw: 10, jawY: 59, chinY: 67, chinR: 4, fringe: 35, coat: '#1f2a3e', collar: 'round', bg: '#2a3346' } },
  { id: 'saito', name: '斎藤', type: '荒らす', prm: { part: 78, agg: 90, bluff: 88, stick: 62, size: 88 },
    look: { skin: '#f0c8a4', hair: 'short', hairColor: '#e0b860', eyeShape: 'normal', eyeColor: '#2a5a6a', brow: 'up', mouth: 'open', earrings: '#d8d8e0', cheek: 19, jaw: 12, jawY: 61, chinY: 70, chinR: 4.5, fringe: 30, coat: '#7a2a2a', collar: 'hoodie', bg: '#4a2424' } },
  { id: 'fujita', name: '藤田', type: '荒らす', prm: { part: 60, agg: 82, bluff: 64, stick: 44, size: 70 },
    look: { fem: 1, sharp: 1, skin: '#f4d6bf', hair: 'wave', hairColor: '#120e10', eyeShape: 'tsuri', eyeColor: '#5a2a3a', brow: 'sly', mouth: 'smirk', lips: '#9e1f32', earrings: '#e9c46a', cheek: 19, jaw: 8.5, jawY: 58, chinY: 68, chinR: 3.4, fringe: 32, coat: '#2a1a2a', collar: 'v', necklace: '#e9c46a', bg: '#3a2230' } },
];
if (typeof module !== 'undefined') module.exports = { ROSTER };
