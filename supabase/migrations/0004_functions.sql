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
