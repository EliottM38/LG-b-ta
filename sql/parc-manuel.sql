-- Nouveau parc autonome. Aucun transfert des anciennes données.
begin;
create table if not exists public.parc_vehicules (
 id uuid primary key default gen_random_uuid(),
 ref text not null unique check (length(trim(ref)) between 1 and 80),
 marque text not null check (length(trim(marque)) between 1 and 100),
 modele text not null check (length(trim(modele)) between 1 and 100),
 categorie text not null check (categorie in ('Minibus','Midibus','Standards','Articulés','BHNS','LE & Cars')),
 moteur text not null default '', annee text not null default '',
 places text not null default '', portes text not null default '', clim text not null default '',
 accessibilite text not null default '', options text not null default '', conso text not null default '',
 statut text not null check (statut in ('Disponible','Réservé','En location','En préparation','Aux ateliers','Indisponible')),
 retour date, etat_tech integer check (etat_tech between 0 and 100),
 etat_int integer check (etat_int between 0 and 100), km integer check (km >= 0),
 publie boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.parc_vehicules enable row level security;
revoke all on public.parc_vehicules from anon, authenticated;
grant select, insert, update, delete on public.parc_vehicules to authenticated;
drop policy if exists parc_staff on public.parc_vehicules;
create policy parc_staff on public.parc_vehicules for all to authenticated
using (public.has_active_staff_role(array['president','vice_president','gestionnaire_parc']))
with check (public.has_active_staff_role(array['president','vice_president','gestionnaire_parc']));
commit;
