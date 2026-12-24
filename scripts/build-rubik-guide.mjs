// Builds the printable Rubik's cube guides (beginner, intermediate, advanced) as A4 PDFs.
//   npm run build:rubik-guide            -> public/downloads/rubik/*.pdf and lib/rubik-guide.json
//   npm run build:rubik-guide -- --html  -> also keeps the HTML next to the PDFs' temp folder and prints its path
// Raise VERSION for every published change. Older versions of the PDFs are removed.
// No cover page: every page carries InnoLab, the site, the phone and the version in its header and footer.
// Needs Microsoft Edge or Google Chrome (set BROWSER to its path if it is not found).
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as C from '../lib/rubik-cube.mjs';
import { beginnerIntro, beginnerSteps, MOVE_WORDS, ollGuide } from '../lib/rubik-lessons.mjs';

const VERSION = '1.2';
const DATE = '2026-12';
const PHONE = '86001161';
const SITE = 'innolab.mn';
const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'public', 'downloads', 'rubik');
const tmp = path.join(tmpdir(), 'innolab-rubik-guide');
const keepHtml = process.argv.includes('--html');

const S0 = C.solved();
const zeros = s => s.p.filter(v => v === 0).length;
const isCenter = s => zeros(s) === 2, isEdge = s => zeros(s) === 1, isCorner = s => zeros(s) === 0;
const white = s => s.p[1] === -1; // home in the D (white) layer
// the logo once per page: without its embedded colour profile, sized by CSS
const logo = readFileSync(path.join(root, 'public', 'assets', 'innolab_logo.svg'), 'utf8')
  .replace(/<\?xml[^>]*>/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<color-profile[\s\S]*?\/>/g, '')
  .replace(/\swidth="[^"]*"/, '').replace(/\sheight="[^"]*"/, '');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// small-letter and slice moves are underlined, so f is not read as F
const algHtml = s => esc(s).split(' ').map(m => (/^[rludfbMES]/.test(m) ? `<u>${m}</u>` : m)).join(' ');

// ---------- shared pieces
const LEVELS = {
  beginner: { title: 'Анхан шат', file: 'innolab-rubik-beginner', sub: 'Шоог 7 алхмаар эвлүүлэх — огт мэдэхгүй хүнд', for: 'Цээжлэх зүйл ердөө 5 богино алгоритм. Өдөрт 10–15 минут дасгал хийвэл 1–2 долоо хоногт эвлүүлдэг болно.' },
  intermediate: { title: 'Дунд шат', file: 'innolab-rubik-intermediate', sub: 'CFOP арга: F2L 41 тохиолдол, 4 харцын сүүлийн давхарга', for: '7 алхмаар 2 минутаас доош эвлүүлдэг болсон хүнд. Зорилго — 1 минутаас доош.' },
  advanced: { title: 'Ахисан шат', file: 'innolab-rubik-advanced', sub: 'Бүтэн OLL 57, PLL 21, F2L баруун ба зүүн үүр 82', for: '1 минутаас хурдан эвлүүлэхийг зорьж буй хүнд. Цээжилсэн алгоритмаа тэмдэглэж яваарай.' },
};
const F2L_SHORT = { A: 'Дээр · цагаан хажуу', B: 'Дээр · цагаан дээш', C: 'Булан дээр · ирмэг үүрэнд', D: 'Булан үүрэнд · ирмэг дээр', E: 'Хоёулаа үүрэнд' };

const header = lv => `<header class="ph"><div class="org"><span class="lg">${logo}</span><span><b>InnoLab</b> Innovation Laboratory</span></div>`
  + `<div class="ttl">Рубик шооны гарын авлага <span class="lv">${lv.title}</span></div><div class="ct">${SITE} · Утас ${PHONE}</div></header>`;
const footer = (lv, name, n, total) => `<footer class="pf"><span>Хувилбар ${VERSION} · ${DATE}</span><span>${lv.title} · ${name}</span><span>${SITE} · Утас ${PHONE} · ${n} / ${total}</span></footer>`;
// first page only: what this guide is and what is in it
const titleBand = (lv, toc) => `<div class="tb"><div class="tbt"><h1>Рубик шооны гарын авлага: ${lv.title}</h1><p class="tbs">${lv.sub}</p><p>${lv.for}</p></div>`
  + `<ol class="toc">${toc.map(([t, p]) => `<li><b>${p}</b>${t}</li>`).join('')}</ol></div>`;

