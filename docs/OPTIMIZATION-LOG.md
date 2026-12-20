# Win Nalqa — optimisation log (2026-12-20)

Copy of `C:\Users\SMC\Documents\APPS\winenelka` (76 files; `legacy/` skipped)
optimised in `~/workspace/projects/winenelka`, ready for free deployment on
GitHub Pages at **https://winenelka.github.io/**. Nothing deployed, nobody
contacted, no money spent.

## Verified results

- `npm install` — 291 packages, OK (first time ever run for this project).
- `npm run build` — passes. Main bundle `index` 78.1 kB (gzip 25.7),
  React 139.2 kB (gzip 44.5), router 14.2 kB, icons 28.0 kB, CSS 39.1 kB
  (gzip 8.4); every route is its own lazy chunk (Home 8.1 kB, Pricing
  4.1 kB, Legal 8.9 kB…). One warning: an empty `supabase` chunk when no
  Supabase env is set at build time (tree-shaken; harmless, disappears
  once the GitHub variables are set).
- `npm run lint` — was broken (no ESLint config in the project); added
  `.eslintrc.cjs`, now clean with zero errors.
- i18n parity: 308 AR keys = 308 FR keys, no orphans either way.
- Sitemap: 607 URLs (static + 24 categories × 24 wilayas) generated even
  without a database at build time.
- Preview routes all return the SPA with HTTP 200 locally: `/`, `/search`,
  `/pricing`, `/legal/terms`, `/legal/privacy`, `/pro/<slug>`,
  `/reset-password`, `/guide`.
- Visual check (headless Chrome, screenshots in `docs/screenshots/`):
  phone 390px AR + FR, desktop 1280px AR, pricing phone AR, search phone
  FR. No horizontal overflow after the fix below, no empty zones, 24
  category tiles and 6 plan cards render with **no backend configured**.
  Note: Google Fonts was unreachable from the test sandbox, so screenshots
  use the fallback font; production loads IBM Plex Sans Arabic.

## The launch-state problem (main fix)

Before: with no Supabase env, visitors saw a warning naming raw env vars
(`VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY`), an **empty** category grid
and an **empty** pricing page — the site looked dead.

After: the site is a professional launch/recruitment experience in every
state, with zero invented providers, ratings or numbers:

- `src/lib/referenceData.js` — categories, wilayas and plans generated from
  `supabase/migrations/0007_seed.sql` and bundled. First paint is complete;
  live Supabase rows replace them when they load. Providers/reviews are
  never bundled.
- Home: founding-provider section (Grand Tunis first; plumbing, electrical,
  AC, painting, locksmith), how-it-works (3 steps), trust & safety rules,
  pricing-transparency strip (clients free; free plan 3 contacts/month;
  Essentiel 19 TND; Pro 39 TND), 5-question FAQ, empty-results state that
  recruits providers instead of apologising.
- Search empty state: same recruitment CTA + show-all + pricing.
- Pricing: all 6 plans visible without a database, launch note explaining
  paid plans activate with online payment; paid buttons explain instead of
  erroring when the backend is absent.
- Auth modal: graceful "registration opens at launch" message instead of a
  config error. Legal pages: no more `[company]` / `[contact@example.tn]`
  placeholders shown to visitors; a clear "legal details being completed
  before any payment" notice, contact block hidden until real details exist.

## Bugs fixed

1. **Password reset pointed at a 404** — `resetPassword` redirected to
   `/reset-password`, a route that did not exist. Added
   `src/pages/ResetPassword.jsx` + route.
2. **Auth modal ignored the requested role/mode after first open** — state
   was initialised once while the modal stays mounted, so "become a
   provider" could open as client login. Now re-syncs on every open.
3. **FR phone horizontal overflow** — fixed with `overflow-x: clip`.
4. **Desktop how/trust grid uneven** (3 items in a 2-column grid) — 3
   columns ≥900px for those sections.
5. **Lint could not run at all** — missing ESLint config, added.

## SEO / PWA / performance / accessibility

- `index.html`: absolute canonical + hreflang (`?lang=ar|fr`, now honoured
  by the i18n detector) for https://winenelka.github.io, full OG/Twitter
  cards, WebSite JSON-LD with SearchAction, robots meta.
- `src/lib/seo.js`: canonical/OG/Twitter use `VITE_SITE_URL` when set,
  else the visitor's actual origin (previews never canonicalise to prod).
- `public/robots.txt`: absolute sitemap URL; `/reset-password` disallowed.
- Font moved from CSS `@import` (serialises behind the stylesheet) to a
  preconnected `<link>` with `display=swap`.
- PWA manifest/icons were already correct (192/512 + maskable); kept.
- Existing good practice kept: lazy routes, lazy provider images with
  fixed dimensions, 44px tap targets, `:focus-visible` rings, skip link,
  WCAG-AA palette, logical CSS properties for RTL/LTR.

## Deployment: GitHub Pages (user decision — not Netlify)

- `netlify.toml` **removed** (user: "dont deploy it in nelify use github").
- `.github/workflows/deploy.yml`: on push to `main`, `npm ci`, build with
  `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` / legal & support values
  from GitHub Actions **variables**, `VITE_SITE_URL=https://winenelka.github.io`,
  sitemap, then official Pages deploy actions.
- SPA deep links: `scripts/postbuild.mjs` copies `dist/index.html` to
  `dist/404.html` (GitHub Pages has no rewrites; first-load status is 404,
  the app then routes client-side — known platform limitation).
- Vite `base: '/'` (org site serves from root).
- CSP as a `<meta>` tag (Pages cannot set headers): allows Supabase REST/
  realtime/Edge Functions, Google Fonts, Konnect `form-action`. Note
  `frame-ancestors` is ignored in meta CSP, so clickjacking protection is
  weaker than the old Netlify headers — acceptable for launch, revisit if
  a custom domain + CDN is added later.
- `.gitignore`: `node_modules/`, `dist/`, `.env*` (except `.env.example`).

## Remaining launch blockers (in order)

1. **GitHub org + repo**: create org `winenelka`, public repo
   `winenelka.github.io`, push this folder, set Pages source to GitHub
   Actions, add the two Supabase variables. (Not done — awaiting go-ahead.
   If the org name is taken, fallbacks: `winenelka-tn`, `win-nalqa`.)
2. **Supabase verification**: project exists and the user confirms the app
   works with it, but seeded counts / `search_providers` RPC could not be
   verified from the build VM (publishable key was not passed to this task
   and direct egress to supabase.co is blocked there). Verify once from a
   normal connection: categories = 24, wilayas = 24, plans = 6, RPC returns
   rows/empty without error. If schema is missing, paste
   `supabase-schema.sql` in the SQL editor.
3. **Supabase Auth URLs**: Site URL + redirect URLs set to
   https://winenelka.github.io (see `docs/LAUNCH.md` §3).
4. **Support contact**: a professional mailbox (e.g. winenelka.tn@gmail.com
   pattern) → `VITE_SUPPORT_EMAIL`; optional support phone/WhatsApp.
5. **Admin account**: sign up, then promote via SQL (seed file has the
   one-liner).
6. **Paid plans**: Konnect merchant needs a registered company (none yet),
   so launch is free-plan-first; legal company fields
   (`VITE_LEGAL_*`) complete at the same time. Edge Functions
   (create-checkout, konnect-webhook, reveal-contact) still need deploying
   with their secrets in Supabase.
7. **Legal review**: terms/privacy are a starting template; Tunisian
   lawyer + INPDP declaration before taking payments.
