import { sitemapApi } from '@/lib/scan';

export const maxDuration = 60;

/** GET /api/sitemap?url=… : page URLs from the site's sitemap, for whole-site scans. */
export const GET = sitemapApi;
