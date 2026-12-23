import { createRaster } from "./raster";

// Дасгалын талбарын жижиг 3D тооцоолол. Гадны сан ашиглахгүй.
export type Vec = [number, number, number];
export type Matrix = [Vec, Vec, Vec]; // мөрөөр
export type Shape = "Plane" | "Cube" | "UV Sphere" | "Cylinder" | "Cone" | "Torus";
export type SceneObject = { id: number; name: string; shape: Shape; location: Vec; basis: Matrix };
export type Camera = { yaw: number; pitch: number; distance: number; target?: Vec };
export type Axis = 0 | 1 | 2;
export type Lock = { axis: Axis; plane: boolean } | null;
// tint: дүрсийг улбар шараар ялгаж харуулна. sides: гурвалжин, n-gon-ыг өөр өнгөтэй харуулна.
// picked: сонгосон ирмэгүүд, "бага дугаар их дугаар" хэлбэрээр. poles: тэмдэглэх цэг, ирмэгийн тоо.
export type Mesh = { points: Vec[]; faces: number[][]; open?: boolean; tint?: boolean; sides?: boolean; picked?: Set<string>; poles?: [number, number][] };

export const identity = (): Matrix => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec) => times(a, 1 / (Math.hypot(...a) || 1));
export const apply = (m: Matrix, v: Vec): Vec => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
export function multiply(a: Matrix, b: Matrix): Matrix {
  const column = (i: Axis): Vec => [b[0][i], b[1][i], b[2][i]];
  const row = (r: Vec): Vec => [dot(r, column(0)), dot(r, column(1)), dot(r, column(2))];
  return [row(a[0]), row(a[1]), row(a[2])];
}
export function rotation(axis: Vec, angle: number): Matrix {
  const [x, y, z] = unit(axis), c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}
export const scaling = (v: Vec): Matrix => [[v[0], 0, 0], [0, v[1], 0], [0, 0, v[2]]];

const circle = (n: number, r: number, z: number): Vec[] =>
  Array.from({ length: n }, (_, i): Vec => [r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n), z]);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function build(shape: Shape): Mesh {
  if (shape === "Plane") return { points: [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]], faces: [[0, 1, 2, 3]], open: true };
  if (shape === "Cube")
    return {
      points: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
      faces: [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]],
    };
  if (shape === "Cylinder") {
    const n = 24;
    return {
      points: [...circle(n, 1, -1), ...circle(n, 1, 1)],
      faces: [range(n).reverse(), range(n).map((i) => i + n), ...range(n).map((i) => [i, (i + 1) % n, ((i + 1) % n) + n, i + n])],
    };
  }
  if (shape === "Cone") {
    const n = 24;
    return { points: [...circle(n, 1, -1), [0, 0, 1]], faces: [range(n).reverse(), ...range(n).map((i) => [i, (i + 1) % n, n])] };
  }
  if (shape === "UV Sphere") {
    const n = 20, rings = 10, points: Vec[] = [[0, 0, -1]], faces: number[][] = [];
    for (let r = 1; r < rings; r++) {
      const a = (Math.PI * r) / rings - Math.PI / 2;
      points.push(...circle(n, Math.cos(a), Math.sin(a)));
    }
    const top = points.push([0, 0, 1]) - 1;
    for (const i of range(n)) {
      const k = (i + 1) % n;
      faces.push([0, 1 + k, 1 + i], [top, top - n + i, top - n + k]);
      for (let r = 0; r < rings - 2; r++) faces.push([1 + r * n + i, 1 + r * n + k, 1 + (r + 1) * n + k, 1 + (r + 1) * n + i]);
    }
    return { points, faces };
  }
  const major = 28, minor = 12, points: Vec[] = [], faces: number[][] = [];
  for (const i of range(major))
    for (const k of range(minor)) {
      const a = (2 * Math.PI * i) / major, b = (2 * Math.PI * k) / minor, r = 1 + 0.25 * Math.cos(b);
      points.push([r * Math.cos(a), r * Math.sin(a), 0.25 * Math.sin(b)]);
      const i2 = (i + 1) % major, k2 = (k + 1) % minor;
      faces.push([i * minor + k, i2 * minor + k, i2 * minor + k2, i * minor + k2]);
    }
  return { points, faces };
}
const meshes = new Map<Shape, Mesh>();
export function mesh(shape: Shape) {
  let found = meshes.get(shape);
  if (!found) meshes.set(shape, (found = build(shape)));
  return found;
}

