-- Cap Santé · Lecture admin des défis (pour la vue d'ensemble admin)
-- À coller dans Supabase > SQL Editor > Run. Peut être relancé sans risque.
-- Donne aux comptes admin la LECTURE seule des défis de tous les patients,
-- comme pour l'eau (« Admin hydratation ») ou les pesées. Aucune écriture.
do $$
declare t text;
begin
  foreach t in array array['solo_challenges', 'duo_challenges', 'duo_combats', 'duo_challenge_progress', 'duo_combat_progress'] loop
    execute format('drop policy if exists "Admin lecture defis" on public.%I', t);
    execute format('create policy "Admin lecture defis" on public.%I for select using (public.is_admin())', t);
  end loop;
end $$;
