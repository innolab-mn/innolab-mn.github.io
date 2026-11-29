"use client";
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { localeHref, type Locale } from '@/lib/i18n';
import { getPaymentDetails } from '@/lib/payment-settings';
import { turnstileSiteKey } from '@/lib/turnstile';
import { money, type Bank } from '@/lib/shop';
import { courseIdPattern, durationLabel, fullDateLabel, groupFacts, hhmm, isoWeekday, loadPublicCourse, shortDate, submitRegistration, todayUlaanbaatar, weekdayList, weekdayShort, type CourseGroup, type CourseOffering } from '@/lib/course-registration';
import { useMember } from './use-member';
import { CopyValue, Notice } from './feedback';
import Turnstile from './turnstile';
import type { CatalogCourse } from '@/lib/course-catalog';

type Receipt = { id: string; total: number; people: number; group: CourseGroup; reference: string };

export default function CourseRegister({ locale, courseId, catalog = [] }: { locale: Locale; courseId?: string; catalog?: CatalogCourse[] }) {
  const en = locale === 'en';
  const t = (mn: string, english: string) => (en ? english : mn);
  const { member, ready, error: memberError } = useMember();
  const [id, setId] = useState(courseId || '');
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [course, setCourse] = useState<CourseOffering | null>(null);
  const [groups, setGroups] = useState<CourseGroup[]>([]);
  const [bank, setBank] = useState<Bank | null>(null);
  const [people, setPeople] = useState(1);
  const [groupId, setGroupId] = useState('');
  const [lastName, setLastName] = useState(''); const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState(''); const [email, setEmail] = useState('');
  const [captcha, setCaptcha] = useState(''); const [captchaReset, setCaptchaReset] = useState(0);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [revision, setRevision] = useState(0);
  const request = useRef<string | null>(null); const dirty = useRef(false);
  const summaryRef = useRef<HTMLElement | null>(null); const [summaryInView, setSummaryInView] = useState(false);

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
      setCourse(result.course); setGroups(result.groups); setState('ready');
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [id, revision]);
  useEffect(() => { getPaymentDetails().then(setBank).catch(() => setBank(null)); }, []);
  useEffect(() => {
    if (member && !dirty.current) { setLastName(member.lastName); setFirstName(member.firstName); setPhone(member.phone); setEmail(member.email); }
  }, [member]);
  useEffect(() => { if (receipt) { window.scrollTo(0, 0); document.getElementById('course-register-success')?.focus(); } }, [receipt]);
  useEffect(() => {
    const node = summaryRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setSummaryInView(entry.isIntersecting), { rootMargin: '0px 0px -80px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [state, receipt]);

  const linked = course?.content_slug ? catalog.find(c => c.slug === course.content_slug) || null : null;
  const today = todayUlaanbaatar();
  const open = groups.filter(g => g.start_date >= today);
  const chosen = open.find(g => g.id === groupId) || null;
  const facts = chosen ? groupFacts(chosen) : null;
  const maxPeople = course?.max_people || 1;
  const total = (chosen?.price || 0) * people;

  function change() { dirty.current = true; request.current = null; setError(''); }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !course) return;
    if (!chosen) { setError(t('Ангиа сонгоно уу.', 'Choose a class.')); document.getElementById('course-step-class')?.focus(); return; }
    if ((chosen.remaining ?? chosen.capacity) <= 0) { setError(t('Энэ анги төлбөр төлсөн хүмүүсээр бүрдсэн байна. Өөр анги сонгоно уу.', 'This class is filled by paid students. Please choose another.')); return; }
    if (!captcha) { setError(t('"Би робот биш" шалгалтыг дуусгана уу.', 'Please complete the human check.')); document.getElementById('auth-captcha')?.focus(); return; }
    setBusy(true); setError('');
    try {
      request.current ||= crypto.randomUUID();
      const data = await submitRegistration({
        requestId: request.current, courseId: course.id, groupId: chosen.id, people,
        lastName: lastName.trim(), firstName: firstName.trim(), phone: phone.trim(), email: email.trim(),
        expectedTotal: total, captchaToken: captcha,
      });
      if (!data?.id) throw new Error('unavailable');
      setReceipt({ id: data.id, total: Number(data.total), people, group: chosen, reference: `${phone.trim()} ${lastName.trim()} ${firstName.trim()}` });
    } catch (err: any) {
      const msg = err?.message || '';
      if (['group_full', 'price_changed', 'group_started'].includes(msg)) { request.current = null; setRevision(x => x + 1); }
      setError(msg === 'group_full' ? t('Энэ анги төлбөр төлсөн хүмүүсээр бүрдсэн байна. Өөр анги сонгоно уу.', 'This class is filled by paid students. Please choose another.')
        : msg === 'price_changed' ? t('Үнэ өөрчлөгдсөн байна. Мэдээллийг шинэчиллээ, дүнгээ шалгана уу.', 'The price changed. Please review the total.')
        : msg === 'group_started' ? t('Энэ анги хичээллэж эхэлсэн тул бүртгэл хаагдсан.', 'This class has already started.')
        : msg === 'invalid_people' ? t(`Нэг бүртгэлээр ${maxPeople} хүртэл хүн бүртгүүлнэ.`, `Up to ${maxPeople} people per registration.`)
        : msg === 'invalid_registration' ? t('Овог, нэр, утас, имэйлээ зөв бөглөнө үү.', 'Check your name, phone and email.')
        : msg === 'rate_limited' ? t('Хэт олон бүртгэл илгээлээ. Түр хүлээгээд дахин оролдоно уу.', 'Too many registrations. Please wait and try again.')
        : msg === 'course_unavailable' || msg === 'group_unavailable' ? t('Энэ хичээлийн бүртгэл хаагдсан байна.', 'Registration is closed.')
        : msg.startsWith('captcha') ? t('"Би робот биш" шалгалт амжилтгүй боллоо. Дахин шалгаад илгээнэ үү.', 'The human check failed. Please try again.')
        : t('Бүртгэл баталгаажсангүй. Мэдээллээ өөрчлөхгүйгээр дахин илгээнэ үү.', 'Registration was not confirmed. Retry without changing the form.'));
      setCaptcha(''); setCaptchaReset(x => x + 1);
    } finally { setBusy(false); }
  }

  const heading = <p className="eyebrow">INNOLAB / {t('ХИЧЭЭЛД БҮРТГҮҮЛЭХ', 'COURSE REGISTRATION')}</p>;
  if (state === 'loading') return <section className="container shop-page" role="status">{heading}<h1>{t('Хичээлийн бүртгэл', 'Course registration')}</h1><p>{t('Хуваарь ачаалж байна…', 'Loading schedule…')}</p></section>;
  if (state === 'missing') return <section className="container shop-page">{heading}<h1>{t('Хичээл олдсонгүй', 'Course not found')}</h1><p>{t('Энэ хичээлийн бүртгэл нээгдээгүй эсвэл хаагдсан байна.', 'Registration for this course is not open or has closed.')}</p><a className="button" href={localeHref('/courses', locale)}>{t('Хичээлүүд үзэх', 'View courses')} →</a></section>;
  if (state === 'error' || !course) return <section className="container shop-page">{heading}<h1>{t('Хуваарь ачаалсангүй', 'Could not load the schedule')}</h1><Notice tone="error">{t('Интернэт холболтоо шалгаад дахин оролдоно уу.', 'Check your connection and try again.')}</Notice><button className="button" onClick={() => setRevision(x => x + 1)}>{t('Дахин оролдох', 'Retry')}</button></section>;

  const bankDetails = bank && <dl className="facts"><div><dt>{t('Банк', 'Bank')}</dt><dd>{bank.bank_name}</dd></div><div><dt>{t('Данс / IBAN', 'Account / IBAN')}</dt><dd><CopyValue value={bank.account_number} label={t('Данс / IBAN', 'Account / IBAN')} locale={locale} /></dd></div><div><dt>{t('Данс эзэмшигч', 'Account holder')}</dt><dd>{bank.account_name}</dd></div></dl>;
  const scheduleSummary = (g: CourseGroup) => { const f = groupFacts(g); return <dl className="cr-schedule">
    <div><dt>{t('Анги', 'Class')}</dt><dd><strong>{g.name}</strong></dd></div>
    <div><dt>{t('Өдрүүд', 'Days')}</dt><dd>{weekdayList(g.weekdays, en)}</dd></div>
    <div><dt>{t('Цаг', 'Time')}</dt><dd><span className="cr-time">{hhmm(g.start_time)} – {hhmm(g.end_time)}</span> · {durationLabel(f.each, en)}</dd></div>
    <div><dt>{t('Эхлэх', 'Starts')}</dt><dd>{fullDateLabel(f.first, en)}</dd></div>
    <div><dt>{t('Дуусах', 'Ends')}</dt><dd>{fullDateLabel(f.last, en)}</dd></div>
    <div><dt>{t('Нийт', 'In total')}</dt><dd>{t(`${g.weeks} долоо хоног · ${f.count} хичээл · ${durationLabel(f.totalMinutes)}`, `${g.weeks} weeks · ${f.count} lessons · ${durationLabel(f.totalMinutes, true)}`)}</dd></div>
  </dl>; };
  const sessionWeeks = (g: CourseGroup) => <ol className="cr-weeks">{groupFacts(g).weeks.map((week, i) => <li key={i}><span className="cr-week-label">{t(`${i + 1}-р долоо хоног`, `Week ${i + 1}`)}</span><span className="cr-week-days">{week.map(d => <span key={d} className="cr-session">{shortDate(d, en)} <small>{weekdayShort[en ? 'en' : 'mn'][isoWeekday(d)]}</small></span>)}</span></li>)}</ol>;

  if (receipt) return <section className="container shop-page"><div className="shop-success">{heading}
    <h1 id="course-register-success" tabIndex={-1}>{t('Бүртгэл амжилттай. Төлбөрөө шилжүүлнэ үү.', 'You are registered. Please pay by bank transfer.')}</h1>
    <p><strong>{course.title}</strong> · {receipt.group.name} · {receipt.people} {t('хүн', receipt.people > 1 ? 'people' : 'person')}</p>
    <div className="cr-pay">
      <p className="eyebrow">{t('Төлөх дүн', 'Amount to pay')}</p>
      <h2>{money(receipt.total, locale)}</h2>
      {bank ? bankDetails : <Notice>{t('Төлбөрийн мэдээллийг 86001161 дугаараас холбогдон хүргэнэ.', 'We will contact you from 86001161 with the payment details.')}</Notice>}
      <CopyValue value={receipt.reference} label={t('Гүйлгээний утга: утасны дугаар, нэр', 'Transfer reference: phone number and name')} locale={locale} />
      <p className="shop-note">{t('Гүйлгээний утгад утасны дугаар, нэрээ бичихэд хангалттай. Төлбөр баталгаажмагц суудал танд хадгалагдаж, ажилтан тантай холбогдоно.', 'Just write your phone number and name as the transfer reference. Your seat is held once the payment is confirmed, and staff will contact you.')}</p>
    </div>
    <h3>{t('Таны анги', 'Your class')}</h3>
    {scheduleSummary(receipt.group)}
    <details className="cr-all-dates"><summary>{t('Бүх хичээлийн өдрүүд', 'All lesson dates')}</summary>{sessionWeeks(receipt.group)}</details>
    <a className="button" href={localeHref(member ? '/members' : '/courses', locale)}>{t('Үргэлжлүүлэх', 'Continue')} →</a></div></section>;

  return <section className="container shop-page course-register">
    <header className="shop-page-heading">{heading}<h1>{course.title}</h1>{course.description && <p>{course.description}</p>}{course.location && <p className="cr-location">📍 {course.location}</p>}{linked && <p className="cr-course-link"><a className="text-link" href={localeHref('/courses/' + linked.slug, locale)}>{t('Сургалтын мэдээлэл үзэх', 'See course details')} →</a></p>}</header>
    <form className="cr-grid" onSubmit={submit}>
      <div className="cr-steps">
        <fieldset className="cr-step" id="course-step-class" tabIndex={-1}><legend><span className="cr-num">1</span>{t('Ангиа сонгох', 'Choose a class')}</legend>
          <p className="shop-note">{t('Анги бүр тогтсон гараг, цагтай. Үнэ нь нэг хүний бүтэн ангийн төлбөр. Суудал төлбөр баталгаажсан дарааллаар хуваарилагдана.', 'Each class meets on fixed days and times. Prices are per person for the whole class. Seats go to registrations in the order their payment is confirmed.')}</p>
          {!open.length && <div className="empty-state">{t('Одоогоор бүртгэл авч буй анги алга.', 'No classes are open right now.')}</div>}
          <div className="cr-groups">{open.map(g => {
            const f = groupFacts(g); const left = g.remaining ?? g.capacity; const full = left <= 0; const on = g.id === groupId;
            return <div key={g.id} className={`cr-group ${on ? 'is-on' : ''} ${full && !on ? 'is-full' : ''}`}>
              <label className="cr-group-main">
                <input type="radio" name="course-group" checked={on} disabled={busy || (full && !on)} onChange={() => { change(); setGroupId(g.id); }} />
                <span className="cr-group-head"><strong>{g.name}</strong><span className={`cr-seats ${left <= 3 ? 'is-low' : ''}`}>{left <= 0 ? t('Анги бүрдсэн', 'Class filled') : t(`Сул суудал: ${left}`, `${left} seats left`)}</span></span>
                <span className="cr-weekstrip" aria-label={weekdayList(g.weekdays, en)}>{[1, 2, 3, 4, 5, 6, 7].map(d => <span key={d} className={g.weekdays.includes(d) ? 'is-day' : ''} aria-hidden="true">{weekdayShort[en ? 'en' : 'mn'][d]}</span>)}</span>
                <span className="cr-group-days">{weekdayList(g.weekdays, en)}</span>
                <span className="cr-time cr-group-time">{hhmm(g.start_time)} – {hhmm(g.end_time)} <small>{durationLabel(f.each, en)}</small></span>
                <span className="cr-group-period">{shortDate(f.first, en, true)} → {shortDate(f.last, en, true)}</span>
                <span className="cr-group-meta">{t(`${g.weeks} долоо хоног · ${f.count} хичээл · нийт ${durationLabel(f.totalMinutes)}`, `${g.weeks} weeks · ${f.count} lessons · ${durationLabel(f.totalMinutes, true)} total`)}</span>
                <span className="cr-price"><strong>{money(g.price, locale)}</strong> <small>/ {t('хүн', 'person')}</small></span>
              </label>
              <details className="cr-all-dates"><summary>{t(`Бүх ${f.count} хичээлийн өдрийг харах`, `See all ${f.count} lesson dates`)}</summary>{sessionWeeks(g)}</details>
            </div>;
          })}</div>
        </fieldset>

        <fieldset className="cr-step"><legend><span className="cr-num">2</span>{t('Хүний тоо', 'Number of people')}</legend>
          <div className="cr-stepper"><button type="button" className="button button-outline" aria-label={t('Хасах', 'Decrease')} disabled={busy || people <= 1} onClick={() => { change(); setPeople(p => Math.max(1, p - 1)); }}>−</button>
            <input type="number" inputMode="numeric" min={1} max={maxPeople} value={people} aria-label={t('Хүний тоо', 'Number of people')} disabled={busy} onChange={e => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= maxPeople) { change(); setPeople(n); } }} />
            <button type="button" className="button button-outline" aria-label={t('Нэмэх', 'Increase')} disabled={busy || people >= maxPeople} onClick={() => { change(); setPeople(p => Math.min(maxPeople, p + 1)); }}>+</button>
            <span className="shop-note">{t(`Нэг бүртгэлээр ${maxPeople} хүртэл хүн`, `Up to ${maxPeople} people`)}</span></div>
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

      <aside className="cr-summary" id="course-summary" ref={summaryRef}><h2><span className="cr-num">4</span>{t('Төлбөр, баталгаажуулалт', 'Payment & confirmation')}</h2>
        {chosen ? scheduleSummary(chosen) : <p className="shop-note">{t('Анги сонгоход хуваарь энд харагдана.', 'Your class schedule appears here.')}</p>}
        <dl className="cr-totals" aria-live="polite">
          <div><dt>{t('Нэг хүний төлбөр', 'Per person')}</dt><dd>{money(chosen?.price || 0, locale)}</dd></div>
          <div><dt>{t('Хүний тоо', 'People')}</dt><dd>× {people}</dd></div>
          {facts && facts.totalMinutes > 0 && <div><dt>{t('Нэг цагийн үнэ (хүнд)', 'Per hour (per person)')}</dt><dd>{money(Math.round((chosen!.price / facts.totalMinutes) * 60), locale)}</dd></div>}
          <div className="cr-grand"><dt>{t('Нийт төлөх', 'Total')}</dt><dd>{money(total, locale)}</dd></div>
        </dl>
        <div className="bank-option"><p><strong>{t('Дансаар төлөх', 'Bank transfer')}</strong></p>{bank ? bankDetails : <p className="shop-note">{t('Төлбөрийн мэдээллийг 86001161 дугаараас холбогдон хүргэнэ.', 'We will contact you from 86001161 with the payment details.')}</p>}<p className="shop-note">{t('Гүйлгээний утгад утасны дугаар, нэрээ бичихэд хангалттай.', 'Just write your phone number and name as the transfer reference.')}</p></div>
        {turnstileSiteKey ? <Turnstile locale={locale} action="course_register" reset={captchaReset} onToken={setCaptcha} /> : <Notice tone="error">{t('Хамгаалалтын шалгалт тохируулагдаагүй тул одоогоор бүртгэл авах боломжгүй.', 'The human check is not configured, so registration is unavailable.')}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        <button className="button cr-submit" disabled={busy || !ready || !turnstileSiteKey}>{busy ? t('Бүртгэж байна…', 'Registering…') : chosen ? `${t('Бүртгүүлэх', 'Register')} · ${money(total, locale)} →` : t('Бүртгүүлэх', 'Register')}</button>
      </aside>
    </form>
    {chosen && <div className="cr-mobilebar" hidden={summaryInView || busy}>
      <div><small>{chosen.name} · {people} {t('хүн', people > 1 ? 'people' : 'person')}</small><strong>{money(total, locale)}</strong></div>
      <a className="button" href="#course-summary">{t('Бүртгүүлэх', 'Register')} ↓</a>
    </div>}
  </section>;
}
