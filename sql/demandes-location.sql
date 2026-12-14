-- À exécuter dans le projet Supabase partagé avant déploiement.
create table if not exists public.demandes_location (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  pseudo_jeu text not null,
  pseudo_forum text not null,
  forfait text not null check (forfait in ('Standard', 'Ultimate')),
  deja_loues integer not null check (deja_loues >= 0),
  date_debut date not null,
  date_fin date not null,
  vehicules jsonb not null,
  estimation jsonb,
  statut text not null default 'En attente' check (statut in ('En attente', 'En cours', 'Traité', 'Refusé'))
);
alter table public.demandes_location enable row level security;
revoke all on public.demandes_location from anon, authenticated;

-- Nombre d’intérimaires déjà loués, utilisé pour le quota Ultimate.
alter table public.interimaires add column if not exists deja_interimaires integer not null default 0 check (deja_interimaires >= 0);

-- Demandes S.A.L. et exploitation / financement envoyées depuis le site.
create table if not exists public.demandes_services (
 id bigint generated always as identity primary key,
 created_at timestamptz not null default now(),
 type text not null check (type in ('sal','pole')),
 reponses jsonb not null,
 estimation jsonb,
 statut text not null default 'En attente' check (statut in ('En attente','En cours','Traité','Refusé'))
);
alter table public.demandes_services enable row level security;
revoke all on public.demandes_services from anon, authenticated;
