import { add, apply, dot, rotation, scaling, sub, times, unit, cross, axisVector, type Axis, type Mesh, type Vec } from "./viewport-scene";

export type Mode = "object" | "vertex" | "edge" | "face";
// Алхам бүр өмнөх төлвөө өөрчлөхгүй, шинэ төлөв буцаана.
export type EditState = { meshes: Mesh[]; mode: Mode; selected: number[] };

const average = (points: Vec[]) => times(points.reduce<Vec>((sum, p) => add(sum, p), [0, 0, 0]), 1 / points.length);

// Blender-ийн Cylinder-тэй ижил оройн байрлалтай. Дээд гадаргуу нь faces[1].
export function cylinder(vertices: number, radius: number, depth: number): Mesh {
  const ring = (z: number) =>
    Array.from({ length: vertices }, (_, i): Vec => {
      const angle = (2 * Math.PI * i) / vertices;
      return [radius * Math.sin(angle), radius * Math.cos(angle), z];
    });
  const index = Array.from({ length: vertices }, (_, i) => i);
  return {
    points: [...ring(-depth / 2), ...ring(depth / 2)],
    faces: [index, index.map((i) => i + vertices).reverse(), ...index.map((i) => [(i + 1) % vertices, i, i + vertices, ((i + 1) % vertices) + vertices])],
  };
}
export const TOP = 1;

export function selectFace(state: EditState, face: number): EditState {
  return { ...state, mode: "face", selected: state.meshes[0].faces[face] };
}
export function extrude(state: EditState, face: number, distance: number): EditState {
  const { points, faces } = state.meshes[0];
  const loop = faces[face];
  const normal = unit(cross(sub(points[loop[1]], points[loop[0]]), sub(points[loop[2]], points[loop[1]])));
  const moved = loop.map((i) => add(points[i], times(normal, distance)));
  const fresh = loop.map((_, i) => points.length + i);
  const sides = loop.map((a, i) => { const k = (i + 1) % loop.length; return [a, loop[k], fresh[k], fresh[i]]; });
  const mesh = { points: [...points, ...moved], faces: [...faces.map((old, i) => (i === face ? fresh : old)), ...sides] };
  return { meshes: [mesh, ...state.meshes.slice(1)], mode: "face", selected: fresh };
}
function change(state: EditState, move: (point: Vec, pivot: Vec) => Vec): EditState {
  const [mesh, ...rest] = state.meshes;
  const pivot = average(state.selected.map((i) => mesh.points[i]));
  return { ...state, meshes: [{ ...mesh, points: mesh.points.map((p, i) => (state.selected.includes(i) ? move(p, pivot) : p)) }, ...rest] };
}
export const moveBy = (state: EditState, axis: Axis, distance: number) => change(state, (p) => add(p, times(axisVector(axis), distance)));
export const scaleBy = (state: EditState, factor: number) =>
  change(state, (p, pivot) => add(pivot, apply(scaling([factor, factor, factor]), sub(p, pivot))));
export const rotateBy = (state: EditState, axis: Axis, degrees: number) => {
  const turn = rotation(axisVector(axis), (degrees * Math.PI) / 180);
  return change(state, (p, pivot) => add(pivot, apply(turn, sub(p, pivot))));
};
export const nearest = (mesh: Mesh, target: Vec) =>
  mesh.points.reduce((best, p, i) => (dot(sub(p, target), sub(p, target)) < dot(sub(mesh.points[best], target), sub(mesh.points[best], target)) ? i : best), 0);
