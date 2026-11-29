import { getSupabase } from './supabase';

export type CourseOffering = { id: string; title: string; description: string; location: string; max_people: number; published: boolean; created_at?: string };
export type CourseSlot = { id: string; course_id: string; slot_date: string; start_time: string; minutes: number; price: number; capacity: number; remaining?: number };
export type CourseRegistration = { id: string; course_id: string; last_name: string; first_name: string; phone: string; email: string; people: number; total: number; status: string; created_at: string; course_registration_slots?: { slot_id: string; price: number }[] };

export const courseIdPattern = /^[a-z0-9][a-z0-9-]{1,39}$/;
const weekdaysMn = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'];
const weekdaysEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const monthsEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function parts(date: string) { const [y, m, d] = date.split('-').map(Number); return { y, m, d, w: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; }
/** "12-р сарын 5" */
export function dayLabel(date: string, en = false) { const { m, d } = parts(date); return en ? `${monthsEn[m - 1]} ${d}` : `${m}-р сарын ${d}`; }
/** "Бямба гараг" */
export function weekdayLabel(date: string, en = false) { const { w } = parts(date); return en ? weekdaysEn[w] : `${weekdaysMn[w]} гараг`; }
export function fullDateLabel(date: string, en = false) { const { y } = parts(date); return en ? `${weekdayLabel(date, true)}, ${dayLabel(date, true)}, ${y}` : `${y} оны ${dayLabel(date)}, ${weekdayLabel(date)}`; }
export function hhmm(time: string) { return time.slice(0, 5); }
export function endTime(time: string, minutes: number) { const [h, m] = time.split(':').map(Number); const t = h * 60 + m + minutes; return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }
export function timeRange(slot: Pick<CourseSlot, 'start_time' | 'minutes'>) { return `${hhmm(slot.start_time)} – ${endTime(slot.start_time, slot.minutes)}`; }
export function durationLabel(minutes: number, en = false) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  const pretty = en ? [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ') : [h && `${h} цаг`, m && `${m} мин`].filter(Boolean).join(' ');
  return en ? `${minutes} minutes${h ? ` (${pretty})` : ''}` : `${minutes} минут${h ? ` (${pretty})` : ''}`;
}
/** Today in Ulaanbaatar, as YYYY-MM-DD. */
export function todayUlaanbaatar() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ulaanbaatar', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
export function groupByDate(slots: CourseSlot[]) {
  const map = new Map<string, CourseSlot[]>();
  for (const s of [...slots].sort((a, b) => (a.slot_date + a.start_time).localeCompare(b.slot_date + b.start_time))) map.set(s.slot_date, [...(map.get(s.slot_date) || []), s]);
  return Array.from(map.entries()).map(([date, items]) => ({ date, slots: items }));
}

export async function loadPublicCourse(id: string) {
  const db = getSupabase(); if (!db) throw new Error('not_configured');
  const [course, slots, availability] = await Promise.all([
    db.from('course_offerings').select('id,title,description,location,max_people,published').eq('id', id).maybeSingle(),
    db.from('course_slots').select('id,course_id,slot_date,start_time,minutes,price,capacity').eq('course_id', id).order('slot_date').order('start_time'),
    db.rpc('course_slot_availability', { target_course: id }),
  ]);
  if (course.error || slots.error || availability.error) throw new Error('unavailable');
  if (!course.data) return null;
  const remaining = new Map<string, number>((availability.data || []).map((r: any) => [r.slot_id, r.remaining]));
  return { course: course.data as CourseOffering, slots: (slots.data || []).map((s: any) => ({ ...s, price: Number(s.price), remaining: remaining.get(s.id) ?? s.capacity })) as CourseSlot[] };
}

/** Build-time list of published course ids, so each gets a static page. */
export async function publishedCourseIds(): Promise<string[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const ids = new Set(['demo']);
  if (url && key) {
    try {
      const response = await fetch(`${url}/rest/v1/course_offerings?select=id&published=eq.true`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
      if (response.ok) for (const row of await response.json()) if (courseIdPattern.test(row.id)) ids.add(row.id);
    } catch { /* New courses still open through the client-side fallback on the 404 page. */ }
  }
  return Array.from(ids);
}

export const registrationStatus = (status: string, en: boolean) => ({
  pending_payment: en ? 'Awaiting payment' : 'Төлбөр хүлээгдэж байна',
  paid: en ? 'Paid' : 'Төлбөр төлсөн',
  cancelled: en ? 'Cancelled' : 'Цуцалсан',
}[status] || status);
