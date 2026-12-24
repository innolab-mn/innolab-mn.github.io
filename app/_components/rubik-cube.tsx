"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as C from "@/lib/rubik-cube.mjs";
import guide from "@/lib/rubik-guide.json";
import { beginnerTemplates, playOf, type Play } from "@/lib/rubik-lessons.mjs";
import RubikTimer, { type TimerControl } from "./rubik-timer";
import BeginnerGuide, { STEPS } from "./rubik-beginner";
import IntermediateGuide, { MID, MID_SECTIONS } from "./rubik-intermediate";
import AlgPlayer from "./rubik-alg-player";
import OllGuide, { Alg, CaseHold, HoldPic } from "./rubik-hold";

type Item = { id: string; set: string; grp: string; short: string; name: string; alg: string; two?: boolean; svg?: string; play?: Play };
type Mark = 0 | 1 | 2; // 0 new, 1 learning, 2 memorized
const LEVELS = [
  { key: "beginner", label: "Анхан шат", sub: "7 алхам" },
  { key: "intermediate", label: "Дунд шат", sub: "CFOP" },
  { key: "advanced", label: "Ахисан шат", sub: "Бүх алгоритм" },
] as const;
type Level = (typeof LEVELS)[number]["key"];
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
type Size = "s" | "l";
const MARK_LABEL = ["Шинэ", "Сурч байна", "Цээжилсэн"];
const MARKS_KEY = "innolab-rubik-marks-v1", VIEW_KEY = "innolab-rubik-view-v1", BEGIN_KEY = "innolab-rubik-begin-v1", HOLD_KEY = "innolab-rubik-hold-v1";
const LEVEL_SHORT: Record<string, string> = { beginner: "Анхан", intermediate: "Дунд", advanced: "Ахисан" };

const ALL: Record<SetKey, Item[]> = { oll: C.ollItems(), pll: C.pllItems(), f2l: C.f2lItems(), f2lm: C.f2lItems(true) };
// template menu while the timer is used: the beginner steps and the 4-look set come first
const PSETS = [
  { key: "begin", label: "7 алхам" },
  { key: "four", label: "4 харц" },
  ...SETS.map(s => ({ key: s.key, label: s.label })),
] as const;
type PSetKey = (typeof PSETS)[number]["key"];
const PITEMS: Record<PSetKey, Item[]> = { begin: beginnerTemplates(), four: MID.fourLook, ...ALL };
const PSET_OF: Record<Level, PSetKey> = { beginner: "begin", intermediate: "four", advanced: "oll" };
const SET_LABEL: Record<string, string> = { ...Object.fromEntries(SETS.map(s => [s.key, s.label])), b: "Алхам" };
const svgCache = new Map<string, string>();
const svgOf = (it: Item) => {
  if (it.svg) return it.svg;
  if (!svgCache.has(it.id)) svgCache.set(it.id, C.caseSvg(it));
  return svgCache.get(it.id)!;
};
// Mongolian Cyrillic in Latin letters, so "sune" also finds "Сүнэ"
const LAT: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", ө: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ү: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
const latin = (s: string) => s.replace(/[а-яёөү]/g, c => LAT[c] ?? c);
const hay = new Map<string, string>();
// "21" finds 21 (and 2x while typing); other text looks in number, name and group
const matches = (it: Item, q: string) => {
  if (/^\d+$/.test(q)) return it.short.startsWith(q);
  if (!hay.has(it.id)) { const h = (it.short + " " + it.name + " " + it.grp).toLowerCase(); hay.set(it.id, h + " " + latin(h)); }
  return hay.get(it.id)!.includes(q);
};
const pdfOf = (level: string) => guide.guides.find(g => g.level === level);

