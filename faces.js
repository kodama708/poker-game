// 常連 16 人の顔の絵（SVG、オリジナル）。12/24 からは画像（faces/small/）を使い、これは画像が読めなかったときの代わり。roster.js の look を渡して描く
// 大人っぽいイラスト風の似顔絵（SVG、オリジナル）：細い線・色の面・陰影（光は左上から）（12/17 見本）
function matureSVG(f, size = 100) {
  const id = 'm' + f.id, OL = 'rgba(40,22,14,.75)', W = .7;
  const sh = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (k < 1) { r *= k; g *= k; b *= k; } else { r += (255 - r) * (k - 1); g += (255 - g) * (k - 1); b += (255 - b) * (k - 1); }
    return `rgb(${r | 0},${g | 0},${b | 0})`; };
  const S = f.skin, H = f.hairColor, E = f.eyeColor || '#4a2a18', C = f.coat;
  const cw = f.cheek || 19, jw = f.jaw || 12, jy = f.jawY || 60, cy = f.chinY || 69, ty = f.top || 19;
  const L = 50 - cw, R = 50 + cw;
  // 顔の形（12/17 直し）：頭は輪郭より広い丸。耳の上の高さから、ほお→あごへなだらかにすぼめ、あご先は丸くする
  const hw = cw + 1.5, cr = f.chinR || (f.fem ? 3.2 : 4.5);
  const face = `M${50 - hw} 44 C${50 - hw} ${ty - 10} ${50 + hw} ${ty - 10} ${50 + hw} 44 ` +
    `C${50 + hw - .4} 53 ${50 + jw + 4} ${jy + 3} ${50 + cr} ${cy - .8} Q50 ${cy + .9} ${50 - cr} ${cy - .8} ` +
    `C${50 - jw - 4} ${jy + 3} ${50 - hw + .4} 53 ${50 - hw} 44 Z`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><defs>
    <radialGradient id="bg${id}" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="${f.bg || '#4a3a2c'}"/><stop offset="1" stop-color="#0e0906"/></radialGradient>
    <radialGradient id="sk${id}" cx="40%" cy="38%" r="65%"><stop offset="0" stop-color="${sh(S, 1.12)}"/><stop offset=".65" stop-color="${S}"/><stop offset="1" stop-color="${sh(S, .82)}"/></radialGradient>
    <radialGradient id="ir${id}" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="${sh(E, 1.5)}"/><stop offset=".75" stop-color="${E}"/><stop offset="1" stop-color="${sh(E, .5)}"/></radialGradient>
    <linearGradient id="hr${id}" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="${sh(H, 1.35)}"/><stop offset=".45" stop-color="${H}"/><stop offset="1" stop-color="${sh(H, .6)}"/></linearGradient>
    <linearGradient id="cl${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${sh(C, 1.25)}"/><stop offset="1" stop-color="${sh(C, .65)}"/></linearGradient>
    <linearGradient id="lp${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sh(f.lips || '#c07a6a', .8)}"/><stop offset="1" stop-color="${sh(f.lips || '#c07a6a', 1.15)}"/></linearGradient>
    <clipPath id="cp${id}"><circle cx="50" cy="50" r="50"/></clipPath><clipPath id="fc${id}"><path d="${face}"/></clipPath></defs>
    <g clip-path="url(#cp${id})"><rect width="100" height="100" fill="url(#bg${id})"/>
    <circle cx="28" cy="24" r="40" fill="#fff" opacity=".04"/><g transform="translate(50 54) scale(1.28) translate(-50 -48)">`;
  // 後ろ髪
  const back = {
    sennin: `M${L - 3} 40 Q${L - 9} 66 ${L - 6} 92 L${L + 4} 92 Q${L + 2} 66 ${L + 3} 46 Z M${R + 3} 40 Q${R + 9} 66 ${R + 6} 92 L${R - 4} 92 Q${R - 2} 66 ${R - 3} 46 Z`,
    long: `M${L - 4} 34 Q${L - 8} 70 ${L - 3} 100 L${R + 3} 100 Q${R + 8} 70 ${R + 4} 34 Q50 6 ${L - 4} 34 Z`,
    wave: `M${L - 4} 34 Q${L - 11} 58 ${L - 5} 72 Q${L - 11} 88 ${L - 3} 100 L${R + 3} 100 Q${R + 11} 88 ${R + 5} 72 Q${R + 11} 58 ${R + 4} 34 Q50 6 ${L - 4} 34 Z`,
    bob: `M${L - 5} 36 Q${L - 7} 60 ${L - 2} 65 Q50 70 ${R + 2} 65 Q${R + 7} 60 ${R + 5} 36 Q50 6 ${L - 5} 36 Z`,
    pony: `M${R - 2} 28 Q${R + 17} 38 ${R + 9} 74 Q${R + 3} 56 ${R - 3} 44 Z`,
  }[f.hair];
  if (back) s += `<path d="${back}" fill="${sh(H, .72)}" stroke="${OL}" stroke-width="${W}"/>`;
  // 服
  s += `<path d="M6 100 Q8 80 30 75 L70 75 Q92 80 94 100 Z" fill="url(#cl${id})" stroke="${OL}" stroke-width="${W}"/>`;
  s += `<path d="M62 78 Q74 84 78 100 L94 100 Q92 82 70 75 Z" fill="#000" opacity=".18"/>`;
  if (f.collar === 'suit') s += `<path d="M40 75 L50 93 L60 75 Z" fill="${f.shirt}" stroke="${OL}" stroke-width="${W}"/><path d="M48.6 80 L51.4 80 L52.8 95 L50 99 L47.2 95 Z" fill="${f.tie}" stroke="${OL}" stroke-width=".6"/><path d="M38 75 L46 97 L42 100 L31 78 Z M62 75 L54 97 L58 100 L69 78 Z" fill="${sh(C, .78)}" stroke="${OL}" stroke-width="${W}"/>`;
  if (f.collar === 'v') s += `<path d="M41 75 Q50 92 59 75 Z" fill="${sh(S, .9)}" stroke="${OL}" stroke-width="${W}"/>`;
  if (f.collar === 'round') s += `<path d="M39 75 Q50 85 61 75 Z" fill="${sh(S, .9)}" stroke="${OL}" stroke-width="${W}"/>`;
  if (f.collar === 'turtle') s += `<path d="M40 70 L60 70 L62 79 Q50 82 38 79 Z" fill="${sh(C, 1.1)}" stroke="${OL}" stroke-width="${W}"/>`;
  if (f.collar === 'hoodie') s += `<path d="M33 75 Q50 90 67 75" stroke="${sh(C, .6)}" stroke-width="3.5" fill="none"/><path d="M46 81 L45 93 M54 81 L55 93" stroke="#e9e2d2" stroke-width="1"/>`;
  if (f.necklace) s += `<path d="M42 76 Q50 86 58 76" stroke="${f.necklace}" stroke-width=".8" fill="none"/><circle cx="50" cy="84" r="1.4" fill="${f.necklace}"/>`;
  // 首と耳
  const nk = f.fem ? 5.6 : 7.2;
  s += `<path d="M${50 - nk} 60 L${50 - nk} 77 Q50 80 ${50 + nk} 77 L${50 + nk} 60 Z" fill="${sh(S, .9)}" stroke="${OL}" stroke-width="${W}"/>`;
  s += `<path d="M${50 - nk} 62 Q50 72 ${50 + nk} 62 L${50 + nk} 60 L${50 - nk} 60 Z" fill="${sh(S, .7)}" opacity=".8"/>`;
  const ear = (x, d) => `<path d="M${x} 43 Q${x + d * 6} 41 ${x + d * 6} 48 Q${x + d * 5} 55 ${x} 54 Z" fill="${sh(S, d > 0 ? .86 : .96)}" stroke="${OL}" stroke-width="${W}"/>`;
  s += ear(50 - hw + 1, -1) + ear(50 + hw - 1, 1);
  if (f.earrings) s += `<circle cx="${L - 2}" cy="55" r="1.6" fill="${f.earrings}"/><circle cx="${R + 2}" cy="55" r="1.6" fill="${f.earrings}"/>`;
  // 顔（グラデーション）＋影の面
  s += `<path d="${face}" fill="url(#sk${id})" stroke="${OL}" stroke-width="${W}"/>`;
  s += `<g clip-path="url(#fc${id})">`;
  s += `<path d="M${50 + cw * .55} 20 Q${R + 2} 40 ${R} 58 Q${50 + jw} ${cy} 50 ${cy + 1} L${50 + 3} ${cy + 1} Q${50 + jw - 2} ${jy} ${50 + cw * .7} 46 Q${50 + cw * .8} 30 ${50 + cw * .55} 20 Z" fill="${sh(S, .7)}" opacity=".35"/>`;   // 右のほおの影
  const shY = f.hair === 'slick' ? ty + 3 : (f.fringe || 31) + 1;
  if (f.hair !== 'bald' && f.hair !== 'sennin') s += `<path d="M${L - 2} ${shY} Q50 ${shY + 5} ${R + 2} ${shY} L${R + 2} 10 L${L - 2} 10 Z" fill="${sh(S, .62)}" opacity=".4"/>`;   // 前髪の影
  s += `<ellipse cx="50" cy="${cy - 1}" rx="${jw * .7}" ry="2.2" fill="#fff" opacity=".12"/>`;   // あごの光
  if (f.stubble) s += `<path d="M${L} 53 Q50 78 ${R} 53 Q${50 + jw} ${jy + 2} 50 ${cy} Q${50 - jw} ${jy + 2} ${L} 53 Z" fill="${H}" opacity=".16"/>`;
  s += `</g>`;
  if (f.blush) s += `<ellipse cx="${50 - 11}" cy="54" rx="5" ry="2.6" fill="#e06a6a" opacity=".2"/><ellipse cx="${50 + 11}" cy="54" rx="5" ry="2.6" fill="#e06a6a" opacity=".2"/>`;
  if (f.wrinkles) s += `<path d="M${50 - 13} 56 Q${50 - 11} 60.5 ${50 - 8} 61.5 M${50 + 13} 56 Q${50 + 11} 60.5 ${50 + 8} 61.5 M43 29.5 Q50 28.5 57 29.5 M44.5 32 Q50 31.2 55.5 32" stroke="${sh(S, .6)}" stroke-width=".6" fill="none"/>`;
  if (f.beard && f.beard !== 'long') s += `<path d="M${L + 2} 52 Q${L + 4} ${cy + 4} 50 ${cy + 5} Q${R - 4} ${cy + 4} ${R - 2} 52 Q${R - 6} 63 50 63 Q${L + 6} 63 ${L + 2} 52 Z" fill="url(#hr${id})" stroke="${OL}" stroke-width="${W}"/>`;
  // 目（小さめのアーモンド形）
  const ey = f.eyeY || 46, ex = f.eyeGap || 9.5, ew = (f.eyeW || (f.fem ? 5.6 : 5)), eh = (f.eyeH || (f.fem ? 3.6 : 2.9));
  const eye = (cx, d) => {
    const shape = f.eyeShape || 'normal', tilt = shape === 'tsuri' ? -1.6 : shape === 'tare' ? 1.4 : 0;
    const ox = cx + d * ew, ix = cx - d * ew, top = ey - eh, bot = ey + eh * .7;
    let o = '';
    if (shape === 'line') return `<path d="M${ix} ${ey} Q${cx} ${ey - 1.6} ${ox} ${ey + tilt}" stroke="${OL}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
    const lid = shape === 'sleepy' ? ey - eh * .2 : top;
    const white = `M${ix} ${ey} Q${cx - d * ew * .3} ${top} ${cx + d * ew * .2} ${top} Q${ox - d * 1} ${top + tilt * .6} ${ox} ${ey + tilt * .5} Q${cx + d * ew * .3} ${bot} ${cx} ${bot} Q${ix + d * 1} ${bot - .4} ${ix} ${ey} Z`;
    o += `<clipPath id="ec${id}${d}"><path d="${white}"/></clipPath><path d="${white}" fill="#f6efe6"/><g clip-path="url(#ec${id}${d})">`;
    o += `<circle cx="${cx + d * .3}" cy="${ey + .2}" r="${eh * 1.05}" fill="url(#ir${id})"/><circle cx="${cx + d * .3}" cy="${ey + .2}" r="${eh * .45}" fill="#140a06"/><circle cx="${cx - eh * .3}" cy="${ey - eh * .35}" r=".75" fill="#fff"/>`;
    o += `<path d="M${ix - 1} ${top - 3} L${ox + 1} ${top - 3} L${ox + 1} ${lid + 1.2} Q${cx} ${lid - .2} ${ix - 1} ${lid + 1.2} Z" fill="${sh(S, .75)}" opacity="${shape === 'sleepy' ? 1 : .35}"/></g>`;
    o += `<path d="M${ix} ${ey + .2} Q${cx - d * ew * .3} ${lid - .2} ${cx + d * ew * .2} ${lid - .2} Q${ox - d * 1} ${lid + tilt * .6} ${ox + d * .6} ${ey + tilt * .5 - .3}" stroke="#24140c" stroke-width="${f.fem ? 1.4 : 1.1}" fill="none" stroke-linecap="round"/>`;
    o += `<path d="M${ix + d * .8} ${top - 2} Q${cx} ${top - 3.4} ${ox - d * .8} ${top - 1.6 + tilt * .6}" stroke="${sh(S, .55)}" stroke-width=".55" fill="none"/>`;   // 二重のしわ
    o += `<path d="M${ix + d * 1.2} ${bot - .2} Q${cx} ${bot + .6} ${ox - d * 1} ${bot - .6}" stroke="${sh(S, .5)}" stroke-width=".5" fill="none"/>`;
    if (f.fem) o += `<path d="M${ox + d * .4} ${ey + tilt * .5 - .6} l${d * 1.6} -1.2" stroke="#24140c" stroke-width=".9" stroke-linecap="round"/>`;
    if (f.bags) o += `<path d="M${ix + d * 1} ${bot + 1.6} Q${cx} ${bot + 2.6} ${ox - d * 1.4} ${bot + 1}" stroke="${sh(S, .6)}" stroke-width=".5" fill="none"/>`;
    return o;
  };
  s += eye(50 - ex, -1) + eye(50 + ex, 1);
  // まゆ（先が細い形）
  const by = ey - eh - (f.browGap || 4.2), bk = f.brow || 'calm', bc = f.browColor || sh(H, .85), bt = f.fem ? 1 : 1.8;
  const brow = (cx, d) => {
    const a = { calm: [0, -1.2, .4], angry: [2.2, .2, -2], worried: [-1.8, -.6, 1.6], up: [.6, -2.4, .8], sly: [d < 0 ? 1.4 : -2, -1, d < 0 ? -.6 : .8] }[bk];
    const x0 = cx - d * 6, x1 = cx + d * 6.5;
    return `<path d="M${x0} ${by + a[0]} Q${cx} ${by + a[1] - bt} ${x1} ${by + a[2]} Q${cx} ${by + a[1] + .2} ${x0} ${by + a[0] + bt * .9} Z" fill="${bc}"/>`;
  };
  if (bk !== 'none') s += brow(50 - ex, -1) + brow(50 + ex, 1);
  if (f.glasses) s += `<g stroke="${f.glasses}" stroke-width="1" fill="rgba(255,255,255,.08)"><rect x="${50 - ex - 7.5}" y="${ey - 5.5}" width="15" height="10.5" rx="${f.glassRound ? 5 : 2}"/><rect x="${50 + ex - 7.5}" y="${ey - 5.5}" width="15" height="10.5" rx="${f.glassRound ? 5 : 2}"/></g><path d="M${50 - ex + 7.5} ${ey - 1.5} Q50 ${ey - 3.4} ${50 + ex - 7.5} ${ey - 1.5}" stroke="${f.glasses}" stroke-width=".9" fill="none"/><path d="M${50 - ex - 5} ${ey - 4} l3 -1" stroke="#fff" stroke-width=".8" opacity=".5"/>`;
  // 鼻（影の面＋小鼻）
  const nl = f.nose === 'long' ? 45 : 48;
  s += `<path d="M51 ${nl} Q53.5 52 52.5 55 Q51 55.8 50 55.4 Q52 52.5 51 ${nl} Z" fill="${sh(S, .66)}" opacity=".6"/>`;
  s += `<path d="M47.6 55 Q48.6 56.4 50 56 M52.4 55 Q51.4 56.4 50 56" stroke="${sh(S, .5)}" stroke-width=".6" fill="none"/>`;
  s += `<path d="M48.5 ${nl + 1} L48.3 52" stroke="#fff" stroke-width=".8" opacity=".25"/>`;
  // 口（唇の面）
  const my = f.mouthY || 61, m = f.mouth;
  const lc = f.lips || sh(S, .72);
  if (m === 'smile') s += `<path d="M45 ${my - .8} Q50 ${my + 1.2} 55 ${my - .8} Q50 ${my + 3.8} 45 ${my - .8} Z" fill="url(#lp${id})" opacity="${f.lips ? 1 : .7}"/><path d="M45 ${my - .8} Q50 ${my + 1.4} 55 ${my - .8}" stroke="#3a1a12" stroke-width=".8" fill="none" stroke-linecap="round"/>`;
  if (m === 'open') s += `<path d="M45 ${my - 1.2} Q50 ${my} 55 ${my - 1.2} Q54.5 ${my + 4.6} 50 ${my + 5} Q45.5 ${my + 4.6} 45 ${my - 1.2} Z" fill="#5a1f1a" stroke="#3a1a12" stroke-width=".7"/><path d="M46 ${my - .6} Q50 ${my + .4} 54 ${my - .6} L53.6 ${my + .8} Q50 ${my + 1.6} 46.4 ${my + .8} Z" fill="#f4ece2"/>`;
  if (m === 'flat') s += `<path d="M46 ${my} Q50 ${my - .6} 54 ${my} Q50 ${my + 2.2} 46 ${my} Z" fill="url(#lp${id})" opacity="${f.lips ? 1 : .55}"/><path d="M46 ${my} Q50 ${my - .4} 54 ${my}" stroke="#3a1a12" stroke-width=".8" fill="none" stroke-linecap="round"/>`;
  if (m === 'frown') s += `<path d="M46 ${my + 1} Q50 ${my - 1} 54 ${my + 1}" stroke="#3a1a12" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
  if (m === 'smirk') s += `<path d="M45.5 ${my + .2} Q51 ${my + 1.4} 55.5 ${my - 2} Q51 ${my + 3.2} 45.5 ${my + .2} Z" fill="url(#lp${id})" opacity="${f.lips ? 1 : .6}"/><path d="M45.5 ${my + .2} Q51 ${my + 1.4} 55.5 ${my - 2}" stroke="#3a1a12" stroke-width=".8" fill="none" stroke-linecap="round"/>`;
  if (f.lips) s += `<ellipse cx="51" cy="${my + 1.8}" rx="1.6" ry=".5" fill="#fff" opacity=".35"/>`;
  if (f.mustache) s += `<path d="M42.5 ${my - 2.6} Q46 ${my - 5.4} 50 ${my - 3.8} Q54 ${my - 5.4} 57.5 ${my - 2.6} Q54 ${my - 2.6} 50 ${my - 2.2} Q46 ${my - 2.6} 42.5 ${my - 2.6} Z" fill="url(#hr${id})" stroke="${OL}" stroke-width=".5"/>`;
  // 仙人のような長いひげ（12/17）：ほおから胸まで流れる。口ひげは左右に垂れる。まゆも長く垂らす
  if (f.beard === 'long') {
    s += `<path d="M${50 - hw + 3} 50 Q${50 - hw + 1} 64 ${50 - jw - 2} 76 Q${42} 92 ${46} 104 Q50 96 ${54} 104 Q${58} 92 ${50 + jw + 2} 76 Q${50 + hw - 1} 64 ${50 + hw - 3} 50 Q${50 + hw - 6} 60 50 ${my + 2} Q${50 - hw + 6} 60 ${50 - hw + 3} 50 Z" fill="url(#hr${id})" stroke="${OL}" stroke-width="${W}"/>`;
    for (let k = 0; k < 7; k++) { const x = 41 + k * 3; s += `<path d="M${x} ${my + 4} Q${x + (k - 3) * .6} ${82} ${x + (k - 3) * 1.2} ${96}" stroke="${sh(H, .75)}" stroke-width=".5" fill="none" opacity=".6"/>`; }
    s += `<path d="M50 ${my - 3.5} Q44 ${my - 4.5} 40 ${my + 4} Q39 ${my + 9} 37 ${my + 12} Q41 ${my + 6} 44 ${my + 1} Q47 ${my - 1} 50 ${my - 1.5} Q53 ${my - 1} 56 ${my + 1} Q59 ${my + 6} 63 ${my + 12} Q61 ${my + 9} 60 ${my + 4} Q56 ${my - 4.5} 50 ${my - 3.5} Z" fill="${sh(H, 1.05)}" stroke="${OL}" stroke-width=".6"/>`;
  }
  if (f.longBrows) { const yb = ey - eh - (f.browGap || 4.2);
    s += `<path d="M${50 - ex - 7} ${yb + 1} Q${50 - ex} ${yb - 3} ${50 - ex + 6} ${yb} Q${50 - ex - 4} ${yb - .5} ${50 - ex - 12} ${yb + 6} Z" fill="${f.browColor}" stroke="${OL}" stroke-width=".4"/><path d="M${50 + ex + 7} ${yb + 1} Q${50 + ex} ${yb - 3} ${50 + ex - 6} ${yb} Q${50 + ex + 4} ${yb - .5} ${50 + ex + 12} ${yb + 6} Z" fill="${f.browColor}" stroke="${OL}" stroke-width=".4"/>`; }
  // 前髪（なめらかな面と毛の流れの線）
  const fr = f.fringe || 31;
  const strands = (d, n) => { let o = ''; for (let k = 0; k < n; k++) o += `<path d="${d(k)}" stroke="${sh(H, 1.5)}" stroke-width=".5" fill="none" opacity=".45"/>`; return o; };
  const hairFront = {
    short: `M${L - 3} 44 Q${L - 6} ${ty - 7} 50 ${ty - 8} Q${R + 6} ${ty - 7} ${R + 3} 44 Q${R} ${fr} ${R - 6} ${fr - 2} Q${56} ${fr + 2} ${44} ${fr - 3} Q${L + 4} ${fr - 2} ${L - 3} 44 Z`,
    side: `M${L - 3} 46 Q${L - 6} ${ty - 7} 52 ${ty - 8} Q${R + 6} ${ty - 6} ${R + 3} 42 Q${R - 3} ${fr - 6} ${58} ${fr - 6} Q${46} ${fr - 4} ${38} ${fr + 4} Q${L + 1} ${fr + 6} ${L - 3} 46 Z`,
    slick: `M${L - 3} 42 Q${L - 6} ${ty - 7} 50 ${ty - 8} Q${R + 6} ${ty - 7} ${R + 3} 42 Q${R - 2} ${ty + 4} 50 ${ty + 2} Q${L + 2} ${ty + 4} ${L - 3} 42 Z`,
    long: `M${L - 4} 52 Q${L - 7} ${ty - 7} 50 ${ty - 8} Q${R + 7} ${ty - 7} ${R + 4} 52 Q${R + 1} 40 ${R - 3} ${fr} Q${57} ${fr - 5} 50 ${fr - 7} Q${44} ${fr + 1} ${L + 3} ${fr + 3} Q${L} 40 ${L - 4} 52 Z`,
    bob: `M${L - 5} 58 Q${L - 7} ${ty - 7} 50 ${ty - 8} Q${R + 7} ${ty - 7} ${R + 5} 58 Q${R + 1} 44 ${R - 2} ${fr + 2} Q${50} ${fr - 1} ${L + 2} ${fr + 2} Q${L - 1} 44 ${L - 5} 58 Z`,
    pony: `M${L - 3} 44 Q${L - 6} ${ty - 7} 50 ${ty - 8} Q${R + 6} ${ty - 7} ${R + 3} 44 Q${R - 1} ${fr - 2} ${R - 8} ${fr - 4} Q${50} ${fr + 1} ${L + 6} ${fr - 2} Q${L + 1} ${fr} ${L - 3} 44 Z`,
  };
  hairFront.wave = hairFront.long;
  if (hairFront[f.hair]) {
    s += `<path d="${hairFront[f.hair]}" fill="url(#hr${id})" stroke="${OL}" stroke-width="${W}"/>`;
    s += strands(k => `M${L + 2 + k * 5} ${ty - 4 + Math.abs(k - 3) * .8} Q${L + 6 + k * 5} ${ty + 4} ${L + 4 + k * 5.5} ${fr - 2}`, 6);
    s += `<path d="M${L + 4} ${ty - 1} Q50 ${ty - 7} ${R - 6} ${ty - 2}" stroke="#fff" stroke-width="1.6" fill="none" opacity=".22" stroke-linecap="round"/>`;
  }
  if (f.hair === 'bald' || f.hair === 'sennin') s += `<path d="M${L - 1} 47 Q${L - 2} 34 ${L + 3} 30 Q${L + 1} 40 ${L + 2} 49 Z M${R + 1} 47 Q${R + 2} 34 ${R - 3} 30 Q${R - 1} 40 ${R - 2} 49 Z" fill="url(#hr${id})" stroke="${OL}" stroke-width=".5"/><ellipse cx="44" cy="${ty + 4}" rx="7" ry="2.4" fill="#fff" opacity=".28"/>`;
  // 帽子
  if (f.hat === 'cap') { const hc = f.hatColor;
    s += `<path d="M${L - 3} 36 Q${L - 3} ${ty - 10} 50 ${ty - 10} Q${R + 3} ${ty - 10} ${R + 3} 36 Z" fill="${hc}" stroke="${OL}" stroke-width="${W}"/><path d="M${R - 6} ${ty - 6} Q${R + 2} 24 ${R + 3} 36 L${R - 4} 36 Q${R - 4} 22 ${R - 6} ${ty - 6} Z" fill="#000" opacity=".2"/>`;
    s += `<path d="M${L - 4} 35 Q50 31 ${R + 14} 37 Q${R + 10} 41.5 50 38.8 Q${L} 39 ${L - 4} 35 Z" fill="${sh(hc, .72)}" stroke="${OL}" stroke-width="${W}"/>`; }
  if (f.hat === 'fedora') { const hc = f.hatColor;
    s += `<path d="M${L - 11} 30 Q50 21 ${R + 11} 30 Q${R + 7} 34.5 50 32.5 Q${L - 7} 34.5 ${L - 11} 30 Z" fill="${sh(hc, .75)}" stroke="${OL}" stroke-width="${W}"/><path d="M${L} 30 Q${L + 2} 8 50 7 Q${R - 2} 8 ${R} 30 Z" fill="${hc}" stroke="${OL}" stroke-width="${W}"/><path d="M${L + 1} 26 Q50 23 ${R - 1} 26 L${R - 1} 29.5 Q50 27 ${L + 1} 29.5 Z" fill="#8a6a2a"/>`; }
  s += `</g></g></svg>`;
  return s;
}
if (typeof module !== 'undefined') module.exports = { matureSVG };

// ---- イラスト調の顔（12/21 描き直し）----
// 細めで均一な黒い輪郭・角ばった形（女性は少し丸く）・効く場所にだけ置いた線・影の色の細い斜線・くっきりした影1段・正面向き
// roster.js の look（髪型・目・眉・口・服など）はそのまま使う
function illustSVG(f, size = 100) {
  const id = 'i' + f.id;
  const K = '#1b1511';
  const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (h, k) => { let [r, g, b] = hexRGB(h); if (k < 1) { r *= k; g *= k; b *= k; } else { r += (255 - r) * (k - 1); g += (255 - g) * (k - 1); b += (255 - b) * (k - 1); }
    return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); };
  const lum = (h) => { const [r, g, b] = hexRGB(h); return (r * .3 + g * .59 + b * .11) / 255; };
  const S = f.skin, SS = mix(S, .84), SD = mix(S, .7), H = f.hairColor || '#2a2420', C = f.coat || '#3a3a44';
  const lightHair = lum(H) > .55;
  const HL = lightHair ? mix(H, .55) : K;                   // 髪の流れの線
  const fem = !!f.fem, soft = fem && !f.sharp;
  const O = (w = 1.7) => `stroke="${K}" stroke-width="${(w * .65).toFixed(2)}" stroke-linejoin="round" stroke-linecap="round"`;
  const ln = (d, w = 1.4, c = K) => `<path d="${d}" stroke="${c}" stroke-width="${(w * (c === K ? .65 : .75)).toFixed(2)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const hatch = (d) => ln(d, .95, SS === S ? SD : mix(S, .74));
  const mx = (d) => d.replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (m, x, y) => `${(100 - +x).toFixed(2)} ${y}`);
  const n2 = (v) => +v.toFixed(2);
  // 顔の形
  const hw = n2((f.cheek || 19) - 1.4), cw = n2((f.cheek || 19) - 2.6), jw = n2((f.jaw || 12) - 1.4);
  const jy = f.jawY || (fem ? 58 : 61), cy = n2((f.chinY || 69) - .2), cr = n2((f.chinR || (fem ? 3.4 : 5)) * .88);
  const L = n2(50 - hw), R = n2(50 + hw);
  const top = `C${R} 24 60 17 50 17C40 17 ${L} 24 ${L} 40Z`;
  // 女性は、ほおからあごへ丸くすぼめる（あごの幅は男性の設定より広めに読みかえる）
  // 女性は、ほおをふっくら外へふくらませ、あごは丸く（12/21：「痩せこけて見える」を直した）
  const fj = n2(Math.max(jw + 7, 12.8)), fcy = n2(cy - 1.4), fj0 = n2(Math.max(jw + 5, 10.5));
  const face = fem && !soft
    ? `M${L} 40C${L} 48 ${n2(50 - cw + .6)} 53 ${n2(50 - fj0)} ${jy}C${n2(50 - fj0 + 2.4)} ${n2(jy + 4.6)} ${n2(50 - cr - 2.4)} ${n2(cy - .6)} ${n2(50 - cr)} ${cy}Q50 ${n2(cy + 1.4)} ${n2(50 + cr)} ${cy}C${n2(50 + cr + 2.4)} ${n2(cy - .6)} ${n2(50 + fj0 - 2.4)} ${n2(jy + 4.6)} ${n2(50 + fj0)} ${jy}C${n2(50 + cw - .6)} 53 ${R} 48 ${R} 40${top}`
    : soft
    ? `M${L} 40C${n2(L - .2)} 49 ${n2(L + 1.2)} ${jy - 2} ${n2(50 - fj)} ${jy + 1.6}C${n2(50 - fj + 3.6)} ${jy + 6.4} ${n2(50 - 5)} ${fcy} 50 ${fcy}C${n2(50 + 5)} ${fcy} ${n2(50 + fj - 3.6)} ${jy + 6.4} ${n2(50 + fj)} ${jy + 1.6}C${n2(R - 1.2)} ${jy - 2} ${n2(R + .2)} 49 ${R} 40${top}`
    : `M${L} 40L${n2(50 - cw)} 52L${n2(50 - jw)} ${jy}L${n2(50 - cr)} ${cy}L${n2(50 + cr)} ${cy}L${n2(50 + jw)} ${jy}L${n2(50 + cw)} 52L${R} 40${top}`;
  const nk = soft ? 5.6 : fem ? 6.4 : 9.4, NL = n2(50 - nk), NR = n2(50 + nk);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><defs>
