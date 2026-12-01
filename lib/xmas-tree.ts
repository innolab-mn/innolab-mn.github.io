import { getSupabase } from './supabase';

// Options for the family-name Christmas tree (/creative/family_name_xmas_tree).
// Prices are checked again by public.place_xmas_tree_order
// (supabase/migrations/202612010003_xmas_tree_height_pricing.sql); keep both in sync.

// Bold fonts with full Mongolian Cyrillic (Ө Ү) and strokes thick enough to 3D print.
// tracking: default letter spacing in em. Negative enough that neighbouring letters overlap (the font's median
// side bearings + 0.04), so each name prints as one piece; the page's floating-parts check verifies real contact.
export const treeFonts = [
  { id: 'rubik', label: 'Rubik', tracking: -0.13 },
  { id: 'oswald', label: 'Oswald', tracking: -0.13 },
  { id: 'ptsans', label: 'PT Sans', tracking: -0.12 },
  { id: 'philosopher', label: 'Philosopher', tracking: -0.08 },
  { id: 'montserrat', label: 'Montserrat', tracking: -0.13 },
  { id: 'nunito', label: 'Nunito', tracking: -0.13 },
  { id: 'exo2', label: 'Exo 2', tracking: -0.12 },
  { id: 'firasans', label: 'Fira Sans', tracking: -0.09 },
  { id: 'ubuntu', label: 'Ubuntu', tracking: -0.14 },
  { id: 'robotoslab', label: 'Roboto Slab', tracking: -0.08 },
  { id: 'podkova', label: 'Podkova', tracking: -0.12 },
  { id: 'yeseva', label: 'Yeseva One', tracking: -0.12 },
  { id: 'kurale', label: 'Kurale', tracking: -0.1 },
] as const;
export type TreeFont = typeof treeFonts[number]['id'];

// Printed in PLA only. The price depends on the tree's height (plus the turn fee); id is the height in cm.
export const treeSizes = [
  { id: '10', cm: 10, price: 25000 },
  { id: '15', cm: 15, price: 35000 },
  { id: '20', cm: 20, price: 45000 },
  { id: '25', cm: 25, price: 55000 },
  { id: '30', cm: 30, price: 65000 },
  { id: '40', cm: 40, price: 85000 },
] as const;
export type TreeSize = typeof treeSizes[number]['id'];
/** Height of a size id, including the S/M/L sizes of the first orders. */
export const sizeCm = (id: string) => treeSizes.find(s => s.id === id)?.cm ?? ({ S: 20, M: 30, L: 45 } as Record<string, number>)[id] ?? 30;
export const treeMaterial = { id: 'pla', mn: 'PLA', en: 'PLA' } as const;
/** Extra charge when any name is turned: it prints with supports and takes longer. */
export const turnFee = 8000;

export const treeStands = [
  { id: 'none', mn: 'Байхгүй', en: 'None' },
  { id: 'plate', mn: 'Хавтан', en: 'Plate' },
  { id: 'step', mn: 'Шаттай', en: 'Stepped' },
  { id: 'round', mn: 'Дугуй', en: 'Round' },
  { id: 'gift', mn: 'Бэлэг', en: 'Gift box' },
  { id: 'log', mn: 'Гуалин', en: 'Log' },
] as const;
export type TreeStand = typeof treeStands[number]['id'];

// Letter thickness toward the viewer, as a share of the letter height.
export const depthRange = { min: 0.2, max: 1.2, step: 0.01 };
// How far a single name may be turned around the vertical axis, in degrees.
export const turnRange = { min: -20, max: 20, step: 5 };
export const letterSpacingRange = { min: -0.3, max: 0.05, step: 0.01 };
// Lines must overlap a little so nothing floats; the check below still verifies every part touches.
export const lineSpacingRange = { min: -0.3, max: 0, step: 0.01 };
/** Older orders stored depth as a preset name. */
export function depthValue(depth: unknown) {
  if (typeof depth === 'number' && Number.isFinite(depth)) return Math.min(depthRange.max, Math.max(depthRange.min, depth));
  return depth === 'slim' ? 0.2 : depth === 'standard' ? 0.32 : 0.5;
}

// Delivery is charged only inside Ulaanbaatar (fixed fee). Countryside orders are put on a bus or car to the
// customer's aimag; the carrier's fare is paid by the receiver, not to InnoLab.
export const deliveryOptions = [
  { id: 'ub', mn: 'Хот дотор', en: 'In the city', fee: 15000 },
  { id: 'rural', mn: 'Орон нутаг', en: 'Countryside', fee: 0 },
  { id: 'pickup', mn: 'Очиж авах', en: 'Pick up', fee: 0 },
] as const;
export type DeliveryMethod = typeof deliveryOptions[number]['id'];
export const deliveryDays = 3;

