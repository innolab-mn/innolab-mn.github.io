// Lessons for /rubic_cube: the 7-step beginner method and the CFOP intermediate level.
// Same content as the PDF guides (scripts/build-rubik-guide.mjs), as data for the page.
import * as C from './rubik-cube.mjs';

/** @typedef {{ p: number[], n: number[], f: string }} Sticker */
/** @typedef {(s: Sticker) => boolean} Show */
/** @typedef {{ left?: boolean, show?: Show, mask?: boolean, yellow?: boolean }} View */
/** @typedef {{ start: number[], alg: string, times?: number, view?: View }} Play */
/** @typedef {{ title: string, note?: string, top?: string, play?: Play }} LessonCase */
/** @typedef {{ n: number, title: string, goal: string, result: string, how: string[], cases: LessonCase[], tips: string[] }} LessonStep */
/** @typedef {{ id: string, set: string, grp: string, short: string, name: string, alg: string, two?: boolean, svg?: string, play?: Play }} LessonItem */

const S0 = C.solved();
const st = C.st;
const zeros = (/** @type {Sticker} */ s) => s.p.filter(v => v === 0).length;
export const isCenter = (/** @type {Sticker} */ s) => zeros(s) === 2;
export const isEdge = (/** @type {Sticker} */ s) => zeros(s) === 1;
export const isCorner = (/** @type {Sticker} */ s) => zeros(s) === 0;
const white = (/** @type {Sticker} */ s) => s.p[1] === -1; // home in the D (white) layer

const top = (/** @type {number[]} */ S, /** @type {string} */ mode, opt = {}) => C.topSvg(S, mode, opt);
const iso = (/** @type {number[]} */ S, opt = {}) => C.isoSvg(S, { s: 20, ...opt });
// the white side seen from below, with the side centers around it
const fromBelow = (/** @type {number[]} */ S, /** @type {Show} */ show) => top(C.apply(S, 'x2'), 'full', { show, ring: true });
const rep = (/** @type {string} */ alg, /** @type {number} */ k) => Array(k).fill(alg).join(' ');

