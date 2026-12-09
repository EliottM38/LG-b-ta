-- Crédits facultatifs, modifiables depuis l’espace de gestion.
alter table public.parc_photos add column if not exists credit text not null default '';
alter table public.articles add column if not exists image_credit text not null default '';
