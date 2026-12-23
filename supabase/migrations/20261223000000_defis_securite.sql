-- ════════════════════════════════════════════════════════════════════
-- Cap Santé · Sécurité des défis (seul, entraide, duel)
-- À coller dans Supabase > SQL Editor > Run. Peut être relancé sans
-- risque : chaque élément remplace l'ancien.
--
-- Ce que ça protège, maintenant que les défis sont ouverts à tous :
--   1. Un seul défi en cours à la fois par personne (seul, entraide ou duel).
--   2. « Rejoindre » vérifie tout côté serveur et date le début du défi
--      à l'heure de Bruxelles.
--   3. Personne ne peut modifier le modèle, la date de début, le binôme
--      ou le code d'un défi, ni rouvrir un défi terminé.
--   4. Un défi en cours ne peut pas être supprimé (seule une invitation
--      en attente peut l'être, par celui qui l'a créée).
--   5. Les points d'un duel restent entre 0 et 1 par jour, et la
--      progression ne s'écrit que pour soi, dans la période du défi,
--      tant que le défi est en cours.
-- Les comptes admin gardent tous les droits (outils de test).
-- ════════════════════════════════════════════════════════════════════

-- ── Outils ───────────────────────────────────────────────────────────
create or replace function public.cs_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.cs_today_be() returns date
language sql stable as $$
  select (now() at time zone 'Europe/Brussels')::date;
$$;

-- Vrai pour un appel venant directement de l'app par un compte non admin.
-- Faux pour les fonctions serveur (rejoindre…), le SQL Editor et les admins.
create or replace function public.cs_client_limite() returns boolean
language sql stable as $$
  select current_user in ('authenticated', 'anon') and not public.cs_is_admin();
$$;

-- Ai-je un défi en cours (ou une invitation de moins de 10 minutes) ?
-- Ne regarde que le compte connecté : impossible de sonder celui d'un autre.
drop function if exists public.cs_defi_en_cours(uuid, uuid);
create or replace function public.cs_mon_defi_en_cours() returns boolean
language sql stable security definer set search_path = public as $$
  with moi as (select auth.uid() as p_uid)
  select exists (select 1 from public.solo_challenges, moi
                 where user_id = p_uid and status = 'active')
      or exists (select 1 from public.duo_challenges, moi
                 where (creator_id = p_uid or partner_id = p_uid)
                   and (status = 'active' or (status = 'pending' and created_at > now() - interval '10 minutes')))
      or exists (select 1 from public.duo_combats, moi
                 where (creator_id = p_uid or partner_id = p_uid)
                   and (status = 'active' or (status = 'pending' and created_at > now() - interval '10 minutes')));
$$;

-- ── 1. Création d'un défi ────────────────────────────────────────────
create or replace function public.cs_defis_avant_creation() returns trigger
language plpgsql set search_path = public as $$
begin
  if not public.cs_client_limite() then return new; end if;

  if tg_table_name = 'solo_challenges' then
    if new.user_id is distinct from auth.uid() then
      raise exception 'Défi : compte invalide' using errcode = '42501';
    end if;
    if new.status is distinct from 'active'
       or new.start_date is null or abs(new.start_date - public.cs_today_be()) > 1 then
      raise exception 'Défi : un défi seul commence aujourd''hui' using errcode = '42501';
    end if;
  else
    if new.creator_id is distinct from auth.uid() then
      raise exception 'Défi : compte invalide' using errcode = '42501';
    end if;
    if new.status is distinct from 'pending' or new.partner_id is not null then
      raise exception 'Défi : une invitation commence toujours « en attente »' using errcode = '42501';
    end if;
    if tg_table_name = 'duo_combats' then
      if new.duration_days is null or new.duration_days not in (3, 5, 7) then
        raise exception 'Duel : durée de 3, 5 ou 7 jours' using errcode = '42501';
      end if;
    end if;
  end if;

  if public.cs_mon_defi_en_cours() then
    raise exception 'Un défi est déjà en cours : terminez-le avant d''en commencer un nouveau.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ── 2. Modification d'un défi à deux (entraide ou duel) ──────────────
