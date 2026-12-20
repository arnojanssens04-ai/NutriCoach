-- Cap Santé — assistant IA qui répond aux bilans hebdomadaires.
-- À exécuter une fois dans Supabase > SQL Editor. Idempotent.

-- Consentement explicite du patient (RGPD : données de santé analysées par
-- un service d'IA). null = jamais demandé, false = refusé, true = accepté.
alter table public.profiles add column if not exists consent_ia_bilan boolean;

-- Suivi de la réponse IA sur chaque bilan.
--   ia_statut : 'envoye' (réponse IA postée), 'escalade' (à traiter par un
--   humain, message d'attente posté), 'sans_consentement', 'erreur'
alter table public.bilans add column if not exists ia_statut text;
alter table public.bilans add column if not exists ia_motif text;
alter table public.bilans add column if not exists ia_reponse_at timestamptz;
alter table public.bilans add column if not exists ia_message_id text;

-- Les messages rédigés par l'assistant sont marqués comme tels dans le chat.
alter table public.messages add column if not exists is_ai boolean not null default false;

notify pgrst, 'reload schema';
