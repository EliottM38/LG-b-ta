-- À appliquer après vérification des autres politiques effectives de la base.
-- Une catégorie historique reste un seul tag ; plusieurs tags sont séparés par des virgules.
begin;
-- La contrainte existante a été vérifiée sur le projet de production.
alter table public.staff drop constraint staff_role_check;
alter table public.staff add constraint staff_role_check
check (role in ('president','vice_president','administrateur','gestionnaire_parc','comptable'));
create or replace function public.lg_staff_role_autorise(roles_autorises text[])
returns boolean language sql stable security definer set search_path = public as $$
 select exists (select 1 from public.staff where auth_user_id = (select auth.uid()) and coalesce(actif,true)
 and (role = any(roles_autorises) or (role in ('administrateur','vice_president') and 'president' = any(roles_autorises))));
$$;
-- Les administrateurs et vice-présidents disposent des mêmes autorisations que
-- le président ; cette fonction est également utilisée par les politiques existantes.
create or replace function public.has_active_staff_role(allowed_roles text[])
returns boolean language sql stable security definer set search_path = public as $$
 select exists (select 1 from public.staff where auth_user_id = (select auth.uid()) and actif = true
 and (role = any(allowed_roles) or (role in ('administrateur','vice_president') and 'president' = any(allowed_roles))));
$$;
alter table public.articles enable row level security;
drop policy if exists "site_articles_read" on public.articles;
drop policy if exists "site_articles_manage" on public.articles;
drop policy if exists "site_articles_location_read" on public.articles;
drop policy if exists "site_articles_location_manage" on public.articles;
create policy "site_articles_read" on public.articles for select to authenticated
using (public.has_active_staff_role(array['president','vice_president','administrateur']));
create policy "site_articles_manage" on public.articles for all to authenticated
using (public.has_active_staff_role(array['president','vice_president','administrateur']))
with check (public.has_active_staff_role(array['president','vice_president','administrateur']));
create policy "site_articles_location_read" on public.articles for select to authenticated
using (public.has_active_staff_role(array['gestionnaire_parc']) and coalesce(categorie,'') ~* '(^|,)\s*location\s*(,|$)');
create policy "site_articles_location_manage" on public.articles for all to authenticated
using (public.has_active_staff_role(array['gestionnaire_parc']) and coalesce(categorie,'') ~* '(^|,)\s*location\s*(,|$)')
with check (public.has_active_staff_role(array['gestionnaire_parc']) and coalesce(categorie,'') ~* '(^|,)\s*location\s*(,|$)');
-- Les politiques permissives existantes ne peuvent pas élargir l’accès du gestionnaire.
drop policy if exists "site_articles_location_guard" on public.articles;
create policy "site_articles_location_guard" on public.articles as restrictive for all to authenticated
using (not public.has_active_staff_role(array['gestionnaire_parc']) or coalesce(categorie,'') ~* '(^|,)\s*location\s*(,|$)')
with check (not public.has_active_staff_role(array['gestionnaire_parc']) or coalesce(categorie,'') ~* '(^|,)\s*location\s*(,|$)');
-- Une règle restrictive s'applique en plus de toutes les politiques permissives.
-- Les factures accèdent aux contacts limités via /api/location-members.
do $$ declare t text; begin
 for t in select unnest(array['membres','interimaires','objectifs','historique','agenda_events','cloud_files','messages']) loop
  execute format('drop policy if exists manager_location_only on public.%I',t);
  execute format('create policy manager_location_only on public.%I as restrictive for all to authenticated using (not public.has_active_staff_role(array[''gestionnaire_parc''])) with check (not public.has_active_staff_role(array[''gestionnaire_parc'']))',t);
 end loop;
end $$;
drop policy if exists manager_location_only on public.form_statuts;
create policy manager_location_only on public.form_statuts as restrictive for all to authenticated
using (not public.has_active_staff_role(array['gestionnaire_parc']) or form_type='sal')
with check (not public.has_active_staff_role(array['gestionnaire_parc']) or form_type='sal');
drop policy if exists manager_location_photos on public.parc_photos;
create policy manager_location_photos on public.parc_photos as restrictive for all to authenticated
using (not public.has_active_staff_role(array['gestionnaire_parc']) or cle not like 'site:%')
with check (not public.has_active_staff_role(array['gestionnaire_parc']) or cle not like 'site:%');
drop policy if exists manager_location_storage on storage.objects;
create policy manager_location_storage on storage.objects as restrictive for all to authenticated
using (not public.has_active_staff_role(array['gestionnaire_parc']) or (bucket_id='parc-photos' and name not like 'site-%' and (name not like 'articles/%' or owner_id=auth.uid()::text)) or (bucket_id='factures-images' and name like 'factures/%'))
with check (not public.has_active_staff_role(array['gestionnaire_parc']) or (bucket_id='parc-photos' and name not like 'site-%' and (name not like 'articles/%' or owner_id=auth.uid()::text)) or (bucket_id='factures-images' and name like 'factures/%'));
commit;
