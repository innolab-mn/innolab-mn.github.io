// Жижиг z-buffer: огтолцсон дүрсүүдийн аль нь урд байгааг цэг бүрээр шийднэ.
// Дотооддоо 2 дахин том зурж, багасгаснаар ирмэгийг зөөлрүүлнэ.
const SCALE = 2;
type Point = [number, number];

export function createRaster(width: number, height: number) {
  const w = Math.round(width * SCALE), h = Math.round(height * SCALE);
  const image = new ImageData(w, h);
  const color = image.data;
  const buffer = new Float32Array(w * h); // 1 / гүн: их байх тусам ойр

  // plane: 1/гүн = a * x + b * y + c. Хотгор олон өнцөгтийг ч зөв дүүргэнэ.
  function fill(outline: Point[], [a, b, c]: [number, number, number], [red, green, blue]: number[]) {
    let top = Infinity, bottom = -Infinity;
    for (const [, y] of outline) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    const first = Math.max(0, Math.ceil(top * SCALE - 0.5)), last = Math.min(h - 1, Math.ceil(bottom * SCALE - 0.5) - 1);
    for (let row = first; row <= last; row++) {
      const y = (row + 0.5) / SCALE;
      const cuts: number[] = [];
      for (let i = 0; i < outline.length; i++) {
        const [x1, y1] = outline[i], [x2, y2] = outline[(i + 1) % outline.length];
        if (y1 <= y !== y2 <= y) cuts.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
      cuts.sort((p, q) => p - q);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        const from = Math.max(0, Math.ceil(cuts[i] * SCALE - 0.5)), to = Math.min(w - 1, Math.ceil(cuts[i + 1] * SCALE - 0.5) - 1);
        for (let column = from; column <= to; column++) {
          const near = (a * (column + 0.5)) / SCALE + b * y + c;
          const at = row * w + column;
          if (near <= buffer[at]) continue;
          buffer[at] = near;
          color[at * 4] = red; color[at * 4 + 1] = green; color[at * 4 + 2] = blue; color[at * 4 + 3] = 255;
        }
      }
    }
  }
  function line([x1, y1]: Point, near1: number, [x2, y2]: Point, near2: number, strength: number) {
    const dx = (x2 - x1) * SCALE, dy = (y2 - y1) * SCALE;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    const flat = Math.abs(dx) > Math.abs(dy);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const near = (near1 + (near2 - near1) * t) * 1.004; // ирмэг өөрийн гадаргуудаа далдрахгүй
      const x = Math.floor(x1 * SCALE + dx * t), y = Math.floor(y1 * SCALE + dy * t);
      for (let k = 0; k < SCALE; k++) {
        const column = flat ? x : x + k, row = flat ? y + k : y;
        if (column < 0 || row < 0 || column >= w || row >= h) continue;
        const at = row * w + column;
        if (near < buffer[at]) continue;
        for (let j = 0; j < 3; j++) color[at * 4 + j] += (28 - color[at * 4 + j]) * strength;
        color[at * 4 + 3] = 255;
      }
    }
  }
  // Цэг өөр гадаргуугийн ард далдлагдсан эсэх.
  function shown([x, y]: Point, near: number) {
    const column = Math.floor(x * SCALE), row = Math.floor(y * SCALE);
    return column >= 0 && row >= 0 && column < w && row < h && near * 1.02 >= buffer[row * w + column];
  }
  function paint(ctx: CanvasRenderingContext2D) {
    const layer = document.createElement("canvas");
    layer.width = w; layer.height = h;
    layer.getContext("2d")!.putImageData(image, 0, 0);
    ctx.drawImage(layer, 0, 0, width, height);
  }
  return { fill, line, shown, paint };
}
