// lib/larabee.ts
//
// Client for the Larabee portal API (/api/portal/v1/*). The helpers that take the
// portal token run on the server; apiBaseUrl() can be used in the browser.

const BASE = (process.env.LARABEE_API_BASE_URL ?? '').replace(/\/$/, '');
const TOKEN = process.env.LARABEE_PORTAL_TOKEN ?? '';
export const TENANT_SLUG = process.env.LARABEE_TENANT_SLUG ?? '';

// This app's own URL + display name — used for canonical links, the sitemap, and titles.
const SITE_URL = (process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const SITE_NAME = process.env.PUBLIC_SITE_NAME ?? 'Lessons';

// ---------------------------------------------------------------------------
// Types (subset — see openapi/portal.yaml)
// ---------------------------------------------------------------------------

export interface PortalConfig {
  portal_enabled: boolean;
  brand_image: string | null;
  catalog?: { max_page_size: number };
  public_portal: { enabled: boolean; slug: string | null; allow_self_enrollment: boolean };
}

export type LessonSection = 'new' | 'in_progress' | 'finished';
export type LessonStatus = 'published' | 'draft' | 'in_review';

export interface LessonCard {
  lesson_id: string;
  version_id: string;
  version_label?: string;
  section: LessonSection;
  title: string;
  summary?: string;
  preview_image_url: string;
  duration_seconds: number;
  author_name?: string;
  author_organization?: string;
  published_at?: string;
  tags?: string[];
  progress_state: {
    percent_complete: number;
    last_touched_at?: string | null;
    completed_at?: string | null;
  };
  lesson_status: LessonStatus;
  share_url?: string;
  has_newer_version?: boolean;
  is_new_version?: boolean;
}

export interface CatalogResponse {
  data: LessonCard[];
  pagination?: { total: number; limit: number; offset: number };
}

export interface VisitorSession {
  visitor_token: string;
  visitor_id: string;
  expires_in: number;
}

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------

function requireEnv(): void {
  if (!BASE || !TOKEN) {
    throw new Error('Set LARABEE_API_BASE_URL and LARABEE_PORTAL_TOKEN in your environment.');
  }
}

// A bearer overrides the server portal token. Pass a visitor session token to
// read a returning visitor's progress — that response is per-visitor, so it's
// fetched uncached; the public (token-only) path stays cacheable.
async function api<T>(path: string, bearer?: string): Promise<T> {
  requireEnv();
  const res = await fetch(`${BASE}/api/portal/v1${path}`, {
    headers: { Authorization: `Bearer ${bearer ?? TOKEN}` },
    ...(bearer ? { cache: 'no-store' as const } : { next: { revalidate: 60 } }),
  });
  if (!res.ok) throw new Error(`Larabee API ${path} -> ${res.status}`);
  return res.json() as Promise<T>;
}

/** Branding + catalog config. */
export function getConfig(): Promise<PortalConfig> {
  return api<PortalConfig>('/config');
}

/** Catalog of published lessons. Pass a visitor token to include that visitor's progress. */
export function getCatalog(
  params: { q?: string; tag?: string; sort?: string; limit?: number; offset?: number } = {},
  bearer?: string,
): Promise<CatalogResponse> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.tag) qs.set('tag', params.tag);
  if (params.sort) qs.set('sort', params.sort);
  qs.set('limit', String(params.limit ?? 24));
  qs.set('offset', String(params.offset ?? 0));
  return api<CatalogResponse>(`/lessons?${qs.toString()}`, bearer);
}

/** Get a short-lived browser session token. Pass a prior visitor id to reuse it across visits. */
export async function mintVisitorSession(visitorId?: string): Promise<VisitorSession> {
  requireEnv();
  const res = await fetch(`${BASE}/api/portal/v1/auth/visitor-session`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(visitorId ? { visitor_id: visitorId } : {}),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`visitor-session -> ${res.status}`);
  return res.json() as Promise<VisitorSession>;
}

/** The Larabee origin — usable in the browser. */
export function apiBaseUrl(): string {
  return BASE;
}

/**
 * The embed URL for a lesson version. Pass the visitor id so playback attributes
 * to the same anonymous learner the catalog shows — the embed and this app are
 * different origins, so they can't share the visitor cookie.
 */
export function embedUrl(versionId: string, visitorId?: string): string {
  const url = `${BASE}/embed/${TENANT_SLUG}/${versionId}`;
  return visitorId ? `${url}?visitor_id=${encodeURIComponent(visitorId)}` : url;
}

// ---------------------------------------------------------------------------
// SEO helpers
// ---------------------------------------------------------------------------

export function siteUrl(): string {
  return SITE_URL;
}

export function siteName(): string {
  return SITE_NAME;
}

/** The og-image endpoint — the preview thumbnail for a version, or the brand image when omitted. */
export function ogImageUrl(versionId?: string): string {
  const base = `${BASE}/learn/${TENANT_SLUG}/og-image`;
  return versionId ? `${base}?v=${encodeURIComponent(versionId)}` : base;
}

/** One lesson's card, looked up from the catalog. */
export async function getLessonCard(versionId: string): Promise<LessonCard | null> {
  const { data } = await getCatalog({ sort: 'newest', limit: 200, offset: 0 });
  return data.find((c) => c.version_id === versionId) ?? null;
}