function caseCard(it, svg, extra = '') {
  const grp = it.g ? F2L_SHORT[it.g] : it.grp;
  return `<div class="cc${it.two ? ' two' : ''}${it.v ? ' v' : ''}"><div class="pic${it.set && it.set.startsWith('f2l') ? ' iso' : ''}">${svg}</div><div class="tx"><div class="hd"><b>${esc(it.short)}</b>${it.name ? `<span class="nm">${esc(it.name)}</span>` : ''}<i class="bx"></i></div><div class="gn">${esc(grp)}</div><div class="alg">${algHtml(it.alg)}</div>${extra}</div></div>`;
}
// tail: note shown in the empty cells after the last case
const caseGrid = (items, cols, rows, svgFn, tail = '') => {
  const free = cols * rows - items.length;
  const note = tail && free > 0 ? `<div class="tail" style="grid-column:span ${free}">${tail}</div>` : '';
  return `<div class="cg" style="--c:${cols};--r:${rows}">${items.map(it => caseCard(it, svgFn(it))).join('')}${note}</div>`;
};
const sectionHead = (title, sub) => `<div class="sh"><h2>${title}</h2><p>${sub}</p></div>`;
const legend = `<p class="lgd"><span class="two-key">12</span> шар дэвсгэртэй дугаар — 2 харцын (дунд шатны) алгоритм · <i class="bx"></i> цээжилсэн бол тэмдэглээрэй · хаалтанд нүүдлийн тоо</p>`;
const TAIL_TOP = '<p><b>Яаж харах:</b> дээд талыг дээрээс нь харсан, <b>зургийн доод тал = урд тал</b>. Гадуурх зураас — дээд давхаргын хажуугийн өнгө.</p><p><b>Тэмдэглэгээ:</b> r — 2 давхарга хамт, M — дунд давхарга (L-ийн чиглэлд), x y z — бүтэн шоо, \' — эсрэг, 2 — 180°.</p>';
const TAIL_F2L = '<p><b>Яаж харах:</b> шоог урдаас нь харсан. Үүр — урд ба хажуу нүүрний доод буланд. Саарал — дээд давхаргын хамаагүй хэсэг.</p><p><b>Зөвлөгөө:</b> эхлээд хосоо дээд давхаргад үүсгэ, дараа нь оруул. Цагаан нь доош харсан бол хамгийн эвгүй.</p>';
const top = (S, mode, opt) => C.topSvg(S, mode, opt);
const iso = (S, opt) => C.isoSvg(S, { s: 20, ...opt });
const fig = (svg, cap, alg = '', cls = '') => `<figure class="fg ${cls}">${svg}<figcaption>${cap}${alg ? `<code>${esc(alg)}</code>` : ''}</figcaption></figure>`;
// the cube seen from below (white on top) with the side centers around it
const fromBelow = (S, show) => top(C.apply(S, 'x2'), 'full', { show, ring: true });

// An algorithm as pictures: the cube before each move with its arrow, then the result.
function strip(start, alg, view = {}, { words = true, last = 'Болсон' } = {}) {
  const moves = C.parse(alg);
  let S = start, h = '';
  moves.forEach((m, i) => {
    h += `<figure class="fr">${iso(S, { ...view, arrow: m })}<figcaption><b>${i + 1}. ${m}</b>${words ? `<span>${MOVE_WORDS[m] || ''}</span>` : ''}</figcaption></figure>`;
    S = C.apply(S, m);
  });
  h += `<figure class="fr end">${iso(S, view)}<figcaption><b>✓</b><span>${last}</span></figcaption></figure>`;
  return `<div class="strip" style="--n:${moves.length + 1}">${h}</div>`;
}
// a beginner step: number, title, goal and its result picture, then the body
const bstep = (s, body, cls = '') => `<section class="bs ${cls}"><div class="bsh"><span class="sn">${s.n}</span><div class="bst"><h3>${s.title}</h3><p>${s.goal}</p></div><figure class="res">${s.result}<figcaption>Үр дүн</figcaption></figure></div>${body}</section>`;
const how = s => `<ol class="how">${s.how.map(h => `<li>${h}</li>`).join('')}</ol>`;
// the how-to list with small case pictures on its right
const hw = (s, figs) => `<div class="hw">${how(s)}<div class="hwf">${figs}</div></div>`;
const tips = list => list.length ? `<ul class="tips">${list.map(t => `<li>${t}</li>`).join('')}</ul>` : '';
const sub = (title, html) => `<div class="sub"><h4>${title}</h4>${html}</div>`;

// how to hold the cube for OLL: one right and three wrong holds of the same case
const G = ollGuide();
const holdExample = () => `<div class="hx">${G.example.map(e => `<figure class="fg ${e.ok ? 'ok' : 'no'}">${e.svg}<figcaption><b>${e.ok ? '✓' : '✗'}</b> ${e.text}</figcaption></figure>`).join('')}</div>`;

