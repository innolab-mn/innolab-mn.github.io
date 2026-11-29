-- Link a registration course to a published Contentful course (its slug), so the
-- registration page can show that course's image, summary, outcomes and syllabus link.
alter table public.course_offerings add column if not exists content_slug text
  check (content_slug is null or char_length(content_slug) between 1 and 200);
