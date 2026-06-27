import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { mintVisitorSession, getCatalog, apiBaseUrl, ogImageUrl, siteUrl, siteName, type LessonCard } from '@/lib/larabee';
import { VISITOR_COOKIE } from '@/lib/visitor-cookie';
import CatalogClient from './CatalogClient';

// Social card for the catalog.
export async function generateMetadata(): Promise<Metadata> {
  const name = siteName();
  const url = siteUrl();
  const image = ogImageUrl(); // tenant brand image via Larabee's public og-image endpoint
  return {
    title: name,
    description: `Browse and take lessons from ${name}.`,
    alternates: { canonical: url },
    openGraph: { type: 'website', title: name, siteName: name, url, images: [{ url: image }] },
    twitter: { card: 'summary_large_image', title: name, images: [image] },
  };
}

// Mints a session token + SSRs the first catalog page, then hands off to the
// client component for search / sort / filter / infinite scroll.
export const dynamic = 'force-dynamic';

const PAGE = 24;

export default async function CatalogPage() {
  let initialCards: LessonCard[] = [];
  let total = 0;
  let token = '';
  let visitorId = '';
  let failed = false;

  try {
    // Reuse the visitor id from the cookie so a returning learner keeps their
    // progress; mint first, then read the catalog with the visitor token so the
    // first paint already carries this visitor's sections + progress.
    const store = await cookies();
    const priorVisitorId = store.get(VISITOR_COOKIE)?.value;
    const session = await mintVisitorSession(priorVisitorId);
    token = session.visitor_token;
    visitorId = session.visitor_id;
    const catalog = await getCatalog({ sort: 'newest', limit: PAGE, offset: 0 }, token);
    initialCards = catalog.data;
    total = catalog.pagination?.total ?? catalog.data.length;
  } catch {
    failed = true;
  }

  if (failed) {
    return (
      <p>
        Catalog is unavailable. Check <code>LARABEE_API_BASE_URL</code> /{' '}
        <code>LARABEE_PORTAL_TOKEN</code> / <code>LARABEE_TENANT_SLUG</code>.
      </p>
    );
  }

  return (
    <CatalogClient
      apiBaseUrl={apiBaseUrl()}
      initialToken={token}
      initialCards={initialCards}
      total={total}
      visitorId={visitorId}
    />
  );
}
