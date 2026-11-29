import { getAllCourses } from './api';
import { courseInfo } from './course-info';

/** Compact, public summary of a published Contentful course for registration pages. */
export type CatalogCourse = { slug: string; title: string; category: string; summary: string; outcomes: string[]; audience: string; duration?: string; image?: string; price?: number };

// Build-time only: embeds published course summaries so the static pages need no CMS token.
export async function courseCatalog(): Promise<CatalogCourse[]> {
  try {
    return (await getAllCourses(false)).map((course: any) => {
      const info = courseInfo(course);
      return {
        slug: course.slug, title: info.title, category: info.category, summary: info.summary,
        outcomes: info.outcomes || [], audience: info.audience, duration: info.duration,
        image: course.imageCollection?.items?.find((x: any) => x?.url)?.url,
        price: Number(course.price) || undefined,
      };
    });
  } catch { return []; }
}
