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
