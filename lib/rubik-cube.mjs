// Rubik's cube guide: facelet simulator, algorithm sets and SVG diagrams.
// Shared by the /rubic_cube page and scripts/build-rubik-guide.mjs (the PDF guides).
// Every case diagram is drawn by applying the inverse of its algorithm to a solved cube,
// so a diagram always matches its algorithm.

// ---------- simulator: x = right (R), y = up (U), z = front (F)
const FN = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
export const st = []; // home stickers {p, n, f}
for (const f in FN) {
  const n = FN[f];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const p = [x, y, z];
    if (n.every((v, k) => v === 0 || p[k] === v)) st.push({ p, n, f });
  }
}
const key = (p, n) => p.join(',') + '|' + n.join(',');
const idx = new Map(st.map((s, i) => [key(s.p, s.n), i]));
const rot = (v, ax, q) => {
  const [x, y, z] = v;
  if (ax === 0) return q > 0 ? [x, -z, y] : [x, z, -y];
  if (ax === 1) return q > 0 ? [z, y, -x] : [-z, y, x];
  return q > 0 ? [-y, x, z] : [y, -x, z];
};
const BASE = {
  R: [0, [1], -1], L: [0, [-1], 1], U: [1, [1], -1], D: [1, [-1], 1], F: [2, [1], -1], B: [2, [-1], 1],
  M: [0, [0], 1], E: [1, [0], 1], S: [2, [0], -1],
  r: [0, [0, 1], -1], l: [0, [-1, 0], 1], u: [1, [0, 1], -1], d: [1, [-1, 0], 1], f: [2, [0, 1], -1], b: [2, [-1, 0], 1],
  x: [0, [-1, 0, 1], -1], y: [1, [-1, 0, 1], -1], z: [2, [-1, 0, 1], -1],
};
const MOVES = {};
for (const name in BASE) {
  const [ax, layers, q] = BASE[name];
  const m = st.map((s, i) => (layers.includes(s.p[ax]) ? idx.get(key(rot(s.p, ax, q), rot(s.n, ax, q))) : i));
  const m2 = m.map(b => m[b]);
  MOVES[name] = m;
  MOVES[name + '2'] = m2;
  MOVES[name + "'"] = m2.map(b => m[b]);
}
export const parse = s => s.replace(/[()[\]]/g, ' ').replace(/([RLUDFB])w/g, (a, c) => c.toLowerCase())
  .replace(/2'/g, '2').trim().split(/\s+/).filter(Boolean).map(t => {
    if (!MOVES[t]) throw new Error('bad move ' + t + ' in ' + s);
    return t;
  });
export const inv = s => parse(s).reverse().map(t => (t.endsWith("'") ? t.slice(0, -1) : t.endsWith('2') ? t : t + "'")).join(' ');
export const solved = () => st.map((_, i) => i); // S[slot] = id of the sticker in that slot
export const apply = (S, moves) => {
  for (const t of typeof moves === 'string' ? parse(moves) : moves) {
    const m = MOVES[t], N = new Array(54);
    for (let a = 0; a < 54; a++) N[m[a]] = S[a];
    S = N;
  }
  return S;
};
export const count = s => parse(s).filter(t => !/^[xyz]/.test(t)).length;
// left-right mirror: R<->L, r<->l with direction flipped; M and x keep direction; all others flip
const SW = { R: 'L', L: 'R', r: 'l', l: 'r' };
export const mirror = s => parse(s).map(t => {
  const b = t[0], sfx = t.slice(1);
  if (b === 'M' || b === 'x') return t;
  return (SW[b] || b) + (sfx === '' ? "'" : sfx === "'" ? '' : sfx);
}).join(' ');
export const caseOf = alg => apply(solved(), inv(alg));
export const slotOf = (p, n) => idx.get(key(p, n));