/** Moves in plain words, as seen from the front with yellow up. */
export const MOVE_WORDS = {
  R: 'баруун талыг дээш', "R'": 'баруун талыг доош', R2: 'баруун талыг 2 удаа',
  L: 'зүүн талыг доош', "L'": 'зүүн талыг дээш', L2: 'зүүн талыг 2 удаа',
  U: 'дээд давхаргыг зүүн тийш', "U'": 'дээд давхаргыг баруун тийш', U2: 'дээд давхаргыг 2 удаа',
  D: 'доод давхаргыг баруун тийш', "D'": 'доод давхаргыг зүүн тийш', D2: 'доод давхаргыг 2 удаа',
  F: 'урд талыг цагийн зүүний дагуу', "F'": 'урд талыг цагийн зүүний эсрэг', F2: 'урд талыг 2 удаа',
  B: 'ар талыг (урдаас харахад) цагийн зүүний эсрэг', "B'": 'ар талыг (урдаас харахад) цагийн зүүний дагуу', B2: 'ар талыг 2 удаа',
  // small letters: 2 layers together; M E S: the middle layer; x y z: the whole cube
  r: 'баруун 2 давхаргыг хамт дээш', "r'": 'баруун 2 давхаргыг хамт доош', r2: 'баруун 2 давхаргыг хамт 2 удаа',
  l: 'зүүн 2 давхаргыг хамт доош', "l'": 'зүүн 2 давхаргыг хамт дээш', l2: 'зүүн 2 давхаргыг хамт 2 удаа',
  u: 'дээд 2 давхаргыг хамт зүүн тийш', "u'": 'дээд 2 давхаргыг хамт баруун тийш', u2: 'дээд 2 давхаргыг хамт 2 удаа',
  d: 'доод 2 давхаргыг хамт баруун тийш', "d'": 'доод 2 давхаргыг хамт зүүн тийш', d2: 'доод 2 давхаргыг хамт 2 удаа',
  f: 'урд 2 давхаргыг хамт цагийн зүүний дагуу', "f'": 'урд 2 давхаргыг хамт цагийн зүүний эсрэг', f2: 'урд 2 давхаргыг хамт 2 удаа',
  b: 'ар 2 давхаргыг хамт (урдаас харахад) цагийн зүүний эсрэг', "b'": 'ар 2 давхаргыг хамт (урдаас харахад) цагийн зүүний дагуу', b2: 'ар 2 давхаргыг хамт 2 удаа',
  M: 'дунд босоо давхаргыг доош', "M'": 'дунд босоо давхаргыг дээш', M2: 'дунд босоо давхаргыг 2 удаа',
  E: 'дунд хэвтээ давхаргыг баруун тийш', "E'": 'дунд хэвтээ давхаргыг зүүн тийш', E2: 'дунд хэвтээ давхаргыг 2 удаа',
  S: 'урд, арын дунд давхаргыг цагийн зүүний дагуу', "S'": 'урд, арын дунд давхаргыг цагийн зүүний эсрэг', S2: 'урд, арын дунд давхаргыг 2 удаа',
  x: 'шоог бүтнээр нь дээш', "x'": 'шоог бүтнээр нь доош', x2: 'шоог бүтнээр нь дээш 2 удаа',
  y: 'шоог бүтнээр нь зүүн тийш', "y'": 'шоог бүтнээр нь баруун тийш', y2: 'шоог бүтнээр нь зүүн тийш 2 удаа',
  z: 'шоог бүтнээр нь цагийн зүүний дагуу', "z'": 'шоог бүтнээр нь цагийн зүүний эсрэг', z2: 'шоог бүтнээр нь 2 удаа',
};

/** "Before you start": pieces, colors, notation and the 7 results. */
export function beginnerIntro() {
  const pieces = [
    ['Төв — 6', 'Хөдөлдөггүй. Нүүрний өнгийг заана.', isCenter],
    ['Ирмэг — 12', '2 өнгөтэй.', isEdge],
    ['Булан — 8', '3 өнгөтэй.', isCorner],
  ].map(([t, d, f]) => ({ title: /** @type {string} */ (t), text: /** @type {string} */ (d), svg: iso(S0, { show: /** @type {Show} */ (f) }) }));
  const pairs = [['#ffffff', 'Цагаан', '#ffd500', 'Шар'], ['#00a24c', 'Ногоон', '#1c56d6', 'Цэнхэр'], ['#d1213c', 'Улаан', '#ff6a00', 'Улбар шар']];
  const name = { R: 'Баруун', L: 'Зүүн', U: 'Дээд', D: 'Доод', F: 'Урд', B: 'Ар' };
  const moves = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', "B'"].map(m => ({
    move: m, title: name[/** @type {keyof typeof name} */ (m[0])] + (m.includes("'") ? ' · эсрэг' : ''),
    words: MOVE_WORDS[/** @type {keyof typeof MOVE_WORDS} */ (m)], svg: iso(S0, { arrow: m }),
  }));
  return { pieces, pairs, moves };
}

