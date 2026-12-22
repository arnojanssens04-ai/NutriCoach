-- Cap Santé — suivi de l'eau bue (un total par jour et par utilisateur).
-- À exécuter une fois dans Supabase > SQL Editor. Idempotent.
create table if not exists public.hydratation (
  user_id    uuid not null references auth.users(id) on delete cascade,
  date       date not null default current_date,
  ml         integer not null default 0 check (ml between 0 and 10000),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);
alter table public.hydratation enable row level security;
drop policy if exists "Mon hydratation" on public.hydratation;
create policy "Mon hydratation" on public.hydratation
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Admin hydratation" on public.hydratation;
create policy "Admin hydratation" on public.hydratation for select using (is_admin());
notify pgrst, 'reload schema';
