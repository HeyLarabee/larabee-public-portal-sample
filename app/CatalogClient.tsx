'use client';

// Rich catalog: search (debounced) + sort + tag filter + infinite scroll, with
// per-card progress, version notes, and a share affordance. It calls the catalog
// API from the browser using a short-lived session token, refreshing it via
// /api/visitor-session when it expires.

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { LessonCard, LessonSection } from '@/lib/larabee';
import { writeVisitorCookie } from '@/lib/visitor-cookie';

const PAGE = 24;
type Sort = 'newest' | 'oldest' | 'alphabetical';

const SECTIONS: { key: LessonSection; label: string }[] = [
  { key: 'in_progress', label: 'In progress' },
  { key: 'new', label: 'Available' },
  { key: 'finished', label: 'Finished' },
];

interface Props {
  apiBaseUrl: string;
  initialToken: string;
  initialCards: LessonCard[];
  total: number;
  visitorId: string;
}

export default function CatalogClient({ apiBaseUrl, initialToken, initialCards, total: initialTotal, visitorId }: Props) {
  const [cards, setCards] = useState<LessonCard[]>(initialCards);
  const [total, setTotal] = useState(initialTotal);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const tokenRef = useRef(initialToken);
  const cardsRef = useRef(initialCards);
  const loadingRef = useRef(false);
  const firstRun = useRef(true);
  const filtersRef = useRef({ q: '', sort: 'newest' as Sort, tag: null as string | null });

  useEffect(() => { cardsRef.current = cards; }, [cards]);
  useEffect(() => { filtersRef.current = { q, sort, tag: activeTag }; }, [q, sort, activeTag]);

  // Persist the visitor id so a return visit reuses it (server reads the cookie
  // to keep the same anonymous identity, and so progress carries over).
  useEffect(() => { writeVisitorCookie(visitorId); }, [visitorId]);

  const refreshToken = useCallback(async (): Promise<string> => {
    const res = await fetch('/api/visitor-session', { method: 'POST' });
    if (!res.ok) throw new Error('session');
    const data = (await res.json()) as { visitor_token: string };
    tokenRef.current = data.visitor_token;
    return tokenRef.current;
  }, []);

  const load = useCallback(async (replace: boolean) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    const { q, sort, tag } = filtersRef.current;
    const offset = replace ? 0 : cardsRef.current.length;
    const params = new URLSearchParams({ limit: String(PAGE), offset: String(offset), sort });
    if (q.trim()) params.set('q', q.trim());
    if (tag) params.set('tag', tag);
    const url = `${apiBaseUrl}/api/portal/v1/lessons?${params.toString()}`;
    try {
      let res = await fetch(url, { headers: { Authorization: `Bearer ${tokenRef.current}` } });
      if (res.status === 401) {
        const t = await refreshToken();
        res = await fetch(url, { headers: { Authorization: `Bearer ${t}` } });
      }
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as { data?: LessonCard[]; pagination?: { total: number } };
      const data = json.data ?? [];
      setTotal(
        typeof json.pagination?.total === 'number'
          ? json.pagination.total
          : (replace ? data.length : cardsRef.current.length + data.length),
      );
      setCards((prev) => (replace ? data : [...prev, ...data]));
    } catch {
      setError('Could not load lessons.');
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [apiBaseUrl, refreshToken]);

  // Reset + refetch when filters change (debounced). The first run is skipped —
  // the server already SSR'd page 1 into initialCards.
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    const id = setTimeout(() => load(true), 250);
    return () => clearTimeout(id);
  }, [q, sort, activeTag, load]);

  // Infinite scroll.
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingRef.current && cardsRef.current.length < total) {
          load(false);
        }
      },
      { rootMargin: '400px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [load, total]);

  const tags = Array.from(new Set(cards.flatMap((c) => c.tags ?? []))).sort();

  function share(versionId: string, title: string) {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/lesson/${versionId}`;
    if (navigator.share) {
      navigator.share({ title, url }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopiedId(versionId);
          setTimeout(() => setCopiedId((c) => (c === versionId ? null : c)), 1500);
        })
        .catch(() => {});
    }
  }

  function renderCard(card: LessonCard) {
    const pill = card.lesson_status === 'draft' ? 'Draft' : card.lesson_status === 'in_review' ? 'In review' : null;
    const pct = Math.round(card.progress_state?.percent_complete ?? 0);
    return (
      <div key={card.version_id} className="lesson-card">
        <Link href={`/lesson/${card.version_id}`} className="lesson-card__link">
          <div
            className="lesson-card__image"
            style={card.preview_image_url ? { backgroundImage: `url(${JSON.stringify(card.preview_image_url)})` } : undefined}
            aria-hidden="true"
          >
            {!card.preview_image_url && (
              <span className="lesson-card__image-fallback">{(card.title.trim()[0] ?? '?').toUpperCase()}</span>
            )}
            {card.is_new_version && <span className="lesson-card__badge">New version available</span>}
          </div>
          <div className="lesson-card__body">
            <div className="lesson-card__meta">
              {card.duration_seconds > 0 && <span>{Math.round(card.duration_seconds / 60)} min</span>}
              {card.version_label && <span>· {card.version_label}</span>}
              {pill && <span className="status-pill">{pill}</span>}
            </div>
            <h3 className="lesson-card__title">{card.title}</h3>
            {card.summary && <p className="lesson-card__summary">{card.summary}</p>}
            {card.section === 'in_progress' && (
              <div className="lesson-card__progress" aria-label={`${pct}% complete`}>
                <div className="lesson-card__progress-track">
                  <div className="lesson-card__progress-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="lesson-card__progress-label">{pct}% complete</span>
              </div>
            )}
            {card.section === 'finished' && <p className="lesson-card__done">✓ Completed</p>}
            {card.has_newer_version && <p className="lesson-card__note">Newer version available</p>}
          </div>
        </Link>
        <button type="button" className="lesson-card__share" onClick={() => share(card.version_id, card.title)}>
          {copiedId === card.version_id ? 'Copied!' : 'Share'}
        </button>
      </div>
    );
  }

  const empty = cards.length === 0 && !loading;

  return (
    <>
      <div className="catalog-toolbar">
        <input
          className="catalog-search"
          type="text"
          placeholder="Search lessons…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search lessons"
        />
        <select
          className="catalog-sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
          aria-label="Sort lessons"
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="alphabetical">A–Z</option>
        </select>
      </div>

      {tags.length > 0 && (
        <div className="tag-chips">
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              className={`tag-chip${activeTag === t ? ' tag-chip--active' : ''}`}
              aria-pressed={activeTag === t}
              onClick={() => setActiveTag((cur) => (cur === t ? null : t))}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {error && <p className="catalog-error">{error}</p>}
      {empty && (
        <p className="catalog-empty">
          {q || activeTag ? 'No lessons match your search.' : 'No lessons published yet.'}
        </p>
      )}

      {SECTIONS.map(({ key, label }) => {
        const inSection = cards.filter((c) => c.section === key);
        if (inSection.length === 0) return null;
        return (
          <section key={key}>
            <h2 className="portal-section__title">{label}</h2>
            <div className="catalog-grid">{inSection.map((card) => renderCard(card))}</div>
          </section>
        );
      })}

      <div ref={sentinelRef} className="catalog-sentinel" aria-hidden="true" />
      {loading && (
        <div className="catalog-spinner" role="status" aria-live="polite">
          Loading…
        </div>
      )}
    </>
  );
}