/** The 7 steps of the layer-by-layer method, the fewest algorithms a beginner needs (5). */
export function beginnerSteps() {
  const wEdge = (/** @type {Sticker} */ s) => isCenter(s) || (white(s) && isEdge(s));
  const firstLayer = (/** @type {Sticker} */ s) => isCenter(s) || white(s);
  const twoLayers = (/** @type {Sticker} */ s) => s.p[1] < 1 || isCenter(s);
  const edgesOnly = (/** @type {Sticker} */ s) => !isCorner(s);
  const topLayer = (/** @type {Sticker} */ s) => s.p[1] === 1;

  // step 1: the daisy, then each white edge goes down
  const daisy = C.apply(S0, 'F2 R2 B2 L2');
  // a white edge brought up next to the yellow center, white up (the white-orange edge at UR)
  const petal = C.apply(S0, 'R2');
  const oneEdge = (/** @type {Sticker} */ s) => isCenter(s) || (white(s) && isEdge(s) && s.p[0] === 1);
  // step 2: one corner above its slot, white facing right / up / front
  const corner = st.findIndex(s => s.p[0] === 1 && s.p[1] === -1 && s.p[2] === 1);
  const cornerShow = (/** @type {Sticker} */ s) => wEdge(s) || s.p.join() === st[corner].p.join();
  const sexy = "R U R' U'";
  const cornerCase = (/** @type {number} */ k) => C.apply(S0, rep("U R U' R'", k));
  // step 3
  const right = "U R U' R' U' F' U F", left = "U' L' U L U F U' F'";
  // step 4..7
  const A = "F R U R' U' F'", eAlg = "R U R' U R U2 R' U", cAlg = "U R U' L' U R' U' L", tAlg = "R' D' R D";
  const dot = C.caseOf(C.OLL[2]), ell = C.apply(C.caseOf("f R U R' U' f'"), 'U2'), line = C.caseOf(A);
  const tw = (/** @type {number} */ k) => C.apply(S0, rep("D' R' D R", k));
  const cornersCase = C.caseOf('y ' + C.PLL.Ab + " y'"); // the same corner cycle as cAlg, yellow up

  /** @type {LessonStep[]} */
  const steps = [
    {
      n: 1, title: 'Цагаан загалмай',
      goal: 'Доод талд <b>цагаан загалмай</b>: 4 цагаан ирмэг, ирмэг бүрийн хажуу өнгө хажуугийн төвтэйгээ таарсан.',
      result: fromBelow(S0, wEdge),
      how: [
        '<b>Цэцэг хий.</b> Шар төвийг дээш харуул. Цагаан 4 ирмэгийг шар төвийн эргэн тойронд <b>цагааныг нь дээш</b> харуулж цуглуул. Ирмэг доод давхаргад байвал тэр талыг эргүүлж дээш гарга.',
        '<b>Тааруул.</b> Дээд давхаргыг (U) эргүүлж, нэг цагаан ирмэгийн хажуу өнгийг доорх төвтэй нь тааруул.',
        '<b>Буулга.</b> Тэр талыг 2 удаа эргүүл (урд тал бол <code>F2</code>). Ирмэг доош бууна. Бусад 3 ирмэгт давт.',
      ],
      cases: [
        { title: 'Цэцэг — дээрээс харсан', note: 'Шар төвийн эргэн тойронд цагаан 4 ирмэг, цагаан нь дээшээ.', top: top(daisy, 'full', { show: wEdge }) },
        { title: 'Ирмэг дунд давхаргад', note: 'Тэр талыг 1 удаа эргүүлэхэд цагаан нь дээш харж гарна.', play: { start: C.apply(petal, "R'"), alg: 'R', view: { show: oneEdge } } },
        { title: 'Ирмэг доод давхаргад, цагаан нь доошоо', note: 'Тэр талыг 2 удаа эргүүлнэ.', play: { start: S0, alg: 'R2', view: { show: oneEdge } } },
        { title: 'Ирмэг дээр, цагаан нь хажуу тийш', note: 'Урд талыг эргүүлж дунд давхаргад оруулаад, дараа нь дээш гарга.', play: { start: C.apply(petal, "R' F'"), alg: 'F R', view: { show: oneEdge } } },
        { title: 'Тааруулаад 2 удаа эргүүлэх', note: 'Эхлээд U-г тааруулна, дараа нь тал бүрийг 2 удаа.', play: { start: C.apply(S0, 'L2 B2 R2 F2 U'), alg: "U' F2 R2 B2 L2", view: { show: wEdge } } },
      ],
      tips: [
        'Цэцэг хийж байхдаа дээр гаргасан цагаан ирмэгээ буцааж унагахгүйн тулд эхлээд U-г эргүүлж хоосон зай гарга.',
        'Саарал хэсгүүд энэ алхамд хамаагүй — тэдгээрийг хар ч хэрэггүй.',
      ],
    },
    {
      n: 2, title: 'Цагаан булан',
      goal: 'Доод давхарга бүтэн: цагаан тал бүхэлдээ цагаан, хажуу бүр нь нэг өнгийн зурвастай.',
      result: fromBelow(S0, firstLayer),
      how: [
        'Цагаан өнгөтэй буланг <b>дээд давхаргаас</b> ол.',
        '<b>U-г эргүүлж</b> түүнийг байх ёстой байрных нь яг дээр авчир: булангийн 2 хажуу өнгө доорх 2 төвтэй таарна.',
        'Шоог бүхэлд нь эргүүлж (шар дээшээ хэвээр) тэр буланг <b>баруун урд дээд</b> талд барь.',
        '<code>R U R\' U\'</code>-г булан зөв суутал давт: цагаан нь <b>баруун тийш</b> харсан бол 1, <b>дээш</b> бол 3, <b>урагш</b> бол 5 удаа.',
      ],
      cases: [
        { title: 'Цагаан баруун тийш × 1', play: { start: cornerCase(1), alg: sexy, times: 1, view: { show: cornerShow } } },
        { title: 'Цагаан дээш × 3', play: { start: cornerCase(3), alg: sexy, times: 3, view: { show: cornerShow } } },
        { title: 'Цагаан урагш × 5', play: { start: cornerCase(5), alg: sexy, times: 5, view: { show: cornerShow } } },
      ],
      tips: [
        'Булан доод давхаргад буруу суусан бол түүнийг баруун урд доод талд барьж <code>R U R\' U\'</code>-г нэг удаа хий — дээш гарна.',
        'Энэ ганц алгоритмыг сайн сур: 7-р алхамд бараг адилхан нь дахин хэрэг болно.',
      ],
    },
    {
      n: 3, title: 'Дунд давхаргын ирмэг',
      goal: 'Доод 2 давхарга бүтэн. Дээд давхарга л үлдэнэ.',
      result: iso(S0, { show: twoLayers }),
      how: [
        'Дээд давхаргаас <b>шаргүй</b> ирмэг ол (2 өнгөний аль нь ч шар биш).',
        'U-г эргүүлж ирмэгийн урд өнгийг урд төвтэй тааруул — урд талд босоо «Т» үүснэ.',
        'Ирмэгийн дээд өнгө <b>баруун</b> төвтэй адил бол баруун тийш, <b>зүүн</b> төвтэй адил бол зүүн тийш оруулах алгоритмыг хий.',
      ],
      cases: [
        { title: 'Баруун тийш оруулах', play: { start: C.caseOf(right), alg: right, view: { show: twoLayers } } },
        { title: 'Зүүн тийш оруулах', note: 'Зүүн талаас харсан зураг.', play: { start: C.caseOf(left), alg: left, view: { show: twoLayers, left: true } } },
      ],
      tips: [
        'Ирмэг дунд давхаргад буруу (эргэсэн) суусан бол тэр байрлалд дурын дээд ирмэгийг оруулах алгоритмыг хий. Ирмэг дээш гарна, дараа нь зөв оруул.',
        'Хоёр алгоритм нь толин тусгал: эхний хагас нь «R U R\' U\'»-тэй төстэй, хоёр дахь нь F талаар.',
      ],
    },
    {
      n: 4, title: 'Шар загалмай',
      goal: 'Дээд талд <b>шар загалмай</b>. Булангууд одоохондоо хамаагүй.',
      result: top(C.caseOf(C.OLL[27]), 'oll', { show: edgesOnly }),
      how: [
        'Зөвхөн дээд талын <b>шар ирмэгүүдийг</b> хар (булангуудыг тоохгүй).',
        'Нэг л алгоритм: <code>' + A + '</code>.',
        '<b>Цэг</b> → хий → L хэлбэр. <b>L</b> — ар, зүүн талд нь барьж хий → шугам. <b>Шугам</b> — хэвтээ барьж хий → загалмай.',
      ],
      cases: [
        { title: 'Цэг', note: 'Төв ганцаараа шар.', top: top(dot, 'oll', { show: edgesOnly }), play: { start: dot, alg: A, view: { show: topLayer } } },
        { title: 'L — ар, зүүн талд', top: top(ell, 'oll', { show: edgesOnly }), play: { start: ell, alg: A, view: { show: topLayer } } },
        { title: 'Шугам — хэвтээ', top: top(line, 'oll', { show: edgesOnly }), play: { start: line, alg: A, view: { show: topLayer } } },
      ],
      tips: ['Алгоритм хийсний дараа U-г эргүүлж дараагийн хэлбэрийг зурагтай адил барь.'],
    },
    {
      n: 5, title: 'Шар ирмэгийг байранд нь',
      goal: 'Шар ирмэг бүрийн хажуу өнгө хажуугийн төвтэйгээ таарна.',
      result: top(C.caseOf(C.OLL[27] + ' ' + C.PLL.Aa), 'full', { show: edgesOnly, ring: true }),
      how: [
        'U-г эргүүлж, хажуу өнгө нь төвтэйгээ таарсан ирмэг аль болох олон болго.',
        '<b>Зэргэлдээ 2</b> ирмэг таарвал тэднийг <b>ар ба баруун</b> талд барьж алгоритмыг хий.',
        '<b>Эсрэг 2</b> ирмэг таарвал (урд, ар) нэг удаа хийгээд дахин зэргэлдээ байдлаар барь.',
      ],
      cases: [
        { title: 'Ар, баруун зөв', top: top(C.caseOf(eAlg), 'full', { show: edgesOnly, ring: true }), play: { start: C.caseOf(eAlg), alg: eAlg, view: { show: topLayer } } },
        { title: 'Урд, ар зөв — нэг удаа хий', top: top(C.caseOf(C.PLL.T), 'full', { show: edgesOnly, ring: true }), play: { start: C.caseOf(C.PLL.T), alg: eAlg, view: { show: topLayer } } },
      ],
      tips: ['4 ирмэг бүгд таарсан бол энэ алхмыг алгас.'],
    },
    {
      n: 6, title: 'Дээд 4 булангийн байрлал',
      goal: 'Булан бүр зөв байрандаа (эргэсэн ч хамаагүй): булангийн 3 өнгө хүрээлсэн 3 төвтэйгээ ижил.',
      result: top(C.caseOf(C.OLL[27]), 'full', { ring: true }),
      how: [
        'Өнгөөрөө байрандаа байгаа буланг ол (шар нь хаашаа ч харж болно).',
        'Тэр буланг <b>баруун урд дээд</b> талд барьж алгоритмыг хий. Бүгд байрандаа ортол 1–2 удаа давт.',
        'Ийм булан нэг ч байхгүй бол дурын байрлалаас нэг удаа хийгээд дахин хай.',
      ],
      cases: [
        { title: '○ зөв булан, бусад 3 нь эргэлдэнэ', top: top(cornersCase, 'pll', { ring: true, marks: [[1, 1]] }), play: { start: cornersCase, alg: cAlg, view: { show: topLayer } } },
      ],
      tips: ['Энэ алхамд булангууд эргэсэн харагдаж болно — дараагийн алхам тэднийг засна.'],
    },
    {
      n: 7, title: 'Сүүлийн алхам: булангийн эргэлт',
      goal: 'Шоо бүрэн эвлэрнэ!',
      result: iso(S0),
      how: [
        'Шоогоо урдаас нь барьсан хэвээр, шар нь дээш хараагүй буланг <b>баруун урд дээд</b> талд авчир.',
        '<code>R\' D\' R D</code>-г тэр булангийн шар дээш хартал давт: шар нь <b>баруун тийш</b> бол 2, <b>урагш</b> бол 4 удаа.',
        'Дараа нь <b>зөвхөн U</b>-г эргүүлж дараагийн буруу буланг баруун урд дээд талд авчир. Шоог бүхэлд нь бүү эргүүл.',
        'Бүх булан засагдсаны дараа U-г тааруулахад шоо эвлэрнэ.',
      ],
      cases: [
        { title: 'Шар баруун тийш × 2', play: { start: tw(2), alg: tAlg, times: 2, view: { show: topLayer } } },
        { title: 'Шар урагш × 4', play: { start: tw(4), alg: tAlg, times: 4, view: { show: topLayer } } },
      ],
      tips: [
        'Доод давхарга түр эвдэрнэ — санаа зоволтгүй. Бүх булан засагдахад буцаж эвлэрнэ.',
        'Нэг булангийн дунд зогсож болохгүй: шар дээш хартал үргэлжлүүл.',
      ],
    },
  ];
  return steps;
}

