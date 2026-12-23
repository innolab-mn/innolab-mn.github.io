import { cylinder, extrude, moveBy, nearest, rotateBy, scaleBy, selectFace, TOP, type EditState } from "./edit-mesh";
import { deformModels } from "./deform-models";
import { modifierModels } from "./modifier-models";
import { topologyModels } from "./topology-models";
import { mesh, type Camera, type Mesh, type Vec } from "./viewport-scene";

// Алхмуудын тоонууд Blender 5.3 дээр шалгагдсан. Өөрчилбөл Blender дээр дахин туршина.
// camera: өөрчилж байгаа хэсэг нь үндсэн өнцгөөс харагдахгүй алхамд л өгнө.
// baked: modifier-meshes.json, deform-meshes.json, topology-meshes.json доторх, Blender-ээс гаргасан дүрсийн нэр.
export type Step = { text: string; state?: EditState; baked?: string; camera?: Camera };
// stats: гадаргуугийн тоог харуулна. meshes: baked дүрс аль файлд байгаа.
// poles: N-pole, E-pole-ийг тэмдэглэж, тоог нь харуулна.
export type Model = { label: string; camera: Camera; steps: Step[]; stats?: boolean; meshes?: "generate" | "deform" | "topology"; poles?: boolean };

function cubeModel(): Model {
  const start: EditState = { meshes: [mesh("Cube")], mode: "vertex", selected: [] };
  const top = selectFace(start, 1);
  const corner: EditState = { ...start, selected: [7] };
  const edge: EditState = { ...start, mode: "edge", selected: [4, 7] };
  return {
    label: "Шоог vertex, edge, face-ээр нь өөрчлөх алхмууд",
    camera: { yaw: -0.95, pitch: 0.42, distance: 7.6, target: [0, 0, 0.7] },
    steps: [
      { text: "Шоогоо сонгоод [[Tab]] дарж Edit Mode-д ор. [[Alt + A]] дарж сонголтыг цэвэрлэ.", state: start },
      { text: "**Vertex.** [[1]] дараад дээд **ард** буланг сонго. [[G]], [[Z]], [[1]], [[Enter]]. Нэг булан шовойно.", state: moveBy(corner, 2, 1) },
      { text: "**Edge.** [[Ctrl + Z]] дарж буцаа. [[2]] дараад дээд нэг ирмэгийг сонго. [[G]], [[Z]], [[1]], [[Enter]]. Налуу дээвэр болно.", state: moveBy(edge, 2, 1) },
      { text: "**Face.** Дахин буцаа. [[3]] дараад дээд гадаргууг сонго. [[S]], [[0.5]], [[Enter]]. Дээшээ нарийсна.", state: scaleBy(top, 0.5) },
      { text: "Мөн гадаргууг сонгосон хэвээр [[R]], [[Z]], [[45]], [[Enter]]. Шоо мушгирна.", state: rotateBy(scaleBy(top, 0.5), 2, 45) },
    ],
  };
}

