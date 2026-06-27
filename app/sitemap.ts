import type { MetadataRoute } from 'next';
import { getCatalog, siteUrl, type LessonCard } from '@/lib/larabee';

// Regenerated daily — the catalog + every lesson URL.
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  let cards: LessonCard[] = [];
  try {
    cards = (await getCatalog({ sort: 'newest', limit: 200 })).data;
  } catch {
    // Catalog unavailable — still ship the home URL.
  }
  return [
    { url: base, changeFrequency: 'daily', priority: 1 },
    ...cards.map((c) => ({
      url: `${base}/lesson/${c.version_id}`,
      lastModified: c.published_at ? new Date(c.published_at) : undefined,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];
}
