// lib/visitor-cookie.ts
//
// Remembers an anonymous visitor across visits so a returning learner sees their
// in-progress / finished lessons and resumes where they left off. The value is
// the visitor id issued by the session endpoint. The server reads it (next/headers
// cookies()) to reuse the same id; the browser writes it, since server components
// can't set cookies.

export const VISITOR_COOKIE = 'larabee_visitor_id';
export const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // one year

/** Persist the visitor id for a year. Browser only. */
export function writeVisitorCookie(visitorId: string): void {
  if (typeof document === 'undefined' || !visitorId) return;
  document.cookie =
    `${VISITOR_COOKIE}=${encodeURIComponent(visitorId)}; path=/; max-age=${VISITOR_COOKIE_MAX_AGE}; SameSite=Lax`;
}
