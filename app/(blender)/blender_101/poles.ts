import type { Mesh } from "./viewport-scene";

// Дөрвөөс өөр тооны ирмэг нийлсэн цэгүүд: [цэгийн дугаар, ирмэгийн тоо].
// Задгай захын цэгт ирмэг цөөн байх нь хэвийн тул тооцохгүй.
export function findPoles({ faces }: Mesh): [number, number][] {
  const edges = new Map<string, [number, number, number]>();
  for (const face of faces)
    face.forEach((a, i) => {
      const b = face[(i + 1) % face.length];
      const key = a < b ? `${a} ${b}` : `${b} ${a}`;
      const known = edges.get(key);
      if (known) known[2]++; else edges.set(key, [a, b, 1]);
    });
  const count = new Map<number, number>();
  const border = new Set<number>();
  edges.forEach(([a, b, used]) => {
    for (const v of [a, b]) {
      count.set(v, (count.get(v) ?? 0) + 1);
      if (used !== 2) border.add(v);
    }
  });
  return Array.from(count).filter(([v, n]) => n !== 4 && !border.has(v));
}