function bananaModel(): Model {
  const camera: Camera = { yaw: -1.25, pitch: 0.2, distance: 6.4, target: [0.8, 0, 1.4] };
  const steps: Step[] = [];
  let state: EditState = { meshes: [cylinder(6, 0.12, 0.5)], mode: "object", selected: [] };
  steps.push({ text: "Хуучин шоогоо устга. [[Shift + A]] дараад **Mesh > Cylinder**. Зүүн доод самбарт **Vertices** 6, **Radius** 0.12, **Depth** 0.5 гэж бич. Энэ бол иш.", state });
  state = selectFace(state, TOP);
  steps.push({ text: "[[Numpad 1]] дарж урдаас нь хар. [[Tab]], [[3]] дараад **дээд** гадаргууг сонго.", state });
  const grow = (length: number, scale: number, turn: number, note: string) => {
    state = extrude(state, TOP, length);
    let keys = `[[E]], [[${length}]], [[Enter]]`;
    if (scale !== 1) { state = scaleBy(state, scale); keys += `, дараа нь [[S]], [[${scale}]], [[Enter]]`; }
    if (turn) { state = rotateBy(state, 1, turn); keys += `, дараа нь [[R]], [[Y]], [[${turn}]], [[Enter]]`; }
    steps.push({ text: `${keys}. ${note}`, state });
  };
  grow(0.25, 2.6, 12, "Ишнээс бие рүү өргөснө.");
  grow(0.5, 1.35, 12, "Нугарч эхэлнэ.");
  grow(0.6, 1.1, 12, "Хамгийн бүдүүн хэсэг.");
  grow(0.6, 1, 12, "Бүдүүнээрээ үргэлжилнэ.");
  grow(0.6, 1, 12, "Дахин нэг удаа яг адилхан.");
  grow(0.5, 0.85, 12, "Одоо нарийсна.");
  grow(0.4, 0.6, 12, "Үзүүр рүүгээ ойртлоо.");
  grow(0.15, 0.5, 0, "Үзүүр бэлэн.");
  state = scaleBy(selectFace(state, 0), 1.4);
  steps.push({ text: "**Face засах.** Ишний **доод** гадаргууг сонгоод [[S]], [[1.4]], [[Enter]]. Тасарсан ишний үзүүр шиг болно.", state, camera: { ...camera, pitch: -0.45, distance: 4.5, target: [0.2, 0, 0.5] } });
  const back: Vec = [0.0234, 0.2317, 1.773];
  const body = state.meshes[0];
  state = moveBy({ ...state, mode: "edge", selected: [nearest(body, back), nearest(body, [back[0], -back[1], back[2]])] }, 0, -0.12);
  steps.push({ text: "**Edge засах.** [[2]] дараад [[Ctrl + Numpad 3]] дарж нуруу талаас нь хараад, голын хөндлөн ирмэгийг сонго. [[G]], [[X]], [[-0.12]], [[Enter]]. Нуруу нь арай бөгтийнө.", state, camera: { ...camera, yaw: -2.5 } });
  return { label: "Гадил хийх алхмууд", camera, steps };
}

function pawnModel(): Model {
  const steps: Step[] = [];
  let state: EditState = { meshes: [cylinder(32, 1, 0.3)], mode: "object", selected: [] };
  steps.push({ text: "Шинэ файл нээгээд шоог устга. [[Shift + A]] дараад **Mesh > Cylinder**. Самбарт **Vertices** 32, **Radius** 1, **Depth** 0.3 гэж бич. Энэ бол суурь.", state });
  state = selectFace(state, TOP);
  steps.push({ text: "[[Tab]], [[3]] дараад **дээд** гадаргууг сонго.", state });
  const grow = (length: number, scale: number, note: string) => {
    state = extrude(state, TOP, length);
    let keys = `[[E]], [[${length}]], [[Enter]]`;
    if (scale !== 1) { state = scaleBy(state, scale); keys += `, дараа нь [[S]], [[${scale}]], [[Enter]]`; }
    steps.push({ text: `${keys}. ${note}`, state });
  };
  grow(0.15, 0.85, "Суурийн налуу.");
  grow(0.15, 0.7, "Налуу үргэлжилж, бие эхэлнэ.");
  grow(1.2, 0.55, "Дээшээ нарийссан урт бие.");
  grow(0.05, 1.8, "Хүзүүвч гадагшаа тэлнэ.");
  grow(0.1, 1, "Хүзүүвчийн зузаан.");
  grow(0.05, 0.5, "Хүзүүвчийн дээд тал.");
  const sphere = mesh("UV Sphere");
  const head: Mesh = { ...sphere, points: sphere.points.map((p): Vec => [p[0] * 0.55, p[1] * 0.55, p[2] * 0.55 + 2.25]) };
  state = { meshes: [...state.meshes, head], mode: "object", selected: [] };
  steps.push({ text: "[[Tab]] дарж Object Mode руу буц. [[Shift + A]] дараад **Mesh > UV Sphere**, **Radius** 0.55. Дараа нь [[G]], [[Z]], [[2.25]], [[Enter]]. Толгой нь суулаа.", state });
  return { label: "Шатрын хүү хийх алхмууд", camera: { yaw: -1.2, pitch: 0.3, distance: 6.6, target: [0, 0, 1.3] }, steps };
}

export const models = { "cube-steps": cubeModel, "banana-steps": bananaModel, "pawn-steps": pawnModel, ...modifierModels, ...deformModels, ...topologyModels };