// ---------- algorithm sets
/** @type {[string, number[]][]} */
export const OLL_GROUPS = [
  ['Цэг', [1, 2, 3, 4, 17, 18, 19, 20]],
  ['Загалмай', [21, 22, 23, 24, 25, 26, 27]],
  ['Бүх булан зөв', [28, 57]],
  ['T хэлбэр', [33, 45]],
  ['P хэлбэр', [31, 32, 43, 44]],
  ['W хэлбэр', [36, 38]],
  ['C хэлбэр', [34, 46]],
  ['Загас', [9, 10, 35, 37]],
  ['Морь', [13, 14, 15, 16]],
  ['Дөрвөлжин', [5, 6]],
  ['Жижиг аянга', [7, 8, 11, 12]],
  ['Том аянга', [39, 40]],
  ['L хэлбэр', [47, 48, 49, 50, 53, 54]],
  ['Шугам', [51, 52, 55, 56]],
  ['Эвгүй', [29, 30, 41, 42]],
];
/** @type {Record<number, string>} */
export const OLL = {
  1: "R U2 R2 F R F' U2 R' F R F'", 2: "F R U R' U' F' f R U R' U' f'", 3: "f R U R' U' f' U' F R U R' U' F'",
  4: "f R U R' U' f' U F R U R' U' F'", 5: "r' U2 R U R' U r", 6: "r U2 R' U' R U' r'", 7: "r U R' U R U2 r'",
  8: "l' U' L U' L' U2 l", 9: "R U R' U' R' F R2 U R' U' F'", 10: "R U R' U R' F R F' R U2 R'",
  11: "r U R' U R' F R F' R U2 r'", 12: "M' R' U' R U' R' U2 R U' M", 13: "F U R U' R2 F' R U R U' R'",
  14: "R' F R U R' F' R F U' F'", 15: "r' U' r R' U' R U r' U r", 16: "r U r' R U R' U' r U' r'",
  17: "R U R' U R' F R F' U2 R' F R F'", 18: "r U R' U R U2 r2 U' R U' R' U2 r", 19: "M U R U R' U' M' R' F R F'",
  20: "r U R' U' M2 U R U' R' U' M'", 21: "R U2 R' U' R U R' U' R U' R'", 22: "R U2 R2 U' R2 U' R2 U2 R",
  23: "R2 D' R U2 R' D R U2 R", 24: "r U R' U' r' F R F'", 25: "F' r U R' U' r' F R", 26: "R U2 R' U' R U' R'",
  27: "R U R' U R U2 R'", 28: "r U R' U' r' R U R U' R'", 29: "R U R' U' R U' R' F' U' F R U R'",
  30: "F R' F R2 U' R' U' R U R' F2", 31: "R' U' F U R U' R' F' R", 32: "R U B' U' R' U R B R'",
  33: "R U R' U' R' F R F'", 34: "R U R2 U' R' F R U R U' F'", 35: "R U2 R2 F R F' R U2 R'",
  36: "L' U' L U' L' U L U L F' L' F", 37: "F R' F' R U R U' R'", 38: "R U R' U R U' R' U' R' F R F'",
  39: "L F' L' U' L U F U' L'", 40: "R' F R U R' U' F' U R", 41: "R U R' U R U2 R' F R U R' U' F'",
  42: "R' U' R U' R' U2 R F R U R' U' F'", 43: "R' U' F' U F R", 44: "f R U R' U' f'", 45: "F R U R' U' F'",
  46: "R' U' R' F R F' U R", 47: "R' U' R' F R F' R' F R F' U R", 48: "F R U R' U' R U R' U' F'",
  49: "r U' r2 U r2 U r2 U' r", 50: "r' U r2 U' r2 U' r2 U r'", 51: "F U R U' R' U R U' R' F'",
  52: "R U R' U R U' B U' B' R'", 53: "r' U' R U' R' U R U' R' U2 r", 54: "r U R' U R U' R' U R U2 r'",
  55: "R U2 R2 U' R U' R' U2 F R F'", 56: "r' U' r U' R' U R U' R' U R r' U r", 57: "R U R' U' M' U R U' r'",
};
/** @type {Record<number, string>} */
export const OLL_NAMES = { 21: 'H', 22: 'Pi', 23: 'Гэрэл', 24: 'Хамелеон', 25: 'Зангиа', 26: 'Антисүнэ', 27: 'Сүнэ' };
/** @type {[string, string[]][]} */
export const PLL_GROUPS = [
  ['Зөвхөн ирмэг', ['Ua', 'Ub', 'H', 'Z']],
  ['Зөвхөн булан', ['Aa', 'Ab', 'E']],
  ['Зэргэлдээ булан', ['T', 'F', 'Ja', 'Jb', 'Ra', 'Rb']],
  ['G бүлэг', ['Ga', 'Gb', 'Gc', 'Gd']],
  ['Диагональ булан', ['V', 'Y', 'Na', 'Nb']],
];
/** @type {Record<string, string>} */
export const PLL = {
  Ua: "R U' R U R U R U' R' U' R2", Ub: "R2 U R U R' U' R' U' R' U R'", H: "M2 U M2 U2 M2 U M2",
  Z: "M' U M2 U M2 U M' U2 M2 U'", Aa: "x R' U R' D2 R U' R' D2 R2 x'", Ab: "x R2 D2 R U R' D2 R U' R x'",
  E: "x' R U' R' D R U R' D' R U R' D R U' R' D' x", T: "R U R' U' R' F R2 U' R' U' R U R' F'",
  F: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R", Ja: "R' U L' U2 R U' R' U2 R L U'",
  Jb: "R U R' F' R U R' U' R' F R2 U' R' U'", Ra: "R U' R' U' R U R D R' U' R D' R' U2 R' U'",
  Rb: "R2 F R U R U' R' F' R U2 R' U2 R U", Ga: "R2 U R' U R' U' R U' R2 U' D R' U R D'",
  Gb: "R' U' R U D' R2 U R' U R U' R U' R2 D", Gc: "R2 U' R U' R U R' U R2 U D' R U' R' D",
  Gd: "R U R' U' D R2 U' R U' R' U R' U R2 D'", V: "R' U R' U' R D' R' D R' U D' R2 U' R2 D R2",
  Y: "F R U' R' U' R U R' F' R U R' U' R' F R F'", Na: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
  Nb: "R' U R U' R' F' U' F R U R' F R' F' R U' R",
};
/** @type {Record<string, string>} */
export const F2L_GROUPS = {
  A: 'Хоёулаа дээр, булангийн цагаан хажуу тийш', B: 'Хоёулаа дээр, булангийн цагаан дээш',
  C: 'Булан дээр, ирмэг үүрэнд', D: 'Булан үүрэнд, ирмэг дээр', E: 'Хоёулаа үүрэнд',
};
/** @type {[string, string][]} */
export const F2L = [["A","R U R'"],["A","U R U' R'"],["A","F' U' F"],["A","U' F' U F"],["A","U' R U R' U2 R U' R'"],["A","U' R U2 R' U2 R U' R'"],["A","U' R U R' U R U R'"],["A","U' R U' R' U R U R'"],["A","R U' R' U2 F' U' F"],["A","U' R U' R' U F' U' F"],["A","U' R U2 R' U F' U' F"],["A","R' U2 R2 U R2 U R"],["A","F' U F U2 R U R'"],["A","U F' U' F U2 F' U F"],["A","U F' U2 F U2 F' U F"],["A","U F' U F U' F' U' F"],["B","R U2 R' U' R U R'"],["B","U R U2 R' U R U' R'"],["B","U2 R U R' U R U' R'"],["B","F' U2 F U F' U' F"],["B","R U R' F' U' F"],["B","R2 U2 R' U' R U' R2"],["B","U' F' U2 F U' F' U F"],["B","F U R U' R' F' R U' R'"],["C","U' R U' R' U2 R U' R'"],["C","U R U R' U2 R U R'"],["C","F' U F R U2 R'"],["C","U F' U' F U' R U R'"],["C","R2 U R2 U R2 U2 R2"],["C","R U R' F R' F' R"],["D","R U' R' U R U' R'"],["D","R U R' U' R U R'"],["D","R U2 R' F' U2 F"],["D","R U' R' F' U' F"],["D","U' R' F R F' R U R'"],["D","U R U' R' F R' F' R"],["E","R2 U2 F R2 F' U2 R' U R'"],["E","R U' R' U' R U R' U2 R U' R'"],["E","R U' R' U R U2 R' U R U' R'"],["E","R F U R U' R' F' U' R'"],["E","R U F R U R' U' F' R'"]];
export const TWO_OLL = [2, 44, 45, 21, 22, 23, 24, 25, 26, 27];
export const TWO_PLL = ['T', 'Y', 'Ua', 'Ub', 'H', 'Z'];