// ---------- beginner: written for someone who has never solved a cube
function beginnerPages() {
  const I = beginnerIntro(), S = beginnerSteps();
  const pieces = I.pieces.map(p => fig(p.svg, `<b>${p.title}</b> ${p.text}`)).join('');
  const pairs = I.pairs.map(([a, an, b, bn]) => `<li><i style="background:${a}"></i>${an} ↔ <i style="background:${b}"></i>${bn}</li>`).join('');
  const moves = I.moves.map(m => fig(m.svg, `<b>${m.move}</b>${m.words}`)).join('');
  const topLayer = s => s.p[1] === 1;

  const p1 = `
  <div class="g2">
    <div class="box"><h3>Шооны хэсгүүд</h3><div class="row3 pcs">${pieces}</div>
      <p>Төвүүд хэзээ ч байраа солихгүй тул <b>нүүр бүрийн өнгийг төв нь заана</b>. Ирмэг, булан бүрийг өөрийн төвүүдтэй нь тааруулж эвлүүлнэ.</p></div>
    <div class="box"><h3>Шоог барих</h3>
      <p>Энэ гарын авлагад шоог үргэлж <b>шар төв дээшээ, цагаан төв доошоо</b> барина. Таны өөдөөс харсан тал — <b>урд тал</b>, баруун гар талынх — <b>баруун тал</b>.</p>
      <ul class="pairs">${pairs}</ul>
      <p class="tip">Алгоритм хийж байх үед шоогоо гартаа бүтнээр нь бүү эргүүл — зөвхөн давхаргуудыг эргүүлнэ.</p></div>
  </div>
  <div class="box"><h3>Тэмдэглэгээ: үсэг бүр нэг талыг 90° эргүүлнэ</h3><div class="nt">${moves}</div>
    <p class="ntx">Үсэг дангаараа — тэр талыг <b>өөдөөс нь харахад цагийн зүүний дагуу</b> эргүүлнэ. <b>'</b> (зураас) — эсрэг чиглэл. <b>2</b> — 2 удаа (180°), жишээ нь <b>F2</b>.</p></div>
  <div class="box grow"><h3>Алгоритмыг хэрхэн хийх вэ</h3>
    <p><b>Алгоритм</b> — нүүдлийн дараалал. Зүүнээс баруун тийш нэг нэгээр нь хий. Энэ гарын авлагад алгоритм бүрийг ингэж зурсан: зураг бүр нүүдэл хийхийн <b>өмнөх</b> шоо, сум нь <b>аль талыг хаашаа</b> эргүүлэхийг заана.</p>
    ${strip(S0, "R U R' U'", {}, { last: '4 нүүдэл' })}
    <p class="tip"><b>Анхны дасгал:</b> <code>R U R' U'</code>-г 6 удаа давт — шоо анхны байдалдаа буцаж эвлэрнэ. Ингэж гараа дасгаад, дараа нь 1-р алхмаас эхэл.</p></div>
  <div class="box"><h3>Зургийг хэрхэн унших вэ</h3><div class="row4 read">
    ${fig(iso(S0), '<b>Урдаас</b> дээд, урд, баруун тал харагдана')}
    ${fig(top(C.caseOf(C.OLL[27]), 'full', { ring: true }), '<b>Дээрээс</b> голд нь дээд тал, хүрээнд нь хажуугийн өнгө')}
    ${fig(fromBelow(S0, s => isCenter(s) || white(s)), '<b>Доороос</b> цагаан тал, эргэн тойронд нь хажуугийн төв')}
    ${fig(iso(S0, { show: topLayer }), '<b>Саарал</b> — тухайн алхамд хамаагүй хэсэг, тоохгүй')}
  </div></div>`;

  // page 2: the road map and step 1
  const algs = ['алгоритмгүй', "R U R' U'", '2 алгоритм', "F R U R' U' F'", "R U R' U R U2 R' U", "U R U' L' U R' U' L", "R' D' R D"];
  const road = S.map((s, i) => fig(s.result, `<b>${s.n}.</b> ${s.title}`, algs[i])).join('');
  const s1 = S[0], [daisy, mid, low, side, drop] = s1.cases;
  const sit = c => `<div class="sit"><h5>${c.title}</h5><p>${c.note}</p>${strip(c.play.start, c.play.alg, c.play.view, { words: true, last: 'Цагаан дээш' })}</div>`;
  const p2 = `
  <div class="box"><h3>Таны зам: 7 алхам</h3><div class="prog">${road}</div>
    <p class="ntx">Алхам бүрийн дараа шоо зураг дээрх шиг болно. Нэг алхмыг сайн чадсаны дараа дараагийнхыг үз.</p></div>
  ${bstep(s1, how(s1) + sub('1) Цэцэг: цагаан ирмэгийг дээш гаргах', `<div class="sits"><div class="sit">${fig(daisy.top, `<b>Цэцэг</b> ${daisy.note}`)}</div>${sit(mid)}${sit(low)}${sit(side)}</div>`)
    + sub('2) Тааруулаад 2 удаа эргүүлж буулгах', `<p>${drop.note} Жишээнд 4 ирмэг бүгд аль хэдийн тааруулагдсан тул U-г нэг удаа эргүүлээд 4 талыг дараалан 2 удаа эргүүлж байна.</p>${strip(drop.play.start, drop.play.alg, drop.play.view)}`)
    + tips(s1.tips), 'grow')}`;

  // page 3: steps 2 and 3
  const s2 = S[1], s3 = S[2];
  const c2 = s2.cases.map(c => fig(iso(c.play.start, c.play.view), `<b>${c.title.replace(/ × \d+$/, '')}</b> → ${c.play.times} удаа`)).join('');
  const p3 = `
  ${bstep(s2, hw(s2, c2)
    + sub('Жишээ: цагаан нь баруун тийш — 1 удаа', strip(s2.cases[0].play.start, s2.cases[0].play.alg, s2.cases[0].play.view)) + tips(s2.tips), 'grow')}
  ${bstep(s3, how(s3) + sub(s3.cases[0].title, strip(s3.cases[0].play.start, s3.cases[0].play.alg, s3.cases[0].play.view))
    + sub(s3.cases[1].title + ' (зүүн талаас харсан)', strip(s3.cases[1].play.start, s3.cases[1].play.alg, s3.cases[1].play.view)) + tips(s3.tips), 'grow')}`;

  // page 4: steps 4 and 5
  const s4 = S[3], s5 = S[4];
  const edgesOnly = s => !isCorner(s);
  const chain = [...s4.cases.map(c => fig(c.top, `<b>${c.title}</b>`)), fig(top(C.caseOf(C.OLL[27]), 'oll', { show: edgesOnly }), '<b>Шар загалмай</b> бэлэн')]
    .join(`<span class="chain">→<small>${esc("F R U R' U' F'")}</small></span>`);
  const line = s4.cases[2];
  const p4 = `
  ${bstep(s4, how(s4) + sub('Хэлбэрээ таниад алгоритмыг хий (дээрээс харсан)', `<div class="chainrow">${chain}</div>`)
    + sub('Жишээ: шугам → загалмай', strip(line.play.start, line.play.alg, line.play.view)) + tips(s4.tips), 'grow')}
  ${bstep(s5, hw(s5, s5.cases.map(c => fig(c.top, `<b>${c.title}</b>`)).join(''))
    + sub('Жишээ: ар, баруун ирмэг зөв', strip(s5.cases[0].play.start, s5.cases[0].play.alg, s5.cases[0].play.view)) + tips(s5.tips), 'grow')}`;

  // page 5: steps 6 and 7
  const s6 = S[5], s7 = S[6], c6 = s6.cases[0];
  const c7 = s7.cases.map(c => fig(iso(c.play.start, c.play.view), `<b>${c.title.replace(/ × \d+$/, '')}</b> → ${c.play.times} удаа`)).join('');
  const tw = s7.cases[0].play;
  const p5 = `
  ${bstep(s6, hw(s6, fig(c6.top, `<b>${c6.title}</b>`) + fig(top(C.caseOf(C.OLL[27]), 'full', { ring: true }), '<b>Дууссан:</b> булан бүр байрандаа'))
    + sub('Алгоритм', strip(c6.play.start, c6.play.alg, c6.play.view)) + tips(s6.tips), 'grow')}
  ${bstep(s7, hw(s7, c7)
    + sub('Жишээ: шар нь баруун тийш — 2 удаа', strip(tw.start, Array(tw.times).fill(tw.alg).join(' '), tw.view, { last: 'Булан засагдлаа' })) + tips(s7.tips), 'grow')}
  <div class="next"><b>Баяр хүргэе!</b> Бүх булан засагдсаны дараа U-г тааруулахад шоо бүрэн эвлэрнэ. Одоо дахин холиод эхнээс нь эвлүүл — давтах тусам хурдан болно.</div>`;

  // page 6: one-page reminder and what to do when stuck
  const look = [
    'Цагаан ирмэгүүдийг шар төвийн эргэн тойронд цуглуулж (цэцэг), U-г тааруулаад тал бүрийг 2 удаа эргүүл.',
    'Цагаан буланг үүрийнх нь дээр, <b>баруун урд дээд</b> талд барь.',
    'Шаргүй ирмэгийн урд өнгийг урд төвтэй тааруулж «Т» үүсгэ. Дээд өнгө нь аль төвтэй адил вэ — тийш нь.',
    'Цэг → L (<b>ар, зүүн</b> талд) → шугам (<b>хэвтээ</b>) → загалмай.',
    'Зөв 2 ирмэгийг <b>ар, баруун</b> талд барь. Эсрэг 2 зөв бол нэг удаа хий.',
    'Байрандаа байгаа буланг <b>баруун урд дээд</b> талд барь.',
    'Буруу буланг <b>баруун урд дээд</b> талд авчирч шар дээш хартал давт. Дараагийнхыг зөвхөн U-ээр авчир.',
  ];
  const reps = ['4 ирмэг', '1, 3 эсвэл 5', '4 ирмэг', '1–3 удаа', '1–2 удаа', '1–3 удаа', 'булан бүрт 2 эсвэл 4'];
  const algCell = ['F2 (тал бүрээр)', "R U R' U'", "Баруун: U R U' R' U' F' U F<br>Зүүн: U' L' U L U F U' F'", "F R U R' U' F'", "R U R' U R U2 R' U", "U R U' L' U R' U' L", "R' D' R D"];
  const rows = S.map((s, i) => `<tr><td class="n"><span class="sn">${s.n}</span></td><td class="f">${s.result}</td><td><b>${s.title}</b><br>${look[i]}</td><td class="a"><code>${algCell[i]}</code></td><td class="r">${reps[i]}</td></tr>`).join('');
  const p6 = `
  <div class="box grow"><h3>Санамж: 7 алхам нэг хуудсанд</h3>
    <table class="cheat"><thead><tr><th></th><th>Үр дүн</th><th>Юу хийх вэ</th><th>Алгоритм</th><th>Хэдэн удаа</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="g2">
    <div class="box"><h3>Гацвал яах вэ</h3><ul class="tips">
      <li><b>Алгоритмын дараа өмнөх алхам эвдэрлээ.</b> Нүүдэл алгассан эсвэл дундуур нь шоогоо эргүүлсэн. Удаан, үсэг бүрийг чангаар хэлж дахин хий.</li>
      <li><b>4-р алхамд цэг, L ээлжилж гараад байна.</b> L-ийг <b>ар, зүүн</b>, шугамыг <b>хэвтээ</b> барьж байгаа эсэхээ шалга.</li>
      <li><b>7-р алхамд доод давхарга эвдэрсэн.</b> Энэ хэвийн. Зөвхөн U-г эргүүлж бүх буланг засахад буцаж эвлэрнэ.</li>
      <li><b>Нэг хэсэг ганцаараа эргэсэн, засагдахгүй байна.</b> Шоо задарч буруу угсрагдсан байж болно — тэр хэсгийг гаргаж зөв угсар.</li>
      <li><b>Төөрчихлөө.</b> Шоогоо доороос нь шалгаж аль алхам хүртэл бэлэн байгааг ол, тэндээсээ үргэлжлүүл.</li></ul></div>
    <div class="box"><h3>Дасгал хийх</h3><ul class="tips">
      <li>Өдөр бүр 10–15 минут. Эхний өдрүүдэд нэг алхмыг л сайн сур.</li>
      <li>Алгоритмыг нүдээ аниад хийж чаддаг болтлоо давт.</li>
      <li>Хугацаагаа хэмж: <b>${SITE}/rubic_cube</b> хуудсанд timer болон алгоритм бүрийн нүүдэл нүүдлээрх зураг бий.</li>
      <li>2 минутаас доош эвлүүлдэг болсон бол <b>Дунд шат</b>-ын гарын авлагаар CFOP аргыг сур.</li>
      <li>Асуух зүйл байвал InnoLab-д ирээрэй эсвэл <b>${PHONE}</b> утсаар холбогдоорой.</li></ul></div>
  </div>`;

  return [['Эхлэхийн өмнө', p1], ['7 алхам · 1-р алхам', p2], ['2–3-р алхам', p3], ['4–5-р алхам', p4], ['6–7-р алхам', p5], ['Санамж', p6]];
}

