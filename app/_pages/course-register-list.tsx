import type { Locale } from '@/lib/i18n';
import CourseRegisterList from '@/app/_components/course-register-list';
import { courseCatalog } from '@/lib/course-catalog';
export const metadata = { title: 'Бүртгэл нээлттэй хичээлүүд — InnoLab', description: 'InnoLab-ийн бүртгэл нээлттэй хичээл, ангиуд.' };
export default async function CourseRegisterListPage({ locale = 'mn' }: { locale?: Locale } = {}) {
  return <CourseRegisterList locale={locale} catalog={await courseCatalog()} />;
}
