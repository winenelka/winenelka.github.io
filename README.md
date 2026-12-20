# وين نلقى؟ · Win Nalqa

Tunisian services marketplace. Clients find an artisan or professional near
them for free; **professionals pay** for more client contacts and better
placement. Arabic (RTL) and French (LTR), React + Vite + Supabase, deployed free on
GitHub Pages at https://winenelka.github.io/ (org `winenelka`, repo
`winenelka.github.io`).

---

## The business model, in one paragraph

Clients pay nothing — ever. Searching, comparing, seeing a phone number and
contacting a professional are all free, because client demand is the only
thing that makes a provider subscription worth buying. Providers list for
free and still receive every lead, but on the free plan the client's phone
number is **masked** and only 3 can be unlocked per month. Unlocking more,
carrying a verified badge and ranking higher is what the paid plans sell.

| Plan | Price | Contacts / month | Extras |
|---|---|---|---|
| Gratuit / مجاني | 0 TND | 3 | 2 services, 3 photos |
| Essentiel / أساسي | 19 TND / month | 20 | badge, higher ranking, 5 services |
| **Pro / محترف** | **39 TND / month** | **unlimited** | badge, priority ranking, 1 boost/month, 15 services |
| Pro 3 mois | 99 TND / 90 days | unlimited | 3 boosts |
| Pro annuel | 390 TND / year | unlimited | 12 boosts (2 months free) |
| Boost 7 jours | 15 TND once | — | top of results in one wilaya for 7 days |

Prices live in `public.plans` and are read from the database at checkout, so
changing a price is an SQL update, not a redeploy.

---

## Stack

| Layer | Choice |
|---|---|
| Front end | React 18, Vite 6, React Router 6, lucide-react. No UI framework — the CSS is ~900 lines of design tokens. |
| Backend | Supabase (Postgres + Auth + Storage + Edge Functions) |
| Payments | Konnect (bank card, e-DINAR, wallet) |
| Hosting | GitHub Pages (free, no card) via `.github/workflows/deploy.yml` |

---

## Project layout

```
src/
  i18n/           ar.js, fr.js (308 keys each, parity enforced)
  lib/            supabase, api (every DB call), format, seo, imageCompress
  context/        Auth, UI (theme/toasts), Reference (categories, wilayas)
  hooks/          useProviderSearch (paged), useDebounce
  components/     ui primitives, layout, provider cards, auth modal
  pages/          Home, SearchResults, ProviderProfile, Pricing, Requests,
                  Saved, Settings, Guide, Legal, BillingResult, 404
  pages/dashboard/ Overview, ProfileEditor, ServicesEditor, Leads, Billing
  styles/index.css
supabase/
  migrations/     0001 … 0007, in order, each re-runnable
  functions/      create-checkout, konnect-webhook, reveal-contact, _shared
scripts/          generate-sitemap.mjs
legacy/           the previous single-file version, kept for reference
docs/             LAUNCH.md — the step-by-step go-live runbook
```

---

## Running it locally

```bash
npm install
cp .env.example .env.local     # add your Supabase URL + anon key
npm run dev
```

Then apply the database: open the Supabase SQL Editor and paste
`supabase-schema.sql` (all migrations in order, safe to re-run).

**`docs/LAUNCH.md` is the file to follow for going live** — Supabase setup,
Konnect merchant onboarding, GitHub Actions variables, and the legal checklist.

---

## What changed from v1, and why

The previous version was one 48 KB `main.jsx` with about 40 `useState`
calls, fake seed providers shown with invented ratings and verified badges,
and a payment page that linked to static checkout URLs. There was no way to
take money and no way to persist anything.

**Security holes that are now closed**

1. **Privilege escalation.** Any signed-in user could run
   `update profiles set role='admin', is_verified=true where id = auth.uid()`
   from the browser console. The v1 fix attempted policy subqueries; this
   version removes the privilege itself — `role`, `is_verified`,
   `verification_level` and every counter are simply not in the column-level
   `GRANT UPDATE` given to `authenticated`.
