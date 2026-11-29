import CourseRegisterListPage, { metadata as source } from "@/app/_pages/course-register-list";
import { translatedMetadata } from "@/lib/i18n";
export const dynamic = "force-static";
export const metadata = translatedMetadata(source, "mn", "/course_register");
export default function RoutePage() {
  return CourseRegisterListPage({ locale: "mn" });
}
