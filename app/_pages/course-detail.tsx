import { type Locale, translator, localeHref } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { getAllCourses, getCourseAndMoreCourses } from "@/lib/api";
import { courseInfo } from "@/lib/course-info";
import { publishedCourseLinks } from "@/lib/course-registration";
import { Facebook_CHAT_URL } from "@/lib/constants";
import {
  Action,
  firstImage,
  img,
  PageHeader,
  PHONE,
  Price,
  TextLink,
} from "@/app/_components/ui";
import RichContent from "@/app/_components/rich-content";
import { CourseCard } from "@/app/_components/cards";
export const dynamic = "force-static";
type Props = {
  params: Promise<{
    slug: string;
  }>;
};
export async function generateStaticParams() {
  return (await getAllCourses(false)).map((c: any) => ({ slug: c.slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const { course } = await getCourseAndMoreCourses(slug, false);
  return {
    title: course ? `${course.title} — InnoLab` : "Сургалт олдсонгүй — InnoLab",
  };
}
export default async function CourseDetail({
  params,
  locale = "mn",
}: Props & {
  locale?: Locale;
}) {
  const t = translator(locale);
  const { slug } = await params;
  const { course, moreCourses } = await getCourseAndMoreCourses(slug, false);
  if (!course) notFound();
  const info = courseInfo(course);
  // A published registration course linked to this site course, if any (resolved at build).
  const registration = (await publishedCourseLinks()).find((link) => link.content_slug === slug);
  return (
    <>
      <PageHeader
        label={info.category}
        title={info.title}
        intro={info.summary}
        back={{ href: "/courses", label: t("Бүх сургалт") }}
        actions={
          <>
            <Action href={registration ? `/course_register/${registration.id}` : "#enroll"} locale={locale}>
              {registration ? t("Анги сонгож бүртгүүлэх") : t("Бүртгэлийн мэдээлэл")}
            </Action>
            <Price
              price={course.price}
              originalPrice={course.originalPrice}
              locale={locale}
            />
          </>
        }
        locale={locale}
      />
      <div className="container detail-grid page-content">
        <article>
          {firstImage(course) && (
            <img
              className="detail-image"
              src={img(firstImage(course), 1200)}
              alt={t(course.title)}
              width="1200"
              height="700"
              style={
                /робот/i.test(info.category)
                  ? { objectFit: "contain", background: "white" }
                  : undefined
              }
            />
          )}
          {info.outcomes.length > 0 && (
            <section className="detail-summary">
              <h2>{t("Та юу хийж сурах вэ?")}</h2>
              <ul>
                {info.outcomes.map((text) => (
                  <li key={text}>{t(text)}</li>
                ))}
              </ul>
            </section>
          )}
          <div className="content-prose">
            <RichContent content={course.content} locale={locale} />
          </div>
        </article>
        <aside className="detail-aside" id="enroll">
          <p className="eyebrow">{t("Сургалтын мэдээлэл")}</p>
          <h2>
            <Price
              price={course.price}
              originalPrice={course.originalPrice}
              locale={locale}
            />
          </h2>
          <dl className="facts">
            <div>
              <dt>{t("Хэнд зориулсан")}</dt>
              <dd>{t(info.audience)}</dd>
            </div>
            <div>
              <dt>{t("Хугацаа")}</dt>
              <dd>{t(info.duration || "Лавлана уу")}</dd>
            </div>
            <div>
              <dt>{t("Хэлбэр, хуваарь")}</dt>
              <dd>{t("Бүртгүүлэхдээ тодруулна уу.")}</dd>
            </div>
            <div>
              <dt>{t("Урьдчилсан шаардлага")}</dt>
              <dd>{t("Түвшин, хэрэгтэй төхөөрөмжийг багшаас лавлана уу.")}</dd>
            </div>
          </dl>
          <p>
            {t(
              "Үнэд НӨАТ ороогүй. Messenger-ээр холбогдож хуваарь, бүртгэлээ баталгаажуулаарай.",
            )}
          </p>
          {registration && (
            <Action href={`/course_register/${registration.id}`} locale={locale}>
              {t("Анги сонгож бүртгүүлэх")}
            </Action>
          )}
          <Action href={Facebook_CHAT_URL} external secondary={Boolean(registration)} locale={locale}>
            {t("Бүртгэл лавлах")}
          </Action>
          {course.qpay && (
            <Action href={course.qpay} external secondary locale={locale}>
              {t("QPay-ээр төлөх")}
            </Action>
          )}
          <Action href={`tel:+976${PHONE}`} secondary locale={locale}>
            +976 {PHONE}
          </Action>
        </aside>
      </div>
      {moreCourses?.length > 0 && (
        <section className="section section-tint">
          <div className="container">
            <div className="section-heading">
              <h2>{t("Үргэлжлүүлэн суралцах.")}</h2>
              <TextLink href="/courses" locale={locale}>
                {t("Бүх сургалт")}
              </TextLink>
            </div>
            <div className="course-grid">
              {moreCourses.slice(0, 3).map((c: any, index: number) => (
                <CourseCard
                  key={c.slug}
                  course={c}
                  index={index}
                  locale={locale}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
