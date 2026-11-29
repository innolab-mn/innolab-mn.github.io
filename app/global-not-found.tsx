import SiteLayout from "./_components/site-layout";
import NotFoundPage from "./_pages/not-found";
import NotFoundSwitch from "./_components/not-found-switch";
import { courseCatalog } from "@/lib/course-catalog";
export default async function GlobalNotFound() {
  return (
    <SiteLayout locale="mn" notFound>
      <NotFoundSwitch catalog={await courseCatalog()}>
        <NotFoundPage locale="mn" />
        <p className="container page-content">
          <a className="text-link" href="/en" lang="en">
            Visit the English homepage ↗
          </a>
        </p>
      </NotFoundSwitch>
    </SiteLayout>
  );
}
