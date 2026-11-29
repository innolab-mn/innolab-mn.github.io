import { getSupabase } from './supabase';

export type CourseOffering = { id: string; title: string; description: string; location: string; max_people: number; published: boolean; content_slug?: string | null; created_at?: string };
/** A class ("анги"): fixed weekdays (1 = Monday … 7 = Sunday), a daily time and a number of weeks. */
export type CourseGroup = { id: string; course_id: string; name: string; weekdays: number[]; start_time: string; end_time: string; start_date: string; weeks: number; price: number; capacity: number; sort: number; remaining?: number };
export type CourseRegistration = { id: string; course_id: string; group_id: string; last_name: string; first_name: string; phone: string; email: string; people: number; total: number; status: string; created_at: string };

export const courseIdPattern = /^[a-z0-9][a-z0-9-]{1,39}$/;
// Index by ISO weekday (1 = Monday … 7 = Sunday).
export const weekdayNames = { mn: ['', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба', 'Ням'], en: ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] };
export const weekdayShort = { mn: ['', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'], en: ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };
const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const toUtc = (date: string) => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fromUtc = (d: Date) => d.toISOString().slice(0, 10);
export const isoWeekday = (date: string) => { const w = toUtc(date).getUTCDay(); return w === 0 ? 7 : w; };
/** "12-р сарын 5" / "Dec 5" (year added when it differs from `yearOf`). */
export function shortDate(date: string, en = false, withYear = false) {
  const [y, m, d] = date.split('-').map(Number);
  return en ? `${monthsEn[m - 1]} ${d}${withYear ? `, ${y}` : ''}` : `${withYear ? `${y} оны ` : ''}${m}-р сарын ${d}`;
}
export function fullDateLabel(date: string, en = false) { return `${shortDate(date, en, true)}, ${weekdayNames[en ? 'en' : 'mn'][isoWeekday(date)]}${en ? '' : ' гараг'}`; }
export const hhmm = (time: string) => time.slice(0, 5);
export const minutesBetween = (a: string, b: string) => { const [h1, m1] = a.split(':').map(Number); const [h2, m2] = b.split(':').map(Number); return h2 * 60 + m2 - (h1 * 60 + m1); };
export function durationLabel(minutes: number, en = false) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  const pretty = en ? [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ') : [h && `${h} цаг`, m && `${m} мин`].filter(Boolean).join(' ');
  return en ? `${minutes} min${h ? ` (${pretty})` : ''}` : `${minutes} минут${h ? ` (${pretty})` : ''}`;
}
export const weekdayList = (days: number[], en = false) => [...days].sort((a, b) => a - b).map(d => weekdayNames[en ? 'en' : 'mn'][d]).join(', ');

/** Every lesson date of a class, grouped by week. */
export function groupSessions(group: Pick<CourseGroup, 'weekdays' | 'start_date' | 'weeks'>) {
  const start = toUtc(group.start_date); const weeks: string[][] = [];
  for (let i = 0; i < group.weeks * 7; i++) {
    const day = new Date(start.getTime() + i * 86400000); const date = fromUtc(day);
    if (!group.weekdays.includes(isoWeekday(date))) continue;
    (weeks[Math.floor(i / 7)] ||= []).push(date);
  }
  const dates = weeks.flat();
  return { weeks: weeks.filter(Boolean), dates, first: dates[0], last: dates[dates.length - 1] };
}
export function groupFacts(group: CourseGroup) {
  const s = groupSessions(group); const each = minutesBetween(group.start_time, group.end_time);
  return { ...s, count: s.dates.length, each, totalMinutes: each * s.dates.length };
}

/** Today in Ulaanbaatar, as YYYY-MM-DD. */
export function todayUlaanbaatar() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ulaanbaatar', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }

export async function loadPublicCourse(id: string) {
  const db = getSupabase(); if (!db) throw new Error('not_configured');
  const [course, groups, availability] = await Promise.all([
    db.from('course_offerings').select('id,title,description,location,max_people,published,content_slug').eq('id', id).maybeSingle(),
    db.from('course_groups').select('*').eq('course_id', id).order('sort').order('start_date'),
    db.rpc('course_group_availability', { target_course: id }),
  ]);
  if (course.error || groups.error || availability.error) throw new Error('unavailable');
  if (!course.data) return null;
  const remaining = new Map<string, number>((availability.data || []).map((r: any) => [r.group_id, r.remaining]));
  return { course: course.data as CourseOffering, groups: (groups.data || []).map((g: any) => ({ ...g, price: Number(g.price), remaining: remaining.get(g.id) ?? g.capacity })) as CourseGroup[] };
}

/** Submits through the course-register Edge Function, which checks Turnstile first. */
export async function submitRegistration(body: Record<string, unknown>) {
  const db = getSupabase(); if (!db) throw new Error('unavailable');
  const { data, error } = await db.functions.invoke('course-register', { body });
  if (error) {
    const detail = (error as any).context instanceof Response ? await (error as any).context.json().catch(() => null) : null;
    throw new Error(detail?.error || 'unavailable');
  }
  return data as { id: string; total: number };
}

/** Build-time list of published registration courses and the site course each links to. */
export async function publishedCourseLinks(): Promise<{ id: string; content_slug: string | null }[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];
  try {
    const response = await fetch(`${url}/rest/v1/course_offerings?select=id,content_slug&published=eq.true`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) return [];
    return (await response.json()).filter((row: any) => courseIdPattern.test(row.id));
  } catch { return []; /* New courses still open through the client-side fallback on the 404 page. */ }
}
/** Build-time list of published course ids, so each gets a static page. */
export async function publishedCourseIds(): Promise<string[]> {
  const ids = new Set(['demo']);
  for (const row of await publishedCourseLinks()) ids.add(row.id);
  return Array.from(ids);
}

export const registrationStatus = (status: string, en: boolean) => ({
  pending_payment: en ? 'Awaiting payment' : 'Төлбөр хүлээгдэж байна',
  paid: en ? 'Paid' : 'Төлбөр төлсөн',
  cancelled: en ? 'Cancelled' : 'Цуцалсан',
}[status] || status);
