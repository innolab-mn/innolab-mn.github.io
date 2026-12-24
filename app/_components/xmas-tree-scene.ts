// three.js preview for the family-name Christmas tree. Loaded only in the browser (dynamic import).
// The star, stand and ornament come from public/creative/family_name_xmas_tree.glb, exported from
// project_files/family_name_xmas_tree.blend; the name lines are built live with TextGeometry.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FontLoader, type Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import { caseText, depthValue, treeLines, type TreeDesign } from '@/lib/xmas-tree';

const fontCache = new Map<string, Promise<Font>>();
function loadFont(id: string) {
  if (!fontCache.has(id)) fontCache.set(id, new FontLoader().loadAsync(`/creative/fonts/${id}.json`).catch(error => { fontCache.delete(id); throw error; }));
  return fontCache.get(id)!;
}
let partsPromise: Promise<Record<string, THREE.Mesh>> | null = null;
function loadParts() {
  partsPromise ||= new GLTFLoader().loadAsync('/creative/family_name_xmas_tree.glb').then(gltf => {
    const parts: Record<string, THREE.Mesh> = {};
    gltf.scene.updateMatrixWorld(true);
    // Bake each node's transform (the star is rotated upright in Blender) into its geometry.
    gltf.scene.traverse(o => { if ((o as THREE.Mesh).isMesh) { const mesh = o as THREE.Mesh; mesh.geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld); parts[o.name] = mesh; } });
    return parts;
  }).catch(error => { partsPromise = null; throw error; });
  return partsPromise;
}

const TREE_WIDTH = 10;   // widest line, in scene units
const MAX_LINE = 2.6;    // tallest a single line may get
const CHECK_RES = 0.04;  // grid cell for the "nothing floats" check, in scene units

/** One piece of print that is not joined to the rest: which line, and which letters. */
export type FloatingPart = { line: number; text: string; letters: string };
/** Model facts for the page: size in scene units, printed volume (scene units³) and any floating parts. */
export type TreeMetrics = { width: number; height: number; depth: number; smallestLine: number; volume: number; floating: FloatingPart[] };
export type TreeScene = {
  update: (design: TreeDesign) => Promise<TreeMetrics | null>;
  setAutoRotate: (on: boolean) => void;
  exportStl: (heightMm: number) => Blob;
  exportGlb: () => Promise<Blob>;
  resetView: () => void;
  dispose: () => void;
};

/** A flat outline of one printed piece seen from the front, for the connectivity check. */
type Outline = {
  label: { line: number; text: string; chars?: { ch: string; from: number; to: number }[] }; // chars: x ranges in world units
  draw: (ctx: CanvasRenderingContext2D) => void;
  turn: number;   // radians around the vertical axis
  depth: number;  // thickness toward the viewer
};

