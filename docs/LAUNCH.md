# Go-live runbook — وين نلقى؟ / Win Nalqa

Follow this in order. Steps 1–4 get the app running; step 5 is what lets you
take money; step 6 is what keeps you out of trouble.

---

## 1. Supabase project

1. Create a project at supabase.com. Pick the region closest to Tunisia
   (`eu-central-1`, Frankfurt) — latency matters on mobile data.
2. SQL Editor → paste the whole of `supabase-schema.sql` → Run.
   It is safe to run twice.
3. Check it worked:
   ```sql
   select (select count(*) from wilayas)    as wilayas,      -- 24
          (select count(*) from delegations) as delegations,  -- 170
          (select count(*) from categories)  as categories,   -- 24
          (select count(*) from plans)       as plans;        -- 6
   ```
4. Authentication → Providers → Email: **turn on "Confirm email"**.
   Authentication → Policies: set minimum password length to 8.
5. Project Settings → API: copy the **Project URL** and the **anon public**
   key. These two are the only Supabase values that belong in the front end.
   Never copy the `service_role` key anywhere near `VITE_*`.

### Make yourself an admin

Sign up through the app with your own email first, then run once:

```sql
update public.profiles set role = 'admin'
 where id = (select id from auth.users where email = 'you@example.tn');
```

`role` is deliberately not updatable by users, so this is the only way in.

---

## 2. Front end locally

```bash
npm install
cp .env.example .env.local
# fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Create one client account and one provider account, complete the provider
profile, add a service, then contact that provider from the client account.
You should see the lead appear in the provider dashboard with the phone
number masked. That single round trip exercises most of the system.

---

## 3. GitHub Pages (free, no credit card)

Target: **https://winenelka.github.io/** — a professional link with no
personal name. That requires a GitHub **organisation** named `winenelka`
containing a public repo named `winenelka.github.io`.

1. Create the organisation `winenelka` (free plan), then the public repo
   `winenelka.github.io` inside it and push this project to `main`.
2. Repo → Settings → Pages → Source: **GitHub Actions**.
3. Repo → Settings → Secrets and variables → Actions → **Variables** tab
   (these are browser-safe publishable values, not secrets):

   | Variable | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | your project URL |
   | `VITE_SUPABASE_ANON_KEY` | your publishable / anon public key |
   | `VITE_LEGAL_COMPANY` | registered company name (when it exists) |
   | `VITE_LEGAL_RNE` | matricule fiscal / RNE |
   | `VITE_LEGAL_ADDRESS` | registered address |
   | `VITE_SUPPORT_EMAIL` | support address |
   | `VITE_SUPPORT_PHONE` | support phone |

4. Push to `main` (or run the workflow manually). `.github/workflows/deploy.yml`
   builds, generates the sitemap, writes the SPA `404.html` fallback and
   deploys. Deep links work; GitHub Pages serves them with a 404 status on
   first load, which is a known platform limitation.
5. Supabase → Authentication → URL Configuration: set **Site URL** to
   `https://winenelka.github.io` and add `https://winenelka.github.io/**`
   to Redirect URLs, or password reset and email confirmation links will
   point at localhost.

## 4. Storage

The migration creates four buckets: `avatars`, `portfolio`, `market` (public
read) and `documents` (private, for CIN and bulletin n°3 during
verification). Policies restrict every user to a folder named after their own
user id, so nobody can overwrite another person's files. Nothing to do here
unless you want different size limits.

---

## 5. Payments — Konnect

### 5.1 Merchant account

1. Apply at konnect.network for a business account. Expect to provide the
   patente / RNE extract, the company bank details (RIB) and the site URL.
2. **They will check that your site has reachable Terms and Privacy pages.**
   Yours are at `/legal/terms` and `/legal/privacy` — fill in the company
   details (step 3) before applying, or the review will bounce.
3. You will receive an **API key** and a **wallet id**, in sandbox first.

### 5.2 Deploy the functions

```bash
npm i -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF

supabase secrets set \
  KONNECT_API_KEY=your_api_key \
  KONNECT_WALLET_ID=your_wallet_id \
  KONNECT_ENV=sandbox \
  PUBLIC_SITE_URL=https://your-domain.tn \
  ALLOWED_ORIGINS=https://your-domain.tn,http://localhost:5173

supabase functions deploy create-checkout
supabase functions deploy reveal-contact
supabase functions deploy konnect-webhook --no-verify-jwt
```

`konnect-webhook` must be deployed with `--no-verify-jwt`: the gateway
cannot present a Supabase JWT. It is safe because it trusts nothing in the
request — it re-reads the payment from Konnect and compares the amount.

### 5.3 The sandbox test you must not skip

1. Sign in as a provider, go to Tarifs, choose **Pro**.
2. Pay with a Konnect sandbox card.
3. Then verify in SQL:
   ```sql
   select gateway_payment_ref, status, amount_tnd, paid_at
     from public.payments order by created_at desc limit 1;
   select plan_code, status, ends_at from public.subscriptions
    order by created_at desc limit 1;
   ```
   You want `payments.status = 'succeeded'` and an `active` subscription
   about 30 days out. If the payment is `pending`, the webhook never
   arrived — check Supabase → Edge Functions → Logs.
