// Builds the printable Rubik's cube guides (beginner, intermediate, advanced) as A4 PDFs.
//   npm run build:rubik-guide            -> public/downloads/rubik/*.pdf and lib/rubik-guide.json
//   npm run build:rubik-guide -- --html  -> also keeps the HTML next to the PDFs' temp folder and prints its path
// Raise VERSION for every published change. Older versions of the PDFs are removed.
// Needs Microsoft Edge or Google Chrome (set BROWSER to its path if it is not found).
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as C from '../lib/rubik-cube.mjs';

const VERSION = '1.0';
const DATE = '2026-12';
const PHONE = '86001161';
const SITE = 'innolab.mn';
const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'public', 'downloads', 'rubik');
const tmp = path.join(tmpdir(), 'innolab-rubik-guide');
const keepHtml = process.argv.includes('--html');

const S0 = C.solved();
const st = C.st;
const zeros = s => s.p.filter(v => v === 0).length;
const isCenter = s => zeros(s) === 2, isEdge = s => zeros(s) === 1, isCorner = s => zeros(s) === 0;
const white = s => s.p[1] === -1; // home in the D (white) layer
const logo = readFileSync(path.join(root, 'public', 'assets', 'innolab_logo.svg'), 'utf8').replace(/<\?xml[^>]*>/, '').replace(/<!--[\s\S]*?-->/g, '');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- shared pieces
const LEVELS = {
  beginner: { title: 'Анхан шат', file: 'innolab-rubik-beginner', sub: 'Давхарга давхаргаар эвлүүлэх 7 алхам', for: 'Шоог анх удаа эвлүүлж байгаа хүнд' },
  intermediate: { title: 'Дунд шат', file: 'innolab-rubik-intermediate', sub: 'CFOP арга: F2L 41 тохиолдол, 4 харцын сүүлийн давхарга', for: '1–2 минутад эвлүүлдэг болсон хүнд' },
  advanced: { title: 'Ахисан шат', file: 'innolab-rubik-advanced', sub: 'Бүтэн OLL 57, PLL 21, F2L баруун ба зүүн үүр 82', for: '1 минутаас хурдан эвлүүлэхийг зорьж буй хүнд' },
};
const F2L_SHORT = { A: 'Дээр · цагаан хажуу', B: 'Дээр · цагаан дээш', C: 'Булан дээр · ирмэг үүрэнд', D: 'Булан үүрэнд · ирмэг дээр', E: 'Хоёулаа үүрэнд' };

const header = lv => `<header class="ph"><div><b>InnoLab</b> · Рубик шооны гарын авлага · <span class="lv">${lv.title}</span></div><div class="ct">${SITE} · Утас ${PHONE}</div></header>`;
const footer = (lv, name, n, total) => `<footer class="pf"><span>Хувилбар ${VERSION} · ${DATE}</span><span>${name}</span><span>${SITE} · ${PHONE} · ${n} / ${total}</span></footer>`;

function caseCard(it, svg, extra = '') {
  const grp = it.g ? F2L_SHORT[it.g] : it.grp;
  return `<div class="cc${it.two ? ' two' : ''}${it.v ? ' v' : ''}"><div class="pic${it.set && it.set.startsWith('f2l') ? ' iso' : ''}">${svg}</div><div class="tx"><div class="hd"><b>${esc(it.short)}</b>${it.name ? `<span class="nm">${esc(it.name)}</span>` : ''}<i class="bx"></i></div><div class="gn">${esc(grp)}</div><div class="alg">${esc(it.alg)}</div>${extra}</div></div>`;
}
// tail: note shown in the empty cells after the last case
const caseGrid = (items, cols, rows, svgFn, tail = '') => {
  const free = cols * rows - items.length;
  const note = tail && free > 0 ? `<div class="tail" style="grid-column:span ${free}">${tail}</div>` : '';
  return `<div class="cg" style="--c:${cols};--r:${rows}">${items.map(it => caseCard(it, svgFn(it))).join('')}${note}</div>`;
};
const sectionHead = (title, sub) => `<div class="sh"><h2>${title}</h2><p>${sub}</p></div>`;
const legend = `<p class="lg"><span class="two-key">12</span> шар дэвсгэртэй дугаар — 2 харцын (дунд шатны) алгоритм · <i class="bx"></i> цээжилсэн бол тэмдэглээрэй · хаалтанд нүүдлийн тоо</p>`;
const TAIL_TOP = '<p><b>Яаж харах:</b> дээд талыг дээрээс нь харсан. Гадуурх зураас — дээд давхаргын хажуугийн өнгө.</p><p><b>Тэмдэглэгээ:</b> r — 2 давхарга хамт, M — дунд давхарга (L-ийн чиглэлд), x y z — бүтэн шоо, \' — эсрэг, 2 — 180°.</p>';
const TAIL_F2L = '<p><b>Яаж харах:</b> шоог урдаас нь харсан. Үүр — урд ба хажуу нүүрний доод буланд. Саарал — дээд давхаргын хамаагүй хэсэг.</p><p><b>Зөвлөгөө:</b> эхлээд хосоо дээд давхаргад үүсгэ, дараа нь оруул. Цагаан нь доош харсан бол хамгийн эвгүй.</p>';
const top = (S, mode, opt) => C.topSvg(S, mode, opt);
const iso = (S, opt) => C.isoSvg(S, { s: 20, ...opt });
const fig = (svg, cap, alg = '', cls = '') => `<figure class="fg ${cls}">${svg}<figcaption>${cap}${alg ? `<code>${esc(alg)}</code>` : ''}</figcaption></figure>`;
const step = (n, title, body, figs) => `<section class="step"><div class="stt"><span class="sn">${n}</span><h3>${title}</h3></div><div class="sb"><div class="sx">${body}</div><div class="sf">${figs}</div></div></section>`;
// the cube seen from below (white on top) with the side centers around it
const fromBelow = (S, show) => top(C.apply(S, 'x2'), 'full', { show, ring: true });

