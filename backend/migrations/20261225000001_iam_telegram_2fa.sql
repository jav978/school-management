-- Amplify Gen 3 Migration: Admin-First Email Identity + Telegram Bot 2FA + Role Security Policies
SET search_path TO school, public, extensions;

-- 1. Extend school.users with Admin-First identity & Telegram 2FA columns
ALTER TABLE school.users
  ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(20) NOT NULL DEFAULT 'local',
  ADD COLUMN IF NOT EXISTS google_sub VARCHAR(120),
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS two_factor_required BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS two_factor_method VARCHAR(20) NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS telegram_chat_id BIGINT,
  ADD COLUMN IF NOT EXISTS telegram_username VARCHAR(80),
  ADD COLUMN IF NOT EXISTS telegram_linked_at TIMESTAMPTZ;

-- Enforce valid enum-like values via CHECK constraints (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_auth_provider'
  ) THEN
    ALTER TABLE school.users
      ADD CONSTRAINT chk_users_auth_provider
      CHECK (auth_provider IN ('local', 'google', 'both'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_two_factor_method'
  ) THEN
    ALTER TABLE school.users
      ADD CONSTRAINT chk_users_two_factor_method
      CHECK (two_factor_method IN ('none', 'telegram', 'totp'));
  END IF;
END $$;

-- Backfill two_factor_method for any user that already enabled TOTP
UPDATE school.users
SET two_factor_method = 'totp'
WHERE two_factor_enabled = true
  AND two_factor_method = 'none'
  AND two_factor_secret IS NOT NULL;

-- Normalize existing emails to lowercase trimmed format
UPDATE school.users
SET email = LOWER(TRIM(email))
WHERE email <> LOWER(TRIM(email));

-- Enforce unique case-insensitive email for active/non-deleted users
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower
  ON school.users (LOWER(email))
  WHERE is_deleted = false;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_google_sub
  ON school.users (google_sub)
  WHERE google_sub IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_telegram_chat_id
  ON school.users (telegram_chat_id)
  WHERE telegram_chat_id IS NOT NULL;

-- 2. Ephemeral challenges table (Telegram deep-link pairing tokens & 6-digit OTPs)
CREATE TABLE IF NOT EXISTS school.auth_challenges (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES school.users(id) ON DELETE CASCADE,
  purpose VARCHAR(30) NOT NULL CHECK (purpose IN ('telegram_link', 'telegram_2fa_otp')),
  token_hash TEXT NOT NULL,
  attempts SMALLINT NOT NULL DEFAULT 0,
  max_attempts SMALLINT NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  ip_address INET,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_challenges_user_purpose
  ON school.auth_challenges (user_id, purpose, expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_auth_challenges_token_hash
  ON school.auth_challenges (token_hash)
  WHERE consumed_at IS NULL;

-- 3. Role-level security policies configurable by Administrator
CREATE TABLE IF NOT EXISTS school.role_security_policies (
  role VARCHAR(30) PRIMARY KEY CHECK (role IN ('admin', 'teacher', 'staff', 'parent', 'student')),
  two_factor_required BOOLEAN NOT NULL DEFAULT false,
  allow_local_login BOOLEAN NOT NULL DEFAULT true,
  allow_google_login BOOLEAN NOT NULL DEFAULT false,
  otp_ttl_seconds INTEGER NOT NULL DEFAULT 300 CHECK (otp_ttl_seconds BETWEEN 60 AND 900),
  updated_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO school.role_security_policies (role, two_factor_required, allow_local_login, allow_google_login, otp_ttl_seconds)
VALUES
  ('admin', false, true, false, 300),
  ('teacher', false, true, false, 300),
  ('staff', false, true, false, 300),
  ('parent', false, true, false, 300),
  ('student', false, true, false, 300)
ON CONFLICT (role) DO NOTHING;