/** The beginner method as small template cards, for practice with the timer. */
export function beginnerTemplates() {
  /** @type {LessonItem[]} */
  const out = [];
  for (const s of beginnerSteps()) s.cases.forEach((c, k) => {
    const grp = s.n + '. ' + s.title;
    if (s.n === 1) {
      // the daisy picture with the move that takes each edge down
      if (k === 0) out.push({ id: 'b-1-0', set: 'b', grp, short: '1', name: 'Цэцэг', alg: 'U … F2', svg: c.top });
      return;
    }
    if (!c.play) return;
    const times = c.play.times && c.play.times > 1 ? ' × ' + c.play.times : '';
    out.push({ id: `b-${s.n}-${k}`, set: 'b', grp, short: String(s.n), name: c.title.replace(/ × \d+$/, ''), alg: c.play.alg + times,
      svg: c.top || iso(c.play.start, c.play.view), play: c.play });
  });
  return out;
}

/** Intermediate level: CFOP overview, F2L basics and the 4-look last layer (16 algorithms). */
export function intermediate() {
  const crossShow = (/** @type {Sticker} */ s) => isCenter(s) || (white(s) && isEdge(s));
  const stages = [
    ['C · Cross', 'Цагаан загалмайг шууд доод талд, цэцэггүйгээр. 8 хүртэл нүүдэл.', fromBelow(S0, crossShow)],
    ['F · F2L', 'Цагаан булан + дунд ирмэгийг хос болгоод 4 үүрэнд нэг дор оруулна.', iso(S0, { mask: true })],
    ['O · OLL', 'Дээд талыг бүхэлд нь шар болгоно.', top(C.caseOf(C.OLL[27]), 'oll')],
    ['P · PLL', 'Дээд давхаргын хэсгүүдийг байранд нь оруулна.', top(C.caseOf(C.PLL.Ua), 'pll')],
  ].map(([title, text, svg]) => ({ title, text, svg }));
  const notation = [
    ['r', 'Баруун 2 давхарга хамт (l, u, d, f, b мөн адил)'], ['M', 'Дунд босоо давхарга, L-ийн чиглэлд'],
    ['E', 'Дунд хэвтээ давхарга, D-ийн чиглэлд'], ['S', 'Урд, арын дунд давхарга, F-ийн чиглэлд'],
    ['x', 'Бүтэн шоог R-ийн чиглэлд'], ['y', 'Бүтэн шоог U-ийн чиглэлд'], ['z', 'Бүтэн шоог F-ийн чиглэлд'],
  ];
  const f2l = C.f2lItems();
  /** @type {Play} */
  const walk = { start: C.caseOf("R U2 R' U' R U R'"), alg: "R U2 R' U' R U R'", view: { mask: true } };
  const edgeOnly = (/** @type {Sticker} */ s) => !isCorner(s);
  /** @type {LessonItem[]} */
  const ollEdges = [['dot', 'Цэг', C.OLL[2]], ['l', 'L', "f R U R' U' f'"], ['line', 'Шугам', "F R U R' U' F'"]]
    .map(([k, short, alg]) => ({ id: 'll-e-' + k, set: 'oll', grp: 'OLL ирмэг', short, name: '', alg, svg: top(C.caseOf(alg), 'oll', { show: edgeOnly }), play: { start: C.caseOf(alg), alg, view: { yellow: true, show: edgeOnly } } }));
  const oll = C.ollItems(), pll = C.pllItems();
  const ollCorners = [27, 26, 21, 22, 23, 24, 25].map(n => /** @type {LessonItem} */ (oll.find(it => it.short === String(n))));
  const pllCorners = ['T', 'Y'].map(n => /** @type {LessonItem} */ ({ .../** @type {LessonItem} */ (pll.find(it => it.short === n)), svg: top(C.caseOf(C.PLL[n]), 'pll', { show: s => !isEdge(s) }), play: { start: C.caseOf(C.PLL[n]), alg: C.PLL[n], view: { show: s => s.p[1] < 1 || !isEdge(s) } } }));
  const pllEdges = ['Ua', 'Ub', 'H', 'Z'].map(n => /** @type {LessonItem} */ (pll.find(it => it.short === n)));
  // all 16 in one list for practice, grouped by look
  const fourLook = [
    ...ollEdges, ...ollCorners.map(it => ({ ...it, grp: 'OLL булан' })),
    ...pllCorners.map(it => ({ ...it, grp: 'PLL булан' })), ...pllEdges.map(it => ({ ...it, grp: 'PLL ирмэг' })),
  ];
  return { stages, notation, basics: f2l.slice(0, 4), f2l, walk, ollEdges, ollCorners, pllCorners, pllEdges, fourLook };
}