// ---------- cover
function cover(lv, contents) {
  const s = 52, Sx = C.apply(S0, C.inv(C.OLL[37] + ' ' + C.PLL.Ga));
  const cube = `<svg viewBox="${[-2.9 * s, -3.25 * s, 5.8 * s, 6.5 * s].join(' ')}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${C.isoBody(lv.key === 'beginner' ? C.apply(S0, "R U R' U'") : Sx, { s })}</svg>`;
  return `<section class="page cover">
  <div class="cv-top"><div class="cv-logo">${logo}</div><div><p class="cv-org">InnoLab</p><p class="cv-org2">Innovation Laboratory</p></div></div>
  <div class="cv-mid"><div class="cv-cube">${cube}</div>
    <div class="cv-title"><p class="cv-kicker">Гарын авлага</p><h1>Рубик шооны<br>гарын авлага</h1><p class="cv-level">${lv.title}</p><p class="cv-sub">${lv.sub}</p><p class="cv-for">${lv.for}</p></div></div>
  <div class="cv-toc"><h2>Энэ гарын авлагад</h2><ol>${contents.map(([t, p]) => `<li><span>${t}</span><i></i><b>${p}</b></li>`).join('')}</ol></div>
  <div class="cv-bottom"><div><p class="cv-site">${SITE}</p><p class="cv-phone">Утас: ${PHONE}</p></div><div class="cv-ver"><p>Хувилбар ${VERSION}</p><p>${DATE}</p></div></div>
</section>`;
}

