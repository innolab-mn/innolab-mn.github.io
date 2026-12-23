"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  add, apply, axisVector, createView, dot, draw, identity, multiply, pick, rotation, scaling, sub, times,
  type Axis, type Camera, type Lock, type Matrix, type SceneObject, type Shape, type Vec,
} from "./viewport-scene";

type Kind = "move" | "rotate" | "scale";
type Operation = {
  kind: Kind; before: SceneObject[]; pivot: Vec; lock: Lock; typed: string;
  offset: Vec; angle: number; factor: number; undo: SceneObject[];
};
const shapes: Shape[] = ["Plane", "Cube", "UV Sphere", "Cylinder", "Cone", "Torus"];
const startObjects = (): SceneObject[] => [{ id: 1, name: "Cube", shape: "Cube", location: [0, 0, 0], basis: identity() }];
const startCamera = (): Camera => ({ yaw: -0.85, pitch: 0.45, distance: 11 });
const names: Record<Kind, string> = { move: "Зөөх", rotate: "Эргүүлэх", scale: "Хэмжээ" };
const tasks = [
  { id: "add", text: "Shift + A дарж Cylinder нэм" },
  { id: "move", text: "G, Z дараад дээш зөө" },
  { id: "rotate", text: "R, X, 90, Enter гэж эргүүл" },
  { id: "scale", text: "S, Z дараад зөвхөн өндрөөр нь сунга" },
  { id: "delete", text: "Шоог сонгоод X дарж устга" },
];
const numberOf = (typed: string) => { const n = parseFloat(typed); return Number.isFinite(n) ? n : null; };