// ---------- intermediate: short and to the point
function intermediatePages() {
  const f2l = C.f2lItems();
  const crossShow = s => isCenter(s) || (white(s) && isEdge(s));
  const stages = [
    ['C · Cross', 'Цагаан загалмайг шууд доод талд. 8 хүртэл нүүдэл.', fromBelow(S0, crossShow)],
    ['F · F2L', 'Булан + ирмэгийг хос болгоод 4 үүрэнд.', iso(S0, { mask: true })],
    ['O · OLL', 'Дээд талыг бүхэлд нь шар.', top(C.caseOf(C.OLL[27]), 'oll')],
    ['P · PLL', 'Дээд давхаргыг байранд нь.', top(C.caseOf(C.PLL.Ua), 'pll')],
  ].map(([t, d, svg]) => fig(svg, `<b>${t}</b> ${d}`)).join('');
  const nota = [
    ['r', 'Баруун 2 давхарга хамт (l, u, d, f, b мөн адил)'], ['M', 'Дунд босоо давхарга, L-ийн чиглэлд'],
    ['E', 'Дунд хэвтээ давхарга, D-ийн чиглэлд'], ['S', 'Урд, арын дунд давхарга, F-ийн чиглэлд'],
    ['x', 'Бүтэн шоог R-ийн чиглэлд'], ['y', 'Бүтэн шоог U-ийн чиглэлд'], ['z', 'Бүтэн шоог F-ийн чиглэлд'],
    ["R'", "' — эсрэг чиглэл, 2 — 180°"],
  ].map(([m, d]) => `<div><dt>${m}</dt><dd>${d}</dd></div>`).join('');
  const basics = [0, 1, 2, 3].map(i => fig(iso(C.caseOf(f2l[i].alg), { mask: true, s: 20 }), `<b>F2L ${i + 1}</b>`, f2l[i].alg)).join('');
  const walk17 = "R U2 R' U' R U R'";
  const p1 = `<div class="box"><h3>CFOP: 4 үе шат</h3><div class="row4">${stages}</div>
    <p class="ntx">Анхан шатны 7 алхмыг 4 болгож нүүдлийг 2 дахин цөөрүүлнэ. 2, 3-р алхам нэг F2L болж, сүүлийн давхаргыг 4 харцаар (16 алгоритм) хийнэ.</p></div>
  <div class="intro2">
    <div class="box"><h3>Нэмэлт тэмдэглэгээ</h3><dl class="nl">${nota}</dl></div>
    <div class="box"><h3>Хурдан эвлүүлэх 4 дүрэм</h3><ul class="tips">
      <li><b>Загалмай:</b> цэцэггүйгээр шууд доод талд. 15 секундын ажиглалтаар бүтэн төлөвлө.</li>
      <li><b>F2L:</b> хосоо дээд давхаргад үүсгээд нэг дор оруул.</li>
      <li><b>Look-ahead:</b> нэг хосыг оруулж байхдаа дараагийнхыг хай.</li>
      <li><b>Хурууны нүүдэл:</b> бүтэн гараар биш. Удаан ч зогсолтгүй.</li></ul></div>
  </div>
  <div class="box"><h3>F2L-ийн үндэс: 4 энгийн оруулалт</h3><div class="row4">${basics}</div>
    <p class="ntx">Бүх 41 тохиолдол эдгээр рүү хөтөлдөг. Саарал — дээд давхаргын хамаагүй хэсэг.</p></div>
  <div class="box grow"><h3>Жишээ: F2L 17 (<code>${esc(walk17)}</code>)</h3>${strip(C.caseOf(walk17), walk17, { mask: true }, { words: false, last: 'Үүрэнд орлоо' })}
    <p class="ntx"><code>R U2 R'</code> — буланг ирмэгээс салгана · <code>U'</code> — хосыг үүрийн дээр · <code>R U R'</code> — оруулна.</p></div>
  <div class="box"><h3>Сурах төлөвлөгөө</h3><ol class="plan">
    <li><b>1-р долоо хоног</b> Загалмай доод талд, 8 хүртэл нүүдлээр.</li>
    <li><b>2–3-р долоо хоног</b> F2L: эхлээд 1–4, дараа нь өдөрт 3–4 тохиолдол.</li>
    <li><b>4-р долоо хоног</b> 2 харцын OLL (10 алгоритм).</li>
    <li><b>5-р долоо хоног</b> 2 харцын PLL (6 алгоритм).</li></ol></div>`;

  const p2 = sectionHead('F2L — баруун урд үүр, 41 тохиолдол', 'Зүүн үүрийнх нь «Ахисан шат»-д.') +
    `<p class="lgd">Бүлэг: A ${F2L_SHORT.A} · B ${F2L_SHORT.B} · C ${F2L_SHORT.C} · D ${F2L_SHORT.D} · E ${F2L_SHORT.E} · <i class="bx"></i> цээжилсэн</p>` +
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
  const p3 = sectionHead('Сүүлийн давхарга 4 харцаар: 16 алгоритм', 'OLL: ирмэг → булан. PLL: булан → ирмэг. U-г эргүүлж зурагтай адил болгоод хий.') +
    `<div class="box hold"><div><h3>Ямар байрлалаас эхлэх вэ</h3><ol class="how">
      <li>Доод 2 давхарга бүтэн, шар төв дээшээ. <b>Зургийн доод тал = УРД тал</b> (танд харсан).</li>
      <li>U-г эргүүлж дээд нүднүүд ба <b>хажуугийн шар зураасыг</b> хоёуланг нь зурагтай тааруул. Урд төвийн өнгө хамаагүй.</li>
      <li><u>Доогуур зураастай</u> жижиг <code>f</code>, <code>r</code> — <b>2 давхаргыг хамт</b>. <code>F</code>, <code>R</code> биш.</li>
      <li>L-ийг <b>урд, баруун</b> талд барина (анхан шатнаас өөр). 1-р хэсэгт булангуудыг тоохгүй.</li></ol></div>${holdExample()}</div>
    <div class="ll">
      <div class="lls"><h3><span class="sn">1</span> OLL ирмэг — шар загалмай</h3><div class="lg3">${ollE}</div></div>
      <div class="lls"><h3><span class="sn">2</span> OLL булан — дээд тал бүтэн шар</h3><div class="lg4">${ollC}<div class="tail"><p><b>Барих:</b> хажуугийн шар зураасыг зурагтай яг адил болтол U-г эргүүл.</p></div></div></div>
      <div class="lls"><h3><span class="sn">3</span> PLL булан — «гэрэл» хай</h3><div class="lg4">${pllC}<div class="tail" style="grid-column:span 2"><p><b>Гэрэл</b> — нэг талын 2 булан ижил өнгөтэй. Тэр талыг <b>зүүн</b> талд барьж T хий.</p><p>Гэрэл байхгүй бол Y. 4 талд гэрэлтэй бол булан бэлэн.</p></div></div></div>
      <div class="lls"><h3><span class="sn">4</span> PLL ирмэг</h3><div class="lg4">${pllE}</div></div>
    </div>`;
  return [['CFOP арга', p1], ['F2L 41 тохиолдол', p2], ['4 харцын сүүлийн давхарга', p3]];
}