export default function RubikCube() {
  const [level, setLevel] = useState<Level>("beginner");
  const [bStep, setBStep] = useState(0);
  const [bDone, setBDone] = useState<number[]>([]);
  const [set, setSet] = useState<SetKey>("oll");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [size, setSize] = useState<Size>("s");
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [query, setQuery] = useState("");
  const [running, setRunning] = useState(false);
  // practice: starting the timer hides the lessons; only timer, templates, their menu and the footer stay
  const [practice, setPractice] = useState(false);
  const [pset, setPset] = useState<PSetKey>("begin");
  const psetBy = useRef<Partial<Record<Level, PSetKey>>>({});
  const timer = useRef<TimerControl | null>(null);
  // the big view walks the list as it was when opened, so marking a case does not lose the place
  const [sheet, setSheet] = useState<{ items: Item[]; i: number } | null>(null);

  const [steps, setSteps] = useState(false); // big view: the picture, or the algorithm move by move
  const [holdOpen, setHoldOpen] = useState(true);

  // saved state is read after mount, so the server HTML and the first render match
  useEffect(() => {
    try {
      const m = JSON.parse(localStorage.getItem(MARKS_KEY) || "{}");
      if (m && typeof m === "object") setMarks(m);
      const v = JSON.parse(localStorage.getItem(VIEW_KEY) || "{}");
      if (SETS.some(s => s.key === v.set)) setSet(v.set);
      if (FILTERS.some(f => f.key === v.filter)) setFilter(v.filter);
      if (v.size === "s" || v.size === "l") setSize(v.size);
      const fromHash = location.hash.slice(1);
      const lv = LEVELS.find(l => l.key === fromHash)?.key || LEVELS.find(l => l.key === v.level)?.key;
      if (lv) setLevel(lv);
      const b = JSON.parse(localStorage.getItem(BEGIN_KEY) || "{}");
      if (Number.isInteger(b.step) && b.step >= 0 && b.step <= STEPS.length) setBStep(b.step);
      if (Array.isArray(b.done)) setBDone(b.done.filter((n: unknown) => Number.isInteger(n)));
      if (localStorage.getItem(HOLD_KEY) === "0") setHoldOpen(false);
      if (v.pset && typeof v.pset === "object") psetBy.current = v.pset;
    } catch {}
  }, []);
  const saveView = (next: { set?: SetKey; filter?: FilterKey; size?: Size; level?: Level }) => {
    try { localStorage.setItem(VIEW_KEY, JSON.stringify({ set, filter, size, level, pset: psetBy.current, ...next })); } catch {}
  };
  const enterPractice = () => {
    if (practice) return;
    const p = psetBy.current[level];
    setPset(p && p in PITEMS ? p : level === "advanced" ? set : PSET_OF[level]);
    setPractice(true);
    window.scrollTo({ top: 0 });
  };
  const leavePractice = () => { setPractice(false); window.scrollTo({ top: 0 }); };
  const choosePset = (p: PSetKey) => { setPset(p); psetBy.current = { ...psetBy.current, [level]: p }; saveView({}); window.scrollTo({ top: 0 }); };
  const onRun = (r: boolean) => { setRunning(r); if (r) enterPractice(); };
  const saveBegin = (step: number, done: number[]) => { try { localStorage.setItem(BEGIN_KEY, JSON.stringify({ step, done })); } catch {} };
  const toLevel = (lv: Level) => {
    setLevel(lv); saveView({ level: lv });
    history.replaceState(null, "", "#" + lv);
    window.scrollTo({ top: 0 });
  };
  const goStep = (n: number) => {
    if (n < 0) { toLevel("intermediate"); return; }
    setBStep(n); saveBegin(n, bDone); window.scrollTo({ top: 0 });
  };
  const toggleDone = (n: number) => {
    const next = bDone.includes(n) ? bDone.filter(x => x !== n) : [...bDone, n].sort((a, b) => a - b);
    setBDone(next); saveBegin(bStep, next);
  };
  const setMark = useCallback((id: string, m: Mark) => setMarks(prev => {
    const next = { ...prev };
    if (m) next[id] = m; else delete next[id];
    try { localStorage.setItem(MARKS_KEY, JSON.stringify(next)); } catch {}
    return next;
  }), []);
  const cycle = (id: string) => setMark(id, (((marks[id] || 0) + 1) % 3) as Mark);

  const items = ALL[set];
  const q = query.trim().toLowerCase();
  const shown = useMemo(() => items.filter(it => {
    const m = marks[it.id] || 0;
    if (q && !matches(it, q)) return false;
    return filter === "all" || (filter === "new" && m === 0) || (filter === "learning" && m === 1) || (filter === "done" && m === 2) || (filter === "two" && it.two);
  }), [items, marks, filter, q]);
  const count = (key: SetKey, m: Mark) => ALL[key].filter(it => (marks[it.id] || 0) === m).length;
  const hasTwo = items.some(it => it.two);

  // big view: keys, focus, swipe
  const closeBtn = useRef<HTMLButtonElement>(null), opener = useRef<HTMLElement | null>(null);
  const open = (list: Item[], id: string, el: HTMLElement) => {
    opener.current = el;
    setSheet({ items: list, i: list.findIndex(it => it.id === id) });
  };
  const close = useCallback(() => { setSheet(null); opener.current?.focus(); }, []);
  const step = useCallback((d: number) => setSheet(s => s && { ...s, i: (s.i + d + s.items.length) % s.items.length }), []);
  useEffect(() => {
    if (!sheet) return;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    const body = document.body.style, was = body.overflow;
    body.overflow = "hidden"; // the page behind does not scroll under a finger
    return () => { window.removeEventListener("keydown", onKey); body.overflow = was; };
  }, [sheet !== null, close, step]); // eslint-disable-line react-hooks/exhaustive-deps
  const touch = useRef<{ x: number; y: number } | null>(null);
  const cur = sheet ? sheet.items[sheet.i] : undefined;
  const curPlay = useMemo(() => cur && playOf(cur), [cur]);

  const card = (it: Item, list: Item[]) => {
    const m = marks[it.id] || 0;
    return (
      <article className={"rc-card m" + m} key={it.id}>
        <div className="rc-hd">
          <b className={it.two ? "two" : undefined} title={it.two ? "2 харцын алгоритм" : undefined}>{it.short}</b>
          {it.name && <span>{it.name}</span>}
          <button type="button" className="rc-mark" onClick={() => cycle(it.id)} aria-label={`${it.short}: ${MARK_LABEL[m]}. Дарж солих`} title={MARK_LABEL[m]}>
            <span aria-hidden="true">{m === 2 ? "✓" : m === 1 ? "…" : ""}</span>
          </button>
        </div>
        <button type="button" className="rc-pic" aria-label={`${SET_LABEL[it.set]} ${it.short} томоор харах`}
          onClick={e => open(list, it.id, e.currentTarget)} dangerouslySetInnerHTML={{ __html: svgOf(it) }} />
        <p className="rc-alg"><Alg alg={it.alg} /></p>
      </article>
    );
  };
  // one continuous grid: in long lists a small label cell starts each group
  const cells = (list: Item[]) => {
    const out: React.ReactNode[] = [];
    let group = "";
    for (const it of list) {
      if (list.length > 8 && it.grp !== group) {
        group = it.grp;
        const n = list.filter(x => x.grp === group).length;
        out.push(<div className="rc-gl" key={"g-" + group}><b>{group}</b><small>{n}</small></div>);
      }
      out.push(card(it, list));
    }
    return out;
  };
  const cards = (list: Item[], extra = "") => <div className={"rc-grid " + extra}>{cells(list)}</div>;

  const sizeBtn = (
    <button type="button" className="rc-size" aria-pressed={size === "l"} title="Картын хэмжээ"
      onClick={() => { const s = size === "l" ? "s" : "l"; setSize(s); saveView({ size: s }); }}>
      {size === "l" ? "Жижиг карт" : "Том карт"}
    </button>
  );
  const pItems = PITEMS[pset];
  const bar = practice ? (
    <div className="rc-prow">
      {!running && <button type="button" className="rc-back" onClick={leavePractice} aria-label="Заавар руу буцах">‹ Заавар</button>}
      <div className="rc-tabs" role="tablist" aria-label="Загварууд">
        {PSETS.map(p => (
          <button key={p.key} type="button" role="tab" aria-selected={pset === p.key} onClick={() => choosePset(p.key)}>{p.label}</button>
        ))}
        {sizeBtn}
      </div>
    </div>
  ) : level === "beginner" ? (
    <nav className="rc-steps" aria-label="Алхмууд">
      {[0, ...STEPS.map(s => s.n)].map(n => (
        <button key={n} type="button" aria-current={bStep === n ? "step" : undefined} className={bDone.includes(n) ? "ok" : undefined}
          title={n ? STEPS[n - 1].title : "Эхлэхийн өмнө"} onClick={() => goStep(n)}>
          {n ? n : "Эхлэл"}{bDone.includes(n) ? <i aria-label="чадсан">✓</i> : null}
        </button>
      ))}
    </nav>
  ) : level === "intermediate" ? (
    <nav className="rc-steps" aria-label="Хэсгүүд">
      {MID_SECTIONS.map(s => <button key={s.id} type="button" onClick={() => document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth" })}>{s.label}</button>)}
    </nav>
  ) : (
    <>
      <div className="rc-row">
        <input className="rc-q" type="search" inputMode="search" enterKeyHint="search" placeholder="Дугаар, нэр…" aria-label={`${SET_LABEL[set]} дотроос хайх`}
          value={query} onChange={e => setQuery(e.target.value)} />
        {sizeBtn}
      </div>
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
    </>
  );

  return (
    <div className={"rc-root" + (practice ? " rc-practice" : "") + (running ? " rc-running" : "") + (size === "l" && (practice || level === "advanced") ? " rc-big" : "")}>
      {!practice && (
        <header className="rc-top">
          <a className="rc-brand" href="/"><img src="/assets/innolab_logo.svg" alt="InnoLab нүүр хуудас" width={72} height={38} /></a>
          <h1>Рубик шоо</h1>
          <nav className="rc-dl" aria-label="PDF гарын авлага">
            <span>PDF {guide.version}:</span>
            {guide.guides.map(g => <a key={g.level} href={g.file} download title={`${g.title} · ${g.pages} хуудас · ${g.kb} KB`}>{LEVEL_SHORT[g.level] || g.title}</a>)}
          </nav>
          {/* on a phone this menu is a tab bar at the bottom of the screen */}
          <nav className="rc-levels" aria-label="Түвшин">
            {LEVELS.map(l => (
              <button key={l.key} type="button" aria-current={level === l.key ? "page" : undefined} onClick={() => toLevel(l.key)}>
                <b>{l.label}</b><small>{l.sub}</small>
              </button>
            ))}
            <button type="button" className="rc-start" onClick={() => timer.current?.toggle()}>
              <b>⏱ Цаг</b><small>эхлүүлэх</small>
            </button>
          </nav>
        </header>
      )}
      <div className="rc-bar">{bar}</div>

      {practice ? (
        <main className={"rc-grid" + (pset === "begin" || pset === "four" ? " rc-pgrid" : "")} role="tabpanel" aria-label={PSETS.find(p => p.key === pset)?.label}>{cells(pItems)}</main>
      ) : (
        <>
          {level === "beginner" && <BeginnerGuide step={bStep} go={goStep} done={bDone} toggleDone={toggleDone} pdf={pdfOf("beginner")} />}
          {level === "intermediate" && <IntermediateGuide cards={(list, extra) => cards(list, extra)} pdf={pdfOf("intermediate")} />}
          {level === "advanced" && (
            <>
              <p className="rc-help">Бүтэн OLL 57, PLL 21, F2L 2 талын 82 тохиолдол. Зураг дээр дарж томоор харна. Карт дээрх дугуйг дарж тэмдэглэнэ: <i className="rc-dot m1">…</i> сурч байна, <i className="rc-dot m2">✓</i> цээжилсэн. Шар дугаар — 2 харцын алгоритм. {pdfOf("advanced") && <a href={pdfOf("advanced")!.file} download>PDF татах ({pdfOf("advanced")!.kb} KB)</a>}</p>
              {set === "oll" && (
                <details className="rc-b-box rc-hold-box" open={holdOpen}
                  onToggle={e => { const o = e.currentTarget.open; setHoldOpen(o); try { localStorage.setItem(HOLD_KEY, o ? "1" : "0"); } catch {} }}>
                  <summary>OLL-ийг ямар байрлалаас эхлэх вэ</summary>
                  <OllGuide />
                </details>
              )}
              <main className="rc-grid" role="tabpanel">
                {shown.length ? cells(shown) : <p className="rc-empty">{q ? `"${query.trim()}" — ${SET_LABEL[set]} дотроос олдсонгүй.` : "Энэ шүүлтүүрт тохирох алгоритм алга."}</p>}
              </main>
            </>
          )}
        </>
      )}
      {/* one timer for the whole page; its bar shows in practice */}
      <div className="rc-tbar" hidden={!practice}>
        <RubikTimer onRun={onRun} control={timer} />
      </div>
      <footer className="rc-foot">
        <span>InnoLab · {guide.site} · Утас <a href={`tel:+976${guide.phone}`}>{guide.phone}</a></span>
        <span>Тэмдэглэгээ: R L U D F B — 90° цагийн зүүгээр, &apos; — эсрэг, 2 — 180°, r — 2 давхарга, M — дунд давхарга, x y z — бүтэн шоо</span>
      </footer>

      {sheet && cur && (
        <div className="rc-sheet-bg" onClick={close}>
          <div className={"rc-sheet m" + (marks[cur.id] || 0)} role="dialog" aria-modal="true" aria-label={`${SET_LABEL[cur.set]} ${cur.short}`}
            onClick={e => e.stopPropagation()}
            onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
            onTouchEnd={e => {
              const t = touch.current, p = e.changedTouches[0];
              touch.current = null;
              if (!t) return;
              const dx = p.clientX - t.x, dy = p.clientY - t.y;
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
            }}>
            <div className="rc-sh-hd">
              <b className={cur.two ? "two" : undefined}>{SET_LABEL[cur.set]} {cur.short}</b>
              {cur.name && <span className="rc-sh-name">{cur.name}</span>}
              <span className="rc-sh-grp">{cur.grp}</span>
              <button ref={closeBtn} type="button" className="rc-sh-x" onClick={close} aria-label="Хаах">×</button>
            </div>
            {steps && curPlay ? <div className="rc-sh-play">
                <AlgPlayer key={cur.id} play={curPlay} />
                <p className="rc-b-note">{curPlay.view?.left ? "Зүүн урдаас харсан: баруун нүүр нь УРД тал, зүүн нүүр нь зүүн тал." : "Баруун урдаас харсан: зүүн нүүр нь УРД тал, баруун нүүр нь баруун тал."}</p>
              </div> : (
              <>
                {cur.set === "oll" || cur.set === "pll" ? <HoldPic svg={svgOf(cur)} /> : <div className="rc-sh-pic" dangerouslySetInnerHTML={{ __html: svgOf(cur) }} />}
                <p className="rc-sh-alg"><Alg alg={cur.alg} /></p>
              </>
            )}
            {curPlay && <button type="button" className="rc-sh-steps" aria-pressed={steps} onClick={() => setSteps(s => !s)}>{steps ? "Зураг руу буцах" : "▶ Нүүдэл бүрээр үзэх"}</button>}
            {/* no explanations while the timer runs */}
            {!running && <CaseHold it={cur} />}
            <div className="rc-sh-marks" role="group" aria-label="Тэмдэглэгээ">
              {MARK_LABEL.map((l, m) => (
                <button key={l} type="button" aria-pressed={(marks[cur.id] || 0) === m} className={"k" + m} onClick={() => setMark(cur.id, m as Mark)}>{l}</button>
              ))}
            </div>
            {sheet.items.length > 1 && (
              <div className="rc-sh-nav">
                <button type="button" onClick={() => step(-1)}>‹ Өмнөх</button>
                <span>{sheet.i + 1} / {sheet.items.length}</span>
                <button type="button" onClick={() => step(1)}>Дараах ›</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