// ---------- where to start: how the cube is held before an algorithm

/** The case shown move by move, starting from the hold of its picture. @param {LessonItem} it @returns {Play | undefined} */
export function playOf(it) {
  if (it.play) return it.play;
  if (it.set === 'b') return undefined;
  const view = it.set === 'oll' ? { yellow: true } : it.set === 'pll' ? {} : { mask: true, left: it.set === 'f2lm' };
  return { start: C.caseOf(it.alg), alg: it.alg, view };
}

/**
 * An OLL case in words, read off the cube itself: the yellow stickers on each side, and the other holds that also work.
 * @param {LessonItem} it
 */
export function ollHold(it) {
  const S = C.caseOf(it.alg), edges = it.id.startsWith('ll-e');
  const yellowAt = (/** @type {number[]} */ p, /** @type {number[]} */ n) => (!edges || p.includes(0)) && C.st[S[C.slotOf(p, n)]].f === 'U';
  const FB = ['зүүн булан', 'голд', 'баруун булан'], LR = ['ар булан', 'голд', 'урд булан'];
  /** @type {[string, string[], (k: number) => number[], number[]][]} */
  const all = [
    ['Урд талд', FB, k => [k, 1, 1], [0, 0, 1]], ['Баруун талд', LR, k => [1, 1, k], [1, 0, 0]],
    ['Ар талд', FB, k => [k, 1, -1], [0, 0, -1]], ['Зүүн талд', LR, k => [-1, 1, k], [-1, 0, 0]],
  ];
  const sides = all.map(([side, names, at, n]) => {
    const on = [-1, 0, 1].filter(k => yellowAt(at(k), n));
    return { side, yellow: on.length === 3 ? 'гурвуулаа' : on.length ? on.map(k => names[k + 1]).join(', ') : '—' };
  });
  const topYellow = (/** @type {number[]} */ X) => C.st.every((s, i) => s.n[1] !== 1 || C.st[X[i]].f === 'U' || (edges && isCorner(s)));
  const also = ['U', 'U2', "U'"].filter(u => topYellow(C.apply(C.apply(S, u), it.alg)));
  return { sides, also: also.length === 3 ? 'Аль ч талаас нь барьсан болно.' : also.includes('U2') ? 'Эсрэг талаас нь (180°) барьсан ч болно.' : '' };
}