export type View = ReturnType<typeof createView>;
export function createView(camera: Camera, width: number, height: number) {
  const { yaw, pitch, distance } = camera;
  const back: Vec = [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)];
  const right: Vec = [-Math.sin(yaw), Math.cos(yaw), 0];
  const up = cross(back, right);
  const eye = add(times(back, distance), camera.target ?? [0, 0, 0.6]);
  const focal = Math.min(width, height * 1.5) * 1.05;
  const toView = (p: Vec): Vec => { const d = sub(p, eye); return [dot(d, right), dot(d, up), -dot(d, back)]; };
  const flat = (v: Vec): [number, number] => [width / 2 + (focal * v[0]) / v[2], height / 2 - (focal * v[1]) / v[2]];
  return { back, right, up, eye, focal, toView, flat, project: (p: Vec) => flat(toView(p)), depth: (p: Vec) => toView(p)[2] };
}

const colors = ["#e5484d", "#7bb32e", "#4a90e2"];
export const axisVector = (axis: Axis): Vec => [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];

function drawGrid(ctx: CanvasRenderingContext2D, width: number, height: number, view: View) {
  ctx.fillStyle = "#3b3b3b";
  ctx.fillRect(0, 0, width, height);
  const line = (a: Vec, b: Vec, color: string, size: number) => drawLine(ctx, view, a, b, color, size);
  for (let i = -8; i <= 8; i++) {
    if (!i) continue;
    line([i, -8, 0], [i, 8, 0], "#4c4c4c", 1);
    line([-8, i, 0], [8, i, 0], "#4c4c4c", 1);
  }
  line([-8, 0, 0], [8, 0, 0], colors[0], 1.3);
  line([0, -8, 0], [0, 8, 0], colors[1], 1.3);
}
const near = 0.2;
function drawLine(ctx: CanvasRenderingContext2D, view: View, a: Vec, b: Vec, color: string, size: number) {
  let p = view.toView(a), q = view.toView(b);
  if (p[2] < near && q[2] < near) return;
  if (p[2] < near) [p, q] = [q, p];
  if (q[2] < near) q = add(p, times(sub(q, p), (p[2] - near) / (p[2] - q[2])));
  ctx.strokeStyle = color; ctx.lineWidth = size;
  ctx.beginPath(); ctx.moveTo(...view.flat(p)); ctx.lineTo(...view.flat(q)); ctx.stroke();
}
const lightOf = (view: View) => unit(add(add(times(view.back, 0.6), times(view.up, 0.7)), times(view.right, -0.35)));

