insert into public.categories (slug, name_ar, name_fr, icon, sort_order, is_regulated, keywords)
values ('formation', 'مراكز تكوين', 'Centres de formation', 'graduation-cap', 225, false,
  array['تكوين','مركز تكوين','لغات','إعلامية','شهادة','formation','centre de formation','langues','informatique','certification','cours'])
on conflict (slug) do nothing;