// ---------- beginner
function notation() {
  const moves = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', "B'"];
  const name = { R: 'Баруун', L: 'Зүүн', U: 'Дээд', D: 'Доод', F: 'Урд', B: 'Ар' };
  return `<div class="nt">${moves.map(m => fig(iso(S0, { arrow: m, s: 20 }), `<b>${m}</b> ${name[m[0]]}${m.includes("'") ? ' · эсрэг' : ''}`)).join('')}</div>`;
}
function beginnerPages() {
  const pieceSets = [
    ['Төв — 6 ширхэг', 'Хөдөлдөггүй. Нүүрний өнгийг заана.', isCenter],
    ['Ирмэг — 12 ширхэг', '2 өнгөтэй.', isEdge],
    ['Булан — 8 ширхэг', '3 өнгөтэй.', isCorner],
  ];
  const pieces = pieceSets.map(([t, d, f]) => fig(iso(S0, { show: f }), `<b>${t}</b> ${d}`)).join('');
  const pairs = [['#ffffff', 'Цагаан', '#ffd500', 'Шар'], ['#00a24c', 'Ногоон', '#1c56d6', 'Цэнхэр'], ['#d1213c', 'Улаан', '#ff6a00', 'Улбар шар']]
    .map(([a, an, b, bn]) => `<li><i style="background:${a}"></i>${an} ↔ <i style="background:${b}"></i>${bn}</li>`).join('');
  // progress strip: what is solved after each step
  const A = "F R U R' U' F'";
  const crossDone = s => isCenter(s) || (white(s) && isEdge(s));
  const firstLayer = s => isCenter(s) || white(s);
  const prog = [
    ['Цагаан загалмай', fromBelow(S0, crossDone)],
    ['Цагаан булан', fromBelow(S0, firstLayer)],
    ['Дунд давхарга', iso(S0, { show: s => s.p[1] < 1 || isCenter(s) })],
    ['Шар загалмай', top(C.caseOf(C.OLL[27]), 'oll', { show: s => !isCorner(s) })],
    ['Шар ирмэг', top(C.caseOf(C.OLL[27] + ' ' + C.PLL.Aa), 'full', { show: s => !isCorner(s), ring: true })],
    ['Шар булангийн байрлал', top(C.caseOf(C.OLL[27]), 'full', { ring: true })],
    ['Эвлэрсэн!', iso(S0)],
  ].map(([t, svg], i) => fig(svg, `<b>${i + 1}.</b> ${t}`)).join('');

  const p2 = `<div class="intro2">
    <div class="box"><h3>Шооны хэсгүүд</h3><div class="row3">${pieces}</div>
      <p>Төвүүд хэзээ ч байраа солихгүй тул <b>нүүр бүрийн өнгийг төв нь заана</b>. Ирмэг, булангуудыг өөрийн төвүүдтэй нь тааруулж эвлүүлнэ.</p></div>
    <div class="box"><h3>Эсрэг талын өнгө</h3><ul class="pairs">${pairs}</ul>
      <h3>Шоог барих</h3><p>Энэ гарын авлагад <b>шар төв дээшээ, цагаан төв доошоо</b> харсан байдлаар барина. Өөрийн тань руу харсан тал нь <b>урд тал</b>.</p>
      <p class="tip">Алгоритм хийж байхдаа шоог гартаа бүтнээр нь эргүүлж болохгүй — зөвхөн давхаргуудыг эргүүлнэ.</p></div>
  </div>
  <div class="box grow"><h3>Тэмдэглэгээ: үсэг бүр нэг давхаргыг 90° эргүүлнэ</h3>${notation()}
    <p class="ntx">Үсэг дангаараа — тэр талыг <b>өөдөөс нь харахад цагийн зүүний дагуу</b>. <b>'</b> (зураас) — цагийн зүүний эсрэг. <b>2</b> — 180° буюу хоёр удаа (жишээ: <b>R2</b>). Алгоритмыг зүүнээс баруун тийш уншиж, нэг нэгээр нь хийнэ.</p></div>
  <div class="box"><h3>7 алхам: алхам бүрийн дараа шоо ийм болно</h3><div class="prog">${prog}</div>
    <p class="ntx">Саарал хэсэг — тухайн алхамд хамаагүй. 1, 2-р зураг шоог доороос нь харсан байдал: цагаан тал, түүнийг тойрсон хажуугийн төвүүд.</p></div>
  <div class="box"><h3>Хэрхэн суралцах вэ</h3><ul class="tips cols2">
    <li>Алхам бүрийг тусад нь, зураг дээрхтэй адил байдал үүсгэж дасгал хий.</li>
    <li>Алгоритмыг эхлээд удаан, үсэг бүрийг чангаар хэлж хий. Дараа нь гар өөрөө санана.</li>
    <li>Нэг алхам дуусахад шоог доод талаас нь шалгаж, өмнөх алхам эвдрээгүй эсэхийг хар.</li>
    <li>Төөрвөл эхний алхмаас дахин эхэл — энэ нь хамгийн хурдан засах арга.</li>
    <li>Өдөр бүр 10–15 минут дасгал хийхэд 1–2 долоо хоногт бүтэн эвлүүлдэг болно.</li>
    <li>Гацвал InnoLab-ийн клубт ирж, багш нараас асуугаарай.</li></ul></div>`;

  // step 1: cross with the daisy
  const daisy = C.apply(S0, 'F2 R2 B2 L2');
  const wEdge = s => isCenter(s) || (white(s) && isEdge(s));
  const s1 = step(1, 'Цагаан загалмай',
    `<ol><li><b>Цэцэг:</b> шар төвийг дээш харуулж, цагаан 4 ирмэгийг шар төвийн эргэн тойронд цагаанаар нь дээш харуулан цуглуул. Ирмэг доод давхаргад байвал тэр талыг эргүүлж дээш гарга.</li>
    <li><b>Тааруулах:</b> дээд давхаргыг (U) эргүүлж, нэг цагаан ирмэгийн хажуугийн өнгийг доорх төвтэй нь тааруул.</li>
    <li><b>Буулгах:</b> тэр талыг 2 удаа (жишээ нь F2) эргүүлж ирмэгийг доош буулга. 4 ирмэгт давт.</li></ol>`,
    fig(top(daisy, 'full', { show: wEdge }), '<b>Цэцэг</b> — дээрээс') +
    fig(iso(daisy, { show: wEdge, arrow: 'F2' }), '<b>Тааруулаад F2</b>') +
    fig(fromBelow(S0, wEdge), '<b>Үр дүн</b> — доороос'));

  // step 2: white corners with R U R' U'
  const corner = st.findIndex(s => s.p[0] === 1 && s.p[1] === -1 && s.p[2] === 1);
  const cornerShow = s => isCenter(s) || (white(s) && isEdge(s)) || (s.p.join() === st[corner].p.join());
  const sexyInv = k => C.apply(S0, Array(k).fill("U R U' R'").join(' '));
  const s2 = step(2, 'Цагаан булан',
    `<p>Цагаан өнгөтэй буланг дээд давхаргад олж, <b>U-г эргүүлж</b> түүнийг байх ёстой байрных нь яг дээр (баруун урд дээд) авчир: булангийн хоёр хажуу өнгө доорх хоёр төвтэй таарна.</p>
    <p>Дараа нь <code>R U R' U'</code>-г булан зөв суутал давт: цагаан нь баруун тийш харсан бол 1, дээш бол 3, урагш бол 5 удаа.</p>
    <p class="tip">Булан доод давхаргад буруу суусан бол <code>R U R' U'</code>-г нэг удаа хийж дээш гарга.</p>`,
    fig(iso(sexyInv(1), { show: cornerShow }), '<b>Цагаан баруун тийш</b> × 1', "R U R' U'") +
    fig(iso(sexyInv(3), { show: cornerShow }), '<b>Цагаан дээш</b> × 3', "R U R' U'") +
    fig(iso(sexyInv(5), { show: cornerShow }), '<b>Цагаан урагш</b> × 5', "R U R' U'"));

  // step 3: middle layer edges
  const lower = s => s.p[1] < 1;
  const right = "U R U' R' U' F' U F", left = "U' L' U L U F U' F'";
  const s3 = step(3, 'Дунд давхаргын ирмэг',
    `<p>Шаргүй ирмэгийг дээд давхаргаас олоод U-г эргүүлж, урд өнгийг нь урд төвтэй тааруул (босоо «T» үүснэ). Ирмэгийн дээд өнгө <b>баруун</b> төвтэй адил бол баруун тийш, <b>зүүн</b> төвтэй адил бол зүүн тийш оруул.</p>
    <p class="tip">Ирмэг дунд давхаргад буруу суусан бол дурын ирмэгийг тэнд оруулах алгоритмыг хийж гаргаад, дахин оруул.</p>`,
    fig(iso(C.caseOf(right), { show: lower }), '<b>Баруун тийш</b>', right) +
    fig(iso(C.caseOf(left), { show: lower, left: true }), '<b>Зүүн тийш</b> (зүүн талаас харсан)', left));

  // step 4: yellow cross
  const edgesOnly = s => !isCorner(s);
  const s4 = step(4, 'Шар загалмай',
    `<p>Зөвхөн дээд талын шар ирмэгүүдийг харна (булангууд хамаагүй). Алгоритм: <code>${A}</code></p>
    <p><b>Цэг</b> → алгоритм → L хэлбэр. <b>L хэлбэр</b> — ар, зүүн талд нь барьж хий → шугам. <b>Шугам</b> — хэвтээ барьж хий → загалмай.</p>`,
    fig(top(C.caseOf(C.OLL[2]), 'oll', { show: edgesOnly }), '<b>Цэг</b>', A) +
    fig(top(C.apply(C.caseOf("f R U R' U' f'"), 'U2'), 'oll', { show: edgesOnly }), '<b>L — ар, зүүнд</b>', A) +
    fig(top(C.caseOf(A), 'oll', { show: edgesOnly }), '<b>Шугам — хэвтээ</b>', A) +
    fig(top(C.caseOf(C.OLL[27]), 'oll', { show: edgesOnly }), '<b>Шар загалмай</b> бэлэн'));

  // step 5: yellow edges
  const eAlg = "R U R' U R U2 R' U";
  const e5 = C.caseOf(eAlg);
  const s5 = step(5, 'Шар ирмэгийг байранд нь',
    `<p>U-г эргүүлж, хажуугийн өнгө нь төвтэйгээ таарсан ирмэг олон болго. <b>Зэргэлдээ 2</b> ирмэг таарвал тэднийг <b>ар ба баруун</b> талд барьж алгоритмыг хий.</p>
    <p><b>Эсрэг 2</b> ирмэг таарвал нэг удаа хийгээд, дахин зэргэлдээ байдлаар барь.</p>`,
    fig(top(e5, 'full', { show: edgesOnly, ring: true }), '<b>Ар, баруун зөв</b>', eAlg) +
    fig(top(C.caseOf(C.PLL.T), 'full', { show: edgesOnly, ring: true }), '<b>Урд, ар зөв</b> — нэг удаа хий', eAlg));

  // step 6: position the corners
  const cAlg = "U R U' L' U R' U' L";
  const s6 = step(6, 'Шар булангийн байрлал',
    `<p>Өнгөөрөө байрандаа байгаа (эргэсэн ч хамаагүй) буланг олж <b>баруун урд дээд</b> байрлалд барь, алгоритмыг 1–2 удаа хий. Ийм булан байхгүй бол дурын байрлалаас нэг удаа хийгээд дахин хай.</p>`,
    // same corner cycle as cAlg, drawn with yellow up so the arrows read clearly
    fig(top(C.caseOf("y " + C.PLL.Ab + " y'"), 'pll', { ring: true, marks: [[1, 1]] }), '<b>○ зөв булан</b>, бусад 3 нь сумаар', cAlg) +
    fig(top(C.caseOf(C.OLL[27]), 'full', { ring: true }), '<b>Бүгд байрандаа</b> (эргэсэн ч болно)'));

  // step 7: orient the corners
  const tw = k => C.apply(S0, Array(k).fill("D' R' D R").join(' '));
  const topLayer = s => s.p[1] === 1;
  const s7 = step(7, 'Шар булангийн эргэлт',
    `<p>Шоог урд талаас нь барьсан хэвээр, шар нь дээш хараагүй буланг <b>баруун урд дээд</b> байрлалд авчир. <code>R' D' R D</code>-г шар дээш хартал (2 эсвэл 4 удаа) давт. Дараа нь <b>зөвхөн U</b>-г эргүүлж дараагийн буланг авчир.</p>
    <p class="tip">Доод давхарга түр эвдэрнэ — санаа зоволтгүй, бүх булан засагдахад буцаж эвлэрнэ. Шоог бүтнээр нь бүү эргүүл.</p>`,
    fig(iso(tw(2), { show: topLayer }), '<b>Шар баруун тийш</b> × 2', "R' D' R D") +
    fig(iso(tw(4), { show: topLayer }), '<b>Шар урагш</b> × 4', "R' D' R D") +
    fig(iso(S0), '<b>Төгсгөл:</b> U-г тааруул'));

  return [
    ['Эхлэхийн өмнө', `${p2}`],
    ['1–3-р алхам: эхний 2 давхарга', `<div class="steps">${s1}${s2}${s3}</div>`],
    ['4–7-р алхам: сүүлийн давхарга', `<div class="steps">${s4}<div class="pair">${s5}${s6}</div>${s7}<div class="next"><b>Дараагийн шат:</b> 2 минутаас доош эвлүүлдэг болсон бол «Дунд шат» гарын авлагаар CFOP аргыг үзээрэй.</div></div>`],
  ];
}

