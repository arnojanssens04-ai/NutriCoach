-- Bilan d'accueil des nouveaux inscrits (bienvenue.html).
-- Réponses complètes du questionnaire + traces des consentements donnés
-- à l'inscription (données de santé, 18 ans ou plus).
-- Sans ces colonnes, bienvenue.html enregistre quand même l'essentiel du profil.

alter table public.profiles add column if not exists bilan_accueil jsonb;
alter table public.profiles add column if not exists consent_sante_at timestamptz;
alter table public.profiles add column if not exists majeur_confirme_at timestamptz;

notify pgrst, 'reload schema';
