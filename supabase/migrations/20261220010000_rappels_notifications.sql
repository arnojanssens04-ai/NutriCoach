-- Cap Santé — rappels par notification (téléphone) et e-mail de secours.
-- À exécuter une fois dans Supabase > SQL Editor. Idempotent.
-- La planification horaire (pg_cron) est dans un bloc séparé du guide
-- d'installation, car elle contient le secret du cron.

-- Abonnements push : un par appareil / navigateur.
create table if not exists public.push_subscriptions (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now(),
  last_ok_at  timestamptz
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;
drop policy if exists "Mes abonnements push" on public.push_subscriptions;
create policy "Mes abonnements push" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Admin abonnements push" on public.push_subscriptions;
create policy "Admin abonnements push" on public.push_subscriptions
  for select using (is_admin());

-- Journal des rappels envoyés (évite les doublons, limite la fréquence).
create table if not exists public.rappels_log (
  id        bigserial primary key,
  user_id   uuid not null references auth.users(id) on delete cascade,
  kind      text not null,
  canal     text not null default 'push',
  sent_on   date not null default current_date,
  sent_at   timestamptz not null default now(),
  unique (user_id, kind, sent_on)
);
alter table public.rappels_log enable row level security;
drop policy if exists "Mes rappels" on public.rappels_log;
create policy "Mes rappels" on public.rappels_log for select using (auth.uid() = user_id);
drop policy if exists "Admin rappels" on public.rappels_log;
create policy "Admin rappels" on public.rappels_log for select using (is_admin());

-- Préférences de rappels de chaque utilisateur.
alter table public.profiles add column if not exists rappels jsonb not null
  default '{"pesee":true,"repas":true,"bilan":true,"email":true}'::jsonb;

notify pgrst, 'reload schema';
