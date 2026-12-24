-- Encouragements entre binômes (défis à deux et duels).
-- Le bouton « Encourager » appelle la fonction rappels-push, qui vérifie que
-- les deux personnes sont bien dans le même défi en cours, envoie une vraie
-- notification au binôme et garde une trace ici (affichée dans son défi).
-- Personne ne peut écrire dans cette table depuis l'app : seule la fonction
-- (clé serveur) ajoute des lignes. Le destinataire peut seulement marquer
-- un encouragement comme vu.

create table if not exists public.defi_encouragements (
  id          bigserial primary key,
  kind        text not null check (kind in ('defi', 'duel')),
  defi_id     uuid not null,
  from_id     uuid not null references auth.users(id) on delete cascade,
  to_id       uuid not null references auth.users(id) on delete cascade,
  message_key text not null,
  pushed      boolean not null default false,
  created_at  timestamptz not null default now(),
  seen_at     timestamptz
);
create index if not exists defi_encouragements_to_idx on public.defi_encouragements(to_id, created_at desc);
create index if not exists defi_encouragements_defi_idx on public.defi_encouragements(defi_id, from_id, created_at desc);

alter table public.defi_encouragements enable row level security;

drop policy if exists "Mes encouragements" on public.defi_encouragements;
create policy "Mes encouragements" on public.defi_encouragements
  for select using (auth.uid() = to_id or auth.uid() = from_id);

drop policy if exists "Admin encouragements" on public.defi_encouragements;
create policy "Admin encouragements" on public.defi_encouragements
  for select using (public.is_admin());

drop policy if exists "Marquer vu" on public.defi_encouragements;
create policy "Marquer vu" on public.defi_encouragements
  for update using (auth.uid() = to_id) with check (auth.uid() = to_id);

-- Le destinataire ne peut changer que seen_at.
create or replace function public.defi_encouragements_seul_vu()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.kind is distinct from old.kind or new.defi_id is distinct from old.defi_id
       or new.from_id is distinct from old.from_id or new.to_id is distinct from old.to_id
       or new.message_key is distinct from old.message_key or new.pushed is distinct from old.pushed
       or new.created_at is distinct from old.created_at then
      raise exception 'Seul « vu » peut être modifié';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists defi_encouragements_seul_vu on public.defi_encouragements;
create trigger defi_encouragements_seul_vu before update on public.defi_encouragements
  for each row execute function public.defi_encouragements_seul_vu();

notify pgrst, 'reload schema';