export function draw(ctx: CanvasRenderingContext2D, width: number, height: number, view: View, objects: SceneObject[], selected: number[], lock: Lock, pivot: Vec) {
  drawGrid(ctx, width, height, view);
  const line = (a: Vec, b: Vec, color: string, size: number) => drawLine(ctx, view, a, b, color, size);
  const light = lightOf(view);
  const polygons: { points: [number, number][]; depth: number; shade: number }[] = [];
  const outlines: [[number, number], [number, number]][] = [];
  for (const object of objects) {
    const { points, faces, open } = mesh(object.shape);
    const world = points.map((p) => add(object.location, apply(object.basis, p)));
    const seen = world.map(view.toView);
    if (seen.some((p) => p[2] < near)) continue;
    const screen = seen.map(view.flat);
    const [r0, r1, r2] = object.basis;
    const mirrored = dot(r0, cross(r1, r2)) < 0;
    const edges = new Map<string, number>();
    for (const face of faces) {
      let normal = unit(cross(sub(world[face[1]], world[face[0]]), sub(world[face[2]], world[face[1]])));
      if (mirrored) normal = times(normal, -1);
      let front = dot(normal, sub(view.eye, world[face[0]])) > 0;
      if (open && !front) { normal = times(normal, -1); front = true; }
      if (!front) continue;
      polygons.push({
        points: face.map((i) => screen[i]),
        depth: face.reduce((sum, i) => sum + seen[i][2], 0) / face.length,
        shade: 0.42 + 0.5 * Math.max(0, dot(normal, light)),
      });
      face.forEach((a, i) => {
        const b = face[(i + 1) % face.length], key = a < b ? `${a},${b}` : `${b},${a}`;
        edges.set(key, (edges.get(key) || 0) + 1);
      });
    }
    // Нэг талдаа л харагдах гадаргуутай ирмэгүүд гадна хүрээг үүсгэнэ.
    if (selected.includes(object.id))
      edges.forEach((count, key) => {
        if (count === 1) { const [a, b] = key.split(",").map(Number); outlines.push([screen[a], screen[b]]); }
      });
  }
  polygons.sort((a, b) => b.depth - a.depth);
  for (const { points, shade } of polygons) {
    const c = Math.round(shade * 215);
    ctx.fillStyle = ctx.strokeStyle = `rgb(${c},${c},${c + 3})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath(); points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = "#ff9d2e"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  ctx.beginPath();
  for (const [a, b] of outlines) { ctx.moveTo(...a); ctx.lineTo(...b); }
  ctx.stroke();
  if (lock)
    for (const axis of [0, 1, 2] as Axis[])
      if (lock.plane !== (axis === lock.axis)) {
        const v = axisVector(axis);
        line(add(pivot, times(v, -30)), add(pivot, times(v, 30)), colors[axis], 1.8);
      }
}

// Заагчийн доорх хамгийн ойрын объектыг олно.
export function pick(view: View, objects: SceneObject[], x: number, y: number) {
  let best: { id: number; depth: number } | null = null;
  for (const object of objects) {
    const { points, faces } = mesh(object.shape);
    const world = points.map((p) => add(object.location, apply(object.basis, p)));
    for (const face of faces) {
      const seen = face.map((i) => view.toView(world[i]));
      if (seen.some((p) => p[2] < 0.2)) continue;
      const polygon = seen.map(view.flat);
      let inside = false;
      for (let i = 0, k = polygon.length - 1; i < polygon.length; k = i++) {
        const [ax, ay] = polygon[i], [bx, by] = polygon[k];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      }
      const depth = seen.reduce((sum, p) => sum + p[2], 0) / seen.length;
      if (inside && (!best || depth < best.depth)) best = { id: object.id, depth };
    }
  }
  return best?.id ?? null;
}

// Newell-ийн арга: Boolean-аас гардаг хотгор олон өнцөгтөд ч зөв.
function faceNormal(points: Vec[], face: number[]): Vec {
  const sum: Vec = [0, 0, 0];
  face.forEach((index, i) => {
    const a = points[index], b = points[face[(i + 1) % face.length]];
    sum[0] += (a[1] - b[1]) * (a[2] + b[2]);
    sum[1] += (a[2] - b[2]) * (a[0] + b[0]);
    sum[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  return unit(sum);
}

// Edit Mode-ийн харагдац: ирмэгүүд, сонгосон vertex, edge, face. wire: Object Mode-д ч ирмэгийг зурна.
const poleColors = { n: "#63d98a", e: "#ec7fe4", other: "#ffe066" };

export function drawEdit(ctx: CanvasRenderingContext2D, width: number, height: number, view: View, meshes: Mesh[], mode: "object" | "vertex" | "edge" | "face", selected: number[], wire = false) {
  drawGrid(ctx, width, height, view);
  const light = lightOf(view);
  const chosen = new Set(selected);
  const visible = new Set<number>();
  const marked: [number, number][][] = [];
  const raster = createRaster(width, height);
  meshes.forEach(({ points, faces, tint, sides, picked: pickedEdges }, m) => {
    const seen = points.map(view.toView);
    if (seen.some((p) => p[2] < near)) return;
    const screen = seen.map(view.flat);
    const edited = m === 0 && mode !== "object";
    const edges = new Map<string, [number, number]>();
    for (const face of faces) {
      const normal = faceNormal(points, face);
      const front = dot(normal, sub(view.eye, points[face[0]])) > 0;
      const picked = edited && mode === "face" && face.every((i) => chosen.has(i));
      const facing = front ? normal : times(normal, -1);
      const c = (0.42 + 0.5 * Math.max(0, dot(facing, light))) * (front ? 215 : 170);
      const color = picked || tint ? [Math.min(255, c + 60), c * 0.78, c * 0.45]
        : sides && face.length === 3 ? [c * 0.42, c * 0.72, Math.min(255, c * 1.25)]
        : sides && face.length > 4 ? [Math.min(255, c * 1.2), c * 0.48, c * 0.46] : [c, c, c + 3];
      // Тахийсан дөрвөн өнцөгтийг Blender шиг хоёр гурвалжин болгоно.
      const bent = face.length === 4 && Math.abs(dot(normal, sub(points[face[1]], points[face[0]]))) > 1e-3;
      for (const part of bent ? [[face[0], face[1], face[2]], [face[0], face[2], face[3]]] : [face]) {
        // Хавтгайгаас нь дэлгэцийн цэг бүрийн 1/гүнийг гаргана.
        const flat = bent ? faceNormal(points, part) : normal;
        const n: Vec = [dot(flat, view.right), dot(flat, view.up), -dot(flat, view.back)];
        const d = dot(n, seen[part[0]]) * view.focal;
        if (Math.abs(d) < 1e-6) continue;
        raster.fill(part.map((i) => screen[i]), [n[0] / d, -n[1] / d, (n[2] * view.focal - (n[0] * width) / 2 + (n[1] * height) / 2) / d], color);
      }
      face.forEach((a, i) => {
        const b = face[(i + 1) % face.length];
        const key = a < b ? `${a} ${b}` : `${b} ${a}`;
        edges.set(key, [a, b]);
        if (!edited || !front) return;
        visible.add(a);
        if (picked || (mode === "edge" && (pickedEdges ? pickedEdges.has(key) : chosen.has(a) && chosen.has(b)))) marked.push([screen[a], screen[b]]);
      });
    }
    if (edited || wire)
      edges.forEach(([a, b]) => raster.line(screen[a], 1 / seen[a][2], screen[b], 1 / seen[b][2], edited ? 0.9 : 0.6));
  });
  raster.paint(ctx);
  ctx.strokeStyle = "#ff9d2e"; ctx.lineWidth = mode === "edge" ? 4 : 2.2; ctx.lineCap = "round";
  for (const [a, b] of marked) { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
  for (const { points, poles } of meshes)
    for (const [v, count] of poles ?? []) {
      const at = view.toView(points[v]);
      if (at[2] < near) continue;
      const [x, y] = view.flat(at);
      if (!raster.shown([x, y], 1 / at[2])) continue;
      ctx.fillStyle = count === 3 ? poleColors.n : count === 5 ? poleColors.e : poleColors.other;
      ctx.strokeStyle = "#1c1c1c"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 8, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1c1c1c"; ctx.font = "700 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(count === 3 ? "N" : count === 5 ? "E" : String(count), x, y + 0.5);
    }
  if (mode === "vertex")
    visible.forEach((i) => {
      const picked = chosen.has(i);
      ctx.fillStyle = picked ? "#ff9d2e" : "#111";
      ctx.beginPath(); ctx.arc(...view.project(meshes[0].points[i]), picked ? 6 : 3.5, 0, 2 * Math.PI); ctx.fill();
    });
}
