"use client";
import { useEffect, useState, type ReactNode } from 'react';
import CourseRegister from './course-register';
import type { CatalogCourse } from '@/lib/course-catalog';
// GitHub Pages serves 404.html for unknown paths. Courses an admin publishes after the
// last build still open here; the next build gives them their own static page.
export default function NotFoundSwitch({ children, catalog = [] }: { children: ReactNode; catalog?: CatalogCourse[] }) {
  const [locale, setLocale] = useState<'mn' | 'en' | null>(null);
  useEffect(() => { const m = window.location.pathname.match(/^\/(en\/)?course_register\/[^/]+\/?$/); if (m) setLocale(m[1] ? 'en' : 'mn'); }, []);
  return locale ? <CourseRegister locale={locale} catalog={catalog} /> : <>{children}</>;
}
