-- Aliments à vérifier : retenir « C'est correct » (espace admin, page Contenus).
-- verifie_valeurs = empreinte des valeurs au moment du contrôle : si l'aliment est
-- modifié ensuite, l'empreinte ne correspond plus et il revient dans la liste.

alter table public.aliments_custom
  add column if not exists verifie_le timestamptz,
  add column if not exists verifie_par uuid,
  add column if not exists verifie_valeurs text;

-- Seul un admin peut marquer un aliment comme vérifié.
create or replace function public.aliments_custom_verif_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.verifie_le := null; new.verifie_par := null; new.verifie_valeurs := null;
    else
      new.verifie_le := old.verifie_le; new.verifie_par := old.verifie_par; new.verifie_valeurs := old.verifie_valeurs;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists aliments_custom_verif_admin on public.aliments_custom;
create trigger aliments_custom_verif_admin
  before insert or update on public.aliments_custom
  for each row execute function public.aliments_custom_verif_admin();

-- Les admins peuvent corriger et supprimer n'importe quel aliment de la liste.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'aliments_custom' and policyname = 'Admin corrige aliments') then
    create policy "Admin corrige aliments" on public.aliments_custom for update using (public.is_admin()) with check (public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'aliments_custom' and policyname = 'Admin supprime aliments') then
    create policy "Admin supprime aliments" on public.aliments_custom for delete using (public.is_admin());
  end if;
end $$;
