"use client";
import { beginnerIntro, beginnerSteps } from "@/lib/rubik-lessons.mjs";
import AlgPlayer from "./rubik-alg-player";

const INTRO = beginnerIntro();
export const STEPS = beginnerSteps();
const Svg = ({ svg, className }: { svg: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
const Html = ({ html, as: Tag = "span" }: { html: string; as?: "span" | "p" | "li" }) => <Tag dangerouslySetInnerHTML={{ __html: html }} />;

/** Beginner level: step 0 is "before you start", 1..7 the layer-by-layer method. */
export default function BeginnerGuide({ step, go, done, toggleDone, pdf }: {
  step: number; go: (n: number) => void; done: number[]; toggleDone: (n: number) => void; pdf?: { file: string; kb: number };
}) {
  const nav = (
    <div className="rc-b-nav">
      {step > 0 ? <button type="button" onClick={() => go(step - 1)}>‹ {step === 1 ? "Эхлэхийн өмнө" : `${step - 1}-р алхам`}</button> : <span />}
      {step < STEPS.length ? <button type="button" className="rc-b-next" onClick={() => go(step + 1)}>{step === 0 ? "1-р алхмаас эхлэх" : `${step + 1}-р алхам`} ›</button>
        : <button type="button" className="rc-b-next" onClick={() => go(-1)}>Дунд шат руу ›</button>}
    </div>
  );

  if (step === 0) return (
    <div className="rc-b">
      <section className="rc-b-hero">
        <h2>Рубик шоог 7 алхмаар эвлүүлэх</h2>
        <p>Огт мэдэхгүй хүнд зориулсан давхарга давхаргаар эвлүүлэх арга. Нийт <b>5 богино алгоритм</b> цээжлэхэд хангалттай. Алхам бүрт зурагтай жишээ байгаа: <b>▶ Тоглуулах</b> дарж нүүдэл бүрийг хараад шоон дээрээ давтаарай.</p>
        {pdf && <p><a className="rc-b-pdf" href={pdf.file} download>Хэвлэх хувилбар (PDF, {pdf.kb} KB)</a></p>}
      </section>
      <section className="rc-b-box">
        <h3>7 алхам — алхам бүрийн дараа шоо ийм болно</h3>
        <ol className="rc-b-prog">
          {STEPS.map(s => (
            <li key={s.n}><button type="button" onClick={() => go(s.n)}>
              <Svg svg={s.result} className="rc-b-fig" /><span><b>{s.n}.</b> {s.title}{done.includes(s.n) && " ✓"}</span>
            </button></li>
          ))}
        </ol>
        <p className="rc-b-note">Саарал хэсэг — тухайн алхамд хамаагүй. 1, 2-р зураг шоог доороос нь харсан байдал.</p>
      </section>
      <div className="rc-b-two">
        <section className="rc-b-box">
          <h3>Шоог барих</h3>
          <p><b>Шар төв дээшээ, цагаан төв доошоо</b> харуулж барина. Таны өөдөөс харсан тал нь <b>урд тал</b>.</p>
          <p>Төвүүд хэзээ ч байраа солихгүй тул <b>нүүр бүрийн өнгийг төв нь заана</b>.</p>
          <ul className="rc-b-pairs">
            {INTRO.pairs.map(([a, an, b, bn]) => <li key={an}><i style={{ background: a }} />{an} ↔ <i style={{ background: b }} />{bn}</li>)}
          </ul>
        </section>
        <section className="rc-b-box">
          <h3>Шооны хэсгүүд</h3>
          <div className="rc-b-row3">
            {INTRO.pieces.map(p => <figure key={p.title}><Svg svg={p.svg} /><figcaption><b>{p.title}</b> {p.text}</figcaption></figure>)}
          </div>
        </section>
      </div>
      <section className="rc-b-box">
        <h3>Тэмдэглэгээ: үсэг бүр нэг талыг 90° эргүүлнэ</h3>
        <p>Үсэг дангаараа — тэр талыг <b>өөдөөс нь харахад цагийн зүүний дагуу</b>. <b>&apos;</b> (зураас) — эсрэг. <b>2</b> — 2 удаа (180°). Алгоритмыг зүүнээс баруун тийш нэг нэгээр нь хийнэ.</p>
        <div className="rc-b-moves">
          {INTRO.moves.map(m => <figure key={m.move}><Svg svg={m.svg} /><figcaption><b>{m.move}</b> {m.words}</figcaption></figure>)}
        </div>
      </section>
      <section className="rc-b-box">
        <h3>Хэрхэн суралцах вэ</h3>
        <ul className="rc-b-tips">
          <li>Алхам бүрийг тусад нь дасгал хий. Тухайн алхмыг чадсан бол «Чадлаа» дарж тэмдэглээрэй.</li>
          <li>Алгоритмыг эхлээд удаан, үсэг бүрийг чангаар хэлж хий. Хэдэн удаа давтахад гар өөрөө санана.</li>
          <li>Алхам дуусахад өмнөх алхам эвдрээгүй эсэхийг шалга. Төөрвөл эхний алхмаас дахин эхэл.</li>
          <li>Өдөр бүр 10–15 минут дасгал хийхэд 1–2 долоо хоногт бүтэн эвлүүлдэг болно.</li>
        </ul>
      </section>
      {nav}
    </div>
  );

  const s = STEPS[step - 1], isDone = done.includes(s.n);
  return (
    <div className="rc-b">
      <section className="rc-b-head">
        <p className="rc-b-kicker">Алхам {s.n} / {STEPS.length}</p>
        <h2>{s.title}</h2>
        <button type="button" className={"rc-b-done" + (isDone ? " on" : "")} aria-pressed={isDone} onClick={() => toggleDone(s.n)}>
          {isDone ? "✓ Чадсан" : "Чадлаа гэж тэмдэглэх"}
        </button>
      </section>
      <div className="rc-b-two">
        <section className="rc-b-box rc-b-goal">
          <Svg svg={s.result} className="rc-b-fig" />
          <div><h3>Зорилго</h3><Html as="p" html={s.goal} /></div>
        </section>
        <section className="rc-b-box">
          <h3>Хийх зүйл</h3>
          <ol className="rc-b-how">{s.how.map((h, k) => <Html key={k} as="li" html={h} />)}</ol>
        </section>
      </div>
      <section className="rc-b-cases">
        {s.cases.map(c => (
          <article key={c.title} className="rc-b-case">
            <h3>{c.title}</h3>
            {c.note && <p className="rc-b-note">{c.note}</p>}
            <div className="rc-b-case-body">
              {c.top && <figure className="rc-b-top"><Svg svg={c.top} /><figcaption>{c.play ? "Дээрээс нь харахад" : ""}</figcaption></figure>}
              {c.play && <AlgPlayer play={c.play} />}
            </div>
            {c.play && <p className="rc-b-alg"><code>{c.play.alg}</code>{c.play.times && c.play.times > 1 ? <b> × {c.play.times}</b> : null}</p>}
          </article>
        ))}
      </section>
      {s.tips.length > 0 && (
        <section className="rc-b-box rc-b-tipbox">
          <h3>Зөвлөгөө</h3>
          <ul className="rc-b-tips">{s.tips.map((t, k) => <Html key={k} as="li" html={t} />)}</ul>
        </section>
      )}
      {s.n === STEPS.length && (
        <section className="rc-b-box rc-b-win">
          <h3>Баяр хүргэе!</h3>
          <p>Шоогоо бүтэн эвлүүлж чадлаа. Timer-ээр хугацаагаа хэмжиж, 2 минутаас доош болсон бол <b>Дунд шат</b>-аар CFOP аргыг сур.</p>
        </section>
      )}
      {nav}
    </div>
  );
}
