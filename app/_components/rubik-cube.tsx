"use client";
import { useEffect, useMemo, useState } from "react";
import * as C from "@/lib/rubik-cube.mjs";
import guide from "@/lib/rubik-guide.json";

type Item = { id: string; set: string; grp: string; short: string; name: string; alg: string; two?: boolean };
type Mark = 0 | 1 | 2; // 0 new, 1 learning, 2 memorized
const SETS = [
  { key: "oll", label: "OLL", note: "Дээд талыг шар болгох" },
  { key: "pll", label: "PLL", note: "Дээд давхаргыг байранд нь" },
  { key: "f2l", label: "F2L баруун", note: "Баруун урд үүр" },
  { key: "f2lm", label: "F2L зүүн", note: "Зүүн урд үүр (толин тусгал)" },
] as const;
type SetKey = (typeof SETS)[number]["key"];
const FILTERS = [
  { key: "all", label: "Бүгд" },
  { key: "new", label: "Шинэ" },
  { key: "learning", label: "Сурч байна" },
  { key: "done", label: "Цээжилсэн" },
  { key: "two", label: "2 харц" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];
const MARK_LABEL = ["Шинэ", "Сурч байна", "Цээжилсэн"];
const MARKS_KEY = "innolab-rubik-marks-v1", VIEW_KEY = "innolab-rubik-view-v1";
const LEVEL_SHORT: Record<string, string> = { beginner: "Анхан", intermediate: "Дунд", advanced: "Ахисан" };

const ALL: Record<SetKey, Item[]> = { oll: C.ollItems(), pll: C.pllItems(), f2l: C.f2lItems(), f2lm: C.f2lItems(true) };
const svgCache = new Map<string, string>();
const svgOf = (it: Item) => {
  if (!svgCache.has(it.id)) svgCache.set(it.id, C.caseSvg(it));
  return svgCache.get(it.id)!;
};

export default function RubikCube() {
  const [set, setSet] = useState<SetKey>("oll");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [marks, setMarks] = useState<Record<string, Mark>>({});

  // saved marks and view are read after mount, so the server HTML and the first render match
  useEffect(() => {
    try {
      const m = JSON.parse(localStorage.getItem(MARKS_KEY) || "{}");
      if (m && typeof m === "object") setMarks(m);
      const v = JSON.parse(localStorage.getItem(VIEW_KEY) || "{}");
      if (SETS.some(s => s.key === v.set)) setSet(v.set);
      if (FILTERS.some(f => f.key === v.filter)) setFilter(v.filter);
    } catch {}
  }, []);
  const saveView = (next: { set?: SetKey; filter?: FilterKey }) => {
    try { localStorage.setItem(VIEW_KEY, JSON.stringify({ set, filter, ...next })); } catch {}
  };
  const cycle = (id: string) => setMarks(prev => {
    const next = { ...prev }, m = (((prev[id] || 0) + 1) % 3) as Mark;
    if (m) next[id] = m; else delete next[id];
    try { localStorage.setItem(MARKS_KEY, JSON.stringify(next)); } catch {}
    return next;
  });

  const items = ALL[set];
  const shown = useMemo(() => items.filter(it => {
    const m = marks[it.id] || 0;
    return filter === "all" || (filter === "new" && m === 0) || (filter === "learning" && m === 1) || (filter === "done" && m === 2) || (filter === "two" && it.two);
  }), [items, marks, filter]);
  const count = (key: SetKey, m: Mark) => ALL[key].filter(it => (marks[it.id] || 0) === m).length;
  const hasTwo = items.some(it => it.two);

  // one continuous grid: a small label cell starts each group
  const cells: React.ReactNode[] = [];
  let group = "";
  for (const it of shown) {
    if (it.grp !== group) {
      group = it.grp;
      const n = shown.filter(x => x.grp === group).length;
      cells.push(<div className="rc-gl" key={"g-" + group}><b>{group}</b><small>{n}</small></div>);
    }
    const m = marks[it.id] || 0;
    cells.push(
      <article className={"rc-card m" + m} key={it.id}>
        <div className="rc-hd">
          <b className={it.two ? "two" : undefined} title={it.two ? "2 харцын алгоритм" : undefined}>{it.short}</b>
          {it.name && <span>{it.name}</span>}
          <button type="button" className="rc-mark" onClick={() => cycle(it.id)} aria-label={`${it.short}: ${MARK_LABEL[m]}. Дарж солих`} title={MARK_LABEL[m]}>
            <span aria-hidden="true">{m === 2 ? "✓" : m === 1 ? "…" : ""}</span>
          </button>
        </div>
        <div className="rc-pic" dangerouslySetInnerHTML={{ __html: svgOf(it) }} />
        <p className="rc-alg">{it.alg}</p>
      </article>,
    );
  }

  return (
    <div className="rc-root">
      <header className="rc-top">
        <a className="rc-brand" href="/"><img src="/assets/innolab_logo.svg" alt="InnoLab нүүр хуудас" width={72} height={38} /></a>
        <h1>Рубик шооны загварууд</h1>
        <nav className="rc-dl" aria-label="PDF гарын авлага">
          <span>PDF {guide.version}:</span>
          {guide.guides.map(g => <a key={g.level} href={g.file} download title={`${g.title} · ${g.pages} хуудас · ${g.kb} KB`}>{LEVEL_SHORT[g.level] || g.title}</a>)}
        </nav>
      </header>
      <div className="rc-bar">
        <div className="rc-tabs" role="tablist" aria-label="Алгоритмын бүлэг">
          {SETS.map(s => (
            <button key={s.key} type="button" role="tab" aria-selected={set === s.key} title={s.note}
              onClick={() => { setSet(s.key); saveView({ set: s.key }); }}>
              {s.label} <small>{count(s.key, 2)}/{ALL[s.key].length}</small>
            </button>
          ))}
        </div>
        <div className="rc-filters" aria-label="Шүүлтүүр">
          {FILTERS.filter(f => f.key !== "two" || hasTwo).map(f => (
            <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => { setFilter(f.key); saveView({ filter: f.key }); }}>
              {f.label}{f.key === "new" ? ` ${count(set, 0)}` : f.key === "learning" ? ` ${count(set, 1)}` : f.key === "done" ? ` ${count(set, 2)}` : ""}
            </button>
          ))}
        </div>
        <p className="rc-help">Карт дээрх дугуйг дарж тэмдэглэнэ: <i className="rc-dot m1">…</i> сурч байна, <i className="rc-dot m2">✓</i> цээжилсэн. Шар дугаар — 2 харцын алгоритм. Тэмдэглэгээ энэ төхөөрөмжид хадгалагдана.</p>
      </div>
      <main className="rc-grid" role="tabpanel">
        {cells.length ? cells : <p className="rc-empty">Энэ шүүлтүүрт тохирох алгоритм алга.</p>}
      </main>
      <footer className="rc-foot">
        <span>InnoLab · {guide.site} · Утас <a href={`tel:+976${guide.phone}`}>{guide.phone}</a></span>
        <span>Тэмдэглэгээ: R L U D F B — 90° цагийн зүүгээр, &apos; — эсрэг, 2 — 180°, r — 2 давхарга, M — дунд давхарга, x y z — бүтэн шоо</span>
      </footer>
    </div>
  );
}
