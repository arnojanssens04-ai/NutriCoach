-- Cap Santé — suivi du poids (pesées rapides + tendance), rythme de perte,
-- repas favoris et préférence d'affichage du poids.
-- À exécuter une fois dans Supabase > SQL Editor. Idempotent.

create table if not exists public.pesees (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  date       date not null default current_date,
  poids      numeric(5,2) not null check (poids between 25 and 400),
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

alter table public.pesees enable row level security;

drop policy if exists "Mes pesees" on public.pesees;
create policy "Mes pesees" on public.pesees
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Admin acces total pesees" on public.pesees;
create policy "Admin acces total pesees" on public.pesees
  for all using (is_admin());

alter table public.profiles add column if not exists rythme_perte text not null default 'standard';
alter table public.profiles drop constraint if exists profiles_rythme_perte_check;
alter table public.profiles add constraint profiles_rythme_perte_check
  check (rythme_perte in ('doux', 'standard', 'soutenu'));

alter table public.profiles add column if not exists repas_favoris jsonb not null default '[]'::jsonb;
alter table public.profiles add column if not exists masquer_poids boolean not null default false;

notify pgrst, 'reload schema';
