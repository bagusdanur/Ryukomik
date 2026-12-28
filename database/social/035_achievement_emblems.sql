-- 035_achievement_emblems.sql
-- Sistem 40 Lencana Pencapaian (Achievement Emblems - Hex Crest)
-- Terpisah 100% dari sistem badge lama (ADMIN/VIP/SCANLATOR/MURIM).

CREATE TABLE IF NOT EXISTS public.user_achievements (
  user_id uuid NOT NULL,
  achievement_id text NOT NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS idx_user_achievements_user_unlocked
  ON public.user_achievements (user_id, unlocked_at DESC);

ALTER TABLE public.social_profiles
  ADD COLUMN IF NOT EXISTS equipped_emblems text[] NOT NULL DEFAULT '{}'::text[];

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ryukomik_social_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_achievements TO ryukomik_social_app;
  END IF;
END $$;