<radialGradient id="bg${id}" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="${mix(f.bg || '#3a3030', 1.25)}"/><stop offset=".6" stop-color="${f.bg || '#3a3030'}"/><stop offset="1" stop-color="#0e0906"/></radialGradient>
<clipPath id="cp${id}"><circle cx="50" cy="50" r="50"/></clipPath><clipPath id="fc${id}"><path d="${face}"/></clipPath></defs>
<g clip-path="url(#cp${id})"><rect width="100" height="100" fill="url(#bg${id})"/>
<g transform="translate(50 50) scale(1.26) translate(-50 -49)">`;

  // ---- 後ろ髪（体より後ろ） ----
  const back = {
    long: `M${L - 3} 34C${L - 6} 60 ${L - 5} 84 ${L - 2} 100L${R + 2} 100C${R + 5} 84 ${R + 6} 60 ${R + 3} 34C66 13 34 13 ${L - 3} 34Z`,
    wave: `M${L - 3} 34C${L - 9} 52 ${L - 3} 62 ${L - 8} 76C${L - 11} 88 ${L - 4} 96 ${L - 2} 100L${R + 2} 100C${R + 4} 96 ${R + 11} 88 ${R + 8} 76C${R + 3} 62 ${R + 9} 52 ${R + 3} 34C66 13 34 13 ${L - 3} 34Z`,
    bob: `M${L - 4} 36C${L - 6} 52 ${L - 5} 62 ${L - 1} 66.6L${R + 1} 66.6C${R + 5} 62 ${R + 6} 52 ${R + 4} 36C66 12 34 12 ${L - 4} 36Z`,
    pony: `M${R - 3} 27C${R + 15} 30 ${R + 14} 56 ${R + 7} 74C${R + 5} 60 ${R + 4} 44 ${R - 4} 36Z`,
    sennin: `M${L + .5} 40C${L - 6} 58 ${L - 5} 78 ${L - 2} 92L${L + 6} 90C${L + 2.6} 76 ${L + 1.6} 58 ${L + 3} 46Z M${R - .5} 40C${R + 6} 58 ${R + 5} 78 ${R + 2} 92L${R - 6} 90C${R - 2.6} 76 ${R - 1.6} 58 ${R - 3} 46Z`,
  }[f.hair];
  if (back) s += `<path d="${back}" fill="${mix(H, .82)}" ${O(soft ? 1.35 : 1.7)}/>`;
  if (f.hair === 'pony') s += `<path d="M${R - 1.6} 28.6l3.4 -1.2l1 3.2l-3.4 1.2Z" fill="${mix(C, 1.2)}" ${O(1.2)}/>`;

  // ---- 服 ----
  const body = fem && !soft
    ? 'M10 100L14 92C17 88 22 86.4 29 85L43.6 79.4L56.4 79.4L71 85C78 86.4 83 88 86 92L90 100Z'
    : soft
    ? 'M12 100C13 93 17 88.6 24 86.6C31 84.6 38 82 43.6 79.2L56.4 79.2C62 82 69 84.6 76 86.6C83 88.6 87 93 88 100Z'
    : 'M6 100L10 91C13 87 18 85 26 83.4L41 78.6L59 78.6L74 83.4C82 85 87 87 90 91L94 100Z';
  s += `<path d="${body}" fill="${C}" ${O(soft ? 1.4 : 1.7)}/>`;
  s += ln(fem ? 'M22 92C23.4 95 23.8 97.6 23.6 100M78 92C76.6 95 76.2 97.6 76.4 100' : 'M18 92C19.6 95 20 97.6 19.8 100M82 92C80.4 95 80 97.6 80.2 100', 1.1);
  // 首
  s += `<path d="M${NL} ${jy}L${NL} 82L${NR} 82L${NR} ${jy}Z" fill="${S}"/>`;
  const jwN = fem ? fj0 : jw;
  if (soft) s += `<path d="M${NL} ${n2(fcy - 2)}Q50 ${n2(fcy + 1.6)} ${NR} ${n2(fcy - 2)}L${NR} ${n2(fcy + 2.6)}Q50 ${n2(fcy + 5)} ${NL} ${n2(fcy + 2.6)}Z" fill="${SS}" opacity=".8"/>`;
  else s += `<path d="M${NL} ${jy + 1}L${n2(50 - jwN)} ${jy + 1}L${n2(50 - cr)} ${cy}L${n2(50 + cr)} ${cy}L${n2(50 + jwN)} ${jy + 1}L${NR} ${jy + 1}L${NR} ${n2(cy + 6)}C${n2(50 + nk * .5)} ${n2(cy + 8.6)} ${n2(50 - nk * .5)} ${n2(cy + 8.6)} ${NL} ${n2(cy + 6)}Z" fill="${SS}"/>`;
  if (!soft && !fem) s += ln(`M${n2(50 - nk + 2.6)} ${n2(cy + 2.4)}L${n2(50 - nk + 4)} ${n2(cy + 9.6)}M${n2(50 + nk - 2.6)} ${n2(cy + 2.4)}L${n2(50 + nk - 4)} ${n2(cy + 9.6)}`, 1, SS);
  s += `<path d="M${NL} ${jy}L${NL} 82M${NR} ${jy}L${NR} 82" ${O(soft ? 1.3 : 1.7)} fill="none"/>`;
  // えり
  const CL = mix(C, 1.18), CD = mix(C, .72);
  if (f.collar === 'suit') {
    s += `<path d="M41 78.6L50 92L59 78.6L55.4 77.6L50 85.4L44.6 77.6Z" fill="${f.shirt || '#eee'}" ${O(1.4)}/>`;
    s += `<path d="M47.9 85.6L52.1 85.6L51.3 88.6L48.7 88.6Z" fill="${f.tie}" ${O(1.3)}/><path d="M48.7 88.6L51.3 88.6L53.2 100L46.8 100Z" fill="${f.tie}" ${O(1.3)}/><path d="M50.5 88.8L51.3 88.6L53.2 100L51.4 100Z" fill="${mix(f.tie, .7)}"/>`;
    s += `<path d="M41 78.6L48.4 100L40 100L31.4 82.6Z" fill="${CL}" ${O(1.4)}/><path d="M59 78.6L51.6 100L60 100L68.6 82.6Z" fill="${CL}" ${O(1.4)}/>`;
    s += ln('M35 84.4L37.6 86.6M65 84.4L62.4 86.6', 1.1);
  }
  if (f.collar === 'v') s += `<path d="M${fem ? 43.6 : 41} ${fem ? 79.4 : 78.6}L50 ${fem ? 93 : 91}L${fem ? 56.4 : 59} ${fem ? 79.4 : 78.6}Z" fill="${S}" ${O(1.4)}/><path d="M${fem ? 44.6 : 42.4} ${fem ? 79.6 : 78.8}L50 ${fem ? 86 : 85}L${fem ? 55.4 : 57.6} ${fem ? 79.6 : 78.8}Z" fill="${SS}"/>${ln(`M${fem ? 43.6 : 41} ${fem ? 79.4 : 78.6}L50 ${fem ? 93 : 91}L${fem ? 56.4 : 59} ${fem ? 79.4 : 78.6}`, 1.4)}`;
  if (f.collar === 'round') s += `<path d="M${fem ? 42.6 : 40} 79.4Q50 87 ${fem ? 57.4 : 60} 79.4L${fem ? 59.4 : 62.4} 80.6Q50 90.4 ${fem ? 40.6 : 37.6} 80.6Z" fill="${CL}" ${O(1.3)}/>`;
  if (f.collar === 'turtle') s += `<path d="M${n2(NL - 1)} 70L${n2(NR + 1)} 70L${n2(NR + 2.4)} 81Q50 84 ${n2(NL - 2.4)} 81Z" fill="${CL}" ${O(1.4)}/>${ln(`M${n2(NL + .6)} 73.4Q50 75 ${n2(NR - .6)} 73.4M${n2(NL + .4)} 77Q50 78.6 ${n2(NR - .4)} 77`, 1, CD)}`;
  if (f.collar === 'hoodie') s += `<path d="M31 80Q50 94 69 80L73 84Q50 101 27 84Z" fill="${CL}" ${O(1.4)}/>${ln('M45.6 87.6L45 98M54.4 87.6L55 98', 1.2)}<circle cx="45" cy="98.6" r="1" fill="${mix(C, 1.5)}" ${O(.9)}/><circle cx="55" cy="98.6" r="1" fill="${mix(C, 1.5)}" ${O(.9)}/>`;
  if (f.necklace) s += ln(`M${n2(NL + .6)} 79.6Q50 ${fem ? 88 : 87} ${n2(NR - .6)} 79.6`, 1, f.necklace) + `<circle cx="50" cy="${fem ? 87.4 : 86.4}" r="1.3" fill="${f.necklace}" ${O(.8)}/>`;
  // 耳
  const ear = (x, d) => `<path d="M${x} 44.4C${n2(x + d * 3.6)} 42.4 ${n2(x + d * 5.6)} 45.6 ${n2(x + d * 4.6)} 49.6C${n2(x + d * 3.8)} 52.8 ${n2(x + d * 1.6)} 55.2 ${n2(x - d * .8)} 54.8Z" fill="${S}" ${O()}/>${ln(`M${n2(x + d * 2)} 46.8C${n2(x + d * 3)} 48 ${n2(x + d * 3)} 50.2 ${n2(x + d * 2.2)} 51.8`, 1, SS)}`;
  const earsHidden = f.hair === 'bob' || f.hair === 'long' || f.hair === 'wave';
  if (!earsHidden) s += ear(n2(L + .6), -1) + ear(n2(R - .6), 1);
  if (f.earrings && !earsHidden) s += `<circle cx="${n2(L - 1)}" cy="56.4" r="1.3" fill="${f.earrings}" ${O(.8)}/><circle cx="${n2(R + 1)}" cy="56.4" r="1.3" fill="${f.earrings}" ${O(.8)}/>`;
  if (f.earrings && earsHidden) s += `<circle cx="${n2(L + .4)}" cy="57" r="1.3" fill="${f.earrings}" ${O(.8)}/><circle cx="${n2(R - .4)}" cy="57" r="1.3" fill="${f.earrings}" ${O(.8)}/>`;

  // ---- 前髪の形（影の形にも使う） ----
  const fr = f.fringe || 31;
  const front = {
    slick: `M${n2(L - 2.2)} 44.2C${n2(L - 4.8)} 30 33 15.4 50 13.6C67 15.4 ${n2(R + 4.8)} 30 ${n2(R + 2.2)} 44.2L${R} 44.2C${n2(R - .4)} 36.6 65.2 31.4 61.4 28.6C57.4 26.8 53.6 27.4 50 29.8C46.4 27.4 42.6 26.8 38.6 28.6C34.8 31.4 ${n2(L + .4)} 36.6 ${L} 44.2Z`,
    short: `M${n2(L - 2)} 44C${n2(L - 4)} 26 40 14 50 14C60 14 ${n2(R + 4)} 26 ${n2(R + 2)} 44L${n2(R - .4)} 44C${n2(R - 1)} 36 ${n2(R - 3)} ${fr + 1} ${n2(R - 6)} ${fr - 1}L58 ${fr + 1}L54 ${fr - 1.6}L50 ${fr + 1.4}L46 ${fr - 1.6}L42 ${fr + 1}L${n2(L + 6)} ${fr - 1}C${n2(L + 3)} ${fr + 1} ${n2(L + 1)} 36 ${n2(L + .4)} 44Z`,
    side: `M${n2(L - 2)} 46C${n2(L - 4)} 26 40 14 51 14C62 14 ${n2(R + 4)} 26 ${n2(R + 2)} 44L${n2(R - .4)} 44C${n2(R - 1)} 35 ${n2(R - 4)} ${fr} ${n2(R - 8)} ${fr - 1}C54 ${fr - 1} 46 ${fr + 2} ${n2(L + 3)} ${fr + 10}C${n2(L + 1.5)} ${fr + 12} ${n2(L + 1)} 44 ${n2(L + .4)} 46Z`,
    long: `M${n2(L - 2.4)} 46C${n2(L - 4.4)} 26 40 13.6 50 13.6C60 13.6 ${n2(R + 4.4)} 26 ${n2(R + 2.4)} 46L${n2(R - .4)} 45C${n2(R - .8)} 39 ${n2(R - 3)} 34.6 ${n2(R - 6)} ${fr}C58 ${fr - 1} 53 ${fr - 4} 50 ${fr - 5.4}C47 ${fr - 4} 42 ${fr - 1} ${n2(L + 6)} ${fr}C${n2(L + 3)} 34.6 ${n2(L + .8)} 39 ${n2(L + .4)} 45Z`,
    bob: `M${n2(L - 4)} 66.6C${n2(L - 6)} 26 38 13 50 13C62 13 ${n2(R + 6)} 26 ${n2(R + 4)} 66.6L${n2(R + .4)} 66.6C${n2(R - .2)} 52 ${n2(R - .6)} 42 ${n2(R - 1.6)} 36L${n2(R - 2)} ${fr}L${n2(L + 2)} ${fr}L${n2(L + 1.6)} 36C${n2(L + .6)} 42 ${n2(L + .2)} 52 ${n2(L - .4)} 66.6Z`,
    pony: `M${n2(L - 2)} 44C${n2(L - 4)} 26 40 14 50 14C60 14 ${n2(R + 4)} 26 ${n2(R + 2)} 44L${n2(R - .4)} 44C${n2(R - 1)} 36 ${n2(R - 3)} ${fr} ${n2(R - 7)} ${fr - 1.6}C56 ${fr - 3} 48 ${fr - .4} ${n2(L + 5)} ${fr + 2}C${n2(L + 2)} ${fr + 5} ${n2(L + 1)} 40 ${n2(L + .4)} 44Z`,
  };
  if (!soft) front.long = `M${n2(L - 2)} 52C${n2(L - 4)} 26 40 14 50 14C60 14 ${n2(R + 4)} 26 ${n2(R + 2)} 52L${n2(R - 1)} 52C${n2(R - 1.5)} 42 ${n2(R - 3)} 36 ${n2(R - 6)} ${fr}C58 ${fr - 1} 53 ${fr - 4} 50 ${fr - 5.4}C47 ${fr - 4} 42 ${fr - 1} ${n2(L + 6)} ${fr}C${n2(L + 3)} 36 ${n2(L + 1.5)} 42 ${n2(L + 1)} 52Z`;
  front.wave = front.long;
  const fp = front[f.hair];

  // ---- 顔 ----
  s += `<path d="${face}" fill="${S}"/><g clip-path="url(#fc${id})">`;
  if (fp) s += `<path d="${fp}" fill="${SS}" transform="translate(0 2.8)"/>`;               // 前髪の落とす影
  if (f.hat === 'cap') s += `<path d="M${L - 3} 35Q50 31 ${R + 12} 37L${R + 12} 42Q50 37 ${L - 3} 40Z" fill="${SS}"/>`;
  if (soft) s += `<path d="M${n2(R - 1.8)} 40C${n2(R - 1.6)} 50 ${n2(R - 2.6)} ${jy} ${n2(50 + fj - 1.4)} ${jy + 3}C${n2(50 + fj - 3)} ${jy + 6} 56 ${n2(fcy - .6)} 52 ${fcy}L${R + 3} ${fcy}L${R + 3} 40Z" fill="${SS}" opacity=".55"/>`;   // 顔の右側の影（細く淡く）
  else {
    s += `<path d="M${n2(R - 3.4)} 40L${R + 3} 40L${R + 3} 56L${n2(50 + jw)} ${jy + 2}L${n2(50 + cr + 1)} ${cy + 1}C${n2(50 + jw - 1)} ${jy - 2} ${n2(R - 2.4)} 50 ${n2(R - 3.4)} 40Z" fill="${SS}"/>`;   // 顔の右側の影
    s += `<path d="M51.4 ${f.nose === 'long' ? 43 : 46}L53.4 55L51.2 55.8L50.6 ${f.nose === 'long' ? 43 : 46}Z" fill="${SS}"${fem ? ' opacity=".7"' : ''}/>`;   // 鼻すじの影
  }
  if (f.hair === 'bald' || f.hair === 'sennin') s += `<ellipse cx="44" cy="23" rx="5" ry="2.4" fill="#fff" opacity=".35"/>`;   // 頭のつや
  s += `</g><path d="${face}" fill="none" ${O(soft ? 1.4 : 1.7)}/>`;
  if (f.blush) s += `<ellipse cx="${n2(50 - cw + 5)}" cy="54" rx="3.6" ry="1.8" fill="#e8807a" opacity="${soft ? .32 : .4}"/><ellipse cx="${n2(50 + cw - 5)}" cy="54" rx="3.6" ry="1.8" fill="#e8807a" opacity="${soft ? .32 : .4}"/>` + (soft ? '' :
    ln(`M${n2(50 - cw + 3.4)} 54.8l1 -1.6M${n2(50 - cw + 5.2)} 54.8l1 -1.6M${n2(50 + cw - 6.4)} 54.8l1 -1.6M${n2(50 + cw - 4.6)} 54.8l1 -1.6`, .8, '#d0605a'));
  if (f.wrinkles) s += hatch('M44.4 32.6H55.6M45.6 35H54.4') + hatch('M35 49.6L33.6 50.6M35.4 51.4L34 52.4') + hatch(mx('M35 49.6L33.6 50.6M35.4 51.4L34 52.4'));
  if (f.stubble) s += hatch(`M45.6 60L46.6 58.8M47.2 60.2L48.2 59M52.8 60.2L51.8 59M54.4 60L53.4 58.8`) +
    hatch(`M${n2(50 - 2.4)} ${n2(cy - 3.2)}V${n2(cy - .6)}M${n2(50 - 1)} ${n2(cy - 3)}V${n2(cy - .2)}M${n2(50 + .4)} ${n2(cy - 3)}V${n2(cy - .2)}M${n2(50 + 1.8)} ${n2(cy - 3.2)}V${n2(cy - .6)}`) +
    hatch(`M${n2(50 - jw + .4)} ${jy - 3.4}L${n2(50 - jw + 1.4)} ${jy - 1.6}M${n2(50 + jw - .4)} ${jy - 3.4}L${n2(50 + jw - 1.4)} ${jy - 1.6}`);
  // ほうれい線（男性だけ）
  if (!fem) s += hatch('M43.6 57.8C42.8 59.6 42.6 61 43 62.4') + hatch(mx('M43.6 57.8C42.8 59.6 42.6 61 43 62.4'));

  // ---- 目 ----
  const shape = f.eyeShape || 'normal';
  const EW = {
    normal: fem ? 'M36.4 47.4C38.8 44.4 43.2 44 46 46.4C43.8 49.4 39.6 49.8 36.4 47.4Z' : 'M36.8 47.4C39.2 45.2 43.2 45 46 46.8C43.8 48.8 39.8 49.2 36.8 47.4Z',
    tsuri: fem ? 'M36.4 46.2C38.8 43.8 43.2 44 46 47.2C43.4 49.4 39.4 49 36.4 46.2Z' : 'M36.6 46.2C39 44.6 43.2 44.8 46 47.2C43.6 48.8 39.6 48.6 36.6 46.2Z',
    tare: fem ? 'M36.6 48.4C38.8 44.8 43 44.4 46 46.4C43.8 49.6 40 50 36.6 48.4Z' : 'M36.8 48.2C39 45.6 43 45 46 46.6C43.8 48.8 40 49.6 36.8 48.2Z',
    sleepy: 'M37 47.6C39.6 46.2 43 46 45.8 47.2C43.6 49 39.8 49.2 37 47.6Z',
  };
  const LID = {
    normal: fem ? 'M35.6 47.4C38.4 43.6 43.4 43.2 46.6 46.4' : 'M36 47.4C38.8 44.4 43.4 44.2 46.6 46.8',
    tsuri: fem ? 'M35.4 46C38.2 43 43.4 43.2 46.6 47.2' : 'M35.6 46.2C38.4 43.8 43 43.6 46.6 47',
    tare: fem ? 'M35.6 48.6C38.2 44 43.2 43.4 46.6 46.4' : 'M35.8 48.4C38.4 45 43 44.2 46.6 46.4',
    sleepy: 'M36.2 47.6C39 45.6 43 45.6 46.4 47',
  };
  const eye = (flip) => {
    const fx = flip ? mx : (d) => d, tag = flip ? 2 : 1;
    if (shape === 'line') return ln(fx('M37 47.6Q41.4 45 45.8 47.4'), 1.8);
    const w = EW[shape], cx = flip ? 100 - 41.4 : 41.4, ey = shape === 'sleepy' ? 47.9 : 47.2, r = fem ? 2.5 : 2.2;
    let o = `<path d="${fx(w)}" fill="#fbf6ef"/><clipPath id="e${id}${tag}"><path d="${fx(w)}"/></clipPath><g clip-path="url(#e${id}${tag})">`;
    o += `<circle cx="${cx}" cy="${ey}" r="${r}" fill="${f.eyeColor ? mix(f.eyeColor, .8) : K}"/><circle cx="${cx}" cy="${ey}" r="${n2(r * .5)}" fill="${K}"/><circle cx="${n2(cx - .7)}" cy="${n2(ey - .8)}" r=".65" fill="#fff"/>`;
    if (shape === 'sleepy') o += `<path d="${fx('M35 44H47V47.4C43 46.6 39.4 46.6 35 47.8Z')}" fill="${SS}"/>`;
    o += `</g>` + ln(fx(LID[shape]), fem ? 2.2 : 2.1);
    if (fem) o += ln(fx(shape === 'tsuri' ? 'M35.4 46L34 45.2M35.9 45.2L34.8 44' : shape === 'tare' ? 'M35.6 48.6L34.2 48.4M36 47.4L34.6 46.8' : 'M35.6 47.4L34.2 46.8M36.1 46.4L34.9 45.4'), 1.1);
    if (!fem) o += hatch(fx('M38.6 50.6L39.6 49.7M40.6 51L41.6 50.1'));
    if (f.bags) o += hatch(fx('M37.6 50.4C39.6 51.6 42.4 51.6 44.4 50.2'));
    return o;
  };
  s += eye(false) + eye(true);
  // ---- 眉 ----
  const bk = f.brow || 'calm';
  const BR = { calm: 'M35.4 42.4C39 41 43 41.2 46.2 42.4', angry: 'M35.2 42C39.2 41.8 42.8 42.8 46.4 45.6', worried: 'M35.4 43.4C39 43.2 42.6 42 46 40', up: 'M35.4 42.2C38.6 39.4 42.6 39.2 46 40.8' };
  const bc = f.browColor || (lightHair ? mix(H, .7) : K), bw = fem ? 1.5 : 2.4;
  const brw = (d) => `<path d="${d}" stroke="${bc}" stroke-width="${(bw * .65).toFixed(2)}" fill="none" stroke-linecap="round"/>`;
  if (bk === 'sly') s += brw('M35.4 42.4C39 41.6 42.8 42.2 46.2 43.8') + brw(mx(BR.up));
  else if (BR[bk]) s += brw(BR[bk]) + brw(mx(BR[bk]));
  if (bk === 'angry') s += hatch('M48.8 43.8L49.2 46.2M51.2 43.8L50.8 46.2');
  if (f.longBrows) { const lb = 'M46.4 42.4C42 39.6 36.6 40 32.4 47.8C36.4 43 41.4 42.4 46.2 44.2Z'; s += `<path d="${lb}" fill="${f.browColor || H}" ${O(1)}/><path d="${mx(lb)}" fill="${f.browColor || H}" ${O(1)}/>`; }
  // メガネ
  if (f.glasses) {
    const rx = f.glassRound ? 4.2 : 1.6;
    s += `<g fill="#fff" fill-opacity=".1" stroke="${f.glasses}" stroke-width="1.05"><rect x="34.6" y="43" width="12.4" height="8.6" rx="${rx}"/><rect x="53" y="43" width="12.4" height="8.6" rx="${rx}"/></g>` +
      ln('M47 46.4Q50 45.2 53 46.4M34.6 45.6L32 44.4M65.4 45.6L68 44.4', 1.5, f.glasses);
  }
  // ---- 鼻 ----
  if (fem) s += `<ellipse cx="50" cy="56.4" rx="1.8" ry=".7" fill="${SS}"/><ellipse cx="48.9" cy="55.8" rx=".5" ry=".4" fill="${K}"/><ellipse cx="51.1" cy="55.8" rx=".5" ry=".4" fill="${K}"/>`;
  else s += `<ellipse cx="50" cy="56.9" rx="2.6" ry="1" fill="${SS}"/><ellipse cx="48.5" cy="56" rx=".75" ry=".55" fill="${K}"/><ellipse cx="51.5" cy="56" rx=".75" ry=".55" fill="${K}"/>`;
  // ---- 口 ----
  const my = fem ? 61.4 : 62, m = f.mouth || 'flat';
  const lips = f.lips;
  if (m === 'smile') {
    if (lips) s += `<path d="M45 ${my - .6}C47.6 ${my + 1.8} 52.4 ${my + 1.8} 55 ${my - .6}C52.6 ${my + 3.2} 47.4 ${my + 3.2} 45 ${my - .6}Z" fill="${lips}"/>`;
    s += ln(`M44.6 ${my - .8}C47 ${my + 1.8} 53 ${my + 1.8} 55.4 ${my - .8}`, 1.6);
  }
  if (m === 'open') s += `<path d="M44.6 ${my - 1.4}C47.6 ${my - .4} 52.4 ${my - .4} 55.4 ${my - 1.4}C54.6 ${my + 4} 45.4 ${my + 4} 44.6 ${my - 1.4}Z" fill="#5a1f1a" ${O(1.5)}/><path d="M45.6 ${my - .9}C48 ${my - .1} 52 ${my - .1} 54.4 ${my - .9}L54 ${my + .3}C51.6 ${my + .9} 48.4 ${my + .9} 46 ${my + .3}Z" fill="#fff"/><ellipse cx="50" cy="${my + 2.4}" rx="2.6" ry="1" fill="#c0504a"/>`;
  if (m === 'flat') { if (lips) s += `<path d="M46 ${my}C48 ${my + 2.6} 52 ${my + 2.6} 54 ${my}Z" fill="${lips}"/>`; s += ln(`M45.6 ${my}C48 ${my - .5} 52 ${my - .5} 54.4 ${my}`, 1.6); }
  if (m === 'frown') s += ln(`M45.4 ${my + 1}C47.6 ${my - .6} 52.4 ${my - .6} 54.6 ${my + 1}`, 1.6);
  if (m === 'smirk') { if (lips) s += `<path d="M45 ${my + .2}C47.6 ${my + 2.6} 52 ${my + 2.4} 55 ${my - .8}C52 ${my + .6} 48 ${my + .8} 45 ${my + .2}Z" fill="${lips}"/>`; s += ln(`M44.6 ${my + .2}C47.4 ${my + .9} 51 ${my + .8} 55.2 ${my - .8}`, 1.7) + ln(`M55.2 ${my - .8}L56.2 ${my - 1.8}`, 1.4); }
  if (!fem && m !== 'open' && !f.beard) s += ln(`M48.2 ${my + 2.6}H51.8`, 1.5, SS);
  if (f.mustache) s += `<path d="M43 ${my - 2.4}C45.6 ${my - 4.6} 48.4 ${my - 4.2} 50 ${my - 3.2}C51.6 ${my - 4.2} 54.4 ${my - 4.6} 57 ${my - 2.4}C54.4 ${my - 1.4} 52 ${my - 1.4} 50 ${my - 2}C48 ${my - 1.4} 45.6 ${my - 1.4} 43 ${my - 2.4}Z" fill="${H}" ${O(1)}/>`;
  // 仙人の長いひげ
  if (f.beard === 'long') {
    s += `<path d="M${n2(L + 2)} 50C${n2(L + 1)} 62 39 74 45.6 92L50 98L54.4 92C61 74 ${n2(R - 1)} 62 ${n2(R - 2)} 50C${n2(R - 5)} 58 56 ${my + 2.4} 50 ${my + 2.4}C44 ${my + 2.4} ${n2(L + 5)} 58 ${n2(L + 2)} 50Z" fill="${H}" ${O()}/>`;
    s += hatch('M44 68L45.4 80M50 66V86M56 68L54.6 80').replace(new RegExp(mix(S, .74), 'g'), mix(H, .72));
    s += `<path d="M50 ${my - 2.6}C46 ${my - 3.6} 42 ${my - 1} 40.4 ${my + 5}C42.4 ${my + 1.6} 45 ${my - .6} 50 ${my - .4}C55 ${my - .6} 57.6 ${my + 1.6} 59.6 ${my + 5}C58 ${my - 1} 54 ${my - 3.6} 50 ${my - 2.6}Z" fill="${H}" ${O(1)}/>`;
  }

  // ---- 前髪・帽子 ----
  if (back && (f.hair === 'long' || f.hair === 'wave')) {
    // 肩にかかる横の髪
    const side = !soft && f.hair === 'wave'
      ? `M${n2(L - 2)} 40C${n2(L - 6)} 54 ${n2(L - 1)} 62 ${n2(L - 5)} 74C${n2(L - 7)} 82 ${n2(L - 3)} 88 ${n2(L + 1)} 92L${n2(L + 4)} 88C${n2(L + 1)} 82 ${n2(L + 3)} 74 ${n2(L + 2)} 64C${n2(L + 1)} 56 ${n2(L + 3)} 48 ${n2(L + 2)} 42Z`
      : !soft
      ? `M${n2(L - 2)} 40C${n2(L - 4)} 58 ${n2(L - 3)} 76 ${n2(L + 1)} 90L${n2(L + 5.6)} 88C${n2(L + 3)} 74 ${n2(L + 3)} 58 ${n2(L + 2.6)} 44Z`
      : f.hair === 'wave'
      ? `M${n2(L - 2)} 40C${n2(L - 7)} 52 ${n2(L - 3)} 60 ${n2(L - 7)} 72C${n2(L - 9)} 82 ${n2(L - 4)} 88 ${n2(L + 1)} 92L${n2(L + 4)} 88C${n2(L)} 82 ${n2(L + .6)} 74 ${n2(L + .4)} 64C${n2(L + .4)} 56 ${n2(L + 2.6)} 48 ${n2(L + 2.4)} 42Z`
      : `M${n2(L - 2)} 40C${n2(L - 5.4)} 52 ${n2(L - 6.4)} 64 ${n2(L - 4.4)} 76C${n2(L - 3.2)} 84 ${n2(L - 1)} 88 ${n2(L + 2)} 92L${n2(L + 5)} 89C${n2(L + 1.6)} 82 ${n2(L + .6)} 72 ${n2(L + .8)} 60C${n2(L + 1.2)} 52 ${n2(L + 2.6)} 46 ${n2(L + 2.4)} 42Z`;
    s += `<path d="${side}" fill="${H}" ${O(soft ? 1.35 : 1.7)}/><path d="${mx(side)}" fill="${H}" ${O(soft ? 1.35 : 1.7)}/>`;
  }
  if (fp) {
    s += `<path d="${fp}" fill="${H}" ${O(soft ? 1.35 : 1.7)}/>`;
    const SL = {
      slick: 'M41.6 28C43.4 22.4 48.4 18.6 56 17.4M50 29.6C51.8 23.8 56.2 20.4 63 19.8M58.4 27.8C61 25 64.6 24 67.4 25.4M35.6 31.6C37.2 25.4 40.8 21 46.4 18.4',
      short: 'M40 24C43 19 47 17 52 16.6M50 22C53 18.6 57 17.6 61.6 18.4M44 ' + (fr - 1) + 'C44.6 ' + (fr - 5) + ' 46.4 ' + (fr - 8) + ' 49 ' + (fr - 10),
      side: `M${n2(L + 4)} ${fr + 6}C44 ${fr} 52 ${fr - 3} 62 ${fr - 3}M42 20C47 16.6 54 16 61 18M${n2(L + 8)} ${fr + 1}C46 ${fr - 4} 52 ${fr - 6} 58 ${fr - 7}`,
      long: `M50 ${fr - 5}C48 ${fr - 10} 46 18 42 16.6M50 ${fr - 5}C52 ${fr - 10} 54 18 58 16.6M${n2(L + 3)} 40C${n2(L + 3)} 34 ${n2(L + 6)} 28 44 24`,
      bob: `M44 ${fr}L44.6 ${fr - 4.6}M56 ${fr}L55.4 ${fr - 4.6}M50 15.6C46 17 43 20 41 24M50 15.6C54 17 57 20 59 24`,
      pony: `M${n2(L + 5)} ${fr + 2}C46 ${fr - 2} 54 ${fr - 4} 62 ${fr - 3}M42 20C47 16.6 54 16 61 18`,
    };
    SL.wave = SL.long;
    s += ln(SL[f.hair], 1.2, HL);
  }
  if (f.hair === 'bald' || f.hair === 'sennin') {
    const side = `M${n2(L + .4)} 46C${n2(L - .6)} 40 ${L} 35 ${n2(L + 2.6)} 31.6C${n2(L + 2)} 36 ${n2(L + 2.4)} 41 ${n2(L + 3)} 46Z`;
    s += `<path d="${side}" fill="${H}" ${O(1.2)}/><path d="${mx(side)}" fill="${H}" ${O(1.2)}/>`;
  }
  if (f.hat === 'cap') {
    const hc = f.hatColor || '#2f6a50';
    s += `<path d="M${n2(L - 2.4)} 36C${n2(L - 2.4)} 20 40 12.6 50 12.6C60 12.6 ${n2(R + 2.4)} 20 ${n2(R + 2.4)} 36Z" fill="${hc}" ${O()}/>` + ln('M50 12.6V35M41 15.4C38.6 22 38.6 29 39 35.4', 1.1, mix(hc, .6)) +
      `<circle cx="50" cy="12.8" r="1.4" fill="${mix(hc, .8)}" ${O(.9)}/>` +
      `<path d="M${n2(L - 3.6)} 35.4Q50 31 ${n2(R + 13)} 37.4Q${n2(R + 10)} 42 50 39Q${n2(L - .4)} 39.2 ${n2(L - 3.6)} 35.4Z" fill="${mix(hc, .75)}" ${O()}/>`;
  }
  s += `</g></g></svg>`;
  return s;
}
if (typeof module !== 'undefined') module.exports.illustSVG = illustSVG;
