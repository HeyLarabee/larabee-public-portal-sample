# Larabee Public Portal — Reference Sample

A single-tenant reference portal built on Next.js. Clone it, point it at your tenant, run it,
and customize the UI however you like. It reads your catalog + branding from the Larabee portal
API and plays lessons via the Larabee embed.

---

## What it does

1. Reads your tenant's **branding + catalog config** from the Larabee portal API.
2. Renders an interactive **catalog** — search, sort, tag filter, infinite scroll, share — with
   Draft / In-review pills when you surface non-published versions.
3. Plays a lesson by embedding the **Larabee player** in an `<iframe>`.

`config → catalog → play`.

---

## Quick start

```bash
git clone <this repo>
cd larabee-public-portal-sample
cp .env.example .env.local      # then fill in the values
npm install
npm run dev                     # http://localhost:3000
```

### Configure (`.env.local`)

| Variable | What it is |
|---|---|
| `LARABEE_API_BASE_URL` | Larabee origin, e.g. `https://app.heylarabee.com` |
| `LARABEE_PORTAL_TOKEN` | Your server-side portal token. Keep it server-side — never commit it or prefix it with `NEXT_PUBLIC_` |
| `LARABEE_TENANT_SLUG` | Your portal slug (the `<slug>` in `/learn/<slug>`) |
| `PUBLIC_SITE_URL` | Where **this app** is deployed (for canonical links + sitemap), e.g. `https://learn.acme.com` |
| `PUBLIC_SITE_NAME` | *(optional)* Display name, used in titles + social cards |

Get your token and slug from **Larabee admin → Tenant Settings → Portal**.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server on port 3000 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run deploy` | Build + deploy (wire to your host) |

---

## Deploy

It's a standard Next.js app — deploy it anywhere Next.js runs (Vercel, your own Node host, a
container). Set the env vars in your host's environment. The `deploy` script is a stub; point it
at your platform.

Keep `LARABEE_PORTAL_TOKEN` server-side only — it's read in `lib/larabee.ts` and the
`/api/visitor-session` route, never from a client component.

---

## How the catalog works

The catalog is interactive, so the browser talks to the API using a short-lived **session
token**, tied to an anonymous **visitor id** that persists across visits:

1. The server (`app/page.tsx`) reads the `larabee_visitor_id` cookie, mints a session token for
   that visitor, and renders the first page — so a returning visitor's **In progress / Finished**
   sections and progress are already filled in on first paint.
2. The client (`app/CatalogClient.tsx`) fetches `/lessons?q=&tag=&sort=&limit=&offset=` with that
   token, and stores the visitor id in the cookie (one year) so the next visit reuses it.
3. When the token expires, the client refreshes it via this app's own
   [`/api/visitor-session`](./app/api/visitor-session/route.ts) route, which reuses the same
   visitor id from the cookie.

Progress follows the visitor into playback: the lesson page passes the visitor id to the embed
(`?visitor_id=`), because the embed is a different origin and can't read this app's cookie. (If
you require cookie consent in your region, gate `writeVisitorCookie` on it — see
[`lib/visitor-cookie.ts`](./lib/visitor-cookie.ts).)

See [`openapi/portal.yaml`](./openapi/portal.yaml) for the full API.

---

## Reacting to completion

Completion is tracked automatically. When the learner finishes or exits, the player posts a
message to this app:

| Message `type` | When | This sample's reaction |
|---|---|---|
| `larabee:lesson_complete` | Completion reached | Shows a banner + runs your **hook** |
| `larabee:lesson_close` / `larabee:exit` | Close / Finish | Returns to the catalog |

[`app/lesson/[versionId]/LessonPlayer.tsx`](./app/lesson/[versionId]/LessonPlayer.tsx) listens
for these (it only handles messages from the embed origin). The `larabee:lesson_complete` branch
has a marked **hook** where you add your own side effects — certificate, CRM / webhook,
analytics, unlock the next lesson.

---

## Customize

- **Branding** (logo) comes from your Larabee admin settings via `/config` at runtime. Override
  styles in [`app/globals.css`](./app/globals.css).
- **Layout** — you own everything outside the embed iframe; restyle freely.
- **Footer** ships a "Powered by Larabee" line; change it to taste.

---

## SEO & social sharing

- **Open Graph + Twitter cards** on the catalog and lesson pages — title + summary from the
  catalog, thumbnail from the Larabee og-image endpoint — so shared links unfurl with the
  lesson's thumbnail.
- **`robots.txt`** (`app/robots.ts`) + **`sitemap.xml`** (`app/sitemap.ts`, regenerated daily
  from the catalog).

Set `PUBLIC_SITE_URL` (and optionally `PUBLIC_SITE_NAME`).

---

## Hosting

Point the env vars at your Larabee origin and deploy. The API calls and the embed iframe work
across origins with no extra setup.

The only thing to configure is **your own** `Content-Security-Policy`, and only if you set one —
allow the Larabee origin for the iframe, the API calls, and images:

```
Content-Security-Policy:
  frame-src   https://app.heylarabee.com;
  connect-src https://app.heylarabee.com;
  img-src     https://app.heylarabee.com data:;
```

---

## License

[MIT](./LICENSE) — fork it, modify it, ship it.