export function createTreeScene(canvas: HTMLCanvasElement, onError: (error: unknown) => void): TreeScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
  scene.add(camera);
  const env = newYearEnvironment(scene, camera);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false; controls.autoRotate = false; controls.autoRotateSpeed = 1.2;
  controls.minPolarAngle = Math.PI * 0.2; controls.maxPolarAngle = Math.PI * 0.75;
  // Let a phone scroll the page over the preview; sideways drags still turn the tree.
  canvas.style.touchAction = "pan-y";
  const tree = new THREE.Group(); scene.add(tree);

  // One material per filament colour, shared by every name printed in it.
  const nameMaterials = new Map<string, THREE.MeshStandardMaterial>();
  const materialFor = (hex: string) => {
    if (!nameMaterials.has(hex)) nameMaterials.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45, metalness: 0.1 }));
    return nameMaterials.get(hex)!;
  };
  const csg = new Evaluator(); csg.attributes = ['position', 'normal']; csg.useGroups = false;
  const textMaterial = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.1 });
  const starMaterial = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.35, emissive: 0xffc23a, emissiveIntensity: 0.12 });
  const standMaterial = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.05 });

  let radius = 20, version = 0, disposed = false, frame = 0;
  const geometries: THREE.BufferGeometry[] = [];
  function clear() {
    tree.clear();
    geometries.splice(0).forEach(g => g.dispose());
  }
  function fit(reset: boolean) {
    const box = new THREE.Box3().setFromObject(tree);
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    const aspect = camera.aspect || 1;
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const needed = Math.max(size.y / 2 / Math.tan(fov / 2), size.x / 2 / Math.tan(fov / 2) / aspect) * 1.12 + size.z;
    radius = Math.max(needed, 8);
    controls.target.copy(center);
    if (reset) camera.position.set(center.x, center.y + radius * 0.08, center.z + radius);
    else camera.position.sub(controls.target).setLength(radius).add(center);
    controls.minDistance = radius * 0.4; controls.maxDistance = radius * 2.2;
    camera.near = radius / 50; camera.far = radius * 10; camera.updateProjectionMatrix();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (tree.children.length) fit(false);
  }
  const observer = new ResizeObserver(resize); observer.observe(canvas);
  const clock = new THREE.Clock();
  function loop() { frame = requestAnimationFrame(loop); env.tick(clock.getElapsedTime()); controls.update(); renderer.render(scene, camera); }
  loop();

  let built = '';
  let metrics: TreeMetrics | null = null;
  async function update(design: TreeDesign) {
    textMaterial.color.set(design.textColor); starMaterial.color.set(design.starColor); standMaterial.color.set(design.standColor);
    const key = JSON.stringify([treeLines(design), design.shape, design.font, design.depth, design.topper, design.bottomText.trim(), design.stand, design.uppercase, design.letterSpacing, design.hole !== false]);
    if (key === built) return metrics;
    const mine = ++version;
    try {
      const [font, parts] = await Promise.all([loadFont(design.font), loadParts()]);
      if (mine !== version || disposed) return null;
      metrics = build(design, font, parts); built = key;
      return metrics;
    } catch (error) { if (mine === version) onError(error); return null; }
  }

  // Lays the text out glyph by glyph so letter spacing can be tightened; overlapping letters print as one piece.
  function line(text: string, font: Font, depth: number, tracking: number, material: THREE.Material) {
    const data = (font as any).data as { resolution: number; glyphs: Record<string, { ha: number }> };
    const unit = 1 / data.resolution;
    const pieces: THREE.BufferGeometry[] = [];
    const glyphs: { ch: string; shapes: THREE.Shape[]; x: number; width: number }[] = [];
    let x = 0;
    for (const ch of text) {
      const glyph = data.glyphs[ch] || data.glyphs['?'];
      if (!glyph) continue;
      const shapes = ch.trim() ? font.generateShapes(ch, 1) : [];
      if (shapes.length) {
        const piece = new THREE.ExtrudeGeometry(shapes, { depth, curveSegments: 6, bevelEnabled: true, bevelThickness: depth * 0.12, bevelSize: 0.014, bevelSegments: 2 });
        piece.translate(x, 0, 0); pieces.push(piece);
        glyphs.push({ ch, shapes, x, width: glyph.ha * unit });
      }
      x += glyph.ha * unit + tracking;
    }
    const geometry = (pieces.length ? mergeGeometries(pieces) : null) || new THREE.BufferGeometry();
    pieces.forEach(g => g.dispose());
    geometry.computeBoundingBox();
    const b = geometry.boundingBox!;
    const cx = (b.max.x + b.min.x) / 2, top = b.max.y;
    geometry.translate(-cx, -top, -depth / 2);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    return { mesh, glyphs, cx, top, width: b.max.x - b.min.x, height: b.max.y - b.min.y };
  }

  /** Front outline of a piece's letters, scaled and moved like its mesh (no turning any more). */
  function textOutline(item: ReturnType<typeof line>, scale: number, y: number, depth: number, label: Outline['label']): Outline {
    label.chars = item.glyphs.map(g => ({ ch: g.ch, from: (g.x - item.cx) * scale, to: (g.x + g.width - item.cx) * scale }));
    return {
      label, turn: 0, depth: depth * 1.24,
      draw(ctx) {
        ctx.save();
        ctx.translate(0, y); ctx.scale(scale, scale); ctx.translate(-item.cx, -item.top);
        ctx.lineWidth = 0.028; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round';
        for (const g of item.glyphs) for (const shape of g.shapes) {
          const { shape: outer, holes } = shape.extractPoints(6);
          ctx.beginPath();
          for (const ring of [outer, ...holes]) ring.forEach((p, i) => i ? ctx.lineTo(g.x + p.x, p.y) : ctx.moveTo(g.x + p.x, p.y));
          ctx.fill('evenodd');
          ctx.stroke(); // the mesh bevel grows each outline by bevelSize
        }
        ctx.restore();
      },
    };
  }
  const rectOutline = (x0: number, y0: number, x1: number, y1: number, depth: number, label: Outline['label']): Outline =>
    ({ label, turn: 0, depth, draw(ctx) { ctx.fillRect(x0, y0, x1 - x0, y1 - y0); } });

  /**
   * One printed piece: the letters stand on a thin strip that joins them, and a string hole runs through the
   * middle from top to bottom. Returns the mesh (top edge at y = 0) and its outlines for the floating check.
   */
  function piece(text: string, font: Font, depth: number, tracking: number, targetWidth: number, maxHeight: number, even: boolean, material: THREE.Material, label: Outline['label']) {
    const item = line(text, font, depth, tracking, material);
    const scale = even ? Math.min(1.3, targetWidth / item.width) : Math.min(targetWidth / item.width, maxHeight / Math.max(item.height, 0.5));
    const textH = item.height * scale, textW = item.width * scale;
    // The strip runs along the baseline (letters sink into it a little); descenders such as у, р hang below it.
    const strip = Math.max(0.12, textH * 0.12), sink = strip * 0.4;
    const baseline = -item.top * scale;
    const stripTop = baseline + sink, stripBottom = stripTop - strip;
    const height = Math.max(textH, -stripBottom);
    // Letters (scaled into world size), then the strip under them, merged into one solid.
    const letters = item.mesh.geometry.clone(); letters.scale(scale, scale, 1);
    const stripGeo = new THREE.BoxGeometry(textW + strip, strip, depth).toNonIndexed();
    stripGeo.translate(0, stripBottom + strip / 2, 0);
    for (const g of [letters, stripGeo]) for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    letters.clearGroups(); stripGeo.clearGroups();
    const solid = mergeGeometries([letters, stripGeo])!;
    letters.dispose(); stripGeo.dispose(); item.mesh.geometry.dispose();
    const geometry = drillStringHole(solid, depth, -height - 0.1, 0.1);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    const outlines = (y: number) => [
      textOutline(item, scale, y, depth, { ...label }),
      rectOutline(-(textW + strip) / 2, y + stripBottom, (textW + strip) / 2, y + stripTop, depth, { ...label }),
    ];
    return { mesh, height, width: textW + strip, textHeight: textH, outlines };
  }

  /** Cuts the vertical string hole through the middle of a piece (x = 0, z = 0). */
  let withHole = true; // set per build from design.hole
  function drillStringHole(geometry: THREE.BufferGeometry, depth: number, bottom: number, top: number) {
    if (!withHole) return geometry;
    const radius = Math.min(0.1, depth * 0.22);
    const body = new Brush(geometry); body.updateMatrixWorld();
    const hole = new Brush(new THREE.CylinderGeometry(radius, radius, top - bottom + 0.4, 20));
    hole.geometry.deleteAttribute('uv'); hole.position.set(0, (top + bottom) / 2, 0); hole.updateMatrixWorld();
    const result = csg.evaluate(body, hole, SUBTRACTION);
    geometry.dispose(); hole.geometry.dispose();
    return result.geometry;
  }

  function build(design: TreeDesign, font: Font, parts: Record<string, THREE.Mesh>): TreeMetrics {
    clear();
    withHole = design.hole !== false;
    const depth = depthValue(design.depth);
    const tracking = design.letterSpacing, GAP = 0.04; // pieces stack on the string without touching
    const lines = treeLines(design);
    const shown = lines.length ? lines : [{ text: '…', color: design.textColor }];
    const floating: FloatingPart[] = [];
    const n = shown.length;
    // Build the pieces first, then stack them from the bottom of the star down.
    const built = shown.map((entry, i) => {
      const target = design.shape === 'tree' ? TREE_WIDTH * (n === 1 ? 0.6 : 0.32 + 0.68 * (i / (n - 1))) : TREE_WIDTH;
      const maxHeight = MAX_LINE * (n === 1 ? 1 : 0.5 + 0.5 * (i / (n - 1)));
      return piece(entry.text, font, depth, tracking, target, maxHeight, design.shape === 'even', materialFor(entry.color), { line: i + 1, text: entry.text });
    });
    const widest = Math.max(...built.map(p => p.width));
    const bottomText = caseText(design.bottomText.trim(), design.uppercase);
    if (bottomText) built.push(piece(bottomText, font, depth, tracking, widest * 0.6, MAX_LINE, false, textMaterial, { line: n + 1, text: bottomText }));
    let y = 0;
    if (design.topper === 'star' && parts.Star) {
      // Flat-backed star with its own string hole; its lowest points rest just above the first piece.
      const s = 1.3, starDepth = Math.max(depth * 1.3, 0.45);
      const geo = parts.Star.geometry.clone(); geo.scale(s, s, starDepth / 0.5);
      for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
      geo.clearGroups();
      const lowest = -0.81 * s;
      const drilled = drillStringHole(geo.index ? geo.toNonIndexed() : geo, starDepth, lowest - 0.1, s + 0.1);
      geometries.push(drilled);
      const star = new THREE.Mesh(drilled, starMaterial);
      star.position.y = -lowest + GAP;
      tree.add(star);
      y = 0;
    }
    let smallest = Infinity;
    for (const p of built) {
      p.mesh.position.y = y;
      tree.add(p.mesh); p.mesh.updateMatrixWorld(true);
      // Each piece must hold together on its own: letters joined by the strip, nothing floating (e.g. the dots of Ё).
      floating.push(...floatingParts(p.outlines(y), new THREE.Box3().setFromObject(p.mesh)));
      smallest = Math.min(smallest, p.textHeight);
      y -= p.height + GAP;
    }
    const standPart = design.stand !== 'none' ? parts[`Stand_${design.stand}`] : undefined;
    if (standPart) {
      const stand = new THREE.Mesh(standPart.geometry, standMaterial);
      stand.scale.set(Math.max(widest * 0.85, 3.2), 1.4, Math.max(depth + 1.2, 1.8));
      stand.updateMatrixWorld(true);
      const top = new THREE.Box3().setFromObject(stand).max.y;
      stand.position.y = y + GAP - top; // the bottom piece rests on the stand
      tree.add(stand);
    }
    tree.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    tree.updateMatrixWorld(true);
    env.place(new THREE.Box3().setFromObject(tree));
    fit(true);
    const size = new THREE.Box3().setFromObject(tree).getSize(new THREE.Vector3());
    let volume = 0;
    tree.traverse(o => { if ((o as THREE.Mesh).isMesh) volume += meshVolume(o as THREE.Mesh); });
    return { width: size.x, height: size.y, depth: size.z, smallestLine: smallest, volume, floating };
  }

  return {
    update: design => update(design),
    setAutoRotate: on => { controls.autoRotate = on; },
    resetView: () => fit(true),
    // STL for slicers: millimetres, Z up, standing on the bed.
    // STL for slicers, in millimetres at the ordered height: every piece lies on its back (front up, Z up),
    // laid out one below another with 6 mm between them. The stand prints standing on its bottom.
    exportStl: (heightMm: number) => {
      tree.updateMatrixWorld(true);
      const mm = heightMm / new THREE.Box3().setFromObject(tree).getSize(new THREE.Vector3()).y;
      const plate = new THREE.Group();
      let cursor = 0;
      for (const child of tree.children) {
        const mesh = child as THREE.Mesh; if (!mesh.isMesh) continue;
        const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
        if (mesh.material === standMaterial) geo.rotateX(Math.PI / 2); // stand: bottom on the bed
        geo.scale(mm, mm, mm); geo.computeBoundingBox();
        const b = geo.boundingBox!;
        geo.translate(-(b.min.x + b.max.x) / 2, cursor - b.max.y, -b.min.z);
        cursor -= b.max.y - b.min.y + 6;
        plate.add(new THREE.Mesh(geo));
      }
      plate.updateMatrixWorld(true);
      const data = new STLExporter().parse(plate, { binary: true }) as unknown as DataView;
      plate.children.forEach(m => (m as THREE.Mesh).geometry.dispose());
      return new Blob([data.buffer as ArrayBuffer], { type: 'model/stl' });
    },
    exportGlb: () => new Promise((resolve, reject) => new GLTFExporter().parse(tree, result => resolve(new Blob([result as ArrayBuffer], { type: 'model/gltf-binary' })), reject, { binary: true })),
    dispose: () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); controls.dispose(); clear();
      [...Array.from(nameMaterials.values()), textMaterial, starMaterial, standMaterial].forEach(m => m.dispose());
      env.dispose(); pmrem.dispose(); renderer.dispose();
    },
  };
}