export const aimags = ['Архангай', 'Баян-Өлгий', 'Баянхонгор', 'Булган', 'Говь-Алтай', 'Говьсүмбэр', 'Дархан-Уул', 'Дорноговь', 'Дорнод', 'Дундговь', 'Завхан', 'Орхон', 'Өвөрхангай', 'Өмнөговь', 'Сүхбаатар', 'Сэлэнгэ', 'Төв', 'Увс', 'Ховд', 'Хөвсгөл', 'Хэнтий'];
export const ubDistricts = ['Багануур', 'Багахангай', 'Баянгол', 'Баянзүрх', 'Налайх', 'Сонгинохайрхан', 'Сүхбаатар', 'Хан-Уул', 'Чингэлтэй'];

// Colours the workshop prints in. Names, bottom text and star use textPalette; the stand uses standPalette.
// Keep in sync with supabase/functions/xmas-tree-order/index.ts.
export const textPalette = [
  { mn: 'Ногоон', en: 'Green', hex: '#1f7a3a' },
  { mn: 'Шар', en: 'Yellow', hex: '#f4c20d' },
  { mn: 'Улаан', en: 'Red', hex: '#c62828' },
];
export const standPalette = [
  { mn: 'Бор', en: 'Brown', hex: '#6b4226' },
  { mn: 'Мөнгөлөг', en: 'Silver', hex: '#c0c6cc' },
  { mn: 'Ногоон', en: 'Green', hex: '#1f7a3a' },
  { mn: 'Улаан', en: 'Red', hex: '#c62828' },
  { mn: 'Шар', en: 'Yellow', hex: '#f4c20d' },
];

export type TreeDesign = {
  names: string[]; turns: number[]; // turns[i]: degrees name i is turned around the vertical axis
  shape: 'tree' | 'even'; font: TreeFont; depth: number;
  topper: 'star' | 'none'; bottomText: string; uppercase: boolean;
  letterSpacing: number; lineSpacing: number; // em; negative overlaps so the print is one piece
  nameColor: string; nameColors: 'single' | 'alternate'; altColor: string;
  starColor: string; textColor: string; standColor: string; stand: TreeStand;
};
export type TreeLine = { text: string; turn: number };

export const maxNames = 12, maxNameLength = 20, maxBottomText = 24;

export function cleanName(value: string) { return value.replace(/\s+/g, ' ').trim(); }
export function caseText(value: string, uppercase: boolean) { return uppercase ? value.toLocaleUpperCase('mn') : value; }
/** The lines shown on the tree, in order from the star down, with each line's turn. */
export function treeLines(design: Pick<TreeDesign, 'names' | 'turns' | 'uppercase'>): TreeLine[] {
  return design.names
    .map((name, i) => ({ text: caseText(cleanName(name), design.uppercase), turn: clampTurn(design.turns?.[i]) }))
    .filter(line => line.text);
}
export function clampTurn(value: unknown) {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.max(turnRange.min, Math.min(turnRange.max, Math.round(n)));
}
export const hasTurns = (design: Pick<TreeDesign, 'names' | 'turns' | 'uppercase'>) => treeLines(design).some(l => l.turn !== 0);

export function unitPrice(size: TreeSize, turned: boolean) {
  return (treeSizes.find(s => s.id === size)?.price || 0) + (turned ? turnFee : 0);
}
export function orderTotal(unit: number, quantity: number, delivery: DeliveryMethod) {
  return unit * quantity + (deliveryOptions.find(d => d.id === delivery)?.fee || 0);
}

/** Ulaanbaatar calendar date `days` from today, as YYYY-MM-DD. */
export function ubDatePlus(days: number) {
  const now = new Date(Date.now() + 8 * 3600_000 + days * 86400_000);
  return now.toISOString().slice(0, 10);
}
export function dateLabel(iso: string, en: boolean) {
  const [y, m, d] = iso.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const mnDays = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'];
  const enDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return en ? `${enDays[weekday]}, ${new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`
    : `${m}/${d} ${mnDays[weekday]}`;
}

export async function submitTreeOrder(body: Record<string, unknown>) {
  const db = getSupabase(); if (!db) throw new Error('unavailable');
  const { data, error } = await db.functions.invoke('xmas-tree-order', { body });
  if (error) {
    const detail = (error as any).context instanceof Response ? await (error as any).context.json().catch(() => null) : null;
    throw new Error(detail?.error || 'unavailable');
  }
  return data as { id: string; total: number; delivery_date: string };
}
