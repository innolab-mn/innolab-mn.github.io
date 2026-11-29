"use client";
import { useEffect, useState, type FormEvent } from 'react';
import { localeHref, type Locale } from '@/lib/i18n';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/shop';
import { courseIdPattern, durationLabel, groupFacts, hhmm, registrationStatus, shortDate, weekdayList, weekdayShort, type CourseGroup, type CourseOffering, type CourseRegistration } from '@/lib/course-registration';
import { Notice } from './feedback';

const emptyCourse: CourseOffering = { id: '', title: '', description: '', location: '', max_people: 5, published: false, content_slug: null };
const emptyGroup = { name: '', weekdays: [] as number[], start_time: '10:00', end_time: '12:00', start_date: '', weeks: 4, price: 0, capacity: 12, sort: 0 };

export default function AdminCourses({ locale, catalog = [] }: { locale: Locale; catalog?: { slug: string; title: string }[] }) {
  const en = locale === 'en'; const t = (mn: string, english: string) => (en ? english : mn);
  const [courses, setCourses] = useState<CourseOffering[]>([]);
  const [active, setActive] = useState('');
  const [draft, setDraft] = useState<CourseOffering>(emptyCourse); const [isNew, setIsNew] = useState(false);
  const [groups, setGroups] = useState<CourseGroup[]>([]);
  const [groupDraft, setGroupDraft] = useState(emptyGroup); const [editing, setEditing] = useState<string | null>(null);
  const [registrations, setRegistrations] = useState<CourseRegistration[]>([]);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [revision, setRevision] = useState(0);
  const [regQuery, setRegQuery] = useState(''); const [regStatus, setRegStatus] = useState('all'); const [regGroup, setRegGroup] = useState('all');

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
      if (!id) { setGroups([]); setRegistrations([]); return; }
      const [g, r] = await Promise.all([
        db.from('course_groups').select('*').eq('course_id', id).order('sort').order('start_date'),
        db.from('course_registrations').select('*').eq('course_id', id).order('created_at', { ascending: false }).limit(300),
      ]);
      if (g.error || r.error) throw g.error || r.error; if (!live) return;
      setGroups((g.data || []).map((x: any) => ({ ...x, price: Number(x.price) }))); setRegistrations(r.data || []);
    })().catch(() => { if (live) setError(t('Хичээлийн мэдээлэл ачаалсангүй. Эрхээ шалгана уу.', 'Could not load courses. Check your permissions.')); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [active, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(action: () => PromiseLike<{ error: any }>, done: string) {
    setBusy(true); setError(''); setMessage('');
    try { const { error } = await action(); if (error) throw error; setMessage(done); setRevision(x => x + 1); return true; }
    catch (err: any) {
      const msg = err?.message || '';
      setError(msg.includes('duplicate key') ? t('Ийм ID аль хэдийн байна.', 'That ID already exists.') : msg.includes('group_full') ? t('Ангийн суудал хүрэлцэхгүй. Ангийн суудлын тоог нэмэх эсвэл бүртгэлийг цуцална уу.', 'Not enough seats in this class. Raise its capacity or cancel the registration.') : msg.includes('foreign key') ? t('Бүртгэлтэй анги/хичээлийг устгах боломжгүй. Оронд нь нийтлэлээс хасна уу.', 'Cannot delete something that has registrations. Unpublish it instead.') : msg.includes('check constraint') ? t('Утгуудаа шалгана уу: дуусах цаг эхлэхээс хойш, дор хаяж нэг гараг сонгосон байх.', 'Check the values: end after start, at least one weekday.') : t('Хадгалагдсангүй. Эрхээ шалгаад дахин оролдоно уу.', 'Not saved. Check permissions and retry.'));
      return false;
    } finally { setBusy(false); }
  }
  async function saveCourse(e: FormEvent) {
    e.preventDefault(); const db = getSupabase()!;
    const row = { title: draft.title.trim(), description: draft.description.trim(), location: draft.location.trim(), max_people: Number(draft.max_people), published: draft.published, content_slug: draft.content_slug || null };
    if (isNew) {
      if (!courseIdPattern.test(draft.id)) { setError(t('ID нь 2–40 тэмдэгт: жижиг латин үсэг, тоо, зураас.', 'ID: 2–40 lowercase letters, digits or dashes.')); return; }
      if (await run(() => db.from('course_offerings').insert({ id: draft.id, ...row }), t('Хичээл нэмлээ. Одоо анги нэмнэ үү.', 'Course added. Now add a class.'))) { setIsNew(false); setActive(draft.id); }
    } else await run(() => db.from('course_offerings').update({ ...row, updated_at: new Date().toISOString() }).eq('id', draft.id), t('Хадгаллаа.', 'Saved.'));
  }
  async function saveGroup(e: FormEvent) {
    e.preventDefault(); const db = getSupabase()!;
    if (!groupDraft.weekdays.length) { setError(t('Дор хаяж нэг гараг сонгоно уу.', 'Choose at least one weekday.')); return; }
    const row = { ...groupDraft, name: groupDraft.name.trim(), weekdays: [...groupDraft.weekdays].sort(), weeks: Number(groupDraft.weeks), price: Number(groupDraft.price), capacity: Number(groupDraft.capacity), sort: Number(groupDraft.sort) };
    const ok = editing
      ? await run(() => db.from('course_groups').update(row).eq('id', editing), t('Анги шинэчиллээ.', 'Class updated.'))
      : await run(() => db.from('course_groups').insert({ course_id: active, ...row }), t('Анги нэмлээ.', 'Class added.'));
    if (ok) { setEditing(null); setGroupDraft(emptyGroup); }
  }
  const count = (groupId: string, status: string) => registrations.filter(r => r.group_id === groupId && r.status === status).reduce((n, r) => n + r.people, 0);
  const groupById = new Map(groups.map(g => [g.id, g]));
  const norm = (v: string) => v.toLowerCase().replace(/[\s()+-]/g, '');
  const terms = regQuery.split(/\s+/).map(norm).filter(Boolean);
  const shownRegistrations = registrations.filter(r => (regStatus === 'all' || r.status === regStatus) && (regGroup === 'all' || r.group_id === regGroup)
    && terms.every(term => [r.last_name, r.first_name, r.phone, r.email].some(v => norm(v || '').includes(term))));
  const field = (key: 'name' | 'start_time' | 'end_time' | 'start_date' | 'weeks' | 'price' | 'capacity', type: string, label: string, extra: Record<string, any> = {}) =>
    <label>{label}<input type={type} required value={groupDraft[key] as any} disabled={busy} onChange={e => setGroupDraft(s => ({ ...s, [key]: e.target.value }))} {...extra} /></label>;
  const preview = groupDraft.start_date && groupDraft.weekdays.length && Number(groupDraft.weeks) > 0 ? groupFacts({ ...(groupDraft as any), id: '', course_id: '', weeks: Number(groupDraft.weeks) }) : null;

  return <div className="admin-courses">
    <div className="actions"><label className="admin-status-filter">{t('Хичээл сонгох', 'Choose course')}<select value={isNew ? '' : active} disabled={busy} onChange={e => { setIsNew(false); setActive(e.target.value); setMessage(''); setEditing(null); setGroupDraft(emptyGroup); setRegGroup('all'); }}>{isNew && <option value="">{t('Шинэ хичээл', 'New course')}</option>}{courses.map(c => <option key={c.id} value={c.id}>{c.title} ({c.id}){c.published ? '' : ' · ' + t('нийтлээгүй', 'draft')}</option>)}</select></label>
      <button className="button button-outline" disabled={busy} onClick={() => { setIsNew(true); setDraft(emptyCourse); setGroups([]); setRegistrations([]); setMessage(''); }}>+ {t('Шинэ хичээл', 'New course')}</button></div>
    {(message || error) && <div className="admin-courses-notices">{message && <Notice tone="success">{message}</Notice>}{error && <Notice tone="error">{error}</Notice>}</div>}
    {loading && !isNew ? <p role="status">{t('Ачаалж байна…', 'Loading…')}</p> : <>
      <form className="order-card admin-course-form" onSubmit={saveCourse}><h2>{isNew ? t('Шинэ хичээл', 'New course') : t('Хичээлийн мэдээлэл', 'Course details')}</h2>
        <label>ID (URL: /course_register/<b>{draft.id || 'id'}</b>)<input required disabled={!isNew || busy} maxLength={40} value={draft.id} placeholder="robot-dec" onChange={e => setDraft(d => ({ ...d, id: e.target.value.toLowerCase() }))} /></label>
        <label>{t('Холбоотой сургалт (сайтын сургалтаас)', 'Linked site course')}<select value={draft.content_slug || ''} disabled={busy} onChange={e => { const slug = e.target.value || null; const linked = catalog.find(c => c.slug === slug); setDraft(d => ({ ...d, content_slug: slug, title: d.title || linked?.title || '' })); }}><option value="">{t('— Сонгоогүй —', '— None —')}</option>{catalog.map(c => <option key={c.slug} value={c.slug}>{c.title}</option>)}</select><small className="shop-note">{t('Бүртгэлийн хуудсанд тухайн сургалтын дэлгэрэнгүй рүү очих холбоос гарна. Сургалтын хуудсанд "Анги сонгож бүртгүүлэх" товч нэмэгдэнэ.', 'The registration page links to that course, and the course page gets a "Choose a class and register" button.')}</small></label>
        <label>{t('Нэр', 'Title')}<input required minLength={2} maxLength={160} value={draft.title} disabled={busy} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} /></label>
        <label>{t('Тайлбар', 'Description')}<textarea maxLength={4000} value={draft.description} disabled={busy} onChange={e => setDraft(d => ({ ...d, description: e.target.value }))} /></label>
        <label>{t('Байршил', 'Location')}<input maxLength={300} value={draft.location} disabled={busy} onChange={e => setDraft(d => ({ ...d, location: e.target.value }))} /></label>
        <label>{t('Нэг бүртгэлийн дээд хүний тоо', 'Max people per registration')}<input type="number" min={1} max={50} required value={draft.max_people} disabled={busy} onChange={e => setDraft(d => ({ ...d, max_people: Number(e.target.value) }))} /></label>
        <label className="shop-checkbox"><input type="checkbox" checked={draft.published} disabled={busy} onChange={e => setDraft(d => ({ ...d, published: e.target.checked }))} />{t('Нийтлэх (бүртгэл нээлттэй)', 'Published (registration open)')}</label>
        <div className="actions"><button className="button" disabled={busy}>{t('Хадгалах', 'Save')}</button>{!isNew && draft.published && <a className="text-link" href={localeHref('/course_register/' + draft.id, locale)} target="_blank" rel="noopener noreferrer">{t('Бүртгэлийн хуудас', 'Registration page')} ↗</a>}</div>
      </form>
      {!isNew && active && <>
        <section className="order-card"><h2>{t('Ангиуд', 'Classes')}</h2>
          {!groups.length && <p>{t('Анги алга. Доороос нэмнэ үү.', 'No classes yet. Add one below.')}</p>}
          {groups.map(g => { const f = groupFacts(g); return <div key={g.id} className="admin-course-day"><h3>{g.name}</h3>
            <p>{weekdayList(g.weekdays, en)} · <b>{hhmm(g.start_time)}–{hhmm(g.end_time)}</b> · {shortDate(f.first, en, true)} → {shortDate(f.last, en, true)} · {g.weeks} {t('долоо хоног', 'weeks')}, {f.count} {t('хичээл', 'lessons')} ({durationLabel(f.totalMinutes, en)})</p>
            <p>{money(g.price, locale)}/{t('хүн', 'person')} · {t('төлсөн', 'paid')} <b>{count(g.id, 'paid')}/{g.capacity}</b> {t('суудал', 'seats')} · {t('төлбөр хүлээгдэж буй', 'awaiting payment')} <b>{count(g.id, 'pending_payment')}</b> {t('хүн', 'people')}</p>
            <div className="actions"><button type="button" className="text-link" disabled={busy} onClick={() => { setEditing(g.id); setGroupDraft({ name: g.name, weekdays: g.weekdays, start_time: hhmm(g.start_time), end_time: hhmm(g.end_time), start_date: g.start_date, weeks: g.weeks, price: g.price, capacity: g.capacity, sort: g.sort }); requestAnimationFrame(() => { const form = document.getElementById('admin-group-form'); form?.scrollIntoView({ behavior: 'smooth', block: 'start' }); form?.querySelector('input')?.focus({ preventScroll: true }); }); }}>{t('Засах', 'Edit')}</button>
              <button type="button" className="text-link" disabled={busy} onClick={() => { if (window.confirm(t(`"${g.name}" ангийг устгах уу?`, `Delete "${g.name}"?`))) void run(() => getSupabase()!.from('course_groups').delete().eq('id', g.id), t('Анги устгалаа.', 'Class deleted.')); }}>{t('Устгах', 'Delete')}</button></div>
          </div>; })}
          <form className="admin-group-form" id="admin-group-form" onSubmit={saveGroup}><h3>{editing ? t('Анги засах', 'Edit class') : t('Шинэ анги нэмэх', 'Add a class')}</h3>
            {field('name', 'text', t('Ангийн нэр', 'Class name'), { minLength: 2, maxLength: 120, placeholder: t('Амралтын өдрийн анги', 'Weekend class') })}
            <fieldset className="admin-weekdays"><legend>{t('Хичээллэх гарагууд', 'Weekdays')}</legend>{[1, 2, 3, 4, 5, 6, 7].map(d => <label key={d} className={groupDraft.weekdays.includes(d) ? 'is-on' : ''}><input type="checkbox" checked={groupDraft.weekdays.includes(d)} disabled={busy} onChange={e => setGroupDraft(s => ({ ...s, weekdays: e.target.checked ? [...s.weekdays, d] : s.weekdays.filter(x => x !== d) }))} />{weekdayShort[en ? 'en' : 'mn'][d]}</label>)}</fieldset>
            <div className="admin-group-grid">{field('start_time', 'time', t('Эхлэх цаг', 'Start'))}{field('end_time', 'time', t('Дуусах цаг', 'End'))}{field('start_date', 'date', t('Эхлэх өдөр', 'First day'))}{field('weeks', 'number', t('Долоо хоног', 'Weeks'), { min: 1, max: 52 })}{field('price', 'number', t('Үнэ / хүн (₮)', 'Price / person'), { min: 0, step: 1000 })}{field('capacity', 'number', t('Суудал', 'Seats'), { min: 1, max: 1000 })}</div>
            {preview && <p className="shop-note">{t(`Урьдчилан харах: ${preview.count} хичээл, ${shortDate(preview.first, false, true)} → ${shortDate(preview.last, false, true)}`, `Preview: ${preview.count} lessons, ${shortDate(preview.first, true, true)} → ${shortDate(preview.last, true, true)}`)}</p>}
            <div className="actions"><button className="button" disabled={busy}>{editing ? t('Хадгалах', 'Save') : `+ ${t('Анги нэмэх', 'Add class')}`}</button>{editing && <button type="button" className="button button-outline" onClick={() => { setEditing(null); setGroupDraft(emptyGroup); }}>{t('Болих', 'Cancel')}</button>}</div>
          </form>
        </section>
        <section><h2>{t('Бүртгэлүүд', 'Registrations')} ({registrations.length})</h2>
          <p className="admin-reg-counts">{(['pending_payment', 'paid', 'cancelled'] as const).map(st => <span key={st}>{registrationStatus(st, en)}: <b>{registrations.filter(r => r.status === st).length}</b></span>)}</p>
          <div className="admin-reg-tools">
            <label>{t('Хайх (нэр, утас, имэйл)', 'Search (name, phone, email)')}<input type="search" value={regQuery} placeholder={t('Гүйлгээний утгаас хуулж болно', 'Paste from the transfer reference')} onChange={e => setRegQuery(e.target.value)} /></label>
            <label>{t('Төлөв', 'Status')}<select value={regStatus} onChange={e => setRegStatus(e.target.value)}><option value="all">{t('Бүгд', 'All')}</option>{(['pending_payment', 'paid', 'cancelled'] as const).map(st => <option key={st} value={st}>{registrationStatus(st, en)}</option>)}</select></label>
            <label>{t('Анги', 'Class')}<select value={regGroup} onChange={e => setRegGroup(e.target.value)}><option value="all">{t('Бүх анги', 'All classes')}</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
          </div>
          {!registrations.length && <div className="empty-state">{t('Бүртгэл алга.', 'No registrations yet.')}</div>}
          {registrations.length > 0 && !shownRegistrations.length && <div className="empty-state">{t('Шүүлтэд тохирох бүртгэл алга.', 'No registrations match the filters.')}</div>}
          {shownRegistrations.map(r => { const g = groupById.get(r.group_id); return <article className="order-card admin-order" key={r.id}><header><div><p className="eyebrow">{new Date(r.created_at).toLocaleString(en ? 'en-US' : 'mn-MN')}</p><h3>{r.last_name} {r.first_name} · {r.people} {t('хүн', 'people')}</h3></div><span className={`order-status status-${r.status}`}>{registrationStatus(r.status, en)}</span></header>
            <dl className="facts"><div><dt>{t('Анги', 'Class')}</dt><dd>{g ? `${g.name} · ${weekdayList(g.weekdays, en)} ${hhmm(g.start_time)}–${hhmm(g.end_time)}` : '—'}</dd></div><div><dt>{t('Утас', 'Phone')}</dt><dd><a href={'tel:' + r.phone}>{r.phone}</a></dd></div><div><dt>{t('Имэйл', 'Email')}</dt><dd className="shop-break"><a href={'mailto:' + r.email}>{r.email}</a></dd></div></dl>
            <strong>{money(Number(r.total), locale)}</strong>
            <div className="actions">{(r.status === 'pending_payment' ? ['paid', 'cancelled'] : r.status === 'paid' ? ['cancelled'] : []).map(next => <button key={next} className={`button ${next === 'cancelled' ? 'button-outline' : ''}`} disabled={busy} onClick={() => { if (window.confirm(next === 'paid' ? t(`Дансны хуулгатай тулгасан уу? ${money(Number(r.total), locale)} төлбөрийг баталгаажуулах уу?`, `Matched with the bank statement? Confirm ${money(Number(r.total), locale)}?`) : t('Бүртгэлийг цуцлах уу?', 'Cancel this registration?'))) void run(() => getSupabase()!.rpc('admin_course_registration_status', { registration_id: r.id, new_status: next }), next === 'paid' ? t('Төлбөр баталгаажлаа. Суудал хадгалагдлаа.', 'Payment confirmed. Seats are held.') : t('Бүртгэл цуцлагдлаа.', 'Registration cancelled.')); }}>{next === 'paid' ? t('Төлбөр баталгаажуулах', 'Confirm payment') : t('Цуцлах', 'Cancel')}</button>)}</div>
          </article>; })}
        </section>
      </>}
    </>}
  </div>;
}