2. **Forgeable reviews.** Review insert required a client-supplied
   `service_completed = true` flag. Reviews are now written only by
   `submit_review()`, which requires a lead the provider marked `won`.
   Self-reviews are blocked by a table constraint.
3. **No profile on signup.** There was no trigger on `auth.users`, so a new
   account had no profile row and nothing downstream worked.
   `handle_new_user()` now creates it, and accepts only `client` or
   `provider` from user metadata — a request for `admin` is downgraded.
4. **Whole profiles world-readable, including exact GPS.** `profiles` is now
   readable only by its owner; the public read path is `search_providers()`
   and `get_provider()`, which expose a safe subset and round coordinates to
   roughly 1 km.
5. **Phone numbers.** `private_contacts` is unreadable from the browser. The
   `reveal-contact` function is the only way out, and it requires a session,
   rate-limits per user and per IP, and writes an audit row every time.
6. **`'unsafe-eval'` in the CSP** has been removed; a production Vite build
   does not need it.

**The payment rules that must never be relaxed**

- The amount charged is read from `public.plans`, never from the request.
- The webhook treats its own query string as a hint and re-reads the payment
  from Konnect before believing anything.
- The verified amount is compared to the stored plan price.
- `activate_subscription()` is granted to `service_role` only, so a browser
  claiming "payment succeeded" can never grant a subscription.
- It is idempotent, so a replayed webhook changes nothing.

**Product changes**

- Bilingual AR/FR with a search index that folds Arabic diacritics and
  alef/ya/ta-marbuta variants and carries French and Arabizi keywords, so
  `سبّاك`, `plombier` and `sabbak` all return the same plumber.
- Real provider dashboard: profile, services with per-service pricing, lead
  inbox with quota, billing history.
- Ranking blends plan weight with rating and review count rather than
  putting payers on top unconditionally — burying a 4.9-star free provider
  under a brand-new paid one would destroy the client trust the
  subscription depends on. A paid *boost* does take the top slot, for 7 days.
- Deep links and SEO: `/pro/<slug>`, `/search?c=plomberie&w=1`, per-page
  meta, JSON-LD `LocalBusiness`, generated sitemap.
- 24 wilayas and 170 delegations seeded; 24 service categories.
- The marketplace (buy/sell) is intentionally **not** in the v1 UI — it
  competes head-on with Tayara and splits focus. The tables are there when
  you want it.

---

## Verification done

- All 7 migrations executed against a real PostgreSQL 16, twice, to confirm
  they are re-runnable; 24 wilayas / 170 delegations / 24 categories / 6
  plans land correctly.
- Business logic tested end to end: signup trigger, the role-escalation
  attack (blocked), cross-tenant contact reads (blocked), lead creation,
  phone masking, free-quota exhaustion at exactly 3, payment activation,
  webhook replay (no-op), forged payment reference (rejected), boost
  activation, verified-review flow, foreign-review attempt (blocked),
  and AR/FR/Arabizi search.
- Front end: 46 files parse clean, zero unresolved imports or exports, 257
  translation keys with full AR/FR parity and no missing lookups, CSS
  classes cross-checked against the stylesheet.
- `npm install`, `npm run build` and `npm run lint` were run and pass
  (2026-12-20); see `docs/OPTIMIZATION-LOG.md` for bundle sizes and the
  launch-state optimisation pass.

---

## Next, in priority order

1. Phone OTP sign-in (+216). Many Tunisian users do not use email daily;
   Supabase supports phone auth with an SMS provider.
2. An admin back-office: verification queue, report moderation, refunds.
3. Prerendering or SSR (Astro/Next) for the public pages — the meta and
   JSON-LD are in place, but a client-rendered SPA still indexes poorly.
4. Error monitoring (Sentry) wired into `ErrorBoundary`.
5. Capacitor wrapper for an Android APK, after the web flow is proven.
