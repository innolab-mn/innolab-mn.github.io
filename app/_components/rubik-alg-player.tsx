"use client";
import { useEffect, useMemo, useState } from "react";
import * as C from "@/lib/rubik-cube.mjs";
import { MOVE_WORDS, type Play } from "@/lib/rubik-lessons.mjs";

/** Steps through an algorithm one move at a time: the cube before each move, with an arrow for it. */
export default function AlgPlayer({ play }: { play: Play }) {
  const { moves, states } = useMemo(() => {
    const moves: string[] = C.parse(Array(play.times || 1).fill(play.alg).join(" "));
    const states = [play.start];
    for (const m of moves) states.push(C.apply(states[states.length - 1], m));
    return { moves, states };
  }, [play]);
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const n = moves.length, done = i >= n, per = C.parse(play.alg).length;

  useEffect(() => {
    if (!auto) return;
    if (done) { setAuto(false); return; }
    const t = setTimeout(() => setI(x => x + 1), 1100);
    return () => clearTimeout(t);
  }, [auto, i, done]);

  const svg = useMemo(() => C.isoSvg(states[i], { s: 20, ...play.view, arrow: done ? undefined : moves[i] }), [states, i, done, moves, play.view]);
  const m = moves[i];
  return (
    <div className="rc-play">
      <div className="rc-play-pic" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="rc-play-say" aria-live="polite">
        {done ? <b>Болсон ✓</b> : <><b>{i + 1}/{n}: {m}</b> — {MOVE_WORDS[m as keyof typeof MOVE_WORDS] || m}</>}
      </p>
      <div className="rc-play-moves" aria-label="Нүүдлүүд">
        {moves.map((mv, k) => (
          <button key={k} type="button" className={k === i ? "now" : k < i ? "past" : undefined} onClick={() => { setAuto(false); setI(k); }}
            aria-label={`${k + 1}-р нүүдэл ${mv}`}>
            {mv}{per && (k + 1) % per === 0 && k + 1 < n ? <i aria-hidden="true">|</i> : null}
          </button>
        ))}
      </div>
      <div className="rc-play-ctl">
        <button type="button" onClick={() => { setAuto(false); setI(0); }} disabled={i === 0} aria-label="Эхнээс нь">⏮</button>
        <button type="button" onClick={() => { setAuto(false); setI(x => Math.max(0, x - 1)); }} disabled={i === 0} aria-label="Өмнөх нүүдэл">‹</button>
        <button type="button" className="rc-play-go" onClick={() => { if (done) setI(0); setAuto(a => !a || done); }}>{auto ? "❚❚ Зогсоох" : done ? "↻ Дахин" : "▶ Тоглуулах"}</button>
        <button type="button" onClick={() => { setAuto(false); setI(x => Math.min(n, x + 1)); }} disabled={done} aria-label="Дараагийн нүүдэл">›</button>
      </div>
    </div>
  );
}