4. Confirm the provider's lead quota is now unlimited in the dashboard.
5. Only then set `KONNECT_ENV=production` and redeploy the three functions.

### 5.4 Expiring subscriptions

`expire_subscriptions()` flips anything past its end date. Schedule it daily
— Database → Extensions → enable `pg_cron`, then:

```sql
select cron.schedule('expire-subs', '17 3 * * *',
                     $$select public.expire_subscriptions()$$);
```

### Changing prices later

```sql
update public.plans set price_tnd = 29 where code = 'pro';
```
No redeploy. The checkout reads the price from the table.

---

## 6. Legal — do this before you advertise

The pages at `/legal/terms` and `/legal/privacy` are a **starting template,
not legal advice**. Before you promote the site:

1. **Have a Tunisian lawyer read both.** Marketplace liability (you are an
   intermediary, not the service provider) is the clause that matters most.
2. **Personal data.** Loi organique n° 2004-63 applies. You hold phone
   numbers and approximate locations, so a declaration to the **INPDP** is
   very likely required. Ask your lawyer whether a declaration or an
   authorisation is needed for your case.
3. **Cross-border hosting.** Supabase in Frankfurt means personal data of
   Tunisian residents is processed abroad; this needs checking under the
   same law. The privacy page already discloses it.
4. **Regulated professions.** Two seeded categories are flagged
   `is_regulated`: `soins-domicile` (home nursing) and `services-pro`
   (accountants, translators). Advertising rules for health professionals in
   Tunisia are strict — the safest v1 is to keep home nursing limited and
   leave doctors and dentists off the platform entirely until you have legal
   clearance. Medicine is not in the seeded categories for this reason.
5. **Invoicing.** Subscriptions are a taxable sale of a digital service.
   Agree the VAT treatment and invoice numbering with an accountant before
   the first dinar arrives.
6. **Startup Act.** If you are early, the Tunisian Startup Act label carries
   real tax and foreign-currency benefits. Worth applying for.

---

## 7. First 90 days — how this actually gets off the ground

The hard problem is not the code, it is the cold start: clients will not come
to an empty directory and providers will not pay for an audience that is not
there. The order that works:

1. **Pick one place and a handful of trades.** Grand Tunis (wilayas 1–4),
   and plumbing, electrical, AC/fridge, painting, locksmith. Nationwide and
   24 categories at launch spreads you too thin to look credible anywhere.
2. **Recruit 30–50 providers by hand**, on the free plan, before any client
   marketing. Walk into workshops. Set up their profile for them on the spot
   — most will not do it themselves, and a profile with real photos and real
   prices is worth ten empty ones.
3. **Then drive client demand**: Facebook groups by neighbourhood (where
   Tunisians already ask "chkoun ya3ref sabbak f…"), and Google. The
   category × wilaya URLs exist precisely so "plombier Tunis" can land
   somewhere.
4. **Let the free quota do the selling.** A provider who gets 3 real leads
   and hits the paywall converts. One who has had no leads will not, and
   chasing them wastes the month. Watch this query:
   ```sql
   select p.display_name, count(*) as leads,
          count(*) filter (where l.contact_unlocked) as unlocked
     from leads l join profiles p on p.id = l.provider_id
    where l.created_at > now() - interval '30 days'
    group by 1 order by 2 desc;
   ```
   Call the providers at the top of that list who are still on `free`.
5. **Do not launch the marketplace.** Tayara owns buy/sell in Tunisia. The
   tables are there if you ever want it; the focus is worth more.

### Numbers to keep an eye on

| Metric | Where | Why |
|---|---|---|
| Leads per active provider per month | `leads` | Under ~3 and nobody will pay |
| Free → paid conversion | `subscriptions` vs providers on free | The business |
| Unlock rate | `leads.contact_unlocked` | Low means lead quality is poor |
| `won` rate | `leads.status` | Feeds reviews, which feed trust |
| Reveals per client | `audit_log` where `action='reveal_contact'` | Spots scraping |

---

## Troubleshooting

| Symptom | Cause |
|---|---|
| Provider does not appear in search | `onboarding_completed` is false — the profile form sets it on save. Also needs at least one active service to match a category filter. |
| "permission denied for table profiles" on save | The code tried to write a column users are not granted (`role`, `is_verified`, a counter). That is the escalation guard working. |
| Payment stuck on `pending` | The webhook never arrived or failed. Supabase → Edge Functions → `konnect-webhook` → Logs. |
| `amount_mismatch` in the audit log | The amount Konnect reports differs from the plan price. Someone tampered with the checkout, or you changed the price mid-payment. |
| Phone number not showing to a client | `reveal-contact` not deployed, or the provider never saved a phone number. |
| Arabic search misses obvious words | The word is not in that category's `keywords` array. Add it: `update categories set keywords = keywords || '{new_word}' where slug = '...';` |