export default function ViewportPractice() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const world = useRef({
    objects: startObjects(), selected: [1], camera: startCamera(), operation: null as Operation | null,
    history: [] as SceneObject[][], pointer: null as [number, number] | null, orbiting: false, moved: false, nextId: 2,
  });
  const [, setRevision] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const state = world.current;
  const refresh = () => setRevision((value) => value + 1);
  const finish = (id: string) => setDone((current) => (current.includes(id) ? current : [...current, id]));

  const view = () => { const el = canvas.current!; return createView(state.camera, el.clientWidth, el.clientHeight); };
  function paint() {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || !el.clientWidth) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(el.clientWidth * ratio), height = Math.round(el.clientHeight * ratio);
    if (el.width !== width || el.height !== height) { el.width = width; el.height = height; }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(ctx, el.clientWidth, el.clientHeight, view(), state.objects, state.selected, state.operation?.lock ?? null, state.operation?.pivot ?? [0, 0, 0]);
  }
  useEffect(paint);
  useEffect(() => {
    const el = canvas.current!;
    const observer = new ResizeObserver(() => refresh());
    observer.observe(el);
    // Хуудас гүйлгэхэд саад болохгүйн тулд зөвхөн талбар идэвхтэй үед ойртуулна.
    const wheel = (event: WheelEvent) => {
      if (!root.current?.contains(document.activeElement)) return;
      event.preventDefault();
      state.camera.distance = Math.min(24, Math.max(4, state.camera.distance * Math.exp(event.deltaY * 0.001)));
      refresh();
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { observer.disconnect(); el.removeEventListener("wheel", wheel); };
  }, [state]);
  useEffect(() => { if (menuOpen) menu.current?.querySelector("button")?.focus(); }, [menuOpen]);

  function update() {
    const op = state.operation;
    if (!op) return;
    const typed = numberOf(op.typed);
    const { lock } = op;
    let transform: Matrix = identity();
    let offset: Vec = [0, 0, 0];
    if (op.kind === "move") {
      if (typed !== null) offset = lock?.plane ? (axisVector(0).map((_, i) => (i === lock.axis ? 0 : typed)) as Vec) : times(axisVector(lock?.axis ?? 0), typed);
      else offset = op.offset;
    } else if (op.kind === "rotate") {
      const angle = typed !== null ? (typed * Math.PI) / 180 : op.angle;
      transform = rotation(lock ? axisVector(lock.axis) : view().back, angle);
    } else {
      const factor = typed ?? op.factor;
      transform = scaling([0, 1, 2].map((i) => (!lock || (i === lock.axis) !== lock.plane ? factor : 1)) as Vec);
    }
    state.objects = op.before.map((object) =>
      state.selected.includes(object.id)
        ? { ...object, location: add(add(op.pivot, offset), apply(transform, sub(object.location, op.pivot))), basis: multiply(transform, object.basis) }
        : object,
    );
    refresh();
  }
  function begin(kind: Kind, undo = state.objects) {
    if (state.operation) state.objects = state.operation.before;
    const chosen = state.objects.filter((object) => state.selected.includes(object.id));
    if (!chosen.length) return;
    const pivot = times(chosen.reduce<Vec>((sum, object) => add(sum, object.location), [0, 0, 0]), 1 / chosen.length);
    state.operation = { kind, before: state.objects, pivot, lock: null, typed: "", offset: [0, 0, 0], angle: 0, factor: 1, undo: state.operation?.undo ?? undo };
    refresh();
  }
  function setLock(axis: Axis, plane: boolean) {
    const op = state.operation;
    if (!op) return;
    op.lock = op.lock?.axis === axis && op.lock.plane === plane ? null : { axis, plane };
    op.offset = [0, 0, 0];
    update();
  }
  function confirm() {
    const op = state.operation;
    if (!op) return;
    state.history.push(op.undo);
    const vertical = op.lock?.axis === 2 && !op.lock.plane;
    const height = (objects: SceneObject[]) => objects.find((object) => object.id === state.selected[0])?.location[2] ?? 0;
    if (op.kind === "move" && vertical && height(state.objects) > height(op.before)) finish("move");
    if (op.kind === "rotate" && op.lock?.axis === 0 && Math.abs(numberOf(op.typed) ?? (op.angle * 180) / Math.PI) >= 45) finish("rotate");
    if (op.kind === "scale" && vertical && Math.abs(numberOf(op.typed) ?? op.factor) > 1) finish("scale");
    state.operation = null;
    refresh();
  }
  function cancel() {
    if (!state.operation) return;
    state.objects = state.operation.before;
    // Shift + D-ийн хуулбар Blender дээрх шиг үлдэнэ.
    if (state.operation.undo !== state.operation.before) state.history.push(state.operation.undo);
    state.operation = null;
    refresh();
  }
  const uniqueName = (base: string) => {
    let name = base;
    for (let i = 1; state.objects.some((object) => object.name === name); i++) name = `${base}.${String(i).padStart(3, "0")}`;
    return name;
  };
  function addShape(shape: Shape) {
    cancel();
    state.history.push(state.objects);
    const id = state.nextId++;
    state.objects = [...state.objects, { id, name: uniqueName(shape.replace("UV ", "")), shape, location: [0, 0, 0], basis: identity() }];
    state.selected = [id];
    if (shape === "Cylinder") finish("add");
    setMenuOpen(false);
    refresh();
    canvas.current?.focus();
  }
  function remove() {
    if (!state.selected.length || state.operation) return;
    state.history.push(state.objects);
    if (state.objects.some((object) => object.shape === "Cube" && state.selected.includes(object.id))) finish("delete");
    state.objects = state.objects.filter((object) => !state.selected.includes(object.id));
    state.selected = [];
    refresh();
  }
  function duplicate() {
    if (!state.selected.length || state.operation) return;
    const undo = state.objects;
    const ids: number[] = [];
    for (const object of undo.filter((item) => state.selected.includes(item.id))) {
      const id = state.nextId++;
      ids.push(id);
      state.objects = [...state.objects, { ...object, id, name: uniqueName(object.name.replace(/\.\d{3}$/, "")) }];
    }
    state.selected = ids;
    begin("move", undo);
  }
  function undo() {
    if (state.operation) return cancel();
    const previous = state.history.pop();
    if (!previous) return;
    state.objects = previous;
    state.selected = state.selected.filter((id) => previous.some((object) => object.id === id));
    refresh();
  }
  function clear(kind: Kind) {
    state.history.push(state.objects);
    state.objects = state.objects.map((object) => {
      if (!state.selected.includes(object.id)) return object;
      if (kind === "move") return { ...object, location: [0, 0, 0] };
      const size = [0, 1, 2].map((i) => Math.hypot(...object.basis.map((row) => row[i]))) as Vec;
      if (kind === "rotate") return { ...object, basis: scaling(size) };
      return { ...object, basis: object.basis.map((row) => row.map((value, i) => value / (size[i] || 1))) as Matrix };
    });
    refresh();
  }
  function type(character: string) {
    const op = state.operation;
    if (!op) return;
    if (character === "Backspace") op.typed = op.typed.slice(0, -1);
    else if (character === "-") op.typed = op.typed.startsWith("-") ? op.typed.slice(1) : `-${op.typed}`;
    else if (character !== "." || !op.typed.includes(".")) op.typed = (op.typed + character).slice(0, 8);
    update();
  }

  // event.code ашигласнаар кирилл гар дээр ч ажиллана.
  function keyDown(event: KeyboardEvent) {
    const { code, shiftKey, altKey } = event;
    const command = event.ctrlKey || event.metaKey;
    const digit = code.match(/^(?:Digit|Numpad)(\d)$/)?.[1];
    let handled = true;
    if (menuOpen) {
      if (code === "Escape") { setMenuOpen(false); canvas.current?.focus(); } else return;
    } else if (event.target !== canvas.current) return;
    else if (command) { if (code === "KeyZ" && !shiftKey) undo(); else return; }
    else if (state.operation && digit && !shiftKey) type(digit);
    else if (state.operation && ["Minus", "NumpadSubtract"].includes(code)) type("-");
    else if (state.operation && ["Period", "NumpadDecimal"].includes(code)) type(".");
    else if (state.operation && code === "Backspace") type("Backspace");
    else if (state.operation && ["KeyX", "KeyY", "KeyZ"].includes(code)) setLock(["KeyX", "KeyY", "KeyZ"].indexOf(code) as Axis, shiftKey);
    else if (state.operation && ["Enter", "NumpadEnter", "Space"].includes(code)) confirm();
    else if (state.operation && code === "Escape") cancel();
    else if (altKey && code === "KeyA") { state.selected = []; refresh(); }
    else if (altKey && ["KeyG", "KeyR", "KeyS"].includes(code)) clear(code === "KeyG" ? "move" : code === "KeyR" ? "rotate" : "scale");
    else if (altKey) return;
    else if (shiftKey && code === "KeyA") { cancel(); setMenuOpen(true); }
    else if (shiftKey && code === "KeyD") duplicate();
    else if (code === "KeyA") { state.selected = state.objects.map((object) => object.id); refresh(); }
    else if (code === "KeyG") begin("move");
    else if (code === "KeyR") begin("rotate");
    else if (code === "KeyS") begin("scale");
    else if (code === "KeyX" || code === "Delete") remove();
    else handled = false;
    if (handled) event.preventDefault();
  }

  const position = (event: PointerEvent): [number, number] => {
    const box = canvas.current!.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  function pointerDown(event: PointerEvent<HTMLCanvasElement>) {
    canvas.current!.focus({ preventScroll: true });
    setMenuOpen(false);
    state.pointer = position(event);
    if (state.operation) {
      if (event.pointerType === "mouse") { if (event.button === 2) cancel(); else if (event.button === 0) confirm(); }
      else event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (event.button === 2) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    state.orbiting = true;
    state.moved = event.button === 1;
  }
  function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const [x, y] = position(event);
    const [px, py] = state.pointer ?? [x, y];
    const op = state.operation;
    if (state.orbiting) {
      if (!state.moved && Math.hypot(x - px, y - py) < 5) return;
      state.moved = true;
      state.camera.yaw -= (x - px) * 0.008;
      state.camera.pitch = Math.min(1.5, Math.max(-1.5, state.camera.pitch + (y - py) * 0.008));
      refresh();
    } else if (op) {
      const slow = event.shiftKey ? 0.1 : 1;
      const dx = (x - px) * slow, dy = (y - py) * slow;
      const current = view();
      const [cx, cy] = current.project(op.pivot);
      if (op.kind === "move") {
        // Дэлгэц дээрх хөдөлгөөнийг сонгосон тэнхлэгүүд рүү буулгана.
        const unitPixels = current.focal / current.depth(add(op.pivot, op.offset));
        const flat = (v: Vec): [number, number] => [dot(v, current.right) * unitPixels, -dot(v, current.up) * unitPixels];
        const axes: Vec[] = !op.lock ? [current.right, current.up]
          : op.lock.plane ? ([0, 1, 2] as Axis[]).filter((axis) => axis !== op.lock!.axis).map(axisVector)
          : [axisVector(op.lock.axis)];
        const screen = axes.map(flat);
        if (axes.length === 1) {
          const [ax, ay] = screen[0];
          op.offset = add(op.offset, times(axes[0], (dx * ax + dy * ay) / Math.max(ax * ax + ay * ay, unitPixels * unitPixels * 0.05)));
        } else {
          const [[ax, ay], [bx, by]] = screen;
          const area = ax * by - ay * bx;
          if (Math.abs(area) > unitPixels * unitPixels * 0.05)
            op.offset = add(op.offset, add(times(axes[0], (dx * by - dy * bx) / area), times(axes[1], (ax * dy - ay * dx) / area)));
        }
      } else if (op.kind === "rotate") {
        let turn = Math.atan2(cy - y, x - cx) - Math.atan2(cy - py, px - cx);
        if (turn > Math.PI) turn -= 2 * Math.PI;
        if (turn < -Math.PI) turn += 2 * Math.PI;
        const facing = op.lock && dot(axisVector(op.lock.axis), current.back) < 0 ? -1 : 1;
        op.angle += turn * facing * slow;
      } else {
        const before = Math.max(20, Math.hypot(px - cx, py - cy));
        op.factor *= 1 + (Math.max(20, Math.hypot(x - cx, y - cy)) / before - 1) * slow;
      }
      update();
    }
    state.pointer = [x, y];
  }
  function pointerUp(event: PointerEvent<HTMLCanvasElement>) {
    if (!state.orbiting) return;
    state.orbiting = false;
    if (state.moved) return;
    const id = pick(view(), state.objects, ...position(event));
    if (id === null) state.selected = [];
    else if (event.shiftKey) state.selected = state.selected.includes(id) ? state.selected.filter((item) => item !== id) : [...state.selected, id];
    else state.selected = [id];
    refresh();
  }
  function reset() {
    Object.assign(state, { objects: startObjects(), selected: [1], camera: startCamera(), operation: null, history: [], nextId: 2 });
    setDone([]);
    setMenuOpen(false);
    refresh();
  }

  const op = state.operation;
  const active = state.objects.find((object) => object.id === state.selected[0]);
  let readout = active ? `${active.name}${state.selected.length > 1 ? ` + ${state.selected.length - 1}` : ""}` : "Сонгосон объект алга";
  if (op) {
    const axis = op.lock ? (op.lock.plane ? "XYZ".replace("XYZ"[op.lock.axis], "") : "XYZ"[op.lock.axis]) : "";
    const moved = op.lock && !op.lock.plane ? op.offset[op.lock.axis].toFixed(2) : op.offset.map((value) => value.toFixed(2)).join(", ");
    const value = op.typed || (op.kind === "move" ? moved : op.kind === "rotate" ? `${((op.angle * 180) / Math.PI).toFixed(1)}°` : op.factor.toFixed(2));
    readout = `${names[op.kind]}${axis && ` (${axis})`}: ${value}`;
  }
  // Товч дарсны дараа гарын товчлол үргэлжлэн ажиллахаар талбарыг идэвхтэй үлдээнэ.
  const act = (action: () => void) => () => { action(); canvas.current?.focus({ preventScroll: true }); };

  return (
    <div className="practice" ref={root} onKeyDown={keyDown}>
      <h4>Эндээ туршаад үз</h4>
      <p>
        Талбар дээр нэг дараад товчлолуудаа ашигла. Хоосон газраас чирвэл эргэж харна. Утсаар бол
        доорх товчнуудыг дараад талбар дээр хуруугаараа чирнэ.
      </p>
      <div className="practice-view">
        <canvas
          ref={canvas} tabIndex={0} role="application" className={op ? "is-active" : undefined}
          aria-label="3D дасгалын талбар. G зөөх, R эргүүлэх, S хэмжээ, X устгах, Shift + A нэмэх, Enter батлах, Esc болих."
          onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
          onPointerCancel={() => { state.orbiting = false; }} onContextMenu={(event) => event.preventDefault()}
        />
        <output className="practice-readout">{readout}</output>
        {menuOpen && (
          <div className="add-menu" ref={menu} role="group" aria-label="Mesh нэмэх">
            <strong>Mesh</strong>
            {shapes.map((shape) => <button key={shape} type="button" onClick={() => addShape(shape)}>{shape}</button>)}
          </div>
        )}
      </div>
      <div className="practice-tools">
        {op ? (
          <>
            {(["X", "Y", "Z"] as const).map((name, i) => (
              <button key={name} type="button" className={`axis-${name.toLowerCase()}`} aria-pressed={op.lock?.axis === i && !op.lock.plane} onClick={act(() => setLock(i as Axis, false))}>{name}</button>
            ))}
            <button type="button" className="primary" onClick={act(confirm)}>Батлах</button>
            <button type="button" onClick={act(cancel)}>Болих</button>
          </>
        ) : (
          <>
            <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>Нэмэх</button>
            <button type="button" disabled={!active} onClick={act(() => begin("move"))}>Зөөх</button>
            <button type="button" disabled={!active} onClick={act(() => begin("rotate"))}>Эргүүлэх</button>
            <button type="button" disabled={!active} onClick={act(() => begin("scale"))}>Сунгах</button>
            <button type="button" disabled={!active} onClick={act(remove)}>Устгах</button>
            <button type="button" disabled={!state.history.length} onClick={act(undo)}>Буцаах</button>
            <button type="button" onClick={act(reset)}>Шинээр эхлэх</button>
          </>
        )}
      </div>
      <ul className="practice-tasks" aria-label="Дасгалын алхмууд">
        {tasks.map((task) => (
          <li key={task.id} className={done.includes(task.id) ? "is-done" : undefined}>
            {task.text}{done.includes(task.id) && <span className="sr-only"> (хийсэн)</span>}
          </li>
        ))}
      </ul>
      {done.length === tasks.length && <p role="status"><strong>Бүгдийг хийлээ.</strong> Одоо жинхэнэ Blender дээрээ давтаад үзээрэй.</p>}
    </div>
  );
}