// ---------- intermediate
function intermediatePages() {
  const f2l = C.f2lItems();
  const crossShow = s => isCenter(s) || (white(s) && isEdge(s));
  const stages = [
    ['C · Cross', 'Цагаан загалмайг шууд доод талд хий. 8 хүртэл нүүдэл.', fromBelow(S0, crossShow)],
    ['F · F2L', 'Булан + ирмэгийг хос болгоод 4 үүрэнд оруул.', iso(S0, { mask: true })],
    ['O · OLL', 'Дээд талыг бүхэлд нь шар болго.', top(C.caseOf(C.OLL[27]), 'oll')],
    ['P · PLL', 'Дээд давхаргын хэсгүүдийг байранд нь.', top(C.caseOf(C.PLL.Ua), 'pll')],
  ].map(([t, d, svg]) => fig(svg, `<b>${t}</b> ${d}`)).join('');
  const nota = [
    ['r', 'Баруун 2 давхарга хамт (l, u, d, f, b мөн адил)'], ['M', 'Дунд босоо давхарга, L-ийн чиглэлд'],
    ['E', 'Дунд хэвтээ давхарга, D-ийн чиглэлд'], ['S', 'Урд, арын дунд давхарга, F-ийн чиглэлд'],
    ['x', 'Бүтэн шоог R-ийн чиглэлд эргүүлэх'], ['y', 'Бүтэн шоог U-ийн чиглэлд'], ['z', 'Бүтэн шоог F-ийн чиглэлд'],
    ["R'", "' — эсрэг чиглэл, 2 — 180°"],
  ].map(([m, d]) => `<div><dt>${m}</dt><dd>${d}</dd></div>`).join('');
  const walkSteps = [["", 'Эхлэл'], ["R U2 R'", 'Буланг эргүүлж, ирмэгээс салгана'], ["U'", 'Хосыг үүрийн дээр авчирна'], ["R U R'", 'Үүрэнд оруулна']];
  let Sw = C.caseOf("R U2 R' U' R U R'");
  const walk = walkSteps.map(([m, t], i) => { if (m) Sw = C.apply(Sw, m); return (i ? '<span class="arr">→</span>' : '') + fig(iso(Sw, { mask: true }), `<b>${i ? m : 'Тохиолдол'}</b> ${t}`); }).join('');
  const basics = [0, 1, 2, 3].map(i => fig(iso(C.caseOf(f2l[i].alg), { mask: true, s: 20 }), `<b>F2L ${i + 1}</b>`, f2l[i].alg)).join('');
  const p2 = `<div class="box"><h3>CFOP: 4 үе шат</h3><div class="row4">${stages}</div></div>
  <div class="intro2">
    <div class="box"><h3>Нэмэлт тэмдэглэгээ</h3><dl class="nl">${nota}</dl></div>
    <div class="box"><h3>Загалмай (Cross)</h3><ul class="tips"><li>15 секундын ажиглалтаар загалмайгаа бүтэн төлөвлө.</li><li>Цэцэг хийхгүй, шууд доод талд нь угсар — нүүдэл хоёр дахин цөөрнө.</li><li>Ирмэгүүдийн дарааллыг хажуугийн төвүүдээр шалга.</li></ul>
    <h3>Хурд нэмэх</h3><ul class="tips"><li>Алгоритмыг хурууны нүүдлээр (finger trick) хий, бүтэн гараар биш.</li><li>Нэг хосыг оруулж байхдаа дараагийн хосыг хайж эхэл (look-ahead).</li><li>Удаан боловч зогсолтгүй эвлүүлэх нь хурдан, тасалдалтай эвлүүлэхээс дээр.</li></ul></div>
  </div>
  <div class="box"><h3>F2L-ийн үндэс: хос үүсгээд оруулах</h3><div class="row4">${basics}</div>
    <p class="ntx">Бүх F2L тохиолдол эдгээр 4 энгийн оруулалт руу хөтөлдөг: эхлээд булан, ирмэгийг дээд давхаргад хос болгож, дараа нь үүрэнд оруулна. Дараагийн хуудсанд баруун урд үүрийн 41 тохиолдол бий. Саарал — дээд давхаргын хамаагүй хэсэг.</p></div>
  <div class="box grow"><h3>Жишээ: F2L 17-г алхам алхмаар (<code>R U2 R' U' R U R'</code>)</h3><div class="walk">${walk}</div></div>
  <div class="box"><h3>Сурах төлөвлөгөө</h3><ol class="plan">
    <li><b>1-р долоо хоног</b> Загалмайг доод талд, 8 хүртэл нүүдлээр.</li>
    <li><b>2–3-р долоо хоног</b> F2L: эхлээд 1–4, дараа нь бүлэг бүрээс өдөрт 3–4 тохиолдол.</li>
    <li><b>4-р долоо хоног</b> 2 харцын OLL (10 алгоритм).</li>
    <li><b>5-р долоо хоног</b> 2 харцын PLL (6 алгоритм). Зорилго: 1 минутаас доош.</li></ol></div>`;

  const p3 = sectionHead('F2L — баруун урд үүр, 41 тохиолдол', 'Булан (цагаан) ба ирмэгийг баруун урд үүрэнд оруулна. Зүүн үүрт толин тусгалыг нь хэрэглэнэ — «Ахисан шат»-д бий.') +
    `<p class="lg">Бүлэг: A ${F2L_SHORT.A} · B ${F2L_SHORT.B} · C ${F2L_SHORT.C} · D ${F2L_SHORT.D} · E ${F2L_SHORT.E} · <i class="bx"></i> цээжилсэн</p>` +
    caseGrid(f2l, 4, 11, it => C.caseSvg(it), TAIL_F2L);

  // 4-look last layer
  const ollE = [
    { short: 'Цэг', alg: C.OLL[2], S: C.caseOf(C.OLL[2]) },
    { short: 'L', alg: "f R U R' U' f'", S: C.caseOf("f R U R' U' f'") },
    { short: 'Шугам', alg: "F R U R' U' F'", S: C.caseOf("F R U R' U' F'") },
  ].map(x => caseCard({ ...x, grp: 'Ирмэг', name: '', v: true }, top(x.S, 'oll', { show: s => !isCorner(s) }))).join('');
  const ollC = [27, 26, 21, 22, 23, 24, 25].map(n => caseCard({ short: String(n), name: C.OLL_NAMES[n], grp: 'Булан', alg: C.OLL[n], v: true }, top(C.caseOf(C.OLL[n]), 'oll'))).join('');
  const pllC = [['T', 'Гэрэл зүүн талд'], ['Y', 'Гэрэлгүй (диагональ)']].map(([n, g]) => caseCard({ short: n, grp: g, alg: C.PLL[n], v: true }, top(C.caseOf(C.PLL[n]), 'pll', { show: s => !isEdge(s) }))).join('');
  const pllE = ['Ua', 'Ub', 'H', 'Z'].map(n => caseCard({ short: n, grp: 'Ирмэг', alg: C.PLL[n], v: true }, top(C.caseOf(C.PLL[n]), 'pll'))).join('');
  const p4 = sectionHead('Сүүлийн давхарга 4 харцаар: 16 алгоритм', 'OLL-ийг 2 алхмаар (ирмэг → булан), PLL-ийг 2 алхмаар (булан → ирмэг). Тохиолдлыг U эргүүлж зурагтай адил болгоод хий.') +
    `<div class="ll">
      <div class="lls"><h3><span class="sn">1</span> OLL ирмэг — шар загалмай</h3><div class="lg3">${ollE}</div></div>
      <div class="lls"><h3><span class="sn">2</span> OLL булан — дээд тал бүтэн шар</h3><div class="lg4">${ollC}<div class="tail"><p><b>Барих:</b> зурагтай яг адил болтол U-г эргүүл — хажуугийн шар зураасыг сайн хар.</p><p>Зөв барьсан бол нэг алгоритмаар дээд тал бүтэн шар болно.</p></div></div></div>
      <div class="lls"><h3><span class="sn">3</span> PLL булан — «гэрэл» (ижил өнгөтэй 2 булан) хай</h3><div class="lg4">${pllC}<div class="tail" style="grid-column:span 2"><p><b>Гэрэл</b> — нэг талын 2 булан ижил өнгөтэй. Тэр талыг <b>зүүн</b> талд барьж T хий.</p><p>Аль ч талд гэрэл байхгүй бол Y хий. 4 талд бүгд гэрэлтэй бол булан бэлэн.</p></div></div></div>
      <div class="lls"><h3><span class="sn">4</span> PLL ирмэг</h3><div class="lg4">${pllE}</div></div>
    </div>`;
  return [['CFOP арга', p2], ['F2L 41 тохиолдол', p3], ['4 харцын сүүлийн давхарга', p4]];
}

