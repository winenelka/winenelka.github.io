-- =====================================================================
-- 0002_monetization — the part that earns money.
--
-- Model: PROVIDERS PAY. Clients are free forever, because demand is what
-- makes a provider subscription worth buying. A free provider still
-- receives leads but sees the client's phone number masked; unlocking a
-- lead consumes monthly quota, and quota is what the plans sell.
-- =====================================================================

do $$ begin
  create type public.subscription_status as enum ('pending','active','grace','expired','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pending','succeeded','failed','refunded','expired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.lead_channel as enum ('call','whatsapp','form','request');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.lead_status as enum ('new','seen','accepted','won','lost','spam');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------- plans
-- Prices in TND. duration_days = 0 means a non-recurring add-on (boost).
-- lead_quota = null means unlimited.
create table if not exists public.plans (
  code             text primary key,
  name_ar          text not null,
  name_fr          text not null,
  tagline_ar       text,
  tagline_fr       text,
  price_tnd        numeric(10,3) not null check (price_tnd >= 0),
  duration_days    integer not null check (duration_days >= 0),
  lead_quota       integer check (lead_quota is null or lead_quota >= 0),
  rank_weight      integer not null default 0,     -- higher = shown first
  shows_badge      boolean not null default false,
  max_services     smallint not null default 3,
  max_photos       smallint not null default 3,
  included_boosts  smallint not null default 0,
  features_ar      text[] not null default '{}',
  features_fr      text[] not null default '{}',
  is_addon         boolean not null default false,
  is_active        boolean not null default true,
  sort_order       integer not null default 0
);

-- --------------------------------------------------------- subscriptions
create table if not exists public.subscriptions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  plan_code          text not null references public.plans(code),
  status             public.subscription_status not null default 'pending',
  starts_at          timestamptz not null default now(),
  ends_at            timestamptz not null,
  -- quota window; rolls forward monthly for long plans
  period_started_at  timestamptz not null default now(),
  leads_unlocked     integer not null default 0,
  auto_renew         boolean not null default false,
  cancelled_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists subscriptions_user_idx on public.subscriptions(user_id, status, ends_at desc);
-- One active subscription per provider.
create unique index if not exists subscriptions_one_active_idx
  on public.subscriptions(user_id) where status in ('active','grace');

-- -------------------------------------------------------------- payments
create table if not exists public.payments (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles(id) on delete cascade,
  subscription_id      uuid references public.subscriptions(id) on delete set null,
  plan_code            text not null references public.plans(code),
  amount_tnd           numeric(10,3) not null check (amount_tnd >= 0),
  currency             text not null default 'TND',
  gateway              text not null default 'konnect',
  -- gateway's own identifier. Unique so a replayed webhook cannot be
  -- processed twice.
  gateway_payment_ref  text unique,
  status               public.payment_status not null default 'pending',
  method               text,
  failure_reason       text,
  gateway_payload      jsonb,
  paid_at              timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists payments_user_idx   on public.payments(user_id, created_at desc);
create index if not exists payments_status_idx on public.payments(status, created_at desc);

-- ----------------------------------------------------------------- leads
-- A lead is a real buying intent captured from the client side. This is the
-- product a provider is paying for, so it is recorded even for free
-- providers (with the phone withheld).
create table if not exists public.leads (
  id                uuid primary key default gen_random_uuid(),
  provider_id       uuid not null references public.profiles(id) on delete cascade,
  client_id         uuid references public.profiles(id) on delete set null,
  service_id        uuid references public.services(id) on delete set null,
  category_id       uuid references public.categories(id) on delete set null,
  channel           public.lead_channel not null default 'form',
  client_name       text,
  client_phone      text,
  wilaya_id         smallint references public.wilayas(id),
  message           text,
  status            public.lead_status not null default 'new',
  -- set true once the provider spends quota (or holds an unlimited plan)
  contact_unlocked  boolean not null default false,
  unlocked_at       timestamptz,
  provider_note     text,
  value_tnd         numeric(10,3),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists leads_provider_idx on public.leads(provider_id, created_at desc);
create index if not exists leads_client_idx   on public.leads(client_id, created_at desc);
create index if not exists leads_status_idx   on public.leads(provider_id, status);

-- ---------------------------------------------------------------- boosts
-- Paid top placement inside one category and one wilaya for a short window.
create table if not exists public.boosts (
  id          uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  wilaya_id   smallint references public.wilayas(id) on delete cascade,
  payment_id  uuid references public.payments(id) on delete set null,
  weight      integer not null default 100,
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz not null,
  created_at  timestamptz not null default now()
);
create index if not exists boosts_active_idx on public.boosts(category_id, wilaya_id, ends_at desc);

-- ------------------------------------------------- client job requests
-- A client posts a job; subscribed providers can see it and respond.
create table if not exists public.job_requests (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.profiles(id) on delete cascade,
  category_id   uuid references public.categories(id) on delete set null,
  title         text not null,
  description   text not null,
  wilaya_id     smallint references public.wilayas(id),
  delegation_id integer references public.delegations(id),
  budget_tnd    numeric(10,3) check (budget_tnd >= 0),
  needed_at     timestamptz,
  status        text not null default 'open' check (status in ('open','assigned','closed','cancelled')),
  responses     integer not null default 0,
  search_doc    text,
  expires_at    timestamptz not null default (now() + interval '30 days'),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists job_requests_open_idx on public.job_requests(status, category_id, wilaya_id, created_at desc);
