"use client";
import { useEffect, useState, type FormEvent } from 'react';
import { localeHref, type Locale } from '@/lib/i18n';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/shop';
import { courseIdPattern, durationLabel, fullDateLabel, groupByDate, registrationStatus, timeRange, type CourseOffering, type CourseRegistration, type CourseSlot } from '@/lib/course-registration';
import { CopyValue, Notice } from './feedback';

const emptyCourse: CourseOffering = { id: '', title: '', description: '', location: '', max_people: 5, published: false };
const emptySlot = { slot_date: '', start_time: '10:00', minutes: 60, price: 20000, capacity: 10 };

export default function AdminCourses({ locale }: { locale: Locale }) {
  const en = locale === 'en'; const t = (mn: string, english: string) => (en ? english : mn);
  const [courses, setCourses] = useState<CourseOffering[]>([]);
  const [active, setActive] = useState<string>('');
  const [draft, setDraft] = useState<CourseOffering>(emptyCourse); const [isNew, setIsNew] = useState(false);
  const [slots, setSlots] = useState<CourseSlot[]>([]); const [slotDraft, setSlotDraft] = useState(emptySlot);
  const [registrations, setRegistrations] = useState<CourseRegistration[]>([]);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [revision, setRevision] = useState(0);

  useEffect(() => {
    let live = true; setLoading(true); setError('');
    (async () => {
      const db = getSupabase()!;
      const list = await db.from('course_offerings').select('*').order('created_at', { ascending: false });
      if (list.error) throw list.error; if (!live) return;
      setCourses(list.data || []);
      const id = active || list.data?.[0]?.id || '';
      if (!active && id) { setActive(id); return; }
      const course = list.data?.find(c => c.id === id);
      if (course && !isNew) setDraft(course);
      if (!id) { setSlots([]); setRegistrations([]); return; }
      const [s, r] = await Promise.all([
        db.from('course_slots').select('*').eq('course_id', id).order('slot_date').order('start_time'),
        db.from('course_registrations').select('*, course_registration_slots(slot_id,price)').eq('course_id', id).order('created_at', { ascending: false }).limit(200),
      ]);
      if (s.error || r.error) throw s.error || r.error; if (!live) return;
      setSlots((s.data || []).map((x: any) => ({ ...x, price: Number(x.price) }))); setRegistrations(r.data || []);
    })().catch(() => { if (live) setError(t('Хичээлийн мэдээлэл ачаалсангүй. Migration хийгдсэн эсэх, эрхээ шалгана уу.', 'Could not load courses. Check the migration and your permissions.')); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [active, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(action: () => PromiseLike<{ error: any }>, done: string) {
    setBusy(true); setError(''); setMessage('');
    try { const { error } = await action(); if (error) throw error; setMessage(done); setRevision(x => x + 1); return true; }
    catch (err: any) {
      const msg = err?.message || '';
      setError(msg.includes('duplicate key') ? t('Ийм ID эсвэл өдөр/цаг аль хэдийн байна.', 'That ID or date/time already exists.') : msg.includes('foreign key') ? t('Бүртгэлтэй цаг/хичээлийг устгах боломжгүй. Оронд нь нийтлэлээс хасна уу.', 'Cannot delete something that has registrations. Unpublish it instead.') : msg.includes('check constraint') ? t('Утгуудаа шалгана уу (ID: жижиг латин үсэг, тоо, зураас).', 'Check the values (ID: lowercase letters, digits, dashes).') : t('Хадгалагдсангүй. Эрхээ шалгаад дахин оролдоно уу.', 'Not saved. Check permissions and retry.'));
      return false;
    } finally { setBusy(false); }
  }
  async function saveCourse(e: FormEvent) {
    e.preventDefault(); const db = getSupabase()!;
    const row = { title: draft.title.trim(), description: draft.description.trim(), location: draft.location.trim(), max_people: Number(draft.max_people), published: draft.published };
    if (isNew) {
      if (!courseIdPattern.test(draft.id)) { setError(t('ID нь 2–40 тэмдэгт: жижиг латин үсэг, тоо, зураас.', 'ID: 2–40 lowercase letters, digits or dashes.')); return; }
      if (await run(() => db.from('course_offerings').insert({ id: draft.id, ...row }), t('Хичээл нэмлээ. Одоо хуваарь нэмнэ үү.', 'Course added. Now add times.'))) { setIsNew(false); setActive(draft.id); }
    } else await run(() => db.from('course_offerings').update({ ...row, updated_at: new Date().toISOString() }).eq('id', draft.id), t('Хадгаллаа.', 'Saved.'));
  }
  async function addSlot(e: FormEvent) {
    e.preventDefault(); const db = getSupabase()!;
    if (await run(() => db.from('course_slots').insert({ course_id: active, ...slotDraft, minutes: Number(slotDraft.minutes), price: Number(slotDraft.price), capacity: Number(slotDraft.capacity) }), t('Цаг нэмлээ.', 'Time added.'))) setSlotDraft(s => ({ ...s, start_time: '' }));
  }
  const booked = (slotId: string) => registrations.filter(r => r.status !== 'cancelled' && r.course_registration_slots?.some(x => x.slot_id === slotId)).reduce((n, r) => n + r.people, 0);
  const slotById = new Map(slots.map(s => [s.id, s]));
  const input = (key: keyof typeof emptySlot, type: string, label: string, extra: Record<string, any> = {}) => <label>{label}<input type={type} required value={slotDraft[key] as any} disabled={busy} onChange={e => setSlotDraft(s => ({ ...s, [key]: e.target.value }))} {...extra} /></label>;

  return <div className="admin-courses">
    <div className="actions"><label className="admin-status-filter">{t('Хичээл сонгох', 'Choose course')}<select value={isNew ? '' : active} disabled={busy} onChange={e => { setIsNew(false); setActive(e.target.value); setMessage(''); }}>{isNew && <option value="">{t('Шинэ хичээл', 'New course')}</option>}{courses.map(c => <option key={c.id} value={c.id}>{c.title} ({c.id}){c.published ? '' : ' · ' + t('нийтлээгүй', 'draft')}</option>)}</select></label>
      <button className="button button-outline" disabled={busy} onClick={() => { setIsNew(true); setDraft(emptyCourse); setSlots([]); setRegistrations([]); setMessage(''); }}>+ {t('Шинэ хичээл', 'New course')}</button></div>
    {message && <Notice tone="success">{message}</Notice>}{error && <Notice tone="error">{error}</Notice>}
    {loading && !isNew ? <p role="status">{t('Ачаалж байна…', 'Loading…')}</p> : <>
      <form className="order-card admin-course-form" onSubmit={saveCourse}><h2>{isNew ? t('Шинэ хичээл', 'New course') : t('Хичээлийн мэдээлэл', 'Course details')}</h2>
        <label>ID (URL: /course_register/<b>{draft.id || 'id'}</b>)<input required disabled={!isNew || busy} maxLength={40} value={draft.id} placeholder="robot-dec" onChange={e => setDraft(d => ({ ...d, id: e.target.value.toLowerCase() }))} /></label>
        <label>{t('Нэр', 'Title')}<input required minLength={2} maxLength={160} value={draft.title} disabled={busy} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} /></label>
        <label>{t('Тайлбар', 'Description')}<textarea maxLength={4000} value={draft.description} disabled={busy} onChange={e => setDraft(d => ({ ...d, description: e.target.value }))} /></label>
        <label>{t('Байршил', 'Location')}<input maxLength={300} value={draft.location} disabled={busy} onChange={e => setDraft(d => ({ ...d, location: e.target.value }))} /></label>
        <label>{t('Нэг бүртгэлийн дээд хүний тоо', 'Max people per registration')}<input type="number" min={1} max={50} required value={draft.max_people} disabled={busy} onChange={e => setDraft(d => ({ ...d, max_people: Number(e.target.value) }))} /></label>
        <label className="shop-checkbox"><input type="checkbox" checked={draft.published} disabled={busy} onChange={e => setDraft(d => ({ ...d, published: e.target.checked }))} />{t('Нийтлэх (бүртгэл нээлттэй)', 'Published (registration open)')}</label>
        <div className="actions"><button className="button" disabled={busy}>{t('Хадгалах', 'Save')}</button>{!isNew && draft.published && <a className="text-link" href={localeHref('/course_register/' + draft.id, locale)} target="_blank" rel="noopener noreferrer">{t('Бүртгэлийн хуудас', 'Registration page')} ↗</a>}</div>
        {!isNew && <p className="shop-note">{t('Шинэ хичээл шууд ажиллана. Тусдаа статик хуудас үүсгэхийн тулд дараа нь сайтаа build хийж болно.', 'New courses work right away; a later site build gives them their own static page.')}</p>}
      </form>
      {!isNew && active && <>
        <section className="order-card"><h2>{t('Хуваарь (өдөр, цаг)', 'Schedule')}</h2>
          {!slots.length && <p>{t('Хуваарь алга. Доороос нэмнэ үү.', 'No times yet. Add one below.')}</p>}
          {groupByDate(slots).map(day => <div key={day.date} className="admin-course-day"><h3>{fullDateLabel(day.date, en)}</h3><ul>{day.slots.map(s => <li key={s.id}><span><b>{timeRange(s)}</b> · {durationLabel(s.minutes, en)} · {money(s.price, locale)}/{t('хүн', 'person')} · {t('бүртгэгдсэн', 'booked')} {booked(s.id)}/{s.capacity}</span><button type="button" className="text-link" disabled={busy} onClick={() => void run(() => getSupabase()!.from('course_slots').delete().eq('id', s.id), t('Цаг устгалаа.', 'Time removed.'))}>{t('Устгах', 'Delete')}</button></li>)}</ul></div>)}
          <form className="admin-slot-form" onSubmit={addSlot}>{input('slot_date', 'date', t('Огноо', 'Date'))}{input('start_time', 'time', t('Эхлэх цаг', 'Start'))}{input('minutes', 'number', t('Минут', 'Minutes'), { min: 10, max: 720, step: 5 })}{input('price', 'number', t('Үнэ / хүн (₮)', 'Price / person'), { min: 0, step: 500 })}{input('capacity', 'number', t('Суудал', 'Seats'), { min: 1, max: 1000 })}<button className="button" disabled={busy}>+ {t('Цаг нэмэх', 'Add time')}</button></form>
        </section>
        <section><h2>{t('Бүртгэлүүд', 'Registrations')} ({registrations.length})</h2>
          {!registrations.length && <div className="empty-state">{t('Бүртгэл алга.', 'No registrations yet.')}</div>}
          {registrations.map(r => <article className="order-card admin-order" key={r.id}><header><div><p className="eyebrow">{new Date(r.created_at).toLocaleString(en ? 'en-US' : 'mn-MN')}</p><h3>{r.last_name} {r.first_name} · {r.people} {t('хүн', 'people')}</h3><CopyValue value={r.id} label={t('Бүртгэлийн дугаар', 'Registration number')} locale={locale} /></div><span className={`order-status status-${r.status}`}>{registrationStatus(r.status, en)}</span></header>
            <dl className="facts"><div><dt>{t('Утас', 'Phone')}</dt><dd><a href={'tel:' + r.phone}>{r.phone}</a></dd></div><div><dt>{t('Имэйл', 'Email')}</dt><dd className="shop-break"><a href={'mailto:' + r.email}>{r.email}</a></dd></div></dl>
            <ul>{(r.course_registration_slots || []).map(x => slotById.get(x.slot_id)).filter(Boolean).sort((a, b) => (a!.slot_date + a!.start_time).localeCompare(b!.slot_date + b!.start_time)).map(s => <li key={s!.id}>{fullDateLabel(s!.slot_date, en)} · {timeRange(s!)} ({durationLabel(s!.minutes, en)})</li>)}</ul>
            <strong>{money(Number(r.total), locale)}</strong>
            <div className="actions">{(r.status === 'pending_payment' ? ['paid', 'cancelled'] : r.status === 'paid' ? ['cancelled'] : []).map(next => <button key={next} className={`button ${next === 'cancelled' ? 'button-outline' : ''}`} disabled={busy} onClick={() => { if (window.confirm(next === 'paid' ? t(`Дансны хуулгатай тулгасан уу? ${money(Number(r.total), locale)} төлбөрийг баталгаажуулах уу?`, `Matched with the bank statement? Confirm ${money(Number(r.total), locale)}?`) : t('Бүртгэлийг цуцлах уу? Суудал чөлөөлөгдөнө.', 'Cancel this registration? Seats are released.'))) void run(() => getSupabase()!.rpc('admin_course_registration_status', { registration_id: r.id, new_status: next }), t('Төлөв шинэчиллээ.', 'Status updated.')); }}>{registrationStatus(next, en)}</button>)}</div>
          </article>)}
        </section>
      </>}
    </>}
  </div>;
}
