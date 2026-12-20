# Edge Functions

| Function | Auth | Purpose |
|---|---|---|
| `create-checkout` | user JWT | Reads the plan price from the database, opens a Konnect payment, records a `pending` row in `payments`, returns `pay_url`. |
| `konnect-webhook` | **none** (`--no-verify-jwt`) | Re-reads the payment from Konnect, checks the amount against the stored plan price, then calls `activate_subscription()`. Idempotent. |
| `reveal-contact` | user JWT | Returns a provider's phone/WhatsApp to a signed-in client, records the lead, writes an audit row. Rate limited per user and per IP. |

## Deploy

```bash
supabase link --project-ref YOUR_PROJECT_REF

supabase secrets set \
  KONNECT_API_KEY=xxxxx \
  KONNECT_WALLET_ID=xxxxx \
  KONNECT_ENV=sandbox \
  PUBLIC_SITE_URL=https://your-site.netlify.app \
  ALLOWED_ORIGINS=https://your-site.netlify.app,http://localhost:5173

supabase functions deploy create-checkout
supabase functions deploy reveal-contact
supabase functions deploy konnect-webhook --no-verify-jwt
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are injected
by the platform — do not set them yourself, and never put the service-role key
in a `VITE_*` variable.

## Rules that must not be relaxed

1. **Prices come from `public.plans`, never from the request body.** Otherwise
   a client can buy the yearly plan for one millime.
2. **The webhook never trusts its query string.** `payment_ref` identifies the
   payment; `verifyPayment()` decides whether it was paid.
3. **The amount is compared to the stored plan price** before activation.
4. **`activate_subscription()` is granted to `service_role` only.** A browser
   claiming success must never be able to grant a subscription.
5. **Switch `KONNECT_ENV` to `production` only after a sandbox payment has
   activated a subscription end to end.**