/** Moves of an algorithm that are not a plain face turn, with their words. @param {string} alg */
export const specialMoves = alg => [...new Set(C.parse(alg).filter(m => !/^[RLUDFB]/.test(m)))]
  .map(m => ({ move: m, words: MOVE_WORDS[/** @type {keyof typeof MOVE_WORDS} */ (m)] }));

/** How to hold the cube for OLL, shared by the page and the PDFs. */
export function ollGuide() {
  const sune = C.caseOf(C.OLL[27]), pic = (/** @type {number[]} */ S) => top(S, 'oll');
  const one = C.ollItems().filter(it => !ollHold(it).also).length;
  return {
    steps: [
      '<b>Эхлэхээс өмнө:</b> доод 2 давхарга бүтэн эвлэрсэн, <b>шар төв дээшээ</b> байна.',
      '<b>Зургийн доод тал = таны өөдөөс харсан УРД тал.</b> Зургийн баруун тал нь баруун гар талд.',
      '<b>U-г эргүүлж</b> (эсвэл шоог бүтнээр нь эргүүлж) зурагтай яг адил болго. Дээд 9 нүд, гадуурх <b>хажуугийн шар зураас</b> хоёулаа таарах ёстой.',
      'Урд төв <b>ямар ч өнгөтэй</b> байж болно. OLL-д зөвхөн шарыг харна.',
      'Одоо алгоритмыг эхнээс нь хий. Дуустал шоогоо гартаа бүтнээр нь эргүүлж болохгүй (алгоритмд x, y, z байвал л эргүүлнэ).',
    ],
    example: [
      { ok: true, svg: pic(sune), text: 'Зөв: зурагтай яг адил' },
      ...['U', 'U2', "U'"].map(u => ({ ok: false, svg: pic(C.apply(sune, u)), text: 'Буруу: ' + (u === 'U2' ? '180°' : '90°') + ' эргэсэн' })),
    ],
    exampleText: 'Дөрвүүлээ <b>ижил</b> OLL 27, зөвхөн өөр талаас нь барьсан. <code>' + C.OLL[27] + '</code> зөвхөн эхнийхээс нь шар болгоно.',
    fixes: [
      '<b>Буруу талаас эхэлсэн.</b> OLL-ийн 57 алгоритмын ' + one + ' нь ганцхан байрлалаас ажиллана. Хажуугийн шар зураасыг дахин шалга.',
      '<b>Жижиг үсгийг том гэж уншсан.</b> <code>r</code>, <code>f</code>, <code>l</code> нь <b>2 давхаргыг хамт</b> эргүүлнэ, <code>R</code>, <code>F</code>, <code>L</code> нь зөвхөн нэгийг. <code>M</code> бол дунд давхарга.',
      '<b>Дунд нь шоо гартаа эргэсэн</b> эсвэл нэг нүүдэл алгассан.',
      '<b>Өөр хэлбэр гарсан бол</b> ижил алгоритмыг давтах хэрэггүй. Доод 2 давхарга бүтэн байвал шинэ хэлбэрээ зургаас олоод тэндээс нь эхэл. Эвдэрсэн бол эхлээд түүнийг зас.',
      '<b>Дээд талын 4 ирмэгийн 1 эсвэл 3 нь шар бол</b> шоо буруу угсрагдсан. Ямар ч алгоритмаар болохгүй, нэг ирмэгийг гаргаж эргүүлж хийнэ.',
    ],
  };
}