/** Volume of a closed mesh in world units³ (sum of signed tetrahedra). Overlaps between parts count twice, which errs toward more material. */
function meshVolume(mesh: THREE.Mesh) {
  const g = mesh.geometry, pos = g.attributes.position as THREE.BufferAttribute; if (!pos) return 0;
  mesh.updateMatrixWorld(true);
  const m = mesh.matrixWorld, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const index = g.index, count = index ? index.count : pos.count;
  let sum = 0;
  for (let i = 0; i < count; i += 3) {
    const ia = index ? index.getX(i) : i, ib = index ? index.getX(i + 1) : i + 1, ic = index ? index.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, ia).applyMatrix4(m); b.fromBufferAttribute(pos, ib).applyMatrix4(m); c.fromBufferAttribute(pos, ic).applyMatrix4(m);
    sum += a.dot(b.cross(c));
  }
  return Math.abs(sum / 6);
}

/**
 * Finds printed parts that would hang in the air. Each piece (star, line, year, stand) is drawn flat as seen
 * from the front; its separate blobs (a dot of Ё, a letter that does not touch its neighbour) become nodes.
 * Blobs of different pieces join where their outlines overlap and, for turned lines, where they are still
 * close enough front-to-back to touch (lines cross only near the vertical axis). Anything not joined to the
 * largest group is reported.
 */
