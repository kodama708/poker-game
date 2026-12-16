// 常連 16 人の顔の絵（大人っぽいイラスト風、オリジナル）。roster.js の look を渡して描く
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