// ---------- advanced: the full sets, one page each
function advancedPages() {
  const oll = C.ollItems(), pll = C.pllItems();
  const withCount = list => list.map(it => ({ ...it, alg: it.alg + ` (${C.count(it.alg)})` }));
  const bare = it => it.alg.replace(/ \(\d+\)$/, '');
  const f2lLegend = `<p class="lgd">Бүлэг: A ${F2L_SHORT.A} · B ${F2L_SHORT.B} · C ${F2L_SHORT.C} · D ${F2L_SHORT.D} · E ${F2L_SHORT.E} · <i class="bx"></i> цээжилсэн</p>`;
  // first page: how to hold the cube, the moves with small letters, what to check when yellow does not come out
  const wide = ['r', "r'", 'l', 'f', "f'", 'M', "M'", 'x', 'y'].map(m => fig(iso(S0, { arrow: m }), `<b>${m}</b> ${MOVE_WORDS[m]}`)).join('');
  const holdPage = `
  <div class="box"><h3>OLL-ийг ямар байрлалаас эхлэх вэ</h3><ol class="how">${G.steps.map(s => `<li>${s}</li>`).join('')}</ol>
    ${holdExample()}<p class="ntx">${G.exampleText}</p></div>
  <div class="box"><h3>Жишээ: OLL 44 (<code>${algHtml(C.OLL[44])}</code>)</h3>${strip(C.caseOf(C.OLL[44]), C.OLL[44], { yellow: true }, { last: 'Бүтэн шар' })}
    <p class="ntx">Урд, баруун талд шар зураас байхгүй, ар талын голд ба зүүн талд бүтэн шар байхад эхэлнэ. Зүүн нүүр нь урд тал.</p></div>
  <div class="box"><h3>Жижиг үсэг, дунд давхарга, бүтэн шоо</h3><div class="wd">${wide}</div>
    <p class="ntx">Алгоритмд эдгээр жижиг үсэг ба M-ийг <u>доогуур нь зурсан</u>. <code>r</code>, <code>f</code>-г <code>R</code>, <code>F</code> гэж уншвал шар нийлэхгүй.</p></div>
  <div class="box grow"><h3>Шар нийлэхгүй бол</h3><ul class="tips">${G.fixes.map(s => `<li>${s}</li>`).join('')}</ul></div>`;
  return [
    ['Яаж барих', holdPage],
    ['OLL 57', sectionHead('OLL — дээд талыг нэг удаад шар болгох, 57', 'Хажуугийн шар зураас — хажуу тийш харсан шар.') + legend + caseGrid(withCount(oll), 4, 15, it => C.topSvg(C.caseOf(bare(it)), 'oll'), TAIL_TOP)],
    ['PLL 21', sectionHead('PLL — дээд давхаргыг байранд нь, 21', 'Сум — хэсэг хаашаа очихыг заана. Хоёр талт сум — 2 хэсэг байраа солино.') + legend + caseGrid(withCount(pll), 3, 7, it => C.topSvg(C.caseOf(bare(it)), 'pll'))],
    ['F2L баруун үүр', sectionHead('F2L — баруун урд үүр, 41', 'Баруун урдаас харсан. Саарал — дээд давхаргын хамаагүй хэсэг.') + f2lLegend + caseGrid(C.f2lItems(), 4, 11, it => C.caseSvg(it), TAIL_F2L)],
    ['F2L зүүн үүр', sectionHead('F2L — зүүн урд үүр, 41 толин тусгал', 'Дугаар нь баруун үүрийнхтэй ижил: R ↔ L, бусад нүүдлийн чиглэл эсрэг.') + f2lLegend + caseGrid(C.f2lItems(true), 4, 11, it => C.caseSvg(it), TAIL_F2L)],
  ];
}