// ---------- drawing
export const COL = { U: '#ffd500', D: '#ffffff', F: '#00a24c', B: '#1c56d6', R: '#ff6a00', L: '#d1213c' };
const BODY = '#1b1d22', OFF = '#cfd3da', DIM = '#454a54', GRAY = '#8f959e';
const f1 = v => (Math.round(v * 10) / 10).toString();
// sticker id -> true when its piece should be drawn in color (default: all)
const keep = (opt, id) => !opt.show || opt.show(st[id]);

// Top view of the U layer with side strips. mode: 'oll' (yellow or not), 'pll' (colors + arrows), 'full' (colors).
// opt.ring adds the side centers outside the strips.
export function topSvg(S, mode = 'full', opt = {}) {
  const O = opt.ring ? 30 : 18, P = 28, Z = 25, W = opt.ring ? 144 : 120;
  const e0 = O - 13, e1 = O + 3 * P + 4, c0 = O - 27, c1 = O + 3 * P + 18; // strip and ring offsets
  let h = `<rect x="${opt.ring ? 13 : 1}" y="${opt.ring ? 13 : 1}" width="${opt.ring ? 118 : 118}" height="118" rx="12" fill="${BODY}"/>`;
  const ctr = {};
  st.forEach((s, i) => {
    if (s.p[1] !== 1) return;
    const id = S[i], f = st[id].f, n = s.n, x = s.p[0] + 1, z = s.p[2] + 1;
    let r;
    if (n[1] === 1) { r = [O + x * P, O + z * P, Z, Z]; ctr[i] = [O + x * P + Z / 2, O + z * P + Z / 2]; }
    else if (n[2] === 1) r = [O + x * P, e1, Z, 9];
    else if (n[2] === -1) r = [O + x * P, e0, Z, 9];
    else if (n[0] === -1) r = [e0, O + z * P, 9, Z];
    else r = [e1, O + z * P, 9, Z];
    let fill = mode === 'oll' ? (f === 'U' ? COL.U : n[1] === 1 ? OFF : DIM) : COL[f];
    if (!keep(opt, id)) fill = n[1] === 1 ? OFF : DIM;
    h += `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" rx="3" fill="${fill}"/>`;
  });
  if (opt.ring) for (const f of ['F', 'B', 'L', 'R']) {
    const c = COL[st[S[idx.get(key(FN[f], FN[f]))]].f], m = O + P + 1; // the side center actually there
    const r = f === 'F' ? [m, c1, 23, 9] : f === 'B' ? [m, c0, 23, 9] : f === 'L' ? [c0, m, 9, 23] : [c1, m, 9, 23];
    h += `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" rx="4.5" fill="${c}" stroke="${BODY}" stroke-width="1.5"/>`;
  }
  if (mode === 'pll' || opt.arrows) {
    const done = new Set();
    for (const i in ctr) {
      // the piece now in slot p belongs at slot q (compared by piece, so twisted corners still work)
      const p = +i, home = s => idx.get(key(st[s].p, [0, 1, 0])), q = home(S[p]);
      if (q === p || q === undefined || done.has(p + ',' + q) || !keep(opt, S[p])) continue;
      done.add(p + ',' + q); done.add(q + ',' + p);
      h += arrow(ctr[p], ctr[q], home(S[q]) === p);
    }
  }
  for (const m of opt.marks || []) h += `<circle cx="${O + (m[0] + 1) * P + Z / 2}" cy="${O + (m[1] + 1) * P + Z / 2}" r="6" fill="none" stroke="${BODY}" stroke-width="2.6"/>`;
  return `<svg viewBox="0 0 ${W} ${W}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${h}</svg>`;
}
function arrow(a, b, both) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, k = 6;
  const s = [a[0] + ux * k, a[1] + uy * k], e = [b[0] - ux * k, b[1] - uy * k];
  const head = (t, d) => { const bx = t[0] - d[0] * 7, by = t[1] - d[1] * 7; return `<path d="M${f1(t[0])} ${f1(t[1])}L${f1(bx - d[1] * 4)} ${f1(by + d[0] * 4)}L${f1(bx + d[1] * 4)} ${f1(by - d[0] * 4)}Z" fill="#15171c"/>`; };
  const s2 = both ? [s[0] + ux * 6, s[1] + uy * 6] : s, e2 = [e[0] - ux * 6, e[1] - uy * 6];
  return `<line x1="${f1(s2[0])}" y1="${f1(s2[1])}" x2="${f1(e2[0])}" y2="${f1(e2[1])}" stroke="#15171c" stroke-width="2.4" stroke-linecap="round"/>` + head(e, [ux, uy]) + (both ? head(s, [-ux, -uy]) : '');
}