create or replace function public.cs_defis_duo_avant_modif() returns trigger
language plpgsql set search_path = public as $$
declare
  moi uuid := auth.uid();
  libres text[] := array['status', 'finished_at', 'abandoned_by', 'creator_notified_join'];
  finaux text[];
  n jsonb := to_jsonb(new);
  o jsonb := to_jsonb(old);
begin
  if not public.cs_client_limite() then return new; end if;

  if moi is null or moi not in (old.creator_id, coalesce(old.partner_id, old.creator_id)) then
    raise exception 'Défi : accès refusé' using errcode = '42501';
  end if;
  -- Tout le reste (modèle, binôme, code, date de début, durée…) est figé.
  if (n - libres) is distinct from (o - libres) then
    raise exception 'Défi : ces informations ne peuvent pas être modifiées' using errcode = '42501';
  end if;

  finaux := case when tg_table_name = 'duo_combats' then array['finished'] else array['succeeded', 'failed'] end;

  if new.status is distinct from old.status then
    if old.status is distinct from 'active' then
      raise exception 'Défi : ce défi n''est pas en cours' using errcode = '42501';
    end if;
    if not (new.status = any (finaux)) then
      raise exception 'Défi : statut non autorisé' using errcode = '42501';
    end if;
  end if;

  if (n ->> 'finished_at') is distinct from (o ->> 'finished_at') then
    if (o ->> 'finished_at') is not null or (n ->> 'finished_at') is null
       or not (new.status = any (finaux))
       or (n ->> 'finished_at')::timestamptz not between now() - interval '10 minutes' and now() + interval '10 minutes' then
      raise exception 'Défi : date de fin non autorisée' using errcode = '42501';
    end if;
  end if;

  if (n ->> 'abandoned_by') is distinct from (o ->> 'abandoned_by') then
    if (o ->> 'abandoned_by') is not null or (n ->> 'abandoned_by') is distinct from moi::text then
      raise exception 'Défi : abandon non autorisé' using errcode = '42501';
    end if;
  end if;

  if (n ->> 'creator_notified_join') is distinct from (o ->> 'creator_notified_join') and moi <> old.creator_id then
    raise exception 'Défi : accès refusé' using errcode = '42501';
  end if;
  return new;
end $$;

-- Seule une invitation en attente peut être supprimée, par son créateur.
create or replace function public.cs_defis_duo_avant_suppression() returns trigger
language plpgsql set search_path = public as $$
begin
  if not public.cs_client_limite() then return old; end if;
  if old.status is distinct from 'pending' or old.creator_id is distinct from auth.uid() then
    raise exception 'Défi : un défi commencé ne peut pas être supprimé (utilisez « Abandonner »)' using errcode = '42501';
  end if;
  return old;
end $$;

-- ── 3. Modification d'un défi seul ───────────────────────────────────
create or replace function public.cs_defis_solo_avant_modif() returns trigger
language plpgsql set search_path = public as $$
declare
  libres text[] := array['status', 'finished_at', 'abandoned_at'];
begin
  if not public.cs_client_limite() then return new; end if;
  if old.user_id is distinct from auth.uid() then
    raise exception 'Défi : accès refusé' using errcode = '42501';
  end if;
  if (to_jsonb(new) - libres) is distinct from (to_jsonb(old) - libres) then
    raise exception 'Défi : ces informations ne peuvent pas être modifiées' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if old.status is distinct from 'active' or new.status not in ('succeeded', 'failed', 'abandoned') then
      raise exception 'Défi : statut non autorisé' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- Suppression réservée aux admins (l'app n'en a pas besoin).
create or replace function public.cs_defis_bloquer_suppression() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.cs_client_limite() then
    raise exception 'Suppression non autorisée' using errcode = '42501';
  end if;
  return old;
end $$;

