-- =====================================================================
-- وين نلقى؟ / Win Nalqa — complete schema, generated file
--
-- This is every file in supabase/migrations/ concatenated in order, so it
-- can be pasted into the Supabase SQL Editor in one go. It is safe to run
-- more than once.
--
-- Do not hand-edit this file: edit the migration it came from and
-- regenerate with
--     cat supabase/migrations/*.sql > supabase-schema.sql
-- (keeping this header).
-- =====================================================================

-- =====================================================================
-- وين نلقى؟ / Win Nalqa — 0001_foundation
-- Reference data, identity, catalogue.
-- Run migrations in order: 0001 -> 0006.
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------- enums
do $$ begin
  create type public.account_role as enum ('client','provider','admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.availability_status as enum ('available','busy','unavailable');
exception when duplicate_object then null; end $$;

-- Tiered trust. Tunisian artisans rarely have an online footprint, so trust
-- is built in steps rather than a single binary "verified" flag.
do $$ begin
  create type public.verification_level as enum ('none','phone','identity','background_check');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.price_unit as enum ('fixed','hour','day','m2','visit','quote');
exception when duplicate_object then null; end $$;

-- --------------------------------------------------------- reference geo
create table if not exists public.wilayas (
  id        smallint primary key,
  code      text not null unique,
  name_ar   text not null,
  name_fr   text not null,
  latitude  double precision,
  longitude double precision
);

create table if not exists public.delegations (
  id        serial primary key,
  wilaya_id smallint not null references public.wilayas(id) on delete cascade,
  name_ar   text not null,
  name_fr   text not null,
  unique (wilaya_id, name_fr)
);
create index if not exists delegations_wilaya_idx on public.delegations(wilaya_id);

-- ------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  role                 public.account_role not null default 'client',
  slug                 text unique,
  display_name         text,
  first_name           text,
  last_name            text,
  avatar_url           text,
  headline_ar          text,
  headline_fr          text,
  bio_ar               text,
  bio_fr               text,
  locale               text not null default 'ar' check (locale in ('ar','fr')),
  wilaya_id            smallint references public.wilayas(id),
  delegation_id        integer  references public.delegations(id),
  sector               text,
  latitude             double precision,
  longitude            double precision,
  service_radius_km    smallint not null default 15 check (service_radius_km between 1 and 300),
  experience_years     smallint check (experience_years between 0 and 70),
  availability         public.availability_status not null default 'unavailable',
  -- trust (admin / server controlled only — see 0004 column grants)
  verification_level   public.verification_level not null default 'none',
  is_verified          boolean not null default false,
  phone_verified       boolean not null default false,
  is_blocked           boolean not null default false,
  blocked_reason       text,
  -- denormalised counters maintained by triggers
  rating_avg           numeric(3,2) not null default 0,
  rating_count         integer not null default 0,
  leads_received       integer not null default 0,
  profile_views        integer not null default 0,
  completed_jobs       integer not null default 0,
  onboarding_completed boolean not null default false,
  accepted_terms_at    timestamptz,
  search_doc           text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists profiles_role_idx     on public.profiles(role) where not is_blocked;
create index if not exists profiles_location_idx on public.profiles(wilaya_id, delegation_id);
create index if not exists profiles_rating_idx   on public.profiles(rating_avg desc, rating_count desc);
create index if not exists profiles_search_idx   on public.profiles using gin (search_doc gin_trgm_ops);

-- Contact details live apart from the publicly readable profile and are only
-- released through the reveal-contact Edge Function.
create table if not exists public.private_contacts (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  phone       text,
  whatsapp    text,
  email       text,
  address     text,
  updated_at  timestamptz not null default now()
);

-- ----------------------------------------------------------- categories
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name_ar     text not null,
  name_fr     text not null,
  parent_id   uuid references public.categories(id) on delete set null,
  icon        text,
  -- Arabic, French and Arabizi spellings people actually type.
  keywords    text[] not null default '{}',
  is_active   boolean not null default true,
  is_regulated boolean not null default false, -- health, legal: extra checks
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists categories_active_idx on public.categories(is_active, sort_order);

-- ------------------------------------------------------------- services
create table if not exists public.services (
  id                uuid primary key default gen_random_uuid(),
  provider_id       uuid not null references public.profiles(id) on delete cascade,
  category_id       uuid not null references public.categories(id),
  title_ar          text not null,
  title_fr          text,
  description_ar    text,
  description_fr    text,
  tasks             text[] not null default '{}',
  price_from        numeric(10,3) check (price_from >= 0),
  price_to          numeric(10,3) check (price_to >= 0),
  price_unit        public.price_unit not null default 'quote',
  emergency_service boolean not null default false,
  is_active         boolean not null default true,
  search_doc        text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint price_range_valid check (price_to is null or price_from is null or price_to >= price_from)
);
create index if not exists services_category_idx on public.services(category_id) where is_active;
create index if not exists services_provider_idx on public.services(provider_id);
create index if not exists services_search_idx   on public.services using gin (search_doc gin_trgm_ops);

create table if not exists public.provider_media (
  id           uuid primary key default gen_random_uuid(),
  provider_id  uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  caption      text,
  media_type   text not null default 'portfolio' check (media_type in ('portfolio','certificate','avatar')),
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists provider_media_idx on public.provider_media(provider_id, sort_order);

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

-- =====================================================================
-- 0003_trust_and_content — reviews, moderation, notifications, market.
-- =====================================================================

-- --------------------------------------------------------------- reviews
-- A review must descend from a lead the provider marked 'won'. There is no
-- client-supplied "service_completed" flag to forge.
create table if not exists public.reviews (
  id           uuid primary key default gen_random_uuid(),
  lead_id      uuid not null unique references public.leads(id) on delete cascade,
  provider_id  uuid not null references public.profiles(id) on delete cascade,
  client_id    uuid not null references public.profiles(id) on delete cascade,
  rating       smallint not null check (rating between 1 and 5),
  punctuality  smallint check (punctuality between 1 and 5),
  price_fairness smallint check (price_fairness between 1 and 5),
  comment      text,
  photo_path   text,
  provider_reply text,
  is_hidden    boolean not null default false,
  created_at   timestamptz not null default now(),
  constraint no_self_review check (client_id <> provider_id)
);
create index if not exists reviews_provider_idx on public.reviews(provider_id, created_at desc) where not is_hidden;

-- ------------------------------------------------------------- favorites
create table if not exists public.favorites (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid references public.profiles(id) on delete cascade,
  listing_id  uuid,
  created_at  timestamptz not null default now(),
  constraint favorite_has_target check (provider_id is not null or listing_id is not null)
);
create unique index if not exists favorites_provider_uniq on public.favorites(user_id, provider_id) where provider_id is not null;
create unique index if not exists favorites_listing_uniq  on public.favorites(user_id, listing_id)  where listing_id is not null;

-- --------------------------------------------------------------- reports
create table if not exists public.reports (
  id                 uuid primary key default gen_random_uuid(),
  reporter_id        uuid not null references public.profiles(id) on delete cascade,
  reported_user_id   uuid references public.profiles(id) on delete cascade,
  reported_service_id uuid references public.services(id) on delete cascade,
  reported_listing_id uuid,
  reported_review_id uuid references public.reviews(id) on delete cascade,
  reason             text not null check (reason in ('fake','scam','abusive','wrong_category','unreachable','price_gouging','other')),
  details            text,
  status             text not null default 'pending' check (status in ('pending','investigating','resolved','dismissed')),
  admin_notes        text,
  created_at         timestamptz not null default now(),
  resolved_at        timestamptz
);
create index if not exists reports_status_idx on public.reports(status, created_at desc);

-- --------------------------------------------------------- notifications
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null default 'general',
  title_ar    text not null,
  title_fr    text,
  body_ar     text,
  body_fr     text,
  link        text,
  related_id  uuid,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

-- ------------------------------------------------------------ audit log
create table if not exists public.audit_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles(id) on delete set null,
  action      text not null,
  table_name  text,
  record_id   uuid,
  metadata    jsonb,
  ip_address  text,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index if not exists audit_log_user_idx   on public.audit_log(user_id, created_at desc);
create index if not exists audit_log_action_idx on public.audit_log(action, created_at desc);

-- ------------------------------------------------------- rate limiting
-- Server-side counter used by Edge Functions to throttle abuse (contact
-- reveals, lead creation, checkout attempts) per user or per IP.
create table if not exists public.rate_limits (
  bucket      text primary key,
  hits        integer not null default 0,
  window_start timestamptz not null default now()
);

-- ----------------------------------------------------------- marketplace
create table if not exists public.marketplace_listings (
  id          uuid primary key default gen_random_uuid(),
  seller_id   uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  description text not null,
  price_tnd   numeric(10,3) not null check (price_tnd >= 0),
  category    text not null,
  condition   text not null default 'used' check (condition in ('new','used','refurbished')),
  wilaya_id   smallint references public.wilayas(id),
  delegation_id integer references public.delegations(id),
  image_paths text[] not null default '{}',
  status      text not null default 'active' check (status in ('pending','active','sold','hidden','removed')),
  views       integer not null default 0,
  search_doc  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists marketplace_active_idx on public.marketplace_listings(status, created_at desc);
create index if not exists marketplace_search_idx  on public.marketplace_listings using gin (search_doc gin_trgm_ops);

-- =====================================================================
-- 0004_functions — business logic that must not live in the browser.
-- =====================================================================

-- ------------------------------------------------- text normalisation
-- Tunisians type the same word three ways: "سبّاك", "sabbak", "plombier".
-- Arabic diacritics, alef/ya/ta-marbuta variants and French accents are all
-- folded so one index serves every spelling.
create or replace function public.normalize_text(t text)
returns text
language sql
immutable
parallel safe
as $$
  select lower(
    translate(
      translate(
        regexp_replace(
          coalesce(t, ''),
          '[' || E'ًٌٍَُِّْٰٕٓٔـ' || ']',
          '', 'g'
        ),
        E'أإآٱىئؤةکگ',
        E'ااااييوهكك'
      ),
      'àâäáãåçèéêëìíîïñòóôöõùúûüýÿœæ',
      'aaaaaaceeeeiiiinooooouuuuyyoa'
    )
  );
$$;

-- ------------------------------------------------------------ helpers
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.slugify(t text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    lower(translate(coalesce(t,''), 'àâäáãåçèéêëìíîïñòóôöõùúûüýÿ ', 'aaaaaaceeeeiiiinooooouuuuyy-')),
    '[^a-z0-9\-]+', '-', 'g'));
$$;

-- --------------------------------------------- signup -> profile row
-- Without this a new account has no profile and nothing downstream works.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_role public.account_role;
  v_name text;
begin
  -- The client may ask for 'client' or 'provider' only. 'admin' is never
  -- accepted from user metadata.
  v_role := case lower(coalesce(new.raw_user_meta_data->>'role',''))
              when 'provider' then 'provider'::public.account_role
              else 'client'::public.account_role
            end;
  v_name := nullif(trim(coalesce(new.raw_user_meta_data->>'display_name',
                                 new.raw_user_meta_data->>'full_name', '')), '');

  insert into public.profiles (id, role, display_name, locale, phone_verified)
  values (
    new.id,
    v_role,
    v_name,
    case lower(coalesce(new.raw_user_meta_data->>'locale','ar')) when 'fr' then 'fr' else 'ar' end,
    new.phone_confirmed_at is not null
  )
  on conflict (id) do nothing;

  insert into public.private_contacts (user_id, email, phone)
  values (new.id, new.email, new.phone)
  on conflict (user_id) do nothing;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- --------------------------------------------- search doc maintenance
create or replace function public.refresh_profile_search()
returns trigger language plpgsql as $$
declare v_cats text;
begin
  select string_agg(c.name_ar || ' ' || c.name_fr || ' ' || array_to_string(c.keywords,' '), ' ')
    into v_cats
  from public.services s join public.categories c on c.id = s.category_id
  where s.provider_id = new.id and s.is_active;

  new.slug := coalesce(new.slug,
    nullif(public.slugify(new.display_name), '') || '-' || substr(new.id::text, 1, 6));
  new.search_doc := public.normalize_text(concat_ws(' ',
    new.display_name, new.first_name, new.last_name,
    new.headline_ar, new.headline_fr, new.bio_ar, new.bio_fr, new.sector, v_cats));
  return new;
end $$;

drop trigger if exists profiles_search_trg on public.profiles;
create trigger profiles_search_trg before insert or update on public.profiles
  for each row execute function public.refresh_profile_search();

drop trigger if exists profiles_touch_trg on public.profiles;
create trigger profiles_touch_trg before update on public.profiles
  for each row execute function public.touch_updated_at();

create or replace function public.refresh_service_search()
returns trigger language plpgsql as $$
declare v_cat text;
begin
  select c.name_ar || ' ' || c.name_fr || ' ' || array_to_string(c.keywords,' ')
    into v_cat from public.categories c where c.id = new.category_id;
  new.search_doc := public.normalize_text(concat_ws(' ',
    new.title_ar, new.title_fr, new.description_ar, new.description_fr,
    array_to_string(new.tasks,' '), v_cat));
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists services_search_trg on public.services;
create trigger services_search_trg before insert or update on public.services
  for each row execute function public.refresh_service_search();

create or replace function public.refresh_listing_search()
returns trigger language plpgsql as $$
begin
  new.search_doc := public.normalize_text(concat_ws(' ', new.title, new.description, new.category));
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists listing_search_trg on public.marketplace_listings;
create trigger listing_search_trg before insert or update on public.marketplace_listings
  for each row execute function public.refresh_listing_search();

create or replace function public.refresh_request_search()
returns trigger language plpgsql as $$
begin
  new.search_doc := public.normalize_text(concat_ws(' ', new.title, new.description));
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists request_search_trg on public.job_requests;
create trigger request_search_trg before insert or update on public.job_requests
  for each row execute function public.refresh_request_search();

-- ------------------------------------------------- rating recomputation
create or replace function public.recompute_provider_rating()
returns trigger language plpgsql security definer set search_path = public
as $$
declare v_provider uuid := coalesce(new.provider_id, old.provider_id);
begin
  update public.profiles p set
    rating_avg = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r
                            where r.provider_id = v_provider and not r.is_hidden), 0),
    rating_count = (select count(*) from public.reviews r
                     where r.provider_id = v_provider and not r.is_hidden)
  where p.id = v_provider;
  return null;
end $$;

drop trigger if exists reviews_rating_trg on public.reviews;
create trigger reviews_rating_trg after insert or update or delete on public.reviews
  for each row execute function public.recompute_provider_rating();

-- =====================================================================
-- 0005_rpc — the callable surface. Quota, leads, ranking, activation.
-- =====================================================================

-- Returns the caller's effective plan: their paid plan, or 'free'.
create or replace function public.my_plan()
returns table (
  plan_code text, name_ar text, name_fr text, lead_quota integer,
  leads_used integer, shows_badge boolean, max_services smallint,
  max_photos smallint, rank_weight integer, status public.subscription_status,
  ends_at timestamptz, period_started_at timestamptz
)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sub public.subscriptions;
  v_plan public.plans;
  v_used integer;
begin
  if v_uid is null then return; end if;

  select s.* into v_sub from public.subscriptions s
   where s.user_id = v_uid and s.status in ('active','grace') and s.ends_at > now()
   order by s.ends_at desc limit 1;

  if found then
    select pl.* into v_plan from public.plans pl where pl.code = v_sub.plan_code;
    v_used := v_sub.leads_unlocked;
    if v_sub.period_started_at < now() - interval '30 days' then v_used := 0; end if;
    return query select v_plan.code, v_plan.name_ar, v_plan.name_fr, v_plan.lead_quota,
                        v_used, v_plan.shows_badge, v_plan.max_services, v_plan.max_photos,
                        v_plan.rank_weight, v_sub.status, v_sub.ends_at, v_sub.period_started_at;
  else
    select pl.* into v_plan from public.plans pl where pl.code = 'free';
    select count(*)::int into v_used from public.leads l
     where l.provider_id = v_uid and l.contact_unlocked
       and l.unlocked_at > now() - interval '30 days';
    return query select v_plan.code, v_plan.name_ar, v_plan.name_fr, v_plan.lead_quota,
                        v_used, v_plan.shows_badge, v_plan.max_services, v_plan.max_photos,
                        v_plan.rank_weight, 'expired'::public.subscription_status,
                        null::timestamptz, null::timestamptz;
  end if;
end $$;

-- ------------------------------------------------------- create a lead
-- Called by a signed-in client when they ask to contact a provider, press
-- call, or open WhatsApp. Login is required: it is the anti-spam gate and
-- it is what lets the provider see who asked.
create or replace function public.create_lead(
  p_provider uuid,
  p_service uuid default null,
  p_channel public.lead_channel default 'form',
  p_message text default null,
  p_client_phone text default null
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_client uuid := auth.uid();
  v_lead uuid;
  v_count integer;
  v_cat uuid;
begin
  if v_client is null then
    raise exception 'AUTH_REQUIRED' using errcode = '28000';
  end if;
  if v_client = p_provider then
    raise exception 'SELF_LEAD' using errcode = '22023';
  end if;

  perform 1 from public.profiles
   where id = p_provider and role = 'provider' and not is_blocked;
  if not found then
    raise exception 'PROVIDER_NOT_FOUND' using errcode = '02000';
  end if;

  -- anti-spam: 20 leads a day overall, 3 a day to the same provider
  select count(*) into v_count from public.leads
   where client_id = v_client and created_at > now() - interval '1 day';
  if v_count >= 20 then
    raise exception 'RATE_LIMIT' using errcode = '54000';
  end if;

  select count(*) into v_count from public.leads
   where client_id = v_client and provider_id = p_provider
     and created_at > now() - interval '1 day';
  if v_count >= 3 then
    raise exception 'DUPLICATE_LEAD' using errcode = '54000';
  end if;

  select category_id into v_cat from public.services where id = p_service;

  insert into public.leads (
    provider_id, client_id, service_id, category_id, channel,
    message, client_phone, client_name, wilaya_id
  ) values (
    p_provider, v_client, p_service, v_cat, p_channel,
    nullif(trim(coalesce(p_message,'')), ''),
    coalesce(nullif(trim(coalesce(p_client_phone,'')), ''),
             (select phone from public.private_contacts where user_id = v_client)),
    (select display_name from public.profiles where id = v_client),
    (select wilaya_id from public.profiles where id = v_client)
  ) returning id into v_lead;

  update public.profiles set leads_received = leads_received + 1 where id = p_provider;

  insert into public.notifications (user_id, kind, title_ar, title_fr, body_ar, body_fr, link, related_id)
  values (p_provider, 'lead',
          'طلب جديد من حريف', 'Nouvelle demande client',
          'وصلك طلب جديد. افتحه من لوحة الطلبات.',
          'Vous avez recu une nouvelle demande. Ouvrez votre tableau de bord.',
          '/dashboard/leads', v_lead);

  return v_lead;
end $$;

-- ------------------------------------------------------- unlock a lead
-- The conversion point: a free provider sees that a lead exists but not the
-- phone number. Unlocking spends monthly quota.
create or replace function public.unlock_lead(p_lead uuid)
returns table (client_name text, client_phone text, message text)
language plpgsql security definer set search_path = public
as $$
declare
  v_provider uuid := auth.uid();
  v_lead public.leads;
  v_sub public.subscriptions;
  v_plan public.plans;
  v_used integer;
begin
  if v_provider is null then
    raise exception 'AUTH_REQUIRED' using errcode = '28000';
  end if;

  select l.* into v_lead from public.leads l where l.id = p_lead;
  if not found or v_lead.provider_id <> v_provider then
    raise exception 'NOT_FOUND' using errcode = '02000';
  end if;

  if v_lead.contact_unlocked then
    return query select v_lead.client_name, v_lead.client_phone, v_lead.message;
    return;
  end if;

  select s.* into v_sub from public.subscriptions s
   where s.user_id = v_provider and s.status in ('active','grace') and s.ends_at > now()
   order by s.ends_at desc limit 1;

  if found then
    select pl.* into v_plan from public.plans pl where pl.code = v_sub.plan_code;
    if v_sub.period_started_at < now() - interval '30 days' then
      update public.subscriptions s
         set period_started_at = now(), leads_unlocked = 0
       where s.id = v_sub.id
      returning s.* into v_sub;
    end if;
    v_used := v_sub.leads_unlocked;
  else
    select pl.* into v_plan from public.plans pl where pl.code = 'free';
    select count(*)::int into v_used from public.leads l
     where l.provider_id = v_provider and l.contact_unlocked
       and l.unlocked_at > now() - interval '30 days';
  end if;

  if v_plan.lead_quota is not null and v_used >= v_plan.lead_quota then
    raise exception 'QUOTA_EXCEEDED' using errcode = '54000';
  end if;

  update public.leads l
     set contact_unlocked = true,
         unlocked_at = now(),
         status = case when l.status = 'new' then 'seen'::public.lead_status else l.status end,
         updated_at = now()
   where l.id = p_lead
  returning l.* into v_lead;

  if v_sub.id is not null then
    update public.subscriptions set leads_unlocked = leads_unlocked + 1, updated_at = now()
     where id = v_sub.id;
  end if;

  insert into public.audit_log (user_id, action, table_name, record_id, metadata)
  values (v_provider, 'unlock_lead', 'leads', p_lead,
          jsonb_build_object('plan', v_plan.code, 'used_after', v_used + 1));

  return query select v_lead.client_name, v_lead.client_phone, v_lead.message;
end $$;

-- ------------------------------------------------- ranked provider search
-- Ranking: paid plan weight, then an active boost, then rating, then
-- recency. Free providers are still listed — an empty directory sells
-- nothing — they simply rank below paying ones.
-- Dropped first: adding a parameter to a create-or-replace would leave two
-- overloads behind and PostgREST could not tell them apart.
drop function if exists public.search_providers(text, uuid, smallint, numeric, boolean, boolean, integer, integer);

create or replace function public.search_providers(
  p_query          text default null,
  p_category       uuid default null,
  p_wilaya         smallint default null,
  p_min_rating     numeric default 0,
  p_available_only boolean default false,
  p_verified_only  boolean default false,
  p_limit          integer default 24,
  p_offset         integer default 0,
  p_ids            uuid[] default null
)
returns table (
  id uuid, slug text, display_name text, avatar_url text,
  headline_ar text, headline_fr text,
  wilaya_id smallint, wilaya_ar text, wilaya_fr text,
  delegation_ar text, delegation_fr text,
  availability public.availability_status,
  is_verified boolean, verification_level public.verification_level,
  rating_avg numeric, rating_count integer, experience_years smallint,
  completed_jobs integer,
  service_titles_ar text[], service_titles_fr text[],
  price_from numeric, price_unit public.price_unit,
  has_badge boolean, is_boosted boolean, total_count bigint
)
language sql stable security definer set search_path = public
as $$
  with q as (select nullif(public.normalize_text(p_query), '') as term),
  base as (
    select
      p.id, p.slug, p.display_name, p.avatar_url, p.headline_ar, p.headline_fr,
      p.wilaya_id, w.name_ar as wilaya_ar, w.name_fr as wilaya_fr,
      d.name_ar as delegation_ar, d.name_fr as delegation_fr,
      p.availability, p.is_verified, p.verification_level,
      p.rating_avg, p.rating_count, p.experience_years, p.completed_jobs,
      p.created_at,
      coalesce(pl.rank_weight, 0) as plan_weight,
      coalesce(pl.shows_badge, false) as has_badge,
      coalesce((
        select max(b.weight) from public.boosts b
         where b.provider_id = p.id and b.ends_at > now()
           and (p_category is null or b.category_id is null or b.category_id = p_category)
           and (p_wilaya  is null or b.wilaya_id  is null or b.wilaya_id  = p_wilaya)
      ), 0) as boost_weight
    from public.profiles p
    left join public.wilayas w     on w.id = p.wilaya_id
    left join public.delegations d on d.id = p.delegation_id
    left join public.subscriptions s on s.user_id = p.id
         and s.status in ('active','grace') and s.ends_at > now()
    left join public.plans pl on pl.code = s.plan_code
    where p.role = 'provider'
      and not p.is_blocked
      and p.onboarding_completed
      and (p_ids is null or p.id = any(p_ids))
      and (p_wilaya is null or p.wilaya_id = p_wilaya)
      and p.rating_avg >= coalesce(p_min_rating, 0)
      and (not p_available_only or p.availability = 'available')
      and (not p_verified_only or p.is_verified)
      and (p_category is null or exists (
            select 1 from public.services sv
             where sv.provider_id = p.id and sv.is_active and sv.category_id = p_category))
      and (
        (select term from q) is null
        or p.search_doc like '%' || (select term from q) || '%'
        or exists (
            select 1 from public.services sv
             where sv.provider_id = p.id and sv.is_active
               and sv.search_doc like '%' || (select term from q) || '%')
      )
  ),
  priced as (
    select b.*,
      (select array_agg(sv.title_ar order by sv.created_at)
         from public.services sv where sv.provider_id = b.id and sv.is_active) as service_titles_ar,
      (select array_agg(coalesce(sv.title_fr, sv.title_ar) order by sv.created_at)
         from public.services sv where sv.provider_id = b.id and sv.is_active) as service_titles_fr,
      (select min(sv.price_from) from public.services sv
         where sv.provider_id = b.id and sv.is_active and sv.price_from is not null) as price_from,
      (select sv.price_unit from public.services sv
         where sv.provider_id = b.id and sv.is_active
         order by sv.price_from nulls last limit 1) as price_unit
    from base b
  )
  select
    id, slug, display_name, avatar_url, headline_ar, headline_fr,
    wilaya_id, wilaya_ar, wilaya_fr, delegation_ar, delegation_fr,
    availability, is_verified, verification_level,
    rating_avg, rating_count, experience_years, completed_jobs,
    coalesce(service_titles_ar, '{}'), coalesce(service_titles_fr, '{}'),
    price_from, price_unit,
    has_badge, boost_weight > 0,
    count(*) over () as total_count
  from priced
  order by
    -- A paid boost buys the top slot outright for its 7 days.
    boost_weight desc,
    -- Everything below it is a blend, on purpose. Ranking a brand-new paid
    -- provider above a 4.9-star free one would wreck client trust, and
    -- client trust is the only reason a subscription is worth buying.
    -- A plan is worth roughly as much as a strong rating history, so paying
    -- lifts you a long way without burying genuinely good free providers.
    ( plan_weight
      + least(coalesce(rating_avg, 0), 5) * 4
      + least(coalesce(rating_count, 0), 50) * 0.2
      + case when is_verified then 5 else 0 end
      + case when availability = 'available' then 2 else 0 end
    ) desc,
    rating_count desc,
    created_at desc
  limit greatest(1, least(coalesce(p_limit, 24), 60))
  offset greatest(0, coalesce(p_offset, 0));
$$;

-- ------------------------------------------------- public profile page
create or replace function public.get_provider(p_slug text)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'id', p.id,
    'slug', p.slug,
    'display_name', p.display_name,
    'avatar_url', p.avatar_url,
    'headline_ar', p.headline_ar, 'headline_fr', p.headline_fr,
    'bio_ar', p.bio_ar, 'bio_fr', p.bio_fr,
    'availability', p.availability,
    'is_verified', p.is_verified,
    'verification_level', p.verification_level,
    'rating_avg', p.rating_avg, 'rating_count', p.rating_count,
    'experience_years', p.experience_years,
    'completed_jobs', p.completed_jobs,
    'service_radius_km', p.service_radius_km,
    'wilaya_ar', w.name_ar, 'wilaya_fr', w.name_fr,
    'delegation_ar', d.name_ar, 'delegation_fr', d.name_fr,
    -- coordinates deliberately rounded to roughly 1 km
    'latitude', round(p.latitude::numeric, 2), 'longitude', round(p.longitude::numeric, 2),
    'has_badge', coalesce(pl.shows_badge, false),
    'created_at', p.created_at,
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sv.id, 'title_ar', sv.title_ar, 'title_fr', sv.title_fr,
        'description_ar', sv.description_ar, 'description_fr', sv.description_fr,
        'tasks', sv.tasks, 'price_from', sv.price_from, 'price_to', sv.price_to,
        'price_unit', sv.price_unit, 'emergency_service', sv.emergency_service,
        'category', jsonb_build_object('id', c.id, 'slug', c.slug,
                                       'name_ar', c.name_ar, 'name_fr', c.name_fr))
        order by sv.created_at)
      from public.services sv join public.categories c on c.id = sv.category_id
      where sv.provider_id = p.id and sv.is_active), '[]'::jsonb),
    'media', coalesce((
      select jsonb_agg(jsonb_build_object('path', m.storage_path, 'caption', m.caption)
                       order by m.sort_order)
      from public.provider_media m
      where m.provider_id = p.id and m.media_type = 'portfolio'), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'rating', r.rating, 'comment', r.comment, 'created_at', r.created_at,
        'provider_reply', r.provider_reply,
        'client_name', cp.display_name)
        order by r.created_at desc)
      from public.reviews r join public.profiles cp on cp.id = r.client_id
      where r.provider_id = p.id and not r.is_hidden limit 20), '[]'::jsonb)
  )
  from public.profiles p
  left join public.wilayas w on w.id = p.wilaya_id
  left join public.delegations d on d.id = p.delegation_id
  left join public.subscriptions s on s.user_id = p.id
       and s.status in ('active','grace') and s.ends_at > now()
  left join public.plans pl on pl.code = s.plan_code
  where p.slug = p_slug and p.role = 'provider' and not p.is_blocked;
$$;

create or replace function public.increment_profile_views(p_provider uuid)
returns void language sql security definer set search_path = public
as $$
  update public.profiles set profile_views = profile_views + 1 where id = p_provider;
$$;

-- --------------------------------- activation, called only by the webhook
-- Never callable from a browser: execute is granted to service_role alone
-- in 0006. A browser saying "payment succeeded" must never grant access.
create or replace function public.activate_subscription(
  p_payment_ref text,
  p_gateway_payload jsonb default '{}'::jsonb,
  p_method text default null
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_payment public.payments;
  v_plan public.plans;
  v_sub public.subscriptions;
  v_ends timestamptz;
begin
  select pm.* into v_payment from public.payments pm where pm.gateway_payment_ref = p_payment_ref;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'payment_not_found');
  end if;

  -- idempotent: a replayed webhook changes nothing
  if v_payment.status = 'succeeded' then
    return jsonb_build_object('ok', true, 'reason', 'already_processed',
                              'subscription_id', v_payment.subscription_id);
  end if;

  select pl.* into v_plan from public.plans pl where pl.code = v_payment.plan_code;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'plan_not_found');
  end if;

  update public.payments
     set status = 'succeeded', paid_at = now(), method = coalesce(p_method, method),
         gateway_payload = p_gateway_payload, updated_at = now()
   where id = v_payment.id;

  -- Add-ons (boosts) do not create a subscription.
  if v_plan.is_addon then
    insert into public.boosts (provider_id, category_id, wilaya_id, payment_id, weight, ends_at)
    select v_payment.user_id,
           (select category_id from public.services where provider_id = v_payment.user_id
             and is_active order by created_at limit 1),
           (select wilaya_id from public.profiles where id = v_payment.user_id),
           v_payment.id, 100, now() + interval '7 days';
    insert into public.notifications (user_id, kind, title_ar, title_fr, body_ar, body_fr, link)
    values (v_payment.user_id, 'billing', 'تم تفعيل الترويج', 'Boost active',
            'ملفك في أعلى النتائج لمدة 7 أيام.',
            'Votre profil est en tete des resultats pendant 7 jours.', '/dashboard');
    return jsonb_build_object('ok', true, 'reason', 'boost_activated');
  end if;

  -- Extend an existing subscription rather than overwrite it.
  select s.* into v_sub from public.subscriptions s
   where s.user_id = v_payment.user_id and s.status in ('active','grace') and s.ends_at > now()
   order by s.ends_at desc limit 1;

  if found then
    v_ends := v_sub.ends_at + make_interval(days => v_plan.duration_days);
    update public.subscriptions s
       set plan_code = v_plan.code, ends_at = v_ends, status = 'active', updated_at = now()
     where s.id = v_sub.id
    returning s.* into v_sub;
  else
    insert into public.subscriptions as s (user_id, plan_code, status, starts_at, ends_at, period_started_at)
    values (v_payment.user_id, v_plan.code, 'active', now(),
            now() + make_interval(days => v_plan.duration_days), now())
    returning s.* into v_sub;
  end if;

  update public.payments set subscription_id = v_sub.id where id = v_payment.id;

  insert into public.notifications (user_id, kind, title_ar, title_fr, body_ar, body_fr, link)
  values (v_payment.user_id, 'billing',
          'تم تفعيل اشتراكك', 'Abonnement active',
          'اشتراك ' || v_plan.name_ar || ' فعّال إلى ' || to_char(v_sub.ends_at, 'DD/MM/YYYY') || '.',
          'Abonnement ' || v_plan.name_fr || ' actif jusqu''au ' || to_char(v_sub.ends_at, 'DD/MM/YYYY') || '.',
          '/dashboard/billing');

  insert into public.audit_log (user_id, action, table_name, record_id, metadata)
  values (v_payment.user_id, 'subscription_activated', 'subscriptions', v_sub.id,
          jsonb_build_object('plan', v_plan.code, 'payment_ref', p_payment_ref,
                             'amount_tnd', v_payment.amount_tnd));

  return jsonb_build_object('ok', true, 'subscription_id', v_sub.id, 'ends_at', v_sub.ends_at);
end $$;

-- Expire what has run out. Schedule with pg_cron, or call from a daily job.
create or replace function public.expire_subscriptions()
returns integer language plpgsql security definer set search_path = public
as $$
declare v_count integer;
begin
  update public.subscriptions set status = 'expired', updated_at = now()
   where status in ('active','grace') and ends_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ---------------------------------------------------- verified reviews
-- Only the client on a lead the provider marked 'won' may review it.
create or replace function public.submit_review(
  p_lead uuid, p_rating smallint, p_comment text default null,
  p_punctuality smallint default null, p_price_fairness smallint default null
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_client uuid := auth.uid();
  v_lead public.leads;
  v_review uuid;
begin
  if v_client is null then raise exception 'AUTH_REQUIRED' using errcode = '28000'; end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'INVALID_RATING' using errcode = '22023';
  end if;

  select l.* into v_lead from public.leads l where l.id = p_lead;
  if not found or v_lead.client_id <> v_client then
    raise exception 'NOT_FOUND' using errcode = '02000';
  end if;
  if v_lead.status <> 'won' then
    raise exception 'JOB_NOT_COMPLETED' using errcode = '22023';
  end if;

  insert into public.reviews (lead_id, provider_id, client_id, rating, comment, punctuality, price_fairness)
  values (p_lead, v_lead.provider_id, v_client, p_rating,
          nullif(trim(coalesce(p_comment,'')), ''), p_punctuality, p_price_fairness)
  returning id into v_review;

  return v_review;
end $$;

-- =====================================================================
-- 0006_security — RLS, column privileges, function grants.
--
-- The v1 schema let any signed-in user run
--   update profiles set role='admin', is_verified=true where id = auth.uid()
-- from the browser console, because the policy only checked auth.uid()=id.
-- Policy subqueries are a fragile fix; column-level privileges are not. The
-- sensitive columns are simply not grantable to end users at all.
-- =====================================================================

-- ------------------------------------------------------- masked contact
create or replace function public.mask_phone(p text)
returns text language sql immutable as $$
  select case
    when p is null or length(regexp_replace(p, '[^0-9]', '', 'g')) < 4 then null
    else '••• ••• ' || right(regexp_replace(p, '[^0-9]', '', 'g'), 2)
  end;
$$;

-- ----------------------------------------------------------- enable RLS
alter table public.profiles             enable row level security;
alter table public.private_contacts     enable row level security;
alter table public.categories           enable row level security;
alter table public.services             enable row level security;
alter table public.provider_media       enable row level security;
alter table public.plans                enable row level security;
alter table public.subscriptions        enable row level security;
alter table public.payments             enable row level security;
alter table public.leads                enable row level security;
alter table public.boosts               enable row level security;
alter table public.job_requests         enable row level security;
alter table public.reviews              enable row level security;
alter table public.favorites            enable row level security;
alter table public.reports              enable row level security;
alter table public.notifications        enable row level security;
alter table public.audit_log            enable row level security;
alter table public.rate_limits          enable row level security;
alter table public.marketplace_listings enable row level security;
alter table public.wilayas              enable row level security;
alter table public.delegations          enable row level security;

-- ------------------------------------------------ baseline privileges
revoke all on all tables in schema public from anon, authenticated;

grant select on public.wilayas, public.delegations, public.categories, public.plans
  to anon, authenticated;

-- A signed-in user reads only their own profile row directly. Everyone
-- else's public data is served by search_providers() / get_provider(),
-- which never expose private columns or exact coordinates.
grant select on public.profiles to authenticated;
grant insert on public.profiles to authenticated;
grant update (
  display_name, first_name, last_name, avatar_url,
  headline_ar, headline_fr, bio_ar, bio_fr, locale,
  wilaya_id, delegation_id, sector, latitude, longitude,
  service_radius_km, experience_years, availability,
  onboarding_completed, accepted_terms_at
) on public.profiles to authenticated;
-- role, is_verified, verification_level, phone_verified, is_blocked,
-- rating_*, leads_received, completed_jobs are intentionally absent.

grant select, insert, update on public.private_contacts to authenticated;
grant select, insert, update, delete on public.services to authenticated;
grant select, insert, update, delete on public.provider_media to authenticated;
grant select on public.subscriptions, public.payments, public.boosts to authenticated;
grant select, insert, update, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.job_requests to authenticated;
grant select on public.job_requests to anon;
grant select, insert on public.reports to authenticated;
grant select, update on public.notifications to authenticated;
grant select on public.reviews to anon, authenticated;
grant update on public.reviews to authenticated;
grant select, insert, update, delete on public.marketplace_listings to authenticated;
grant select on public.marketplace_listings to anon;
-- Leads are read through the my_leads view, which masks the phone number.
-- The table itself grants SELECT only on columns that are safe to see, and
-- that grant is not optional: PostgreSQL requires SELECT privilege on any
-- column named in an UPDATE's WHERE clause, so without it a provider
-- marking a job done ("update leads set status=... where id=...") fails with
-- "permission denied for table leads".
-- client_phone and message are deliberately excluded, which is what keeps
-- the masking in my_leads meaningful.
grant select (
  id, provider_id, client_id, service_id, category_id, channel,
  client_name, status, contact_unlocked, unlocked_at,
  wilaya_id, provider_note, value_tnd, created_at, updated_at
) on public.leads to authenticated;
grant update (status, provider_note, value_tnd) on public.leads to authenticated;

-- --------------------------------------------------------- policies
drop policy if exists "categories_read" on public.categories;
create policy categories_read   on public.categories for select using (is_active or public.is_admin());
drop policy if exists "plans_read" on public.plans;
create policy plans_read        on public.plans      for select using (is_active);
drop policy if exists "wilayas_read" on public.wilayas;
create policy wilayas_read      on public.wilayas     for select using (true);
drop policy if exists "delegations_read" on public.delegations;
create policy delegations_read  on public.delegations for select using (true);

drop policy if exists "profiles_read_own" on public.profiles;
create policy profiles_read_own   on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles_insert_own" on public.profiles;
create policy profiles_insert_own on public.profiles for insert with check (id = auth.uid());
drop policy if exists "profiles_update_own" on public.profiles;
create policy profiles_update_own on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "profiles_admin_all" on public.profiles;
create policy profiles_admin_all  on public.profiles for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "contacts_own" on public.private_contacts;
create policy contacts_own on public.private_contacts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "services_read" on public.services;
create policy services_read on public.services for select
  using (is_active or provider_id = auth.uid() or public.is_admin());
drop policy if exists "services_own" on public.services;
create policy services_own  on public.services for all
  using (provider_id = auth.uid()) with check (provider_id = auth.uid());

drop policy if exists "media_read" on public.provider_media;
create policy media_read on public.provider_media for select using (true);
drop policy if exists "media_own" on public.provider_media;
create policy media_own  on public.provider_media for all
  using (provider_id = auth.uid()) with check (provider_id = auth.uid());

drop policy if exists "subs_read_own" on public.subscriptions;
create policy subs_read_own     on public.subscriptions for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "payments_read_own" on public.payments;
create policy payments_read_own on public.payments      for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "boosts_read" on public.boosts;
create policy boosts_read       on public.boosts        for select using (provider_id = auth.uid() or public.is_admin());

-- Leads: the row is reachable only by its two parties, and updates are
-- limited to the status columns granted above.
drop policy if exists "leads_parties" on public.leads;
create policy leads_parties on public.leads for select
  using (provider_id = auth.uid() or client_id = auth.uid() or public.is_admin());
drop policy if exists "leads_provider_update" on public.leads;
create policy leads_provider_update on public.leads for update
  using (provider_id = auth.uid()) with check (provider_id = auth.uid());

drop policy if exists "requests_read" on public.job_requests;
create policy requests_read on public.job_requests for select
  using (status = 'open' or client_id = auth.uid() or public.is_admin());
drop policy if exists "requests_own" on public.job_requests;
create policy requests_own  on public.job_requests for all
  using (client_id = auth.uid()) with check (client_id = auth.uid());

drop policy if exists "reviews_read" on public.reviews;
create policy reviews_read on public.reviews for select using (not is_hidden or public.is_admin());
-- Reviews are written only by submit_review(); no direct insert is granted.
drop policy if exists "reviews_provider_reply" on public.reviews;
create policy reviews_provider_reply on public.reviews for update
  using (provider_id = auth.uid())
  with check (provider_id = auth.uid());

drop policy if exists "favorites_own" on public.favorites;
create policy favorites_own on public.favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "reports_insert" on public.reports;
create policy reports_insert on public.reports for insert with check (reporter_id = auth.uid());
drop policy if exists "reports_read" on public.reports;
create policy reports_read   on public.reports for select using (reporter_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_own" on public.notifications;
create policy notifications_own on public.notifications for select using (user_id = auth.uid());
drop policy if exists "notifications_mark" on public.notifications;
create policy notifications_mark on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "listings_read" on public.marketplace_listings;
create policy listings_read on public.marketplace_listings for select
  using (status = 'active' or seller_id = auth.uid() or public.is_admin());
drop policy if exists "listings_own" on public.marketplace_listings;
create policy listings_own  on public.marketplace_listings for all
  using (seller_id = auth.uid()) with check (seller_id = auth.uid());

-- audit_log and rate_limits: no policies at all, so only service_role
-- (which bypasses RLS) can touch them.
drop policy if exists "audit_admin_read" on public.audit_log;
create policy audit_admin_read on public.audit_log for select using (public.is_admin());

-- -------------------------------------------- lead inbox with masking
-- RLS cannot hide a single column, so leads are read through this view.
-- The phone number appears only after unlock_lead() has spent quota.
create or replace view public.my_leads as
select
  l.id, l.provider_id, l.client_id, l.service_id, l.category_id, l.channel,
  l.client_name,
  case when l.contact_unlocked or l.client_id = auth.uid()
       then l.client_phone else public.mask_phone(l.client_phone) end as client_phone,
  case when l.contact_unlocked or l.client_id = auth.uid()
       then l.message else left(coalesce(l.message, ''), 48) end as message,
  l.contact_unlocked, l.status, l.value_tnd, l.provider_note,
  l.wilaya_id, w.name_ar as wilaya_ar, w.name_fr as wilaya_fr,
  s.title_ar as service_title_ar, s.title_fr as service_title_fr,
  p.display_name as provider_name, p.slug as provider_slug,
  exists (select 1 from public.reviews r where r.lead_id = l.id) as has_review,
  l.created_at, l.unlocked_at
from public.leads l
left join public.wilayas w     on w.id = l.wilaya_id
left join public.services s    on s.id = l.service_id
left join public.profiles p    on p.id = l.provider_id
where l.provider_id = auth.uid() or l.client_id = auth.uid();

grant select on public.my_leads to authenticated;

-- ------------------------------------------------------ function grants
revoke execute on function public.activate_subscription(text, jsonb, text) from public, anon, authenticated;
grant  execute on function public.activate_subscription(text, jsonb, text) to service_role;

revoke execute on function public.expire_subscriptions() from public, anon, authenticated;
grant  execute on function public.expire_subscriptions() to service_role;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

grant execute on function public.my_plan()                    to authenticated;
grant execute on function public.create_lead(uuid, uuid, public.lead_channel, text, text) to authenticated;
grant execute on function public.unlock_lead(uuid)            to authenticated;
grant execute on function public.submit_review(uuid, smallint, text, smallint, smallint) to authenticated;
grant execute on function public.increment_profile_views(uuid) to anon, authenticated;
grant execute on function public.search_providers(text, uuid, smallint, numeric, boolean, boolean, integer, integer, uuid[])
  to anon, authenticated;
grant execute on function public.get_provider(text) to anon, authenticated;
grant execute on function public.normalize_text(text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.mask_phone(text) to authenticated;

-- ------------------------------------------------------------- storage
-- Buckets: avatars (public read), portfolio (public read), market (public
-- read), documents (private — CIN, bulletin n3; admin review only).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars',   'avatars',   true,  2097152,  array['image/jpeg','image/png','image/webp']),
  ('portfolio', 'portfolio', true,  5242880,  array['image/jpeg','image/png','image/webp']),
  ('market',    'market',    true,  5242880,  array['image/jpeg','image/png','image/webp']),
  ('documents', 'documents', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

-- Each user may only write inside a folder named after their own user id,
-- so nobody can overwrite or delete another person's files.
drop policy if exists "public read images" on storage.objects;
create policy "public read images" on storage.objects for select
  using (bucket_id in ('avatars','portfolio','market'));

drop policy if exists "own folder write" on storage.objects;
create policy "own folder write" on storage.objects for insert to authenticated
  with check (
    bucket_id in ('avatars','portfolio','market','documents')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "own folder update" on storage.objects;
create policy "own folder update" on storage.objects for update to authenticated
  using (bucket_id in ('avatars','portfolio','market','documents')
         and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "own folder delete" on storage.objects;
create policy "own folder delete" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','portfolio','market','documents')
         and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "documents admin read" on storage.objects;
create policy "documents admin read" on storage.objects for select to authenticated
  using (bucket_id = 'documents'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- =====================================================================
-- 0007_seed — reference data. Safe to re-run.
-- =====================================================================

-- --------------------------------------------------- 24 wilayas (2024)
insert into public.wilayas (id, code, name_ar, name_fr, latitude, longitude) values
 (1,'TN-11','تونس','Tunis',36.8065,10.1815),
 (2,'TN-12','أريانة','Ariana',36.8625,10.1956),
 (3,'TN-13','بن عروس','Ben Arous',36.7533,10.2189),
 (4,'TN-14','منوبة','Manouba',36.8081,10.0963),
 (5,'TN-21','نابل','Nabeul',36.4561,10.7376),
 (6,'TN-22','زغوان','Zaghouan',36.4029,10.1429),
 (7,'TN-23','بنزرت','Bizerte',37.2744,9.8739),
 (8,'TN-31','باجة','Beja',36.7256,9.1817),
 (9,'TN-32','جندوبة','Jendouba',36.5011,8.7803),
 (10,'TN-33','الكاف','Le Kef',36.1742,8.7049),
 (11,'TN-34','سليانة','Siliana',36.0849,9.3708),
 (12,'TN-41','القيروان','Kairouan',35.6781,10.0963),
 (13,'TN-42','القصرين','Kasserine',35.1676,8.8365),
 (14,'TN-43','سيدي بوزيد','Sidi Bouzid',35.0382,9.4858),
 (15,'TN-51','سوسة','Sousse',35.8256,10.6411),
 (16,'TN-52','المنستير','Monastir',35.7780,10.8262),
 (17,'TN-53','المهدية','Mahdia',35.5047,11.0622),
 (18,'TN-61','صفاقس','Sfax',34.7406,10.7603),
 (19,'TN-71','قفصة','Gafsa',34.4250,8.7842),
 (20,'TN-72','توزر','Tozeur',33.9197,8.1335),
 (21,'TN-73','قبلي','Kebili',33.7044,8.9690),
 (22,'TN-81','قابس','Gabes',33.8815,10.0982),
 (23,'TN-82','مدنين','Medenine',33.3549,10.5055),
 (24,'TN-83','تطاوين','Tataouine',32.9297,10.4518)
on conflict (id) do update
  set name_ar = excluded.name_ar, name_fr = excluded.name_fr,
      latitude = excluded.latitude, longitude = excluded.longitude;

-- ------------------------------------- principal delegations per wilaya
insert into public.delegations (wilaya_id, name_ar, name_fr) values
 (1,'تونس المدينة','Tunis Medina'),(1,'باب البحر','Bab Bhar'),(1,'باب سويقة','Bab Souika'),
 (1,'المرسى','La Marsa'),(1,'قرطاج','Carthage'),(1,'سيدي بوسعيد','Sidi Bou Said'),
 (1,'الكرم','Le Kram'),(1,'حلق الوادي','La Goulette'),(1,'المنزه','El Menzah'),
 (1,'حي الخضراء','Cite El Khadra'),(1,'باردو','Le Bardo'),(1,'الزهور','Ezzouhour'),
 (1,'السيجومي','Sijoumi'),(1,'الكبارية','El Kabaria'),(1,'سيدي حسين','Sidi Hassine'),
 (1,'جبل الجلود','Djebel Jelloud'),(1,'العمران','El Omrane'),(1,'العمران الأعلى','El Omrane Superieur'),
 (2,'أريانة المدينة','Ariana Ville'),(2,'سكرة','Soukra'),(2,'رواد','Raoued'),
 (2,'حي التضامن','Cite Ettadhamen'),(2,'المنيهلة','Mnihla'),(2,'قلعة الأندلس','Kalaat El Andalous'),
 (2,'سيدي ثابت','Sidi Thabet'),
 (3,'بن عروس','Ben Arous'),(3,'المروج','El Mourouj'),(3,'حمام الأنف','Hammam Lif'),
 (3,'رادس','Rades'),(3,'مقرين','Megrine'),(3,'المحمدية','Mohamedia'),
 (3,'فوشانة','Fouchana'),(3,'مرناق','Mornag'),(3,'حمام الشط','Hammam Chatt'),
 (3,'بومهل','Bou Mhel'),(3,'الزهراء','Ezzahra'),
 (4,'منوبة','Manouba'),(4,'دوار هيشر','Douar Hicher'),(4,'الطبربة','Tebourba'),
 (4,'وادي الليل','Oued Ellil'),(4,'الجديدة','El Jedida'),(4,'برج العامري','Borj El Amri'),
 (5,'نابل','Nabeul'),(5,'الحمامات','Hammamet'),(5,'دار شعبان','Dar Chaabane'),
 (5,'بني خيار','Beni Khiar'),(5,'قربة','Korba'),(5,'منزل تميم','Menzel Temime'),
 (5,'سليمان','Soliman'),(5,'قليبية','Kelibia'),(5,'بوعرقوب','Bou Argoub'),(5,'قرمبالية','Grombalia'),
 (6,'زغوان','Zaghouan'),(6,'الفحص','El Fahs'),(6,'الناظور','Ennadhour'),(6,'بئر مشارقة','Bir Mcherga'),
 (7,'بنزرت الشمالية','Bizerte Nord'),(7,'بنزرت الجنوبية','Bizerte Sud'),(7,'منزل بورقيبة','Menzel Bourguiba'),
 (7,'ماطر','Mateur'),(7,'رأس الجبل','Ras Jebel'),(7,'العالية','El Alia'),(7,'سجنان','Sejnane'),
 (8,'باجة الشمالية','Beja Nord'),(8,'باجة الجنوبية','Beja Sud'),(8,'مجاز الباب','Medjez El Bab'),
 (8,'تستور','Testour'),(8,'نفزة','Nefza'),
 (9,'جندوبة','Jendouba'),(9,'بوسالم','Bou Salem'),(9,'طبرقة','Tabarka'),
 (9,'عين دراهم','Ain Draham'),(9,'غار الدماء','Ghardimaou'),(9,'فرنانة','Fernana'),
 (10,'الكاف الشرقية','Le Kef Est'),(10,'الكاف الغربية','Le Kef Ouest'),(10,'الدهماني','Dahmani'),
 (10,'تاجروين','Tajerouine'),(10,'ساقية سيدي يوسف','Sakiet Sidi Youssef'),
 (11,'سليانة الشمالية','Siliana Nord'),(11,'سليانة الجنوبية','Siliana Sud'),
 (11,'مكثر','Maktar'),(11,'بوعرادة','Bou Arada'),(11,'قعفور','Gaafour'),
 (12,'القيروان الشمالية','Kairouan Nord'),(12,'القيروان الجنوبية','Kairouan Sud'),
 (12,'حفوز','Haffouz'),(12,'الوسلاتية','Oueslatia'),(12,'السبيخة','Sbikha'),(12,'بوحجلة','Bou Hajla'),
 (13,'القصرين الشمالية','Kasserine Nord'),(13,'القصرين الجنوبية','Kasserine Sud'),
 (13,'سبيطلة','Sbeitla'),(13,'فريانة','Feriana'),(13,'تالة','Thala'),(13,'فوسانة','Foussana'),
 (14,'سيدي بوزيد الشرقية','Sidi Bouzid Est'),(14,'سيدي بوزيد الغربية','Sidi Bouzid Ouest'),
 (14,'الرقاب','Regueb'),(14,'المكناسي','Meknassi'),(14,'جلمة','Jelma'),(14,'بن عون','Ben Oun'),
 (15,'سوسة المدينة','Sousse Medina'),(15,'سوسة جوهرة','Sousse Jaouhara'),(15,'سوسة الرياض','Sousse Riadh'),
 (15,'حمام سوسة','Hammam Sousse'),(15,'القلعة الكبرى','Kalaa Kebira'),(15,'القلعة الصغرى','Kalaa Seghira'),
 (15,'مساكن','Msaken'),(15,'النفيضة','Enfidha'),(15,'أكودة','Akouda'),(15,'سيدي بوعلي','Sidi Bou Ali'),
 (16,'المنستير','Monastir'),(16,'المكنين','Moknine'),(16,'جمال','Jemmal'),
 (16,'قصر هلال','Ksar Hellal'),(16,'صيادة','Sayada'),(16,'بنبلة','Bembla'),
 (16,'طبلبة','Teboulba'),(16,'الوردانين','Ouerdanine'),
 (17,'المهدية','Mahdia'),(17,'قصور الساف','Ksour Essef'),(17,'الشابة','Chebba'),
 (17,'السواسي','Souassi'),(17,'ملولش','Melloulech'),(17,'بومرداس','Boumerdes'),
 (18,'صفاقس المدينة','Sfax Ville'),(18,'ساقية الزيت','Sakiet Ezzit'),(18,'ساقية الدائر','Sakiet Eddaier'),
 (18,'صفاقس الغربية','Sfax Ouest'),(18,'صفاقس الجنوبية','Sfax Sud'),(18,'طينة','Thyna'),
 (18,'العامرة','El Amra'),(18,'جبنيانة','Jebeniana'),(18,'المحرس','Mahres'),
 (18,'قرمدة','Gremda'),(18,'عقارب','Agareb'),(18,'بئر علي بن خليفة','Bir Ali Ben Khelifa'),
 (19,'قفصة الشمالية','Gafsa Nord'),(19,'قفصة الجنوبية','Gafsa Sud'),(19,'المتلوي','Metlaoui'),
 (19,'الرديف','Redeyef'),(19,'أم العرائس','Moulares'),(19,'السند','Sened'),
 (20,'توزر','Tozeur'),(20,'نفطة','Nefta'),(20,'دقاش','Degache'),(20,'تمغزة','Tameghza'),
 (21,'قبلي الشمالية','Kebili Nord'),(21,'قبلي الجنوبية','Kebili Sud'),(21,'دوز','Douz'),(21,'سوق الأحد','Souk Lahad'),
 (22,'قابس المدينة','Gabes Medina'),(22,'قابس الغربية','Gabes Ouest'),(22,'قابس الجنوبية','Gabes Sud'),
 (22,'غنوش','Ghannouche'),(22,'مارث','Mareth'),(22,'الحامة','El Hamma'),(22,'مطماطة','Matmata'),
 (23,'مدنين','Medenine'),(23,'جرجيس','Zarzis'),(23,'جربة حومة السوق','Djerba Houmt Souk'),
 (23,'جربة ميدون','Djerba Midoun'),(23,'جربة أجيم','Djerba Ajim'),(23,'بن قردان','Ben Guerdane'),
 (24,'تطاوين الشمالية','Tataouine Nord'),(24,'تطاوين الجنوبية','Tataouine Sud'),
 (24,'غمراسن','Ghomrassen'),(24,'رمادة','Remada'),(24,'بئر الأحمر','Bir Lahmar')
on conflict (wilaya_id, name_fr) do nothing;

-- ------------------------------------------------------------ categories
-- `keywords` carries Arabic, French and Arabizi spellings so that one
-- search box answers "سباك", "plombier" and "sabbak" alike.
insert into public.categories (slug, name_ar, name_fr, icon, sort_order, is_regulated, keywords) values
 ('plomberie','سباكة','Plomberie','droplets',10,false,
   array['سباكة','سباك','سبّاك','تسريب','حنفية','سخان','قساطل','plombier','plomberie','fuite','tuyau','chauffe-eau','sanitaire','sabbak','plombi']),
 ('electricite','كهرباء','Electricite','zap',20,false,
   array['كهرباء','كهربائي','تيار','انارة','لوحة كهربائية','electricien','electricite','panne','disjoncteur','cablage','kahraba','kahrabai']),
 ('climatisation','تكييف وتبريد','Climatisation et froid','wind',30,false,
   array['تكييف','مكيف','تبريد','ثلاجة','مجمد','climatiseur','clim','climatisation','froid','frigo','congelateur','mkayef','klim']),
 ('batiment','بناء ومقاولات','Batiment et maconnerie','hammer',40,false,
   array['بناء','بنّاء','مقاول','بلاط','جبس','خرسانة','macon','maconnerie','batiment','carrelage','platre','beton','benna','blata']),
 ('etancheite','عزل وترميم','Etancheite et renovation','umbrella',50,false,
   array['عزل','رطوبة','ترميم','سطح','تسرب مياه','etancheite','infiltration','humidite','renovation','toiture']),
 ('peinture','دهان','Peinture','paintbrush',60,false,
   array['دهان','دهّان','صباغة','طلاء','peintre','peinture','enduit','facade','dahan','sbagha']),
 ('menuiserie','نجارة','Menuiserie','ruler',70,false,
   array['نجارة','نجار','خشب','مطبخ','أبواب','menuisier','menuiserie','bois','cuisine','placard','najjar','khchab']),
 ('metallerie','حدادة وألمنيوم','Metallerie et aluminium','wrench',80,false,
   array['حدادة','حداد','لحام','ألمنيوم','حديد','soudure','soudeur','ferronnerie','aluminium','metallerie','haddad']),
 ('vitrerie','زجاج ومرايا','Vitrerie','square',90,false,
   array['زجاج','مرايا','بلّور','vitrier','vitre','vitrerie','miroir','zjaj']),
 ('serrurerie','أقفال ومفاتيح','Serrurerie','key',100,false,
   array['قفل','مفتاح','أقفال','باب مسدود','serrurier','serrurerie','cle','serrure','mefteh']),
 ('mecanique-auto','ميكانيك سيارات','Mecanique auto','car',110,false,
   array['ميكانيك','ميكانيكي','سيارة','كرهبة','تبديل الزيت','فرامل','mecanicien','mecanique','voiture','vidange','freins','diagnostic','karhba']),
 ('electromenager','صيانة أجهزة منزلية','Electromenager','washing-machine',120,false,
   array['غسالة','آلة غسيل','فرن','مكنة','صيانة','تصليح','machine a laver','four','electromenager','reparation','lave-linge','ghassala']),
 ('telephone-informatique','هواتف وإعلامية','Telephone et informatique','smartphone',130,false,
   array['هاتف','تليفون','شاشة','كمبيوتر','حاسوب','برمجة','telephone','portable','gsm','ecran','ordinateur','pc','informatique']),
 ('menage','تنظيف المنازل','Menage et nettoyage','sparkles',140,false,
   array['تنظيف','خدامة','تنظيف منازل','تنظيف مكاتب','femme de menage','menage','nettoyage','repassage','tanzif','khdema']),
 ('demenagement','نقل الأثاث','Demenagement','truck',150,false,
   array['نقل','نقل أثاث','شاحنة','تحويل','demenagement','transport','camion','manutention','naql']),
 ('jardinage','فلاحة وحدائق','Jardinage et agriculture','sprout',160,false,
   array['حديقة','فلاحة','تقليم','عشب','بئر','jardinier','jardinage','elagage','tonte','agriculture','arrosage']),
 ('piscine','مسابح','Piscines','waves',170,false,
   array['مسبح','صيانة مسبح','piscine','entretien piscine','filtration','masbah']),
 ('coiffure-beaute','حلاقة وتجميل','Coiffure et beaute','scissors',180,false,
   array['حلاقة','حلاق','تجميل','مكياج','عناية بالشعر','حنة','coiffeur','coiffeuse','coiffure','maquillage','esthetique','onglerie','hallak']),
 ('couture','خياطة','Couture','shirt',190,false,
   array['خياطة','خياط','تعديل','ثوب','فستان','couturiere','couture','retouche','robe','khayat']),
 ('traiteur','طبخ وحلويات','Traiteur et patisserie','chef-hat',200,false,
   array['طبخ','طباخ','حلويات','مملحات','أعراس','traiteur','cuisine','patisserie','gateau','mariage','halwa']),
 ('evenementiel','تنظيم حفلات وتصوير','Evenementiel et photo','camera',210,false,
   array['تصوير','مصور','عرس','دي جي','سونو','photographe','photo','video','dj','sonorisation','mariage','evenementiel']),
 ('cours-particuliers','دروس خصوصية','Cours particuliers','graduation-cap',220,false,
   array['دروس','أستاذ','رياضيات','فيزياء','فرنسية','انجليزية','باكالوريا','cours','prof','soutien scolaire','maths','physique','francais','anglais','bac']),
 ('soins-domicile','رعاية صحية بالمنزل','Soins a domicile','heart-pulse',230,true,
   array['تمريض','ممرض','ممرضة','رعاية','حقن','مرافق صحي','علاج طبيعي','infirmier','infirmiere','soins a domicile','injection','kinesitherapie','garde malade']),
 ('services-pro','خدمات إدارية ومحاسبة','Services administratifs','briefcase',240,true,
   array['محاسب','ترجمة','تصريح','أوراق','مساعدة إدارية','comptable','comptabilite','traduction','declaration','administratif'])
on conflict (slug) do update
  set name_ar = excluded.name_ar, name_fr = excluded.name_fr,
      keywords = excluded.keywords, icon = excluded.icon,
      sort_order = excluded.sort_order, is_regulated = excluded.is_regulated;

-- ---------------------------------------------------------------- plans
-- Pricing in TND. The free tier stays: an empty directory converts nobody.
insert into public.plans (code, name_ar, name_fr, tagline_ar, tagline_fr, price_tnd, duration_days,
                          lead_quota, rank_weight, shows_badge, max_services, max_photos,
                          included_boosts, is_addon, sort_order, features_ar, features_fr) values
 ('free','مجاني','Gratuit','ابدأ بلا مصاريف','Demarrez sans frais',
   0, 30, 3, 0, false, 2, 3, 0, false, 10,
   array['ملف مهني عمومي','ظهور في نتائج البحث','3 أرقام حرفاء في الشهر'],
   array['Profil public','Visible dans les resultats','3 contacts clients par mois']),
 ('essential','أساسي','Essentiel','للحرفي اللي يخدم بانتظام','Pour l artisan regulier',
   19, 30, 20, 10, true, 5, 8, 0, false, 20,
   array['20 رقم حريف في الشهر','شارة موثّق','ترتيب أعلى في النتائج','5 خدمات و8 صور','إحصائيات الملف'],
   array['20 contacts clients par mois','Badge verifie','Meilleur classement','5 services et 8 photos','Statistiques du profil']),
 ('pro','محترف','Pro','أرقام حرفاء بلا حدود','Contacts clients illimites',
   39, 30, null, 20, true, 15, 20, 1, false, 30,
   array['أرقام حرفاء بلا حدود','شارة موثّق','أولوية في الترتيب','ترويج 7 أيام كل شهر','15 خدمة و20 صورة','دعم عبر واتساب'],
   array['Contacts clients illimites','Badge verifie','Priorite de classement','1 boost de 7 jours par mois','15 services et 20 photos','Support WhatsApp']),
 ('pro_quarter','محترف 3 أشهر','Pro 3 mois','وفّر شهر','Un mois offert',
   99, 90, null, 20, true, 15, 20, 3, false, 40,
   array['كل مزايا محترف','3 أشهر بسعر شهرين ونصف','3 ترويجات'],
   array['Tous les avantages Pro','3 mois au prix de 2,5','3 boosts inclus']),
 ('pro_year','محترف سنوي','Pro annuel','وفّر شهرين','Deux mois offerts',
   390, 365, null, 25, true, 25, 40, 12, false, 50,
   array['كل مزايا محترف','سنة كاملة بسعر 10 أشهر','12 ترويجاً','أولوية الدعم'],
   array['Tous les avantages Pro','12 mois au prix de 10','12 boosts inclus','Support prioritaire']),
 ('boost_7d','ترويج 7 أيام','Boost 7 jours','في أعلى النتائج','En tete des resultats',
   15, 0, null, 100, false, 0, 0, 0, true, 60,
   array['أعلى نتائج البحث في ولايتك ومجالك','لمدة 7 أيام'],
   array['En tete des resultats dans votre gouvernorat','Pendant 7 jours'])
on conflict (code) do update
  set name_ar = excluded.name_ar, name_fr = excluded.name_fr,
      tagline_ar = excluded.tagline_ar, tagline_fr = excluded.tagline_fr,
      price_tnd = excluded.price_tnd, duration_days = excluded.duration_days,
      lead_quota = excluded.lead_quota, rank_weight = excluded.rank_weight,
      shows_badge = excluded.shows_badge, max_services = excluded.max_services,
      max_photos = excluded.max_photos, included_boosts = excluded.included_boosts,
      features_ar = excluded.features_ar, features_fr = excluded.features_fr,
      is_addon = excluded.is_addon, sort_order = excluded.sort_order;

-- -------------------------------------------------------- first admin
-- After signing up with your own email, run once:
--   update public.profiles set role = 'admin'
--    where id = (select id from auth.users where email = 'you@example.com');

