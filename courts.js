// カードの絵（12/21）：裏面の紋章「メダルと光」と、絵札 J・Q・K の 12 枚
// どれもオリジナルの絵。伝統的なトランプ風（上下対称）で、色は深い赤・金・紺・黒の落ち着いた色。
// 絵札は 12 枚とも、冠・持ち物・服の模様・髪の色をマークごとに変えて描き分ける（部品の組み合わせ）。
// 起動時に CSS を1つ足すだけ。カードの HTML は app.js の cardHTML が作る（絵札には class="court K0" などがつく）。
const CARD_VER = '1';   // 絵札の画像（cards/、12/24 に Gemini のタロット風の絵に差し替え）。差し替えたら上げる
const CARD_IMG = typeof Image === 'function' ? ['J', 'Q', 'K'].flatMap(r => [0, 1, 2, 3].map(s => { const im = new Image(); im.src = `cards/${r}${s}.jpg?v=${CARD_VER}`; return im; })) : [];   // 先に読み込む
(function () {
  const C = { red: '#7e1b26', red2: '#a3303a', navy: '#1e2d52', navy2: '#34477a', black: '#211d1b', gold: '#c9a24a', gold2: '#e6c674', ivory: '#f7efdc', skin: '#f1d6b6', line: '#3a2a1c' };
  const SUIT_COL = ['#211d1b', '#a3202c', '#a3202c', '#211d1b'];

  // マークの形（10×10 の箱）
  const SUIT_PATH = [
    'M5 0C5 0 0 4 0 6.2C0 8 1.8 9 3.4 8.2C3.9 7.9 4.3 7.5 4.5 7.1L3.6 10H6.4L5.5 7.1C5.7 7.5 6.1 7.9 6.6 8.2C8.2 9 10 8 10 6.2C10 4 5 0 5 0Z',
    'M5 9.6C5 9.6 0 6.1 0 3C0 1.2 1.3 0 2.8 0C3.8 0 4.6 .6 5 1.5C5.4 .6 6.2 0 7.2 0C8.7 0 10 1.2 10 3C10 6.1 5 9.6 5 9.6Z',
    'M5 0L9 5L5 10L1 5Z',
    'M5 .3A2.35 2.35 0 1 1 4.99 .3ZM2.6 3.8A2.35 2.35 0 1 1 2.59 3.8ZM7.4 3.8A2.35 2.35 0 1 1 7.39 3.8ZM4.4 6L3.6 10H6.4L5.6 6Z'
  ];
  const suit = (s, x, y, size, fill) => `<path transform="translate(${x} ${y}) scale(${size / 10})" d="${SUIT_PATH[s]}" fill="${fill}"/>`;
  const uri = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

  // ---------- 裏面：深い赤に金の格子＋「メダルと光」 ----------
  function backSVG() {
    let rays = '';
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, r1 = 25, r2 = i % 2 ? 30 : 33;
      rays += `<line x1="${(50 + r1 * Math.sin(a)).toFixed(2)}" y1="${(70 - r1 * Math.cos(a)).toFixed(2)}" x2="${(50 + r2 * Math.sin(a)).toFixed(2)}" y2="${(70 - r2 * Math.cos(a)).toFixed(2)}"/>`;
    }
    let dots = '';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; dots += `<circle cx="${(50 + 18.5 * Math.sin(a)).toFixed(2)}" cy="${(70 - 18.5 * Math.cos(a)).toFixed(2)}" r=".9"/>`; }
    const corner = (x, y) => `<rect x="${x - 2.4}" y="${y - 2.4}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y})"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" preserveAspectRatio="none">
<defs><pattern id="l" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#6a1420"/><path d="M0 0H7M0 0V7" stroke="#b08a3e" stroke-width=".55" stroke-opacity=".75"/></pattern></defs>
<rect width="100" height="140" fill="url(#l)"/>
<rect x="5" y="5" width="90" height="130" rx="2" fill="none" stroke="${C.gold}" stroke-width="1.4"/>
<rect x="9" y="9" width="82" height="122" rx="1" fill="none" stroke="${C.gold2}" stroke-width=".6"/>
<g fill="${C.gold2}">${corner(9, 9)}${corner(91, 9)}${corner(9, 131)}${corner(91, 131)}</g>
<g stroke="${C.gold}" stroke-width="1.1">${rays}</g>
<circle cx="50" cy="70" r="23" fill="#460b14" stroke="${C.gold2}" stroke-width="1.8"/>
<circle cx="50" cy="70" r="20.5" fill="none" stroke="${C.gold}" stroke-width=".5"/>
<g fill="${C.gold2}">${dots}</g>
${suit(0, 45.5, 54, 9, C.gold2)}${suit(1, 57.5, 66, 9, C.gold2)}${suit(2, 45.5, 77, 9, C.gold2)}${suit(3, 33.5, 66, 9, C.gold2)}
<path d="M50 66L51.2 68.8L54 70L51.2 71.2L50 74L48.8 71.2L46 70L48.8 68.8Z" fill="${C.gold2}"/>
</svg>`;
  }

  // ---------- 絵札：12 人の描き分け（12/21 描き直し：曲線中心・引き伸ばしなし・輪郭の太さをそろえ、勇ましい顔と構えに） ----------
  // 絵は横 94 × 縦 200。上半分（0〜100）に人物を描き、180 度回して下半分に写す（上下対称）。
  const L = '#2a1f16', steel = '#d9dde2', wood = '#6b4326';
  const sw = (w) => `stroke="${L}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`, st = sw(1.3);
  const ROBE = [[C.navy, C.red], [C.red, C.navy], [C.black, C.red], [C.red, C.black]];
  const JEWEL = ['#34477a', '#a3202c', '#a3202c', '#34477a'];
  const HAIR = {
    K: ['#e2ddd2', '#6b4326', '#2a211c', '#f2efe6'],
    Q: ['#2a211c', '#7a3b1f', '#b08a4a', '#4a2f1d'],
    J: ['#6b4326', '#b08a4a', '#2a211c', '#7a3b1f']
  };
  const darken = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const shade = (hex) => { const v = parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16); return v > 450 ? darken(hex, .72) : darken(hex, .6); };
  const ROBE_PATH = 'M2 100C2 85 9 73 22 68C28 66 32 65 36 66.5L44 74L52 66.5C56 65 60 66 66 68C79 73 92 85 92 100Z';

  // 服の模様（♠ 山形・♥ 水玉・♦ ひし形・♣ 縦じま）
  function pattern(s) {
    let p = '';
    if (s === 0) p = `<path d="M0 92Q24 86 44 94Q64 86 94 92"/><path d="M0 99Q24 93 44 101Q64 93 94 99"/><path d="M0 85Q24 79 44 87Q64 79 94 85"/>`;
    if (s === 1) for (let y = 80; y < 101; y += 5) for (let x = 4 + (y % 10 ? 3 : 0); x < 92; x += 6) p += `<circle cx="${x}" cy="${y}" r="1.1" fill="${C.gold}" stroke="none"/>`;
    if (s === 2) for (let y = 81; y < 102; y += 7) for (let x = 6 + (y % 14 === 11 ? 3.5 : 0); x < 92; x += 7) p += `<path d="M${x} ${y - 2.6}L${x + 2} ${y}L${x} ${y + 2.6}L${x - 2} ${y}Z" fill="${C.gold}" stroke="none"/>`;
    if (s === 3) for (let x = 6; x < 92; x += 5) p += `<path d="M${x} 70V100"/>`;
    return `<g clip-path="url(#robe)" stroke="${C.gold}" stroke-width="1" fill="none" stroke-linecap="round">${p}
<path d="M7 86C11 78 16 73 24 69.5" stroke="${C.gold2}" stroke-width="1.8"/><path d="M87 86C83 78 78 73 70 69.5" stroke="${C.gold2}" stroke-width="1.8"/></g>`;
  }

  // こぶし（右手。左手は左右反転）
  const fistR = (robe) => `<path d="M64.5 84.5C66 89 70 91.5 76 90.5L78.5 82.5C74 84.5 69.5 84.2 66.6 81.6Z" fill="${robe}" ${st}/>
<path d="M65.6 83C68 86 72.5 87 77.6 85.6" stroke="${C.gold2}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
<path d="M66.5 78.5C66.5 75.8 70 75 75 75.4C78.2 75.8 78.5 80 76.5 83C72.5 84.6 68.5 84.2 66.8 82.2Z" fill="${C.skin}" ${st}/>
<path d="M70 76.2V80M72.6 76V80.2M75.2 76.3V80" stroke="${L}" stroke-width=".6"/>`;
  const left = (svg) => `<g transform="translate(88 0) scale(-1 1)">${svg}</g>`;

  // 持ち物：back は服より後ろ（柄や刃）、front は服より前（つば・こぶしなど）
  function item(rank, s, sleeve) {
    const blade = `<path d="M69.5 74L70.6 13L72 6.5L73.4 13L74.5 74Z" fill="${steel}" ${st}/><path d="M72 15V71" stroke="#8d97a3" stroke-width=".7"/>`;
    const guard = `<path d="M61.5 74C66 72.2 78 72.2 82.5 74C78 75.8 66 75.8 61.5 74Z" fill="${C.gold}" ${st}/><circle cx="61" cy="74" r="1.6" fill="${C.gold2}" ${st}/><circle cx="83" cy="74" r="1.6" fill="${C.gold2}" ${st}/>`;
    const shaft = (top, col, w = 3) => `<path d="M${72 - w / 2} ${top}H${72 + w / 2}V80H${72 - w / 2}Z" fill="${col}" ${st}/>`;
    switch (rank + s) {
      case 'K0': return { back: blade, front: guard + fistR(sleeve) };                       // 剣を立てて構える
      case 'K1': return { back: `<g transform="rotate(9 72 77)">${blade}</g>`, front: `<g transform="rotate(9 72 77)">${guard}</g>` + fistR(sleeve) };   // 剣を外へ傾けて構える
      case 'K2': return {                                                                    // 斧
        back: shaft(12, wood) + `<path d="M73.5 15C84 12 90 20 88.5 31C85 26.5 79.5 25.5 73.5 27.5Z" fill="${steel}" ${st}/><path d="M70.5 18C66 17 63 19 62 22.5C65 21.8 68 22 70.5 23Z" fill="${steel}" ${st}/><path d="M72 4L74 12H70Z" fill="${steel}" ${st}/>`,
        front: fistR(sleeve) };
      case 'K3': return {                                                                    // 宝珠を手に乗せる
        back: '', front: left(`<circle cx="71" cy="66" r="7.5" fill="${C.gold}" ${st}/><path d="M63.5 66H78.5M71 58.5V73.5" stroke="${C.red}" stroke-width="1.6" stroke-linecap="round"/><path d="M71 58.5V52M68 55H74" stroke="${C.gold2}" stroke-width="2" stroke-linecap="round"/><path d="M71 58.5V52M68 55H74" stroke="${L}" stroke-width=".5" fill="none"/>` + fistR(sleeve)) };
      case 'Q0': return {                                                                    // 王笏
        back: shaft(18, C.gold, 2.6) + `<circle cx="72" cy="15" r="4" fill="${C.gold2}" ${st}/>${suit(0, 69, 4.5, 6, C.navy)}`, front: fistR(sleeve) };
      case 'Q1': return {                                                                    // ばらを掲げる
        back: '', front: left(`<path d="M72 78C71 70 70 64 68 58" stroke="#3d5a35" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M70 68C74 65 77 66 78 68C75 70 72 70 70 68Z" fill="#4f7344" ${sw(.9)}/>
<circle cx="67.5" cy="54" r="6" fill="${C.red2}" ${st}/><path d="M64 54C64 51 66 49.5 68 50C70.5 50.5 71.5 53 70 55C68.5 57 65.5 56.5 65.5 54.5C65.5 53 66.5 52.2 67.8 52.6" stroke="${C.red}" stroke-width="1.1" fill="none" stroke-linecap="round"/>` + fistR(sleeve)) };
      case 'Q2': return {                                                                    // 扇を開いて持つ
        back: '', front: left(`<path d="M71 79L56 58A24 24 0 0 1 82 53Z" fill="${C.gold}" ${st}/><path d="M71 79L60 55M71 79L65.5 52.6M71 79L71.5 51.6M71 79L77 52" stroke="${L}" stroke-width=".7"/><path d="M57.5 57.5A22 22 0 0 1 81 52.8" stroke="${C.gold2}" stroke-width="1.4" fill="none"/>` + fistR(sleeve)) };
      case 'Q3': return {                                                                    // ゆりの王笏
        back: shaft(24, '#4f7344', 2.4) + `<path d="M72 25C68 19 68 13 72 7C76 13 76 19 72 25Z" fill="${C.ivory}" ${st}/><path d="M72 25C66.5 23.5 64 20 64 15.5C68.5 17 71 20.5 72 25ZM72 25C77.5 23.5 80 20 80 15.5C75.5 17 73 20.5 72 25Z" fill="${C.ivory}" ${st}/><path d="M72 13V20" stroke="${C.gold}" stroke-width="1"/>`,
        front: fistR(sleeve) };
      case 'J0': return {                                                                    // 矛を立てる
        back: shaft(15, wood, 2.6) + `<path d="M72 2L76 12L72 17L68 12Z" fill="${steel}" ${st}/><path d="M72 4V15" stroke="#8d97a3" stroke-width=".6"/><path d="M69.5 18.5C68 22 68.5 25 70 27M74.5 18.5C76 22 75.5 25 74 27" stroke="${C.red}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
        front: fistR(sleeve) };
      case 'J1': return {                                                                    // たいまつを掲げる
        back: shaft(22, wood, 3.4) + `<path d="M68 22H76L75 26H69Z" fill="${C.gold}" ${st}/><path d="M72 4C78 10 79.5 16 72 22C64.5 16 66 10 72 4Z" fill="#e0782c" ${st}/><path d="M72 10C75 13 75.5 17 72 20.5C68.5 17 69 13 72 10Z" fill="${C.gold2}"/>`,
        front: fistR(sleeve) };
      case 'J2': return {                                                                    // 矢を2本束ねて持つ
        back: `<path d="M70 12V80M74.4 16V80" stroke="${wood}" stroke-width="1.8" stroke-linecap="round"/><path d="M70 5L72.4 12.5H67.6Z" fill="${steel}" ${sw(.9)}/><path d="M74.4 9L76.8 16.5H72Z" fill="${steel}" ${sw(.9)}/>`,
        front: fistR(sleeve) };
      case 'J3': return {                                                                    // 盾を構える
        back: '', front: left(`<path d="M60 64H84V79C84 88 78 93.5 72 96C66 93.5 60 88 60 79Z" fill="${C.navy}" ${st}/><path d="M62.5 66.5H81.5V79C81.5 86.5 76.5 91 72 93C67.5 91 62.5 86.5 62.5 79Z" fill="none" stroke="${C.gold2}" stroke-width="1.3"/>`) + suit(3, 11.5, 71, 9, C.gold2) };
    }
    return { back: '', front: '' };
  }

  // 冠・帽子
  function headwear(rank, s) {
    const jw = JEWEL[s];
    if (rank === 'K' || rank === 'Q') {
      const q = rank === 'Q';
      const body = q
        ? 'M30 31C29.5 27 29 24 28.4 20.6C32 23 34 25 35.6 27.4C37.6 23.4 40.6 19.6 44 16.8C47.4 19.6 50.4 23.4 52.4 27.4C54 25 56 23 59.6 20.6C59 24 58.5 27 58 31Q44 28 30 31Z'
        : 'M27 30.5C26 24.5 25 19.5 23.8 15.2C28.6 18 31 21 33 24.6C35 18.6 39 13.4 44 8.4C49 13.4 53 18.6 55 24.6C57 21 59.4 18 64.2 15.2C63 19.5 62 24.5 61 30.5Q44 26.8 27 30.5Z';
      const tips = q ? [[28.4, 19.6], [44, 15.6], [59.6, 19.6]] : [[23.8, 14.2], [44, 7.2], [64.2, 14.2]];
      const tip = (x, y, big) => {
        const r = big ? 2.3 : 2;
        if (s === 0) return `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.gold2}" ${st}/>`;
        if (s === 1) return `<path d="M${x} ${y - 3.4}V${y + 1}M${x - 2} ${y - 1.4}H${x + 2}" stroke="${C.gold2}" stroke-width="1.8" stroke-linecap="round"/><path d="M${x} ${y - 3.4}V${y + 1}M${x - 2} ${y - 1.4}H${x + 2}" stroke="${L}" stroke-width=".5" fill="none"/>`;
        if (s === 2) return `<path d="M${x} ${y - 2.8}L${x + 2.1} ${y}L${x} ${y + 2.8}L${x - 2.1} ${y}Z" fill="${C.gold2}" ${sw(1)}/>`;
        return `<circle cx="${x}" cy="${y}" r="${r}" fill="#f4f0e6" ${st}/>`;   // ♣ は真珠
      };
      const band = q ? 'M29.6 30.8Q44 28 58.4 30.8L58 34.4Q44 31.8 30 34.4Z' : 'M26.4 30.4Q44 26.6 61.6 30.4L61 35.4Q44 31.8 27 35.4Z';
      const by = q ? 32 : 32.6;
      const arch = q ? '' : `<path d="M33 24.6C36 22.5 40 21.6 44 21.6C48 21.6 52 22.5 55 24.6" stroke="${C.gold2}" stroke-width="1" fill="none"/>`;
      return `<path d="${body}" fill="${C.gold}" ${st}/>${arch}${tips.map(([x, y], i) => tip(x, y, i === 1)).join('')}
<path d="${band}" fill="${C.gold2}" ${st}/><circle cx="44" cy="${by}" r="1.8" fill="${jw}" ${sw(.8)}/><circle cx="${q ? 36.5 : 35}" cy="${by + .5}" r="1.1" fill="${C.red}" ${sw(.7)}/><circle cx="${q ? 51.5 : 53}" cy="${by + .5}" r="1.1" fill="${C.red}" ${sw(.7)}/>`;
    }
    // J：帽子に羽根
    const cap = [C.red, C.navy, C.red, C.navy][s], feather = [C.ivory, C.gold2, C.ivory, C.gold2][s];
    return `<path d="M33 26C28 19 24 15.5 18 12.5C20.5 18 25 23.5 31.5 28.5Z" fill="${feather}" ${st}/><path d="M32 27C28 21.5 24 17 19.5 14" stroke="${L}" stroke-width=".6" fill="none"/>
<path d="M27 35C25 26 32 19.5 44 19.5C56 19.5 63 26 61 35Q44 31 27 35Z" fill="${cap}" ${st}/><path d="M31 26C35 23 39 22 44 22" stroke="${shade(cap)}" stroke-width="1" fill="none"/>
<path d="M26.6 34.8Q44 30.8 61.4 34.8L61 38.2Q44 34.6 27 38.2Z" fill="${C.gold}" ${st}/><circle cx="56" cy="35.6" r="1.4" fill="${JEWEL[s]}" ${sw(.7)}/>`;
  }

  function figure(rank, s) {
    const [robe, trim] = ROBE[s];
    const hair = HAIR[rank][s], hairD = shade(hair);
    const it = item(rank, s, trim);
    const lookL = s % 2 === 0, dx = lookL ? -1.4 : 1.4;
    // 顔の形
    const facePath = rank === 'Q'
      ? 'M31 34C30.5 42 31.5 50 35.5 55.5C39 59 49 59 52.5 55.5C56.5 50 57.5 42 57 34Q44 31 31 34Z'
      : 'M30 34C29 42 30 50 34 55.5C38 59.5 50 59.5 54 55.5C58 50 59 42 58 34Q44 31 30 34Z';
    // 髪
    let hairBack = '', hairFront = '';
    if (rank === 'K') hairFront = `<path d="M27.5 34C24 40 23.5 48 26.5 54L31.5 51.5C29.5 46 29.5 40 30.5 35Z" fill="${hair}" ${st}/><path d="M60.5 34C64 40 64.5 48 61.5 54L56.5 51.5C58.5 46 58.5 40 57.5 35Z" fill="${hair}" ${st}/>`;
    if (rank === 'Q') hairBack = `<path d="M28 31C22 43 21.5 61 24 77L35 74C31.5 62 30.5 46 31.5 34Z" fill="${hair}" ${st}/><path d="M60 31C66 43 66.5 61 64 77L53 74C56.5 62 57.5 46 56.5 34Z" fill="${hair}" ${st}/>`;
    if (rank === 'J') hairFront = `<path d="M28.5 35C26 39.5 26.5 45 28.5 49L31.8 47C30.8 43 30.8 39.5 31.3 36Z" fill="${hair}" ${st}/><path d="M59.5 35C62 39.5 61.5 45 59.5 49L56.2 47C57.2 43 57.2 39.5 56.7 36Z" fill="${hair}" ${st}/>`;
    // 眉（内側を下げて、きりっと）
    const bw = rank === 'K' ? 2.4 : rank === 'Q' ? 1.4 : 2;
    const browCol = rank === 'K' ? hairD : rank === 'Q' ? '#3a2a20' : darken(hair, .7);
    const brows = rank === 'Q'
      ? `<path d="M33.6 39.4C36.2 38.2 38.8 38.4 41.2 39.8M46.8 39.8C49.2 38.4 51.8 38.2 54.4 39.4" stroke="${browCol}" stroke-width="${bw}" fill="none" stroke-linecap="round"/>`
      : `<path d="M32.5 38.6C35.5 37.4 38.6 38 41.6 40.6M46.4 40.6C49.4 38 52.5 37.4 55.5 38.6" stroke="${browCol}" stroke-width="${bw}" fill="none" stroke-linecap="round"/>`;
    const eyes = `<path d="M34 43.6Q37.4 41.6 40.6 43.4Q37.4 45.2 34 43.6Z" fill="#fff" ${sw(.9)}/><path d="M47.4 43.4Q50.6 41.6 54 43.6Q50.6 45.2 47.4 43.4Z" fill="#fff" ${sw(.9)}/>
<circle cx="${37.3 + dx}" cy="43.5" r="1.15" fill="${L}"/><circle cx="${50.7 + dx}" cy="43.5" r="1.15" fill="${L}"/>` +
      (rank === 'Q' ? `<path d="M33.6 43.2L32.4 42.2M54.4 43.2L55.6 42.2" stroke="${L}" stroke-width=".8" stroke-linecap="round"/>` : '');
    const nose = lookL
      ? `<path d="M44.6 42.5C43.6 46.4 42.6 48.6 41.6 50.2C43.2 51.2 45 51 46.4 50.4" stroke="${L}" stroke-width="1" fill="none" stroke-linecap="round"/>`
      : `<path d="M43.4 42.5C44.4 46.4 45.4 48.6 46.4 50.2C44.8 51.2 43 51 41.6 50.4" stroke="${L}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    let mouth = '';
    if (rank === 'K') mouth = `<path d="M30.6 48.6C30.6 58.5 36 66.5 44 71C52 66.5 57.4 58.5 57.4 48.6C54.4 52.6 50 54.2 44 53.8C38 54.2 33.6 52.6 30.6 48.6Z" fill="${hair}" ${st}/>
<path d="M36 57C37.5 61 40 64.5 43 67M52 57C50.5 61 48 64.5 45 67M44 58V68" stroke="${hairD}" stroke-width=".8" fill="none" stroke-linecap="round"/>
<path d="M36.4 53.2C39.6 50.8 42.6 51.2 44 52.6C45.4 51.2 48.4 50.8 51.6 53.2C48.6 54.9 46.2 54.6 44 53.9C41.8 54.6 39.4 54.9 36.4 53.2Z" fill="${hairD}" ${sw(.9)}/>
<path d="M41.6 56.3Q44 57.2 46.4 56.3" stroke="#7a2a22" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    if (rank === 'Q') mouth = `<path d="M41 55.6Q44 54.4 47 55.6Q44 57.8 41 55.6Z" fill="${C.red2}" ${sw(.7)}/>`;
    if (rank === 'J') mouth = (s === 0 || s === 2 ? `<path d="M38.5 53.4C41 52.1 43 52.4 44 53.2C45 52.4 47 52.1 49.5 53.4C47.2 54.4 45.6 54.2 44 53.8C42.4 54.2 40.8 54.4 38.5 53.4Z" fill="${darken(hair, .8)}" ${sw(.8)}/>` : '') +
      `<path d="M41.2 56.4Q44 57 46.8 56.4" stroke="#7a2a22" stroke-width="1" fill="none" stroke-linecap="round"/><path d="M38 55.6C40 58 42 59 44 59.2" stroke="${L}" stroke-width=".5" fill="none" opacity=".5"/>`;
    // 襟
    let collar = '';
    if (rank === 'K') collar = `<path d="M17 71C25 77 35 80 44 80C53 80 63 77 71 71L73 77C64 84 54 87 44 87C34 87 24 84 15 77Z" fill="${C.ivory}" ${st}/>` +
      [[22, 75], [30, 79], [38, 81], [50, 81], [58, 79], [66, 75]].map(([x, y]) => `<path d="M${x} ${y}c.6 1.6 1.2 2.4 1 3.6c-.4-.9-.8-1.2-1.4-1.4z" fill="${L}"/>`).join('');
    if (rank === 'Q') collar = `<path d="M17 71C25 77 35 80 44 80C53 80 63 77 71 71L73 76C64 83 54 86 44 86C34 86 24 83 15 76Z" fill="${trim}" ${st}/><path d="M16 73.5C25 79.5 35 82.6 44 82.6C53 82.6 63 79.5 72 73.5" stroke="${C.gold2}" stroke-width="1" fill="none"/>
<path d="M33 81Q44 92 55 81" stroke="${C.gold2}" stroke-width="1.5" fill="none"/><circle cx="44" cy="89" r="2.4" fill="${JEWEL[s]}" ${sw(.9)}/>`;
    if (rank === 'J') collar = `<path d="M19 71.5C27 76.5 36 78.5 44 78.5C52 78.5 61 76.5 69 71.5L70.5 75C62 80 53 82 44 82C35 82 26 80 17.5 75Z" fill="${trim}" ${st}/><path d="M18.6 73.4C27 78.4 36 80.3 44 80.3C52 80.3 61 78.4 69.6 73.4" stroke="${C.gold}" stroke-width=".9" fill="none"/>`;
    const neck = rank === 'Q' ? `<path d="M39 56V67H49V56Z" fill="${C.skin}" ${st}/>` : rank === 'J' ? `<path d="M38.5 55V67H49.5V55Z" fill="${C.skin}" ${st}/>` : '';
    const face = `<path d="${facePath}" fill="${C.skin}" ${st}/>${brows}${eyes}${nose}`;
    return `${it.back}${hairBack}${neck}<path d="${ROBE_PATH}" fill="${robe}" ${st}/><clipPath id="robe"><path d="${ROBE_PATH}"/></clipPath>${pattern(s)}
<path d="M44 86V100" stroke="${C.gold2}" stroke-width="3"/>${collar}${hairFront}${face}${mouth}${headwear(rank, s)}${it.front}`;
  }

  function courtSVG(rank, s) {
    const fig = figure(rank, s);
    const mark = suit(s, 4.5, 4.5, 8.5, SUIT_COL[s]);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 94 200">
<rect x="1.2" y="1.2" width="91.6" height="197.6" rx="3" fill="${C.ivory}" stroke="${C.gold}" stroke-width="2.2"/>
<clipPath id="h"><rect x="2.4" y="2.4" width="89.2" height="97.6"/></clipPath>
<g clip-path="url(#h)">${fig}</g>
<g transform="rotate(180 47 100)"><g clip-path="url(#h)">${fig}</g></g>
<line x1="2.4" y1="100" x2="91.6" y2="100" stroke="${C.gold}" stroke-width="1.4"/>
${mark}<g transform="rotate(180 47 100)">${mark}</g>
</svg>`;
  }

  // CSS を作って足す
  let css = `.card.back{background:${uri(backSVG())} center/100% 100% no-repeat}\n:root{--card-back:${uri(backSVG())}}\n`;
  for (const r of ['J', 'Q', 'K']) for (let s = 0; s < 4; s++) css += `.card.court.${r}${s} .art{background-image:url(cards/${r}${s}.jpg?v=${CARD_VER}),${uri(courtSVG(r, s))}}\n`;   // 画像が読めないときは、下に重ねた前の SVG の絵が見える
  const styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);
  window.courtSVG = courtSVG; window.backSVG = backSVG;   // 確かめる道具用
})();
