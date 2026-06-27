import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { embedUrl, apiBaseUrl, getLessonCard, ogImageUrl, siteUrl } from '@/lib/larabee';
import { VISITOR_COOKIE } from '@/lib/visitor-cookie';
import LessonPlayer from './LessonPlayer';

// Per-lesson social card (title / summary from the catalog, preview thumbnail).
export async function generateMetadata({ params }: { params: Promise<{ versionId: string }> }): Promise<Metadata> {
  const { versionId } = await params;
  const card = await getLessonCard(versionId).catch(() => null);
  const title = card?.title ?? 'Lesson';
  const description = card?.summary ?? 'A lesson.';
  const url = `${siteUrl()}/lesson/${versionId}`;
  const image = ogImageUrl(versionId);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'article', title, description, url, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

// Hosts the embed iframe + the completion listener (see LessonPlayer.tsx).
export default async function LessonPage({ params }: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await params;
  // Pass the visitor id into the embed so playback attributes to the same
  // anonymous learner the catalog shows (the embed is a different origin and
  // can't read this app's cookie). Set on the first catalog visit.
  const store = await cookies();
  const visitorId = store.get(VISITOR_COOKIE)?.value;
  return (
    <LessonPlayer
      versionId={versionId}
      embedSrc={embedUrl(versionId, visitorId)}
      larabeeOrigin={apiBaseUrl()}
    />
  );
}
