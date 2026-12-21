insert into public.categories (slug, name_ar, name_fr, icon, sort_order, is_regulated, keywords)
values ('recolte-olives', 'جني الزيتون', 'Cueillette des olives', 'leaf', 235, false,
  array['جني الزيتون','زيتون','جني','عمال فلاحة','موسم الزيتون','cueillette olives','olives','recolte','ouvrier agricole'])
on conflict (slug) do nothing;
