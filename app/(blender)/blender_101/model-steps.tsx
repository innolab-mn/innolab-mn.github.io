"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { inline } from "./inline-text";
import { findPoles } from "./poles";
import { models, type Model } from "./step-models";
import { createView, drawEdit, type Mesh, type Vec } from "./viewport-scene";

// e: сонгосон ирмэгүүдийн цэгийн хос, s: сонгосон гадаргуугийн цэгүүд.
type Baked = Record<string, { p: number[]; f: number[][] | string; e?: number[]; s?: number[] }[]>;
const files = { generate: () => import("./modifier-meshes.json"), deform: () => import("./deform-meshes.json"), topology: () => import("./topology-meshes.json") };

// Оройн байрлалыг файлд 200-аар үржүүлж бүхэл тоогоор хадгалсан.
// Гадаргуу нь өмнөх алхмынхтай ижил бол оронд нь "алхам:дугаар" гэж заасан.
// tint: муруй, тор, зам зэрэг хоёр дахь дүрсийг өнгөөр ялгана.
function unpack(baked: Baked, key: string, kind: Model["meshes"]) {
  return baked[key].map(({ p, f, e }, i): Mesh => {
    const [source, index] = typeof f === "string" ? f.split(":") : [];
    return {
      points: Array.from({ length: p.length / 3 }, (_, n): Vec => [p[n * 3] / 200, p[n * 3 + 1] / 200, p[n * 3 + 2] / 200]),
      faces: (source ? baked[source][Number(index)].f : f) as number[][],
      tint: kind === "deform" && i > 0,
      sides: kind === "topology",
      picked: e && new Set(Array.from({ length: e.length / 2 }, (_, n) => [e[n * 2], e[n * 2 + 1]].sort((a, b) => a - b).join(" "))),
    };
  });
}

export default function ModelSteps({ name }: { name: keyof typeof models }) {
  const [model] = useState<Model>(models[name]);
  const [active, setActive] = useState(0);
  const [camera, setCamera] = useState(model.camera);
  const [size, setSize] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<[number, number] | null>(null);
  const [baked, setBaked] = useState<Baked>();
  const { state, baked: key } = model.steps[active];
  const meshes = useMemo(() => state?.meshes ?? (key && baked ? unpack(baked, key, model.meshes) : []), [state, key, baked, model]);

  const pick = useMemo(() => {
    const first = key && baked ? baked[key][0] : undefined;
    return { mode: first?.e ? "edge" as const : first?.s ? "face" as const : "object" as const, selected: first?.s ?? [] };
  }, [key, baked]);
  // Зөвхөн засаж байгаа торыг тэмдэглэнэ. Subdivision Surface-ийн үр дүнг тэмдэглэхгүй.
  const found = useMemo(() => (model.poles && meshes.length ? findPoles(meshes[0]) : []), [model, meshes]);
  const drawn = useMemo(() => meshes.map((part, i) => (i ? part : { ...part, poles: found })), [meshes, found]);
  const poleCount = (edges: number) => found.filter(([, n]) => n === edges).length;
  const sides = (test: (n: number) => boolean) => meshes[0].faces.filter((face) => test(face.length)).length.toLocaleString("en-US");

  function go(next: number) {
    const { camera: wanted } = model.steps[next];
    // Тусгай өнцөггүй алхмуудын хооронд хэрэглэгчийн эргүүлсэн өнцөг хэвээр үлдэнэ.
    if (wanted || model.steps[active].camera) setCamera(wanted ?? model.camera);
    setActive(next);
  }

  useEffect(() => {
    if (!model.steps.some((step) => step.baked)) return;
    let live = true;
    files[model.meshes ?? "generate"]().then((file) => { if (live) setBaked(file.default); });
    return () => { live = false; };
  }, [model]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect.width * 10000 + entry.contentRect.height));
    observer.observe(canvas.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx || !el.clientWidth) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    el.width = Math.round(el.clientWidth * ratio);
    el.height = Math.round(el.clientHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawEdit(ctx, el.clientWidth, el.clientHeight, createView(camera, el.clientWidth, el.clientHeight), drawn, state?.mode ?? pick.mode, state?.selected ?? pick.selected, !state);
  }, [state, pick, drawn, camera, size]);

  function move(event: PointerEvent) {
    if (!drag.current) return;
    const [x, y] = drag.current;
    drag.current = [event.clientX, event.clientY];
    const dx = event.clientX - x, dy = event.clientY - y;
    setCamera((old) => ({ ...old, yaw: old.yaw - dx * 0.01, pitch: Math.min(1.5, Math.max(-1.5, old.pitch + dy * 0.01)) }));
  }
  return (
    <div className="steps">
      <div className="steps-view">
        <canvas
          ref={canvas} role="img" aria-label={`${model.label}: ${active + 1}-р алхам`}
          onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = [event.clientX, event.clientY]; }}
          onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
        />
        {model.stats && meshes.length > 0 && (
          <p className="steps-stats">Faces {meshes.reduce((sum, part) => sum + part.faces.length, 0).toLocaleString("en-US")}</p>
        )}
        {model.meshes === "topology" && !model.poles && meshes.length > 0 && (
          <p className="steps-stats steps-sides">
            <span>Quad {sides((n) => n === 4)}</span>
            <span>Гурвалжин {sides((n) => n === 3)}</span>
            <span>N-gon {sides((n) => n > 4)}</span>
          </p>
        )}
        {model.poles && meshes.length > 0 && (
          <p className="steps-stats steps-sides poles">
            <span>N-pole {poleCount(3)}</span>
            <span>E-pole {poleCount(5)}</span>
          </p>
        )}
        <div className="steps-tools">
          <button type="button" disabled={active === 0} onClick={() => go(active - 1)}>Өмнөх</button>
          <span role="status">{active + 1} / {model.steps.length}</span>
          <button type="button" className="primary" disabled={active === model.steps.length - 1} onClick={() => go(active + 1)}>Дараах</button>
        </div>
      </div>
      <ol className="steps-list">
        {model.steps.map((step, i) => (
          <li key={i} aria-current={i === active ? "step" : undefined} onClick={() => go(i)}>{inline(step.text)}</li>
        ))}
      </ol>
    </div>
  );
}
