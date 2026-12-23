// Текст доторх тэмдэглэгээ: **тод**, [[товч]].
export type Picture = {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
};
// Node холболтын үзүүлэнгүүд: node-models.ts, node-graphs.json.
export type NodeModel = "noise" | "bump" | "pbr" | "displacement" | "emission" | "glass" | "rust" | "lava";
export type Block =
  | { type: "text" | "heading"; text: string }
  | { type: "note"; label: string; text: string }
  | { type: "list"; ordered: boolean; start?: number; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | ({ type: "image" } & Picture)
  | { type: "gallery"; items: (Picture & { title: string })[] }
  | { type: "quiz"; items: { question: string; answer: string }[] }
  // Анхлан суралцагчид заавал хэрэггүй тохиргоог анхнаасаа хураалттай харуулна.
  | { type: "more"; title: string; blocks: Block[] }
  | { type: "files"; items: { href: string; name: string }[] }
  | { type: "widget"; name: "screen-map" | "practice" | "material-lab" | NodeModel | "cube-steps" | "banana-steps" | "pawn-steps"
      | "array-steps" | "mirror-steps" | "solidify-steps" | "boolean-steps" | "remesh-steps" | "decimate-steps" | "subdivision-steps" | "bevel-steps" | "wireframe-steps" | "screw-steps" | "tower-steps"
      | "simple-steps" | "displace-steps" | "curve-steps" | "lattice-steps" | "shrinkwrap-steps" | "road-steps"
      | "quad-steps" | "loop-steps" | "sharp-steps" | "density-steps" | "local-steps" | "bend-steps" | "pole-steps" | "pole-move-steps" | "holder-steps" };
export type Section = {
  id: string;
  title: string;
  // Агуулгын жагсаалтад энэ хэсгээс эхлэх бүлгийн нэр.
  group?: string;
  // Цөөн хэрэглэдэг хэсэг бол хэзээ хэрэг болохыг нь бичнэ. Ийм хэсэг хичээлийн төгсгөлд хураалттай
  // байрлаж, явцын тоонд орохгүй.
  extra?: string;
  blocks: Block[];
};
export type Lesson = {
  id: string;
  title: string;
  summary: string;
  intro: Block[];
  sections: Section[];
};
