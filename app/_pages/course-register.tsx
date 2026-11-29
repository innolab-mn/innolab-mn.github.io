import type { Locale } from '@/lib/i18n';
import CourseRegister from '@/app/_components/course-register';
import { publishedCourseIds } from '@/lib/course-registration';
import { courseCatalog } from '@/lib/course-catalog';
export const metadata = { title: 'Хичээлд бүртгүүлэх — InnoLab', robots: { index: false, follow: true } };
export async function generateStaticParams() { return (await publishedCourseIds()).map(slug => ({ slug })); }
export async function generateMetadata() { return metadata; }
export default async function CourseRegisterPage({ locale = 'mn', params }: { locale?: Locale; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <CourseRegister locale={locale} courseId={slug} catalog={await courseCatalog()} />;
}
