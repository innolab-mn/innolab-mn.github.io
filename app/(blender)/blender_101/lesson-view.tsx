"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { lessons } from "./lessons";
import type { Block, NodeModel, Picture, Section } from "./lessons/types";
import { inline } from "./inline-text";
import MaterialLab from "./material-lab";
import ModelSteps from "./model-steps";
import { nodeModels } from "./node-models";
import NodeSteps from "./node-steps";
import ScreenMap from "./screen-map";
import ViewportPractice from "./viewport-practice";

function Figure({ picture, title }: { picture: Picture; title?: string }) {
  return (
    <figure style={{ maxWidth: picture.width }}>
      <img src={picture.src} width={picture.width} height={picture.height} alt={picture.alt} loading="lazy" />
      {(title || picture.caption) && (
        <figcaption>{title && <strong>{title}. </strong>}{picture.caption}</figcaption>
      )}
    </figure>
  );
}

const isNodeModel = (name: string): name is NodeModel => name in nodeModels;

function LessonBlock({ block }: { block: Block }) {
  switch (block.type) {
    case "text": return <p>{inline(block.text)}</p>;
    case "heading": return <h4>{block.text}</h4>;
    case "note": return <p className="note"><strong>{block.label}.</strong> {inline(block.text)}</p>;
    case "list": {
      const items = block.items.map((item, i) => <li key={i}>{inline(item)}</li>);
      return block.ordered ? <ol start={block.start}>{items}</ol> : <ul>{items}</ul>;
    }
    case "table":
      return (
        <div className="table-wrap">
          <table>
            <thead><tr>{block.head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
            <tbody>{block.rows.map((row, i) => <tr key={i}>{row.map((cell, k) => <td key={k}>{inline(cell)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case "image": return <Figure picture={block} />;
    case "gallery":
      return <div className="gallery">{block.items.map((item) => <Figure key={item.src} picture={item} title={item.title} />)}</div>;
    case "more":
      return (
        <details className="more">
          <summary>{block.title}</summary>
          {block.blocks.map((item, i) => <LessonBlock key={i} block={item} />)}
        </details>
      );
    case "files":
      return (
        <ul className="files">
          {block.items.map((item) => <li key={item.href}><a href={item.href} download>{item.name}</a></li>)}
        </ul>
      );
    case "quiz":
      return (
        <div className="quiz">
          {block.items.map((item) => (
            <details key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>
          ))}
        </div>
      );
    case "widget":
      if (block.name === "screen-map") return <ScreenMap />;
      if (block.name === "practice") return <ViewportPractice />;
      if (block.name === "material-lab") return <MaterialLab />;
      if (isNodeModel(block.name)) return <NodeSteps name={block.name} />;
      return <ModelSteps name={block.name} />;
  }
}

function DoneCheck({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <label className="done">
      <input type="checkbox" checked={checked} onChange={onChange} />
      Энэ хэсгийг ойлголоо
    </label>
  );
}

const lessonFromHash = () =>
  Math.max(0, lessons.findIndex((lesson) => location.hash.slice(1).split("-")[0] === lesson.id));

export default function LessonView({ memberId }: { memberId: string }) {
  const [active, setActive] = useState(lessonFromHash);
  const [done, setDone] = useState<string[]>([]);
  const [outline, setOutline] = useState(false);
  const [opened, setOpened] = useState(() => [location.hash.slice(1)]);
  const tabs = useRef<HTMLElement>(null);
  const lesson = lessons[active];
  const core = lesson.sections.filter((section) => !section.extra);
  const extras = lesson.sections.filter((section) => section.extra);
  const storageKey = `innolab-blender-101:${memberId}`;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) setDone(saved.filter((id) => typeof id === "string"));
    } catch { /* Хадгалсан явц уншигдахгүй бол шинээр эхэлнэ. */ }
  }, [storageKey]);
  useEffect(() => {
    const changed = () => {
      setActive(lessonFromHash());
      setOutline(false);
      // Хураалттай хэсэг рүү холбоосоор орвол шууд нээнэ.
      setOpened((old) => [...old, location.hash.slice(1)]);
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  // Хичээл солигдсоны дараа л хаягт заасан хэсэг хуудсанд бий болно.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [active]);

  // Нарийн цонхонд табууд багтахгүй тул нээлттэй хичээлийн табыг голлуулна.
  useEffect(() => {
    const bar = tabs.current!, tab = bar.children[active] as HTMLElement;
    bar.scrollLeft = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2;
  }, [active]);

  function toggle(id: string) {
    const next = done.includes(id) ? done.filter((item) => item !== id) : [...done, id];
    setDone(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Энэ удаад л хадгалагдана. */ }
  }
  const finished = core.filter((section) => done.includes(section.id)).length;
  const upcoming = core.find((section) => !done.includes(section.id));
  const nextLesson = lessons[active + 1];
  const groups: { name?: string; sections: Section[] }[] = [];
  for (const section of core) {
    if (section.group || !groups.length) groups.push({ name: section.group, sections: [section] });
    else groups[groups.length - 1].sections.push(section);
  }
  const outlineItem = (section: Section) => (
    <li key={section.id} className={done.includes(section.id) ? "is-done" : undefined}>
      <a href={`#${section.id}`} onClick={() => { setOutline(false); setOpened([...opened, section.id]); }}>
        {section.title}
        {done.includes(section.id) && <span className="sr-only"> (ойлгосон)</span>}
      </a>
    </li>
  );

  return (
    <>
      <nav className="tabs" aria-label="Хичээлүүд" ref={tabs}>
        {lessons.map((item, i) => (
          <a key={item.id} href={`#${item.id}`} aria-current={i === active ? "page" : undefined}>
            {i + 1}. {item.title}
          </a>
        ))}
      </nav>
      <div className="areas">
        <main className="editor">
          <article key={lesson.id}>
            <header className="lesson-head" id={lesson.id}>
              <h2>{lesson.title}</h2>
              <p>{lesson.summary}</p>
            </header>
            {lesson.intro.map((block, i) => <LessonBlock key={i} block={block} />)}
            {core.map((section) => (
              <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
                <h3 id={`${section.id}-title`}>{section.title}</h3>
                {section.blocks.map((block, i) => <LessonBlock key={i} block={block} />)}
                <DoneCheck checked={done.includes(section.id)} onChange={() => toggle(section.id)} />
              </section>
            ))}
            {extras.length > 0 && (
              <section aria-labelledby={`${lesson.id}-extras`}>
                <h3 id={`${lesson.id}-extras`}>Цөөн хэрэглэдэг</h3>
                <p>Эхний удаад эднийг алгасаарай. Хэрэг болсон үедээ нээж уншина.</p>
                {extras.map((section) => (
                  <details
                    key={section.id} id={section.id} className="extra" open={opened.includes(section.id)}
                    onToggle={({ currentTarget: { open } }) => setOpened((old) => open ? [...old, section.id] : old.filter((id) => id !== section.id))}
                  >
                    <summary><strong>{section.title}</strong><span>{section.extra}</span></summary>
                    {section.blocks.map((block, i) => <LessonBlock key={i} block={block} />)}
                    <DoneCheck checked={done.includes(section.id)} onChange={() => toggle(section.id)} />
                  </details>
                ))}
              </section>
            )}
            {nextLesson && <a className="primary next-lesson" href={`#${nextLesson.id}`}>Дараагийн хичээл: {nextLesson.title}</a>}
            <footer className="source">
              Энэ хичээл нь <a href="https://projects.blender.org/blender/documentation">Blender Documentation Team</a>-ийн{" "}
              <a href="https://docs.blender.org/manual/en/latest/">Blender Manual</a>-д үндэслэв. Эх бичвэр, зургууд{" "}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> лицензтэй. InnoLab чөлөөтэй
              орчуулж, хураангуйлж, зургийн форматыг өөрчилж, дасгал, асуулт нэмсэн. Энэ орчуулга мөн CC BY-SA 4.0 лицензтэй.
            </footer>
          </article>
        </main>
        <aside className={outline ? "outliner is-open" : "outliner"}>
          <button type="button" aria-expanded={outline} aria-controls="lesson-outline" onClick={() => setOutline(!outline)}>
            Хичээлийн агуулга
          </button>
          <nav id="lesson-outline" aria-label="Хичээлийн агуулга">
            {groups.map(({ name, sections }) => (
              <Fragment key={sections[0].id}>
                {name && <h4>{name}</h4>}
                <ol>{sections.map(outlineItem)}</ol>
              </Fragment>
            ))}
            {extras.length > 0 && (
              <details>
                <summary>Цөөн хэрэглэдэг ({extras.length})</summary>
                <ol>{extras.map(outlineItem)}</ol>
              </details>
            )}
          </nav>
        </aside>
      </div>
      <div className="statusbar">
        <span role="status">{finished} / {core.length} хэсэг ойлгосон</span>
        <progress value={finished} max={core.length} aria-label="Хичээлийн явц" />
        {upcoming && <a href={`#${upcoming.id}`}>Үргэлжлүүлэх: {upcoming.title}</a>}
      </div>
    </>
  );
}
