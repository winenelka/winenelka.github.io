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
