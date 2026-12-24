"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

const fmt = (ms: number) => {
  const cs = Math.floor(ms / 10), s = Math.floor(cs / 100), m = Math.floor(s / 60);
  return `${m ? m + ":" + String(s % 60).padStart(2, "0") : s % 60}.${String(cs % 100).padStart(2, "0")}`;
};
export type TimerControl = { toggle: () => void };

/** Simple solve timer. While it runs, a screen wake lock keeps a phone screen from dimming. */
export default function RubikTimer({ onRun, control }: { onRun?: (running: boolean) => void; control?: RefObject<TimerControl | null> }) {
  const onRunRef = useRef(onRun);
  useEffect(() => { onRunRef.current = onRun; }, [onRun]);
  const [ms, setMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [times, setTimes] = useState<number[]>([]);
  const [awake, setAwake] = useState<"on" | "off" | "none" | "denied">("off");
  const start = useRef(0), frame = useRef(0);
  const lock = useRef<WakeLockSentinel | null>(null);

  const holdScreen = useCallback(async () => {
    if (!("wakeLock" in navigator)) { setAwake("none"); return; }
    try {
      lock.current = await navigator.wakeLock.request("screen");
      setAwake("on");
      lock.current.addEventListener("release", () => setAwake("off"));
    } catch { setAwake("denied"); }
  }, []);
  const freeScreen = useCallback(() => {
    lock.current?.release().catch(() => {});
    lock.current = null;
  }, []);

  // read from a ref, so two quick taps before a re-render still alternate start and stop
  const runRef = useRef(false);
  const toggle = useCallback(() => {
    runRef.current = !runRef.current;
    onRunRef.current?.(runRef.current);
    if (!runRef.current) {
      cancelAnimationFrame(frame.current);
      const t = performance.now() - start.current;
      setMs(t);
      setTimes(prev => [t, ...prev].slice(0, 5));
      setRunning(false);
      freeScreen();
    } else {
      start.current = performance.now();
      setMs(0);
      setRunning(true);
      holdScreen();
      const tick = () => { setMs(performance.now() - start.current); frame.current = requestAnimationFrame(tick); };
      frame.current = requestAnimationFrame(tick);
    }
  }, [holdScreen, freeScreen]);
  useEffect(() => { if (control) control.current = { toggle }; }, [control, toggle]);

  const reset = () => { if (!running) { setMs(0); setTimes([]); } };

  // the browser drops the wake lock when the tab is hidden: take it again on return
  useEffect(() => {
    if (!running) return;
    const again = () => { if (document.visibilityState === "visible" && (!lock.current || lock.current.released)) holdScreen(); };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [running, holdScreen]);

  // space bar starts and stops (not when a button or link has focus: it would click it too)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const el = e.target as HTMLElement;
      if (el.closest("button, a, input, textarea, select")) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  useEffect(() => () => { cancelAnimationFrame(frame.current); freeScreen(); }, [freeScreen]);

  const best = times.length ? Math.min(...times) : 0;
  return (
    <div className={"rc-timer" + (running ? " run" : "")}>
      <div className="rc-timer-main">
        <output className="rc-time" aria-live="off" aria-label="Секундомер">{fmt(ms)}</output>
        <button type="button" className="rc-reset" onClick={reset} disabled={running || (!ms && !times.length)} title="Тэглэх" aria-label="Тэглэх">↺</button>
        <button type="button" className="rc-go" onClick={toggle}>{running ? "Зогсоох" : "Эхлүүлэх"}</button>
      </div>
      {(running || times.length > 0) && (
        <div className="rc-timer-sub">
          {!running && <span className="rc-times" title="Сүүлийн 5 удаа">
            {times.map((t, i) => <i key={i} className={t === best && times.length > 1 ? "best" : undefined}>{fmt(t)}</i>)}
          </span>}
          {running && awake === "on" && <span className="rc-awake" title="Хугацаа гүйж байх үед дэлгэц унтрахгүй">☀ дэлгэц асаалттай</span>}
          {running && (awake === "none" || awake === "denied") && <span className="rc-awake off">Хөтөч дэлгэцийг асаалттай байлгахыг зөвшөөрсөнгүй</span>}
        </div>
      )}
    </div>
  );
}
