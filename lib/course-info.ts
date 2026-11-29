// Category and duration derived from a Contentful course title.
// Descriptions, prices, media and full syllabi remain CMS-driven.
export function courseInfo(course: { title: string; slug: string }) {
  const title = course.title.trim();
  const duration = /python/i.test(title)
    ? "Хугацааг лавлах"
    : title.match(/\(([^)]+цаг)\)/)?.[1];
  const cleanTitle = title.replace(/\s*\([^)]*цаг\)/, "").trim();
  if (/blender/i.test(title))
    return {
      title: cleanTitle,
      category: "3D загварчлал",
      duration,
    };
  if (/SO-ARM|робот/i.test(title))
    return {
      title: cleanTitle,
      category: "Робот техник",
      duration,
    };
  if (/python/i.test(title))
    return {
      title: cleanTitle,
      category: "Программчлал",
      duration,
    };
  if (/fusion/i.test(title))
    return {
      title: cleanTitle,
      category: "Инженерийн загварчлал",
      duration,
    };
  return {
    title: cleanTitle,
    category: "Сургалт",
    duration,
  };
}
export function productCategory(product: { title: string; price?: number }) {
  if (/мотор|контроллер/i.test(product.title)) return "Мотор, электроник";
  if (/3D хэвлэл/i.test(product.title)) return "3D хэвлэсэн эд анги";
  if (/робот гар/i.test(product.title)) return "Робот гар";
  return "Бусад бүтээл";
}