// ---------- document
const CSS = readFileSync(path.join(import.meta.dirname, 'rubik-guide.css'), 'utf8');
// Lists boxes whose content is taller or wider than the box: clipped, or spilling into the next box.
// Fixed-size pages hide this from the page count, so the page is measured in a headless browser with print layout.
const CHECK = `(() => {
  const out = [];
  document.querySelectorAll('.page').forEach((p, i) => p.querySelectorAll('.pb, .box, .bs, .sit, .cc, .tail').forEach(el => {
    const dy = el.scrollHeight - el.clientHeight, dx = el.scrollWidth - el.clientWidth;
    if (dy > 5 || dx > 5) out.push((i + 1) + ':' + el.className.split(' ')[0] + ' «' + (el.querySelector('h3, h4, b')?.textContent || '').slice(0, 28) + '» +' + Math.max(dy, dx) + 'px');
  }));
  return out;
})()`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function overflowOf(url, base) {
  const profile = `${base}-${process.pid}`; // a fresh profile: a browser still closing may hold the old one
  let browserWs = '';
  const proc = spawn(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    let port = '', browserPath = '';
    for (let i = 0; i < 150 && !port; i++) { if (existsSync(portFile)) [port, browserPath] = readFileSync(portFile, 'utf8').split(/\r?\n/); if (!port) await sleep(200); }
    if (!port) throw new Error('DevTools port not found');
    browserWs = `ws://127.0.0.1:${port}${browserPath}`;
    const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const pending = new Map(), seen = new Set();
    let id = 0;
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) seen.add(m.method); };
    const send = (method, params = {}) => new Promise(res => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
    await send('Page.enable');
    await send('Emulation.setEmulatedMedia', { media: 'print' });
    await send('Page.navigate', { url });
    for (let i = 0; i < 150 && !seen.has('Page.loadEventFired'); i++) await sleep(100);
    const r = await send('Runtime.evaluate', { expression: CHECK, returnByValue: true });
    ws.close();
    return r.result.result.value;
  } finally {
    // close the whole browser (killing the main process leaves its children running), then remove the profile
    if (browserWs) await new Promise(res => {
      const b = new WebSocket(browserWs);
      b.onopen = () => b.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
      b.onclose = b.onerror = res;
      setTimeout(res, 3000);
    });
    const exited = new Promise(res => proc.exitCode !== null ? res() : proc.once('exit', res));
    await Promise.race([exited, sleep(5000)]);
    if (proc.exitCode === null) proc.kill();
    for (let i = 0; i < 10; i++) { try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(300); } }
  }
}
function documentFor(key) {
  const lv = { ...LEVELS[key], key };
  const pages = key === 'beginner' ? beginnerPages() : key === 'intermediate' ? intermediatePages() : advancedPages();
  const total = pages.length;
  const toc = pages.map(([t], i) => [t, i + 1]);
  const body = pages.map(([name, html], i) => `<section class="page">${header(lv)}<div class="pb">${i === 0 ? titleBand(lv, toc) : ''}${html}</div>${footer(lv, name, i + 1, total)}</section>`).join('');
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
  const bad = await overflowOf(pathToFileURL(htmlFile).href, path.join(tmp, 'profile-check-' + key));
  const fatal = bad.filter(b => /^\d+:(pb|box|bs|sit) /.test(b));
  if (bad.length) console.warn(`${key}: content does not fit in ${bad.join(', ')}`);
  if (fatal.length) throw new Error(`${key}: page content overflows (${fatal.join(', ')}) — make it smaller.`);
  const printed = (readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  if (printed !== pages) throw new Error(`${key}: expected ${pages} pages, printed ${printed} — some page overflows.`);
  manifest.guides.push({ level: key, title: lv.title, sub: lv.sub, for: lv.for, file: `/downloads/rubik/${name}`, pages, kb: Math.round(statSync(pdf).size / 1024) });
  console.log(`${name}: ${pages} pages, ${Math.round(statSync(pdf).size / 1024)} KB${keepHtml ? ` (HTML: ${htmlFile})` : ''}`);
}
for (const f of readdirSync(outDir)) if (/^innolab-rubik-.*-v[\d.]+\.pdf$/.test(f) && !f.endsWith(`-v${VERSION}.pdf`)) { rmSync(path.join(outDir, f)); console.log('removed old', f); }
writeFileSync(path.join(root, 'lib', 'rubik-guide.json'), JSON.stringify(manifest, null, 2) + '\n');
if (!keepHtml) for (const key of Object.keys(LEVELS)) rmSync(path.join(tmp, `${LEVELS[key].file}.html`), { force: true });
