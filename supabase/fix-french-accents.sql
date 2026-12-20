-- Win Nalqa: restore French accents in seeded reference data.
-- Seed data was ASCII-stripped; UI strings are already fixed in src/i18n/fr.js.
-- Safe to run repeatedly.

update public.categories set name_fr = case slug
  when 'electricite' then 'Électricité'
  when 'batiment' then 'Bâtiment et maçonnerie'
  when 'etancheite' then 'Étanchéité et rénovation'
  when 'metallerie' then 'Métallerie et aluminium'
  when 'mecanique-auto' then 'Mécanique auto'
  when 'electromenager' then 'Électroménager'
  when 'telephone-informatique' then 'Téléphone et informatique'
  when 'menage' then 'Ménage et nettoyage'
  when 'demenagement' then 'Déménagement'
  when 'coiffure-beaute' then 'Coiffure et beauté'
  when 'traiteur' then 'Traiteur et pâtisserie'
  when 'evenementiel' then 'Événementiel et photo'
  when 'soins-domicile' then 'Soins à domicile'
  else name_fr end
where slug in ('electricite','batiment','etancheite','metallerie','mecanique-auto',
  'electromenager','telephone-informatique','menage','demenagement',
  'coiffure-beaute','traiteur','evenementiel','soins-domicile');

update public.wilayas set name_fr = case id
  when 8 then 'Béja' when 21 then 'Kébili'
  when 22 then 'Gabès' when 23 then 'Médenine' else name_fr end
where id in (8,21,22,23);

update public.plans set tagline_fr='Démarrez sans frais',
  features_fr=array['Profil public','Visible dans les résultats','3 contacts clients par mois']
  where code='free';
update public.plans set tagline_fr='Pour l’artisan régulier',
  features_fr=array['20 contacts clients par mois','Badge vérifié','Meilleur classement','5 services et 8 photos','Statistiques du profil']
  where code='essential';
update public.plans set tagline_fr='Contacts clients illimités',
  features_fr=array['Contacts clients illimités','Badge vérifié','Priorité de classement','1 boost de 7 jours par mois','15 services et 20 photos','Support WhatsApp']
  where code='pro';
update public.plans set tagline_fr='En tête des résultats',
  features_fr=array['En tête des résultats dans votre gouvernorat','Pendant 7 jours']
  where code='boost_7d';
