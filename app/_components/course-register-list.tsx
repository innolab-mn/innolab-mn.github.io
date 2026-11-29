"use client";
import { useEffect, useState } from 'react';
import { localeHref, type Locale } from '@/lib/i18n';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/shop';
import { groupFacts, hhmm, shortDate, todayUlaanbaatar, weekdayList, type CourseGroup, type CourseOffering } from '@/lib/course-registration';
import type { CatalogCourse } from '@/lib/course-catalog';
import { Notice } from './feedback';

type Item = { course: CourseOffering; groups: CourseGroup[] };

// Lists every published course with at least one class that has not started yet.
// Reads Supabase in the browser, so newly published courses appear without a rebuild.
export default function CourseRegisterList({ locale, catalog = [] }: { locale: Locale; catalog?: CatalogCourse[] }) {
  const en = locale === 'en'; const t = (mn: string, english: string) => (en ? english : mn);
  const [items, setItems] = useState<Item[] | null>(null); const [error, setError] = useState(false); const [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true; setError(false);
    (async () => {
      const db = getSupabase(); if (!db) throw new Error('not_configured');
      const today = todayUlaanbaatar();
      const [courses, groups] = await Promise.all([
        db.from('course_offerings').select('id,title,description,location,max_people,published,content_slug').eq('published', true),
        db.from('course_groups').select('*').gte('start_date', today).order('start_date').order('sort'),
      ]);
      if (courses.error || groups.error) throw new Error('unavailable');
      const list = (courses.data || []).map((course: any) => ({ course, groups: (groups.data || []).filter((g: any) => g.course_id === course.id).map((g: any) => ({ ...g, price: Number(g.price) })) }))
        .filter(item => item.groups.length > 0)
        .sort((a, b) => a.groups[0].start_date.localeCompare(b.groups[0].start_date));
      if (live) setItems(list);
    })().catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [revision]);

  return <section className="container shop-page">
    <header className="shop-page-heading"><p className="eyebrow">INNOLAB / {t('БҮРТГЭЛ', 'REGISTRATION')}</p><h1>{t('Бүртгэл нээлттэй хичээлүүд', 'Open for registration')}</h1><p>{t('Хичээлээ сонгоод, өөрт тохирох ангиа (гараг, цаг) сонгож бүртгүүлээрэй. Нэвтрэхгүйгээр бүртгүүлж болно.', 'Pick a course, then the class (days and time) that suits you. No account needed.')}</p></header>
    {error ? <Notice tone="error"><p>{t('Хичээлүүдийг ачаалж чадсангүй.', 'Could not load courses.')}</p><button className="text-link" onClick={() => setRevision(x => x + 1)}>{t('Дахин оролдох', 'Retry')}</button></Notice>
      : !items ? <p role="status" className="shop-note">{t('Бүртгэл нээлттэй хичээлүүдийг ачаалж байна…', 'Loading open courses…')}</p>
      : !items.length ? <div className="empty-state"><h2>{t('Одоогоор бүртгэл нээлттэй хичээл алга.', 'No courses are open right now.')}</h2><a className="button" href={localeHref('/courses', locale)}>{t('Бүх сургалт үзэх', 'View all courses')} →</a></div>
      : <div className="cr-list">{items.map(({ course, groups }) => {
        const linked = course.content_slug ? catalog.find(c => c.slug === course.content_slug) : undefined;
        const prices = groups.map(g => g.price);
        return <a key={course.id} className="cr-card" href={localeHref('/course_register/' + course.id, locale)}>
          {linked?.image ? <img src={`${linked.image}?w=640&fm=webp`} alt="" width="640" height="360" loading="lazy" /> : <span />}
          <div className="cr-card-body">
            {linked && <p className="eyebrow">{linked.category}</p>}
            <h2>{course.title}</h2>
            {course.description && <p className="cr-card-desc">{course.description}</p>}
            <ul className="cr-card-classes">{groups.map(g => { const f = groupFacts(g); return <li key={g.id}>
              <strong>{g.name}</strong>
              <span>{weekdayList(g.weekdays, en)} · <span className="cr-time">{hhmm(g.start_time)}–{hhmm(g.end_time)}</span></span>
              <span className="shop-note">{shortDate(f.first, en, true)} → {shortDate(f.last, en, true)} · {t(`${f.count} хичээл`, `${f.count} lessons`)}</span>
            </li>; })}</ul>
            <p className="cr-card-price"><strong>{Math.min(...prices) === Math.max(...prices) ? money(prices[0], locale) : `${money(Math.min(...prices), locale)} – ${money(Math.max(...prices), locale)}`}</strong> / {t('хүн', 'person')}{course.location ? ` · ${course.location}` : ''}</p>
            <span className="cr-card-cta">{t('Анги сонгож бүртгүүлэх', 'Choose a class and register')} →</span>
          </div>
        </a>;
      })}</div>}
  </section>;
}