// ---------- advanced
function advancedPages() {
  const oll = C.ollItems(), pll = C.pllItems();
  return [
    ['OLL 57', sectionHead('OLL — дээд талыг нэг удаад шар болгох, 57 тохиолдол', 'Хажуугийн шар зураас — хажуу тийш харсан шар. Тохиолдлыг U эргүүлж зурагтай адил болгоод хий.') + legend + caseGrid(oll.map(it => ({ ...it, alg: it.alg + ` (${C.count(it.alg)})` })), 4, 15, it => C.topSvg(C.caseOf(it.alg.replace(/ \(\d+\)$/, '')), 'oll'), TAIL_TOP)],
    ['PLL 21', sectionHead('PLL — дээд давхаргыг байранд нь, 21 тохиолдол', 'Сум — хэсэг хаашаа очихыг заана. Хоёр талт сум — хоёр хэсэг байраа солино.') + legend + caseGrid(pll.map(it => ({ ...it, alg: it.alg + ` (${C.count(it.alg)})` })), 3, 7, it => C.topSvg(C.caseOf(it.alg.replace(/ \(\d+\)$/, '')), 'pll'))],
    ['F2L баруун үүр', sectionHead('F2L — баруун урд үүр, 41 тохиолдол', 'Баруун урдаас харсан. Саарал — дээд давхаргын хамаагүй хэсэг.') + `<p class="lg">Бүлэг: A ${F2L_SHORT.A} · B ${F2L_SHORT.B} · C ${F2L_SHORT.C} · D ${F2L_SHORT.D} · E ${F2L_SHORT.E} · <i class="bx"></i> цээжилсэн</p>` + caseGrid(C.f2lItems(), 4, 11, it => C.caseSvg(it), TAIL_F2L)],
    ['F2L зүүн үүр', sectionHead('F2L — зүүн урд үүр, 41 толин тусгал', 'Зүүн урдаас харсан. Дугаар нь баруун үүрийн тохиолдолтой ижил: R ↔ L, бусад нүүдлийн чиглэл эсрэг.') + `<p class="lg">Бүлэг: A ${F2L_SHORT.A} · B ${F2L_SHORT.B} · C ${F2L_SHORT.C} · D ${F2L_SHORT.D} · E ${F2L_SHORT.E} · <i class="bx"></i> цээжилсэн</p>` + caseGrid(C.f2lItems(true), 4, 11, it => C.caseSvg(it), TAIL_F2L)],
  ];
}