// Isometric view. opt.left looks from the front-left (U, F, L visible); default front-right (U, F, R).
// opt.mask grays the U-layer pieces (F2L), opt.show(sticker) chooses colored pieces, opt.arrow draws a move arrow.
// opt.yellow colors only the yellow stickers (OLL: the other colors do not matter).
const C30 = Math.cos(Math.PI / 6);
export function isoBody(S, opt = {}) {
  const s = opt.s || 20, lf = !!opt.left;
  const pr = v => (lf ? [(v[0] + v[2]) * C30 * s, ((v[2] - v[0]) / 2 - v[1]) * s] : [(v[0] - v[2]) * C30 * s, ((v[0] + v[2]) / 2 - v[1]) * s]);
  const pts = a => a.map(pr).map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
  const H = 1.5, sx = lf ? -H : H, body = `fill="${BODY}" stroke="${BODY}" stroke-width="${f1(s * 0.12)}" stroke-linejoin="round"`;
  let h = `<polygon points="${pts([[-H, H, -H], [H, H, -H], [H, H, H], [-H, H, H]])}" ${body}/>`
    + `<polygon points="${pts([[-H, H, H], [H, H, H], [H, -H, H], [-H, -H, H]])}" ${body}/>`
    + `<polygon points="${pts([[sx, H, H], [sx, H, -H], [sx, -H, -H], [sx, -H, H]])}" ${body}/>`;
  st.forEach((t, i) => {
    const n = t.n;
    if (!(n[1] === 1 || n[2] === 1 || n[0] === (lf ? -1 : 1))) return;
    const c = t.p.map((v, k) => v + n[k] * 0.5), ax = [0, 1, 2].filter(k => n[k] === 0), d = 0.44;
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const v = c.slice(); v[ax[0]] += a * d; v[ax[1]] += b * d; return v; });
    const id = S[i];
    const gray = (opt.mask && st[id].p[1] === 1) || (opt.yellow && st[id].f !== 'U') || !keep(opt, id);
    const fill = gray ? GRAY : COL[st[id].f];
    h += `<polygon points="${pts(q)}" fill="${fill}" stroke="${fill}" stroke-width="${f1(s * 0.05)}" stroke-linejoin="round"/>`;
    const shade = n[1] === 1 || gray ? 0 : (n[0] !== 0) === !lf ? 0.2 : 0.08;
    if (shade) h += `<polygon points="${pts(q)}" fill="#000" opacity="${shade}"/>`;
  });
  if (opt.arrow) h += moveArrow(opt.arrow, pr, s, lf);
  return h;
}
export const isoSvg = (S, opt = {}) => {
  const s = opt.s || 20;
  return `<svg viewBox="${[-2.75 * s, -3.15 * s, 5.5 * s, 6.3 * s].map(f1).join(' ')}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${isoBody(S, opt)}</svg>`;
};