-- ── 4. Progression jour par jour ─────────────────────────────────────
create or replace function public.cs_defis_progres_avant_ecriture() returns trigger
language plpgsql set search_path = public as $$
declare
  moi uuid := auth.uid();
  v_statut text; v_debut date; v_createur uuid; v_binome uuid; v_duree int;
begin
  if not public.cs_client_limite() then return new; end if;
  if new.user_id is distinct from moi then
    raise exception 'Progression : on ne note que la sienne' using errcode = '42501';
  end if;

  if tg_table_name = 'duo_challenge_progress' then
    select status, start_date, creator_id, partner_id into v_statut, v_debut, v_createur, v_binome
      from public.duo_challenges where id = new.challenge_id;
    v_duree := 14;  -- le plus long défi entraide dure 7 jours : marge
    if new.metric_value is not null and (new.metric_value < 0 or new.metric_value > 5000) then
      raise exception 'Progression : valeur impossible' using errcode = '42501';
    end if;
  else
    select status, start_date, creator_id, partner_id, duration_days into v_statut, v_debut, v_createur, v_binome, v_duree
      from public.duo_combats where id = new.combat_id;
    if new.points is null or new.points < 0 or new.points > 1 then
      raise exception 'Duel : 0 ou 1 point par jour' using errcode = '42501';
    end if;
  end if;

  if v_statut is null then
    raise exception 'Progression : défi introuvable' using errcode = '42501';
  end if;
  if moi is distinct from v_createur and moi is distinct from v_binome then
    raise exception 'Progression : accès refusé' using errcode = '42501';
  end if;
  if v_statut <> 'active' then
    raise exception 'Progression : ce défi n''est plus en cours' using errcode = '42501';
  end if;
  if new.date < v_debut or new.date > v_debut + (coalesce(v_duree, 7) - 1) or new.date > public.cs_today_be() + 1 then
    raise exception 'Progression : jour en dehors du défi' using errcode = '42501';
  end if;
  return new;
end $$;

-- Garde-fou même pour les écritures serveur (les anciennes lignes ne sont pas revérifiées).
alter table public.duo_combat_progress drop constraint if exists cs_points_0_1;
alter table public.duo_combat_progress add constraint cs_points_0_1 check (points >= 0 and points <= 1) not valid;

-- ── 5. Branchement sur les tables ────────────────────────────────────
drop trigger if exists cs_defis_creation on public.solo_challenges;
create trigger cs_defis_creation before insert on public.solo_challenges
  for each row execute function public.cs_defis_avant_creation();
drop trigger if exists cs_defis_creation on public.duo_challenges;
create trigger cs_defis_creation before insert on public.duo_challenges
  for each row execute function public.cs_defis_avant_creation();
drop trigger if exists cs_defis_creation on public.duo_combats;
create trigger cs_defis_creation before insert on public.duo_combats
  for each row execute function public.cs_defis_avant_creation();

drop trigger if exists cs_defis_modif on public.duo_challenges;
create trigger cs_defis_modif before update on public.duo_challenges
  for each row execute function public.cs_defis_duo_avant_modif();
drop trigger if exists cs_defis_modif on public.duo_combats;
create trigger cs_defis_modif before update on public.duo_combats
  for each row execute function public.cs_defis_duo_avant_modif();
drop trigger if exists cs_defis_modif on public.solo_challenges;
create trigger cs_defis_modif before update on public.solo_challenges
  for each row execute function public.cs_defis_solo_avant_modif();

drop trigger if exists cs_defis_suppression on public.duo_challenges;
create trigger cs_defis_suppression before delete on public.duo_challenges
  for each row execute function public.cs_defis_duo_avant_suppression();
drop trigger if exists cs_defis_suppression on public.duo_combats;
create trigger cs_defis_suppression before delete on public.duo_combats
  for each row execute function public.cs_defis_duo_avant_suppression();
drop trigger if exists cs_defis_suppression on public.solo_challenges;
create trigger cs_defis_suppression before delete on public.solo_challenges
  for each row execute function public.cs_defis_bloquer_suppression();

