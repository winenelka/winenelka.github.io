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
