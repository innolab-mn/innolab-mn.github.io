"use client";
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { localeHref, type Locale } from '@/lib/i18n';
import { getSupabase } from '@/lib/supabase';
import { getPaymentDetails } from '@/lib/payment-settings';
import { money, type Bank } from '@/lib/shop';
import { courseIdPattern, dayLabel, durationLabel, fullDateLabel, groupByDate, loadPublicCourse, timeRange, todayUlaanbaatar, weekdayLabel, type CourseOffering, type CourseSlot } from '@/lib/course-registration';
import { useMember } from './use-member';
import { CopyValue, Notice } from './feedback';

type Receipt = { id: string; total: number; people: number; slots: CourseSlot[] };

export default function CourseRegister({ locale, courseId }: { locale: Locale; courseId?: string }) {
  const en = locale === 'en';
  const t = (mn: string, english: string) => (en ? english : mn);
  const { member, ready, error: memberError } = useMember();
  const [id, setId] = useState(courseId || '');
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [course, setCourse] = useState<CourseOffering | null>(null);
  const [slots, setSlots] = useState<CourseSlot[]>([]);
  const [bank, setBank] = useState<Bank | null>(null);
  const [people, setPeople] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [lastName, setLastName] = useState(''); const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState(''); const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [revision, setRevision] = useState(0);
  const request = useRef<string | null>(null); const dirty = useRef(false);

  // The 404 fallback opens courses created after the last build; read the id from the URL.
  useEffect(() => {
    if (courseId) return;
    const match = window.location.pathname.match(/course_register\/([^/?#]+)/);
    const value = match ? decodeURIComponent(match[1]).replace(/\.html$/, '') : '';
    if (courseIdPattern.test(value)) setId(value); else setState('missing');
  }, [courseId]);
  useEffect(() => {
    if (!id) return; let active = true; setState('loading');
    loadPublicCourse(id).then(result => {
      if (!active) return;
      if (!result) { setState('missing'); return; }
      setCourse(result.course); setSlots(result.slots); setState('ready');
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [id, revision]);
  useEffect(() => { getPaymentDetails().then(setBank).catch(() => setBank(null)); }, []);
  useEffect(() => {
    if (member && !dirty.current) { setLastName(member.lastName); setFirstName(member.firstName); setPhone(member.phone); setEmail(member.email); }
  }, [member]);
  useEffect(() => { if (receipt) document.getElementById('course-register-success')?.focus(); }, [receipt]);

  const today = todayUlaanbaatar();
  const days = useMemo(() => groupByDate(slots.filter(s => s.slot_date >= today)), [slots, today]);
  const chosen = useMemo(() => slots.filter(s => selected.includes(s.id)).sort((a, b) => (a.slot_date + a.start_time).localeCompare(b.slot_date + b.start_time)), [slots, selected]);
  const chosenDays = groupByDate(chosen);
  const perPerson = chosen.reduce((sum, s) => sum + s.price, 0);
  const totalMinutes = chosen.reduce((sum, s) => sum + s.minutes, 0);
  const total = perPerson * people;
  const maxPeople = course?.max_people || 1;
  const tooFew = chosen.some(s => (s.remaining ?? s.capacity) < people);

  function change() { dirty.current = true; request.current = null; setError(''); }
  function toggle(slot: CourseSlot) { change(); setSelected(list => list.includes(slot.id) ? list.filter(x => x !== slot.id) : [...list, slot.id]); }
  function setDay(date: string, on: boolean) {
    change();
    const ids = days.find(d => d.date === date)?.slots.filter(s => (s.remaining ?? s.capacity) >= people).map(s => s.id) || [];
    setSelected(list => on ? Array.from(new Set(list.concat(ids))) : list.filter(x => !ids.includes(x)));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !course) return;
    if (!chosen.length) { setError(t('Дор хаяж нэг өдөр, цаг сонгоно уу.', 'Choose at least one day and time.')); document.getElementById('course-step-schedule')?.focus(); return; }
    if (tooFew) { setError(t('Сонгосон цагт хангалттай сул суудал алга. Хүний тоо эсвэл цагаа өөрчилнө үү.', 'Not enough seats in a chosen time. Change the number of people or the time.')); return; }
    setBusy(true); setError('');
    try {
      const db = getSupabase(); if (!db) throw new Error('unavailable');
      request.current ||= crypto.randomUUID();
      const { data, error } = await db.rpc('register_for_course', {
        request_id: request.current, target_course: course.id, people,
        last_name: lastName.trim(), first_name: firstName.trim(), phone: phone.trim(), email: email.trim(),
        slot_ids: chosen.map(s => s.id), expected_total: total,
      });
      if (error) throw error;
      if (!data?.id) throw new Error('unavailable');
      setReceipt({ id: data.id, total: Number(data.total), people, slots: chosen });
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('slot_full') || msg.includes('price_changed') || msg.includes('slot_past')) { request.current = null; setRevision(x => x + 1); }
      setError(msg.includes('slot_full') ? t('Сонгосон цагийн суудал дүүрсэн байна. Хуваарийг шинэчиллээ, өөр цаг сонгоно уу.', 'A chosen time just filled up. The schedule was refreshed; please choose another time.')
        : msg.includes('price_changed') ? t('Үнэ өөрчлөгдсөн байна. Хуваарийг шинэчиллээ, дүнгээ дахин шалгана уу.', 'The price changed. The schedule was refreshed; please review the total.')
        : msg.includes('slot_past') ? t('Сонгосон өдөр өнгөрсөн байна.', 'A chosen day has already passed.')
        : msg.includes('invalid_people') ? t(`Нэг бүртгэлээр ${maxPeople} хүртэл хүн бүртгүүлнэ.`, `Up to ${maxPeople} people per registration.`)
        : msg.includes('invalid_registration') ? t('Овог, нэр, утас, имэйлээ зөв бөглөнө үү.', 'Check your name, phone and email.')
        : msg.includes('rate_limited') ? t('Хэт олон бүртгэл илгээлээ. Түр хүлээгээд дахин оролдоно уу.', 'Too many registrations. Please wait and try again.')
        : msg.includes('course_unavailable') ? t('Энэ хичээлийн бүртгэл хаагдсан байна.', 'Registration for this course is closed.')
        : t('Бүртгэл баталгаажсангүй. Мэдээллээ өөрчлөхгүйгээр дахин илгээнэ үү.', 'Registration was not confirmed. Retry without changing the form.'));
    } finally { setBusy(false); }
  }

  const heading = <p className="eyebrow">INNOLAB / {t('ХИЧЭЭЛД БҮРТГҮҮЛЭХ', 'COURSE REGISTRATION')}</p>;
  if (state === 'loading') return <section className="container shop-page" role="status">{heading}<h1>{t('Хичээлийн бүртгэл', 'Course registration')}</h1><p>{t('Хуваарь ачаалж байна…', 'Loading schedule…')}</p></section>;
  if (state === 'missing') return <section className="container shop-page">{heading}<h1>{t('Хичээл олдсонгүй', 'Course not found')}</h1><p>{t('Энэ хичээлийн бүртгэл нээгдээгүй эсвэл хаагдсан байна.', 'Registration for this course is not open or has closed.')}</p><a className="button" href={localeHref('/courses', locale)}>{t('Хичээлүүд үзэх', 'View courses')} →</a></section>;
  if (state === 'error' || !course) return <section className="container shop-page">{heading}<h1>{t('Хуваарь ачаалсангүй', 'Could not load the schedule')}</h1><Notice tone="error">{t('Интернэт холболтоо шалгаад дахин оролдоно уу.', 'Check your connection and try again.')}</Notice><button className="button" onClick={() => setRevision(x => x + 1)}>{t('Дахин оролдох', 'Retry')}</button></section>;

  const bankDetails = bank && <dl className="facts"><div><dt>{t('Банк', 'Bank')}</dt><dd>{bank.bank_name}</dd></div><div><dt>{t('Данс / IBAN', 'Account / IBAN')}</dt><dd><CopyValue value={bank.account_number} label={t('Данс / IBAN', 'Account / IBAN')} locale={locale} /></dd></div><div><dt>{t('Данс эзэмшигч', 'Account holder')}</dt><dd>{bank.account_name}</dd></div></dl>;
  const scheduleList = (list: CourseSlot[]) => <ol className="cr-picked">{groupByDate(list).map(day => <li key={day.date}><strong>{fullDateLabel(day.date, en)}</strong><ul>{day.slots.map(s => <li key={s.id}><span className="cr-time">{timeRange(s)}</span><span>{durationLabel(s.minutes, en)}</span></li>)}</ul></li>)}</ol>;

  if (receipt) return <section className="container shop-page"><div className="shop-success">{heading}
    <h1 id="course-register-success" tabIndex={-1}>{t('Бүртгэл амжилттай. Төлбөрөө шилжүүлнэ үү.', 'You are registered. Please pay by bank transfer.')}</h1>
    <p><strong>{course.title}</strong> · {receipt.people} {t('хүн', receipt.people > 1 ? 'people' : 'person')}</p>
    {scheduleList(receipt.slots)}
    <CopyValue value={receipt.id} label={t('Гүйлгээний утга / Бүртгэлийн дугаар', 'Payment reference / registration number')} locale={locale} />
    <h2>{money(receipt.total, locale)}</h2>
    {bank ? bankDetails : <Notice>{t('Төлбөрийн мэдээллийг манай ажилтан утсаар хүргүүлнэ.', 'Our staff will send payment details by phone.')}</Notice>}
    <p>{t('Гүйлгээний утгад дээрх бүртгэлийн дугаарыг бүтнээр бичнэ үү. Төлбөр орсны дараа ажилтан баталгаажуулж, тантай холбогдоно.', 'Write the full registration number above as the transfer reference. Staff will confirm once the payment arrives.')}</p>
    <a className="button" href={localeHref(member ? '/members' : '/courses', locale)}>{t('Үргэлжлүүлэх', 'Continue')} →</a></div></section>;

  return <section className="container shop-page course-register">
    <header className="shop-page-heading">{heading}<h1>{course.title}</h1>{course.description && <p>{course.description}</p>}{course.location && <p className="cr-location">📍 {course.location}</p>}</header>
    <form className="cr-grid" onSubmit={submit} noValidate={false}>
      <div className="cr-steps">
        <fieldset className="cr-step"><legend><span className="cr-num">1</span>{t('Хүний тоо', 'Number of people')}</legend>
          <div className="cr-stepper"><button type="button" className="button button-outline" aria-label={t('Хасах', 'Decrease')} disabled={busy || people <= 1} onClick={() => { change(); setPeople(p => Math.max(1, p - 1)); }}>−</button>
            <input id="cr-people" type="number" inputMode="numeric" min={1} max={maxPeople} value={people} aria-label={t('Хүний тоо', 'Number of people')} disabled={busy} onChange={e => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= maxPeople) { change(); setPeople(n); } }} />
            <button type="button" className="button button-outline" aria-label={t('Нэмэх', 'Increase')} disabled={busy || people >= maxPeople} onClick={() => { change(); setPeople(p => Math.min(maxPeople, p + 1)); }}>+</button>
            <span className="shop-note">{t(`Нэг бүртгэлээр ${maxPeople} хүртэл хүн`, `Up to ${maxPeople} people`)}</span></div>
        </fieldset>

        <fieldset className="cr-step" id="course-step-schedule" tabIndex={-1}><legend><span className="cr-num">2</span>{t('Орох өдөр, цагаа сонгох', 'Choose days and times')}</legend>
          <p className="shop-note">{t('Нэг өдөр хэд хэдэн цаг сонгож болно. Үнэ нь нэг хүний нэг цагт ногдоно.', 'You can pick several times on a day. Prices are per person per time slot.')}</p>
          {!days.length && <div className="empty-state">{t('Одоогоор бүртгэл авах хуваарь алга.', 'No upcoming times are open.')}</div>}
          <div className="cr-days">{days.map(day => {
            const open = day.slots.filter(s => (s.remaining ?? s.capacity) >= people);
            const all = open.length > 0 && open.every(s => selected.includes(s.id));
            const count = day.slots.filter(s => selected.includes(s.id)).length;
            return <section className={`cr-day ${count ? 'is-picked' : ''}`} key={day.date} aria-label={fullDateLabel(day.date, en)}>
              <header className="cr-day-head"><div className="cr-date" aria-hidden="true"><span className="cr-date-month">{dayLabel(day.date, en).replace(/\s*\d+$/, '')}</span><span className="cr-date-day">{Number(day.date.slice(8))}</span></div>
                <div><h3>{fullDateLabel(day.date, en)}</h3><p>{weekdayLabel(day.date, en)} · {day.slots.length} {t('цагийн сонголт', day.slots.length > 1 ? 'time options' : 'time option')}</p></div>
                {open.length > 1 && <button type="button" className="text-link" disabled={busy} onClick={() => setDay(day.date, !all)}>{all ? t('Цуцлах', 'Clear') : t('Бүх цагийг сонгох', 'Select all')}</button>}</header>
              <div className="cr-slots">{day.slots.map(slot => {
                const left = slot.remaining ?? slot.capacity; const full = left < people; const on = selected.includes(slot.id);
                return <label key={slot.id} className={`cr-slot ${on ? 'is-on' : ''} ${full && !on ? 'is-full' : ''}`}>
                  <input type="checkbox" checked={on} disabled={busy || (full && !on)} onChange={() => toggle(slot)} />
                  <span className="cr-time">{timeRange(slot)}</span>
                  <span className="cr-minutes">{durationLabel(slot.minutes, en)}</span>
                  <span className="cr-price">{money(slot.price, locale)} <small>/ {t('хүн', 'person')}</small></span>
                  <span className={`cr-seats ${left <= 3 ? 'is-low' : ''}`}>{left <= 0 ? t('Дүүрсэн', 'Full') : full ? t(`${left} суудал үлдсэн — хүрэлцэхгүй`, `Only ${left} seats left`) : t(`Сул суудал: ${left}`, `${left} seats left`)}</span>
                </label>;
              })}</div>
            </section>;
          })}</div>
        </fieldset>

        <fieldset className="cr-step cr-contact"><legend><span className="cr-num">3</span>{t('Холбоо барих мэдээлэл', 'Contact details')}</legend>
          <p className="shop-note">{member ? t('Таны профайлын мэдээллийг бөглөлөө. Шалгаад үргэлжлүүлнэ үү.', 'Filled from your profile. Please review.') : <>{t('Бүртгэлгүйгээр бүртгүүлж болно.', 'No account needed.')} <a className="text-link" href={localeHref('/login', locale)}>{t('Нэвтрэх', 'Sign in')}</a></>}</p>
          {memberError && <Notice tone="error">{t('Профайл ачаалсангүй. Мэдээллээ гараар бөглөнө үү.', 'Profile could not load. Fill in your details manually.')}</Notice>}
          <div className="cr-two"><div><label htmlFor="cr-last">{t('Овог', 'Last name')} *</label><input id="cr-last" autoComplete="family-name" required maxLength={60} value={lastName} disabled={busy} onChange={e => { change(); setLastName(e.target.value); }} /></div>
            <div><label htmlFor="cr-first">{t('Нэр', 'First name')} *</label><input id="cr-first" autoComplete="given-name" required maxLength={60} value={firstName} disabled={busy} onChange={e => { change(); setFirstName(e.target.value); }} /></div></div>
          <div className="cr-two"><div><label htmlFor="cr-phone">{t('Утасны дугаар', 'Phone number')} *</label><input id="cr-phone" type="tel" inputMode="tel" autoComplete="tel" required pattern="\+?[0-9 ()\-]{6,30}" maxLength={30} placeholder="9911 2233" value={phone} disabled={busy} onChange={e => { change(); setPhone(e.target.value); }} /></div>
            <div><label htmlFor="cr-email">{t('Имэйл хаяг', 'Email address')} *</label><input id="cr-email" type="email" autoComplete="email" required maxLength={254} placeholder="name@example.com" value={email} disabled={busy} onChange={e => { change(); setEmail(e.target.value); }} /></div></div>
        </fieldset>
      </div>

      <aside className="cr-summary" aria-live="polite"><h2><span className="cr-num">4</span>{t('Төлбөр, баталгаажуулалт', 'Payment & confirmation')}</h2>
        {chosen.length ? scheduleList(chosen) : <p className="shop-note">{t('Өдөр, цаг сонгоход энд харагдана.', 'Your chosen days and times appear here.')}</p>}
        <dl className="cr-totals">
          <div><dt>{t('Сонгосон өдөр', 'Days')}</dt><dd>{chosenDays.length}</dd></div>
          <div><dt>{t('Нийт хугацаа', 'Total time')}</dt><dd>{totalMinutes ? durationLabel(totalMinutes, en) : '—'}</dd></div>
          <div><dt>{t('Нэг хүний төлбөр', 'Per person')}</dt><dd>{money(perPerson, locale)}</dd></div>
          <div><dt>{t('Хүний тоо', 'People')}</dt><dd>× {people}</dd></div>
          <div className="cr-grand"><dt>{t('Нийт төлөх', 'Total')}</dt><dd>{money(total, locale)}</dd></div>
        </dl>
        <div className="bank-option"><p><strong>{t('Дансаар төлөх', 'Bank transfer')}</strong></p>{bank ? bankDetails : <p className="shop-note">{t('Бүртгүүлсний дараа төлбөрийн мэдээллийг ажилтан хүргүүлнэ.', 'Staff will send payment details after you register.')}</p>}<p className="shop-note">{t('Гүйлгээний утгад бүртгэлийн дугаараа бичнэ. Дугаар бүртгүүлсний дараа гарна.', 'Use your registration number as the reference. It appears after you register.')}</p></div>
        {error && <Notice tone="error">{error}</Notice>}
        <button className="button cr-submit" disabled={busy || !ready}>{busy ? t('Бүртгэж байна…', 'Registering…') : `${t('Бүртгүүлэх', 'Register')} · ${money(total, locale)}`} →</button>
      </aside>
    </form>
  </section>;
}