drop trigger if exists cs_defis_progres on public.duo_challenge_progress;
create trigger cs_defis_progres before insert or update on public.duo_challenge_progress
  for each row execute function public.cs_defis_progres_avant_ecriture();
drop trigger if exists cs_defis_progres on public.duo_combat_progress;
create trigger cs_defis_progres before insert or update on public.duo_combat_progress
  for each row execute function public.cs_defis_progres_avant_ecriture();
drop trigger if exists cs_defis_progres_suppr on public.duo_challenge_progress;
create trigger cs_defis_progres_suppr before delete on public.duo_challenge_progress
  for each row execute function public.cs_defis_bloquer_suppression();
drop trigger if exists cs_defis_progres_suppr on public.duo_combat_progress;
create trigger cs_defis_progres_suppr before delete on public.duo_combat_progress
  for each row execute function public.cs_defis_bloquer_suppression();

-- ── 6. Rejoindre un défi avec un code ────────────────────────────────
-- Remplace les anciennes versions, quelle que soit leur forme.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('join_duo_challenge', 'join_duo_combat')
  loop
    execute 'drop function ' || r.sig;
  end loop;
end $$;

create function public.join_duo_challenge(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  moi uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_id uuid; v_createur uuid; v_cree timestamptz;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  select id, creator_id, created_at into v_id, v_createur, v_cree
    from public.duo_challenges where upper(invite_code) = v_code and status = 'pending'
    limit 1 for update;
  if v_id is null then raise exception 'Code invalide ou défi déjà rejoint'; end if;
  if v_createur = moi then raise exception 'Vous ne pouvez pas rejoindre votre propre défi'; end if;
  if v_cree < now() - interval '10 minutes' then raise exception 'Ce code a expiré'; end if;
  -- Mes propres invitations en attente tombent : je rejoins celle de mon binôme.
  delete from public.duo_challenges where creator_id = moi and status = 'pending';
  delete from public.duo_combats where creator_id = moi and status = 'pending';
  if public.cs_mon_defi_en_cours() then
    raise exception 'Un défi est déjà en cours : terminez-le avant d''en rejoindre un autre.';
  end if;
  update public.duo_challenges
     set partner_id = moi, status = 'active', start_date = public.cs_today_be()
   where id = v_id;
  begin
    execute 'update public.duo_challenges set joined_at = now() where id = $1' using v_id;
  exception when undefined_column then null;
  end;
  return v_id;
end $$;

create function public.join_duo_combat(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  moi uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_id uuid; v_createur uuid; v_cree timestamptz;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  select id, creator_id, created_at into v_id, v_createur, v_cree
    from public.duo_combats where upper(invite_code) = v_code and status = 'pending'
    limit 1 for update;
  if v_id is null then raise exception 'Code invalide ou duel déjà rejoint'; end if;
  if v_createur = moi then raise exception 'Vous ne pouvez pas rejoindre votre propre duel'; end if;
  if v_cree < now() - interval '10 minutes' then raise exception 'Ce code a expiré'; end if;
  delete from public.duo_challenges where creator_id = moi and status = 'pending';
  delete from public.duo_combats where creator_id = moi and status = 'pending';
  if public.cs_mon_defi_en_cours() then
    raise exception 'Un défi est déjà en cours : terminez-le avant d''en rejoindre un autre.';
  end if;
  update public.duo_combats
     set partner_id = moi, status = 'active', start_date = public.cs_today_be()
   where id = v_id;
  begin
    execute 'update public.duo_combats set joined_at = now() where id = $1' using v_id;
  exception when undefined_column then null;
  end;
  return v_id;
end $$;

revoke all on function public.join_duo_challenge(text) from public, anon;
revoke all on function public.join_duo_combat(text) from public, anon;
grant execute on function public.join_duo_challenge(text) to authenticated;
grant execute on function public.join_duo_combat(text) to authenticated;
grant execute on function public.cs_is_admin() to authenticated;
grant execute on function public.cs_today_be() to authenticated;
grant execute on function public.cs_client_limite() to authenticated;
grant execute on function public.cs_mon_defi_en_cours() to authenticated;
