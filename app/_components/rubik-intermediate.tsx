"use client";
import type { ReactNode } from "react";
import { intermediate, type LessonItem } from "@/lib/rubik-lessons.mjs";
import AlgPlayer from "./rubik-alg-player";
import OllGuide from "./rubik-hold";

export const MID = intermediate();
const Svg = ({ svg, className }: { svg: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
export const MID_SECTIONS = [
  { id: "mid-cfop", label: "CFOP" },
  { id: "mid-f2l", label: "F2L" },
  { id: "mid-oll", label: "OLL 2 харц" },
  { id: "mid-pll", label: "PLL 2 харц" },
  { id: "mid-plan", label: "Төлөвлөгөө" },
];

/** Intermediate level: CFOP with F2L and the 4-look last layer. Cards come from the page (marks, big view). */
export default function IntermediateGuide({ cards, pdf }: { cards: (items: LessonItem[], grid?: string) => ReactNode; pdf?: { file: string; kb: number } }) {
  return (
    <div className="rc-b">
      <section className="rc-b-hero" id="mid-cfop">
        <h2>Дунд шат: CFOP арга</h2>
        <p>Анхан шатны 7 алхмыг 4 том алхам болгож, нүүдлийг 2 дахин цөөрүүлнэ. Эхлээд <b>16 алгоритм</b>-тай «4 харцын» сүүлийн давхаргаар эхэлж, F2L-ийг ойлгож сурна. Зорилго — 1 минутаас доош.</p>
        {pdf && <p><a className="rc-b-pdf" href={pdf.file} download>Хэвлэх хувилбар (PDF, {pdf.kb} KB)</a></p>}
      </section>
      <section className="rc-b-box">
        <h3>4 үе шат</h3>
        <div className="rc-m-stages">
          {MID.stages.map(s => <figure key={s.title}><Svg svg={s.svg} /><figcaption><b>{s.title}</b> {s.text}</figcaption></figure>)}
        </div>
      </section>
      <div className="rc-b-two">
        <section className="rc-b-box">
          <h3>Загалмай (Cross)</h3>
          <ul className="rc-b-tips">
            <li>15 секундын ажиглалтаар загалмайгаа бүтэн төлөвлө.</li>
            <li>Цэцэг хийхгүй, шууд доод талд нь угсар — нүүдэл 2 дахин цөөрнө.</li>
            <li>Ирмэгүүдийн дарааллыг хажуугийн төвүүдээр шалга.</li>
          </ul>
          <h3>Хурд нэмэх</h3>
          <ul className="rc-b-tips">
            <li>Алгоритмыг хурууны нүүдлээр хий, бүтэн гараар биш.</li>
            <li>Нэг хосыг оруулж байхдаа дараагийн хосыг хай (look-ahead).</li>
            <li>Удаан боловч зогсолтгүй эвлүүлэх нь тасалдалтайгаас хурдан.</li>
          </ul>
        </section>
        <section className="rc-b-box">
          <h3>Нэмэлт тэмдэглэгээ</h3>
          <dl className="rc-m-nota">{MID.notation.map(([m, d]) => <div key={m}><dt>{m}</dt><dd>{d}</dd></div>)}</dl>
        </section>
      </div>

      <section className="rc-b-box" id="mid-f2l">
        <h3>F2L: булан + ирмэгийг хос болгоод оруулах</h3>
        <p>Анхан шатны 2, 3-р алхмыг нэг дор хийнэ: цагаан булан ба түүний дунд ирмэгийг дээд давхаргад хос болгож, дараа нь үүрэнд оруулна. Бүх тохиолдол эдгээр 4 энгийн оруулалт руу хөтөлдөг. Саарал — дээд давхаргын хамаагүй хэсэг.</p>
        {cards(MID.basics, "rc-m-grid4")}
      </section>
      <section className="rc-b-box">
        <h3>Жишээ: F2L 17-г алхам алхмаар</h3>
        <div className="rc-m-walk">
          <AlgPlayer play={MID.walk} />
          <ol className="rc-b-how">
            <li><code>R U2 R&apos;</code> — буланг эргүүлж, ирмэгээс салгана.</li>
            <li><code>U&apos;</code> — хосыг үүрийн дээр авчирна.</li>
            <li><code>R U R&apos;</code> — хосыг үүрэнд оруулна.</li>
          </ol>
        </div>
      </section>
      <section className="rc-b-box">
        <h3>F2L — баруун урд үүр, 41 тохиолдол</h3>
        <p className="rc-b-note">Зураг дээр дарж томоор харна, дугуйг дарж тэмдэглэнэ. Зүүн үүрийнх нь «Ахисан шат»-д бий.</p>
        {cards(MID.f2l)}
      </section>

      <section className="rc-b-box" id="mid-oll">
        <h3>OLL-ийг ямар байрлалаас эхлэх вэ</h3>
        <OllGuide />
      </section>
      <section className="rc-b-box">
        <h3><span className="rc-sn">1</span> OLL ирмэг — шар загалмай</h3>
        <p className="rc-b-note">Зөвхөн дээд 4 ирмэгийг хар, булангуудыг тоохгүй. Анхаар: L-ийг энд <b>урд, баруун</b> талд барина (анхан шатанд ар, зүүн талд барьдаг байсан), алгоритм нь жижиг <code>f</code>-ээр эхэлнэ.</p>
        {cards(MID.ollEdges, "rc-m-grid4")}
        <h3><span className="rc-sn">2</span> OLL булан — дээд тал бүтэн шар</h3>
        <p className="rc-b-note">Шар загалмай гарсны <b>дараа</b> л хийнэ. Зурагтай яг адил болтол U-г эргүүл, хажуугийн шар зураасыг сайн хар. Зураг дээр дарвал эхлэх байрлал, нүүдэл бүрийг харуулна.</p>
        {cards(MID.ollCorners, "rc-m-grid4")}
      </section>
      <section className="rc-b-box" id="mid-pll">
        <h3><span className="rc-sn">3</span> PLL булан — «гэрэл» хай</h3>
        <p className="rc-b-note"><b>Гэрэл</b> — нэг талын 2 булан ижил өнгөтэй. Тэр талыг <b>зүүн</b> талд барьж T хий. Аль ч талд гэрэл байхгүй бол Y хий. 4 талд гэрэлтэй бол булан бэлэн.</p>
        {cards(MID.pllCorners, "rc-m-grid4")}
        <h3><span className="rc-sn">4</span> PLL ирмэг</h3>
        {cards(MID.pllEdges, "rc-m-grid4")}
      </section>
      <section className="rc-b-box" id="mid-plan">
        <h3>Сурах төлөвлөгөө</h3>
        <ol className="rc-b-how">
          <li><b>1-р долоо хоног.</b> Загалмайг доод талд, 8 хүртэл нүүдлээр.</li>
          <li><b>2–3-р долоо хоног.</b> F2L: эхлээд 1–4, дараа нь бүлэг бүрээс өдөрт 3–4 тохиолдол.</li>
          <li><b>4-р долоо хоног.</b> 2 харцын OLL (10 алгоритм).</li>
          <li><b>5-р долоо хоног.</b> 2 харцын PLL (6 алгоритм). Зорилго: 1 минутаас доош.</li>
          <li><b>Дараа нь.</b> «Ахисан шат»: бүтэн OLL 57, PLL 21, зүүн үүрийн F2L.</li>
        </ol>
      </section>
    </div>
  );
}
