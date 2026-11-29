import SiteLayout from "./_components/site-layout";
import NotFoundPage from "./_pages/not-found";
import NotFoundSwitch from "./_components/not-found-switch";
export default function GlobalNotFound() {
  return (
    <SiteLayout locale="mn" notFound>
      <NotFoundSwitch>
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
