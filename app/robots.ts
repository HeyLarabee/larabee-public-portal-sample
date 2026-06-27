import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/larabee';

// Public portal — fully crawlable. Points at the sitemap.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
