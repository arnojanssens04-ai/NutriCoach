-- Cap Santé · Notes privées de l'équipe sur un patient (fiche patient admin)
-- À coller dans Supabase > SQL Editor > Run. Peut être relancé sans risque.
-- Seuls les comptes admin peuvent lire, écrire ou supprimer ces notes.
-- Les patients n'y ont jamais accès, même pour leur propre fiche.
create table if not exists public.notes_admin (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_id uuid default auth.uid() references auth.users(id) on delete set null,
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists notes_admin_user_idx on public.notes_admin (user_id, created_at desc);

alter table public.notes_admin enable row level security;
drop policy if exists "Admin notes lecture" on public.notes_admin;
drop policy if exists "Admin notes ajout" on public.notes_admin;
drop policy if exists "Admin notes suppression" on public.notes_admin;
create policy "Admin notes lecture" on public.notes_admin for select using (public.is_admin());
create policy "Admin notes ajout" on public.notes_admin for insert with check (public.is_admin() and author_id = auth.uid());
create policy "Admin notes suppression" on public.notes_admin for delete using (public.is_admin());

revoke all on public.notes_admin from anon;
grant select, insert, delete on public.notes_admin to authenticated;
