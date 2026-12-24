-- La fonction de contrôle « seul un admin peut valider un aliment » n'a pas
-- besoin de droits étendus : elle demande à is_admin() (qui les a déjà).
-- Appliqué en production le 24/12/2026.
alter function public.aliments_custom_verif_admin() security invoker;
