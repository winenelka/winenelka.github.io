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