// A move arrow drawn on the visible faces (front-right view). 3D paths per face move.
const ARROWS = {
  R: [[1, -1.25, 1.52], [1, 1.3, 1.52]], L: [[-1, 1.3, 1.52], [-1, -1.25, 1.52]],
  U: [[1.52, 1, -1.25], [1.52, 1, 1.0], [1.0, 1, 1.52], [-1.3, 1, 1.52]],
  D: [[-1.3, -1, 1.52], [1.0, -1, 1.52], [1.52, -1, 1.0], [1.52, -1, -1.25]],
  F: [[-1.3, 1.52, 1], [1.0, 1.52, 1], [1.52, 1.0, 1], [1.52, -1.3, 1]],
  B: [[1.52, -1.3, -1], [1.52, 1.0, -1], [1.0, 1.52, -1], [-1.3, 1.52, -1]],
};
// wide moves, slices and whole-cube turns: the same arrow on every layer that moves [face, layer depths]
const MULTI = {
  r: ['R', [1, 0]], l: ['L', [-1, 0]], u: ['U', [1, 0]], d: ['D', [-1, 0]], f: ['F', [1, 0]], b: ['B', [-1, 0]],
  M: ['L', [0]], E: ['D', [0]], S: ['F', [0]], x: ['R', [1, 0, -1]], y: ['U', [1, 0, -1]], z: ['F', [1, 0, -1]],
};
const AXIS = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
function moveArrow(m, pr, s, lf = false) {
  const multi = MULTI[m[0]];
  if (!multi) return ARROWS[m[0]] ? layerArrow(m, ARROWS[m[0]], pr, s, lf) : '';
  const [face, depths] = multi;
  return depths.map((d, i) => layerArrow(face + (i ? m.slice(1).replace('2', '') : m.slice(1)),
    ARROWS[face].map(p => p.map((v, k) => (k === AXIS[face] ? d : v))), pr, s, lf)).join('');
}
function layerArrow(m, path, pr, s, lf) {
  // front-left view: U D F B arrows run over the left side instead of the hidden right side
  if (lf && 'UDFB'.includes(m[0])) path = path.map(([x, y, z]) => [-x, y, z]).reverse();
  if (m.includes("'")) path = path.slice().reverse();
  const P = path.map(pr), w = s * 0.2;
  const [a, b] = [P[P.length - 2], P[P.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const hl = s * 0.55, base = [b[0] - ux * hl, b[1] - uy * hl];
  const line = P.slice(0, -1).concat([base]).map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
  const head = `${f1(b[0])},${f1(b[1])} ${f1(base[0] - uy * hl * 0.6)},${f1(base[1] + ux * hl * 0.6)} ${f1(base[0] + uy * hl * 0.6)},${f1(base[1] - ux * hl * 0.6)}`;
  // the ×2 label sits past the arrow head, kept inside isoSvg's viewBox (U2 and D2 heads end at its left edge)
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const tx = clamp(b[0] + ux * s * 0.35 + uy * s * 0.5, -2.25 * s, 2.25 * s), ty = clamp(b[1] + uy * s * 0.35 - ux * s * 0.5 + s * 0.2, -2.5 * s, 3.05 * s);
  const two = m.includes('2') ? `<text x="${f1(tx)}" y="${f1(ty)}" font-size="${f1(s * 0.75)}" font-weight="800" fill="#15171c" stroke="#fff" stroke-width="${f1(s * 0.12)}" paint-order="stroke" text-anchor="middle" font-family="sans-serif">×2</text>` : '';
  return `<polyline points="${line}" fill="none" stroke="#fff" stroke-width="${f1(w + s * 0.16)}" stroke-linejoin="round" stroke-linecap="round"/>`
    + `<polygon points="${head}" fill="#fff" stroke="#fff" stroke-width="${f1(s * 0.16)}" stroke-linejoin="round"/>`
    + `<polyline points="${line}" fill="none" stroke="#15171c" stroke-width="${f1(w)}" stroke-linejoin="round" stroke-linecap="round"/>`
    + `<polygon points="${head}" fill="#15171c"/>` + two;
}

// ---------- case lists used by the page and the PDFs
export function ollItems() {
  const out = [];
  for (const [g, nums] of OLL_GROUPS) for (const n of nums) out.push({ id: 'oll-' + n, set: 'oll', grp: g, short: String(n), name: OLL_NAMES[n] || '', alg: OLL[n], two: TWO_OLL.includes(n) });
  return out;
}
export function pllItems() {
  const out = [];
  for (const [g, names] of PLL_GROUPS) for (const n of names) out.push({ id: 'pll-' + n, set: 'pll', grp: g, short: n, name: '', alg: PLL[n], two: TWO_PLL.includes(n) });
  return out;
}
export function f2lItems(left = false) {
  return F2L.map(([g, alg], i) => ({ id: (left ? 'f2lm-' : 'f2l-') + (i + 1), set: left ? 'f2lm' : 'f2l', g, grp: F2L_GROUPS[g], short: String(i + 1), name: '', alg: left ? mirror(alg) : alg }));
}
// diagram for a case item
export function caseSvg(it, s = 20) {
  const C = caseOf(it.alg);
  return it.set === 'f2l' || it.set === 'f2lm' ? isoSvg(C, { s, mask: true, left: it.set === 'f2lm' }) : topSvg(C, it.set);
}
