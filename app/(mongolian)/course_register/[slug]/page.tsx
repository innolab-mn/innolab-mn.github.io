import CourseRegisterPage, { metadata } from "@/app/_pages/course-register";
import { translatedMetadata } from "@/lib/i18n";
export const dynamic = "force-static";
export const dynamicParams = false;
export { generateStaticParams } from "@/app/_pages/course-register";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return translatedMetadata(metadata, "mn", "/course_register/" + slug);
}
export default function RoutePage(props: Props) {
  return CourseRegisterPage({ ...props, locale: "mn" });
}
