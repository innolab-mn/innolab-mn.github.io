"use client";
import { ollGuide, ollHold, specialMoves, type LessonItem } from "@/lib/rubik-lessons.mjs";

export const OLL_GUIDE = ollGuide();
const Html = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

/** An algorithm with its small-letter and slice moves marked, so f is not read as F. */
export function Alg({ alg }: { alg: string }) {
  return <>{alg.split(" ").map((m, i) => <span key={i}>{i ? " " : ""}{/^[rludfbMES]/.test(m) ? <u className="rc-wide">{m}</u> : m}</span>)}</>;
}

/** A top view with its sides named: the bottom of the picture is the side facing you. */
export function HoldPic({ svg }: { svg: string }) {
  return (
    <div className="rc-hold-pic">
      <span className="b">ар</span><span className="l">зүүн</span>
      <div dangerouslySetInnerHTML={{ __html: svg }} />
      <span className="r">баруун</span><span className="f">▲ УРД (танд харсан тал)</span>
    </div>
  );
}

/** Where one case starts: what must be yellow on each side, and the moves that are easy to misread. */
export function CaseHold({ it }: { it: LessonItem }) {
  const special = specialMoves(it.alg);
  return (
    <div className="rc-hold-case">
      {it.set === "oll" ? <OllSides it={it} />
        : it.set === "pll" ? <p><b>Барих:</b> дээд тал бүтэн шар. Зургийн доод тал = урд тал. U-г эргүүлж хажуугийн өнгөний хэв маягийг зурагтай адил болго. Өнгө нь өөр байж болно, аль нь хоорондоо ижил байх нь чухал.</p>
        : it.set === "f2l" || it.set === "f2lm" ? <p><b>Барих:</b> шар төв дээшээ, хоосон үүр <b>{it.set === "f2l" ? "баруун" : "зүүн"} урд</b> доод талд. U-г эргүүлж булан, ирмэгийг зурагтай адил байрлуул.</p>
        : null}
      {special.length > 0 && (
        <ul className="rc-hold-moves">{special.map(s => <li key={s.move}><code>{s.move}</code> {s.words}</li>)}</ul>
      )}
    </div>
  );
}
function OllSides({ it }: { it: LessonItem }) {
  const h = ollHold(it);
  return (
    <>
      <p><b>Эхлэх байрлал.</b> U-г эргүүлж хажуугийн шарыг ингэж тааруул:</p>
      <dl className="rc-hold-sides">{h.sides.map(s => <div key={s.side} className={s.yellow === "—" ? undefined : "on"}><dt>{s.side}</dt><dd>{s.yellow === "—" ? "шар байхгүй" : s.yellow}</dd></div>)}</dl>
      <p>{h.also || "Зөвхөн энэ байрлалаас ажиллана."}{it.id.startsWith("ll-e") ? " Булангуудын шарыг энэ үед тоохгүй." : ""}</p>
    </>
  );
}

/** The general explanation: how to hold the cube for OLL and what to check when yellow does not come out. */
export default function OllGuide() {
  return (
    <div className="rc-hold">
      <ol className="rc-b-how">{OLL_GUIDE.steps.map(s => <li key={s}><Html html={s} /></li>)}</ol>
      <div className="rc-hold-ex">
        {OLL_GUIDE.example.map(e => (
          <figure key={e.svg} className={e.ok ? "ok" : "no"}>
            <div dangerouslySetInnerHTML={{ __html: e.svg }} />
            <figcaption><b aria-hidden="true">{e.ok ? "✓" : "✗"}</b> {e.text}</figcaption>
          </figure>
        ))}
      </div>
      <p className="rc-b-note"><Html html={OLL_GUIDE.exampleText} /></p>
      <h4>Шар нийлэхгүй бол</h4>
      <ul className="rc-b-tips">{OLL_GUIDE.fixes.map(s => <li key={s}><Html html={s} /></li>)}</ul>
    </div>
  );
}