function floatingParts(outlines: Outline[], box: THREE.Box3): FloatingPart[] {
  // Each piece is checked on its own, so the grid can be fine enough to catch small dots (Ё, Й).
  const pad = 0.2, res = Math.min(CHECK_RES, Math.max(0.008, (box.max.y - box.min.y) / 140));
  const minX = box.min.x - pad, maxY = box.max.y + pad;
  const w = Math.ceil((box.max.x - box.min.x + pad * 2) / res), h = Math.ceil((box.max.y - box.min.y + pad * 2) / res);
  if (w * h > 4_000_000 || !outlines.length) return [];
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const labels: Int32Array[] = []; let next = 0;
  const parent: number[] = [];
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const unite = (x: number, y: number) => { x = find(x); y = find(y); if (x !== y) parent[y] = x; };
  const owner: { outline: number; sumX: number; count: number }[] = [];
  outlines.forEach((outline, o) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    ctx.setTransform(1 / res, 0, 0, -1 / res, -minX / res, maxY / res); ctx.fillStyle = '#000';
    outline.draw(ctx);
    const data = ctx.getImageData(0, 0, w, h).data;
    const label = new Int32Array(w * h).fill(-1);
    const stack: number[] = [];
    for (let p = 0; p < w * h; p++) {
      if (data[p * 4 + 3] < 128 || label[p] >= 0) continue;
      const id = next++; parent.push(id); owner.push({ outline: o, sumX: 0, count: 0 });
      label[p] = id; stack.push(p);
      while (stack.length) {
        const q = stack.pop()!; const qx = q % w, qy = (q - qx) / w;
        owner[id].sumX += qx; owner[id].count++;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const r = ny * w + nx; if (label[r] >= 0 || data[r * 4 + 3] < 128) continue;
          label[r] = id; stack.push(r);
        }
      }
    }
    labels.push(label);
  });
  // Join overlapping blobs of different pieces when they also meet front-to-back.
  for (let a = 0; a < outlines.length; a++) for (let b = a + 1; b < outlines.length; b++) {
    const A = labels[a], B = labels[b], oa = outlines[a], ob = outlines[b];
    const spread = Math.abs(Math.tan(oa.turn) - Math.tan(ob.turn)), reach = (oa.depth + ob.depth) / 2 * 0.9;
    for (let p = 0; p < w * h; p++) {
      if (A[p] < 0 || B[p] < 0) continue;
      const x = minX + (p % w + 0.5) * res;
      if (Math.abs(x) * spread < reach) unite(A[p], B[p]);
    }
  }
  // Ignore specks smaller than a few cells: anti-aliasing, not real parts.
  const real = owner.map((o, id) => ({ ...o, id })).filter(o => o.count >= 4);
  if (!real.length) return [];
  const sizes = new Map<number, number>();
  for (const o of real) sizes.set(find(o.id), (sizes.get(find(o.id)) || 0) + o.count);
  const main = Array.from(sizes.entries()).sort((x, y) => y[1] - x[1])[0][0];
  const byLine = new Map<number, FloatingPart>();
  for (const o of real) {
    if (find(o.id) === main) continue;
    const outline = outlines[o.outline]; const { line, text, chars } = outline.label;
    const x = minX + (o.sumX / o.count + 0.5) * res;
    const ch = chars?.find(c => x >= Math.min(c.from, c.to) - res && x <= Math.max(c.from, c.to) + res)?.ch || '';
    const entry = byLine.get(line) || { line, text, letters: '' };
    if (ch && !entry.letters.includes(ch)) entry.letters += ch;
    byLine.set(line, entry);
  }
  return Array.from(byLine.values());
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Cosy New Year set: dark warm backdrop, blurred fairy lights behind the tree, falling snow, a table and warm lights. */
function newYearEnvironment(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => { disposables.push(x); return x; };

  // Backdrop gradient (screen-space).
  const bg = document.createElement('canvas'); bg.width = 16; bg.height = 256;
  const g = bg.getContext('2d')!, grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0c1a2b'); grad.addColorStop(0.55, '#1b2a2a'); grad.addColorStop(1, '#3a2416');
  g.fillStyle = grad; g.fillRect(0, 0, 16, 256);
  const bgTexture = keep(new THREE.CanvasTexture(bg)); bgTexture.colorSpace = THREE.SRGBColorSpace;
  scene.background = bgTexture;

  // Lights: warm key with soft shadows, cool rim from behind, low fill.
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a1a10, 0.45));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.1); key.position.set(8, 14, 14);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x9cc4ff, 1.3); rim.position.set(-10, 8, -12); scene.add(rim);
  const glow = new THREE.PointLight(0xffb347, 18, 30, 2); scene.add(glow);

  // Bokeh fairy lights fixed behind the view, so they stay behind the tree as it turns.
  const glowMap = keep(glowTexture());
  const bokeh = new THREE.Group(); camera.add(bokeh);
  const colors = [0xffd27a, 0xffb347, 0xff6b5a, 0xfff3d6, 0x9be38a, 0xffe08a];
  const lights: { sprite: THREE.Sprite; phase: number; base: number }[] = [];
  for (let i = 0; i < 46; i++) {
    const m = keep(new THREE.SpriteMaterial({ map: glowMap, color: colors[i % colors.length], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
    const sprite = new THREE.Sprite(m);
    const z = -60 - Math.random() * 40, spread = -z * 0.62;
    sprite.position.set((Math.random() * 2 - 1) * spread * 1.2, (Math.random() * 2 - 1) * spread * 0.7, z);
    const size = 2 + Math.random() * 6; sprite.scale.set(size, size, 1); sprite.renderOrder = -1;
    bokeh.add(sprite); lights.push({ sprite, phase: Math.random() * Math.PI * 2, base: 0.35 + Math.random() * 0.45 });
  }

  // Snow drifting around the tree.
  const count = 420, positions = new Float32Array(count * 3), speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() * 2 - 1) * 18; positions[i * 3 + 1] = Math.random() * 30 - 22; positions[i * 3 + 2] = (Math.random() * 2 - 1) * 14;
    speeds[i] = 0.6 + Math.random() * 1.2;
  }
  const snowGeometry = keep(new THREE.BufferGeometry()); snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const snow = new THREE.Points(snowGeometry, keep(new THREE.PointsMaterial({ map: glowMap, color: 0xffffff, size: 0.28, transparent: true, opacity: 0.85, depthWrite: false })));
  scene.add(snow);

  // Wooden table that fades into the backdrop.
  const fade = document.createElement('canvas'); fade.width = fade.height = 128;
  const f = fade.getContext('2d')!, fr = f.createRadialGradient(64, 64, 10, 64, 64, 64);
  fr.addColorStop(0, '#fff'); fr.addColorStop(0.6, '#bbb'); fr.addColorStop(1, '#000'); f.fillStyle = fr; f.fillRect(0, 0, 128, 128);
  const fadeMap = keep(new THREE.CanvasTexture(fade));
  const floor = new THREE.Mesh(keep(new THREE.CircleGeometry(26, 64)), keep(new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.5, metalness: 0.05, transparent: true, alphaMap: fadeMap })));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  let top = 8, bottom = -22;
  return {
    place(box: THREE.Box3) {
      const center = box.getCenter(new THREE.Vector3());
      floor.position.set(center.x, box.min.y - 0.01, center.z);
      key.target.position.copy(center); key.position.set(center.x + 8, center.y + 14, center.z + 14);
      glow.position.set(center.x + 4, box.max.y + 2, center.z + 8);
      top = box.max.y + 8; bottom = box.min.y;
    },
    tick(t: number) {
      for (const l of lights) (l.sprite.material as THREE.SpriteMaterial).opacity = l.base + Math.sin(t * 1.3 + l.phase) * 0.18;
      const a = snowGeometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) {
        let y = a.getY(i) - speeds[i] * 0.016;
        if (y < bottom) y = top;
        a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * 0.004);
      }
      a.needsUpdate = true;
    },
    dispose() { disposables.forEach(d => d.dispose()); },
  };
}
