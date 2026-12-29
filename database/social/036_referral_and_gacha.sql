-- 036_referral_and_gacha.sql
-- 1) Sistem Referral / Undang Teman (referred_by, referral_code, referral_rewarded_at)
-- 2) Sistem Gacha Kosmetik Shards (reward_gacha_pulls + gacha_pity di reward_wallets)

ALTER TABLE public.social_profiles
  ADD COLUMN IF NOT EXISTS referral_code text,
  ADD COLUMN IF NOT EXISTS referred_by uuid,
  ADD COLUMN IF NOT EXISTS referral_rewarded_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS idx_social_profiles_referral_code_upper
  ON public.social_profiles (upper(referral_code))
  WHERE referral_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_social_profiles_referred_by
  ON public.social_profiles (referred_by)
  WHERE referred_by IS NOT NULL;

ALTER TABLE public.reward_wallets
  ADD COLUMN IF NOT EXISTS gacha_pity integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.reward_gacha_pulls (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL,
  item_slug text NOT NULL,
  item_label text NOT NULL,
  item_kind text NOT NULL,
  rarity text NOT NULL,
  cost_shards integer NOT NULL,
  is_duplicate boolean NOT NULL DEFAULT false,
  refund_shards integer NOT NULL DEFAULT 0,
  pity_before integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reward_gacha_pulls_user_created
  ON public.reward_gacha_pulls (user_id, created_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ryukomik_social_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reward_gacha_pulls TO ryukomik_social_app;
    GRANT USAGE, SELECT ON SEQUENCE public.reward_gacha_pulls_id_seq TO ryukomik_social_app;
  END IF;
END $$;