// ---------- document
const CSS = readFileSync(path.join(import.meta.dirname, 'rubik-guide.css'), 'utf8');
function documentFor(key) {
  const lv = { ...LEVELS[key], key };
  const pages = key === 'beginner' ? beginnerPages() : key === 'intermediate' ? intermediatePages() : advancedPages();
  const total = pages.length + 1;
  const contents = pages.map(([t], i) => [t, i + 2]);
  const body = cover(lv, contents) + pages.map(([name, html], i) => `<section class="page">${header(lv)}<div class="pb">${html}</div>${footer(lv, name, i + 2, total)}</section>`).join('');
  return { html: `<!DOCTYPE html><html lang="mn"><head><meta charset="utf-8"><title>Рубик шооны гарын авлага — ${lv.title} — InnoLab (хувилбар ${VERSION})</title><style>${CSS}</style></head><body>${body}</body></html>`, pages: total };
}

function findBrowser() {
  const c = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'];
  const found = c.find(p => p && existsSync(p));
  if (!found) throw new Error('Edge or Chrome not found: set BROWSER to its path.');
  return found;
}

mkdirSync(outDir, { recursive: true });
mkdirSync(tmp, { recursive: true });
const browser = findBrowser();
const manifest = { version: VERSION, date: DATE, site: SITE, phone: PHONE, guides: [] };
for (const key of Object.keys(LEVELS)) {
  const lv = LEVELS[key];
  const { html, pages } = documentFor(key);
  const htmlFile = path.join(tmp, `${lv.file}.html`);
  writeFileSync(htmlFile, html);
  const name = `${lv.file}-v${VERSION}.pdf`, pdf = path.join(outDir, name);
  rmSync(pdf, { force: true });
  const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${path.join(tmp, "profile-" + key)}`,
    '--no-pdf-header-footer', '--generate-pdf-document-outline', `--print-to-pdf=${pdf}`, pathToFileURL(htmlFile).href], { stdio: 'pipe', timeout: 120000 });
  // Edge may return before the file is written: wait for it to appear and stop growing
  for (let i = 0, last = -1; i < 120; i++) {
    const size = existsSync(pdf) ? statSync(pdf).size : -1;
    if (size > 0 && size === last) break;
    last = size;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
  if (r.status !== 0 || !existsSync(pdf)) throw new Error(`PDF failed for ${key}: status ${r.status} ${r.error || ""} ${r.stderr}`);
  const printed = (readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  if (printed !== pages) throw new Error(`${key}: expected ${pages} pages, printed ${printed} — some page overflows.`);
  manifest.guides.push({ level: key, title: lv.title, sub: lv.sub, for: lv.for, file: `/downloads/rubik/${name}`, pages, kb: Math.round(statSync(pdf).size / 1024) });
  console.log(`${name}: ${pages} pages, ${Math.round(statSync(pdf).size / 1024)} KB${keepHtml ? ` (HTML: ${htmlFile})` : ''}`);
}
for (const f of readdirSync(outDir)) if (/^innolab-rubik-.*-v[\d.]+\.pdf$/.test(f) && !f.endsWith(`-v${VERSION}.pdf`)) { rmSync(path.join(outDir, f)); console.log('removed old', f); }
writeFileSync(path.join(root, 'lib', 'rubik-guide.json'), JSON.stringify(manifest, null, 2) + '\n');
if (!keepHtml) for (const key of Object.keys(LEVELS)) rmSync(path.join(tmp, `${LEVELS[key].file}.html`), { force: true });
