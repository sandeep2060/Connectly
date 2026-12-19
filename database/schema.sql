-- Connectly PostgreSQL Schema (Neon PostgreSQL compatible)
-- Includes Step 2 (Auth) + Step 3 (Onboarding & Profile Management)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(80) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  date_of_birth DATE NOT NULL,
  account_status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'pending', 'suspended', 'deactivated')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NULL,
  CONSTRAINT users_email_unique UNIQUE (email)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
  ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id
  ON refresh_tokens (user_id);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at
  ON refresh_tokens (expires_at);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  gender VARCHAR(40) NOT NULL,
  city VARCHAR(100) NOT NULL,
  bio VARCHAR(500) NOT NULL DEFAULT '',
  profile_visibility VARCHAR(20) NOT NULL DEFAULT 'members'
    CHECK (profile_visibility IN ('public', 'members', 'connections', 'hidden')),
  show_online_status BOOLEAN NOT NULL DEFAULT TRUE,
  show_last_active BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  age_assurance_tier VARCHAR(30) NOT NULL DEFAULT 'self_declared_dob',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_user_profiles_updated_at ON user_profiles;
CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS profile_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  provider_asset_id VARCHAR(255) NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  display_order SMALLINT NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profile_photos_user_order
  ON profile_photos (user_id, display_order, created_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profile_photos_one_primary
  ON profile_photos (user_id)
  WHERE is_primary = TRUE;

CREATE TABLE IF NOT EXISTS interests (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  slug VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS user_interests (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interest_id INTEGER NOT NULL REFERENCES interests(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, interest_id)
);

CREATE INDEX IF NOT EXISTS idx_user_interests_interest_id
  ON user_interests (interest_id);

CREATE TABLE IF NOT EXISTS connection_intentions (
  id SERIAL PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE,
  slug VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS user_connection_intentions (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  intention_id INTEGER NOT NULL REFERENCES connection_intentions(id) ON DELETE CASCADE,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, intention_id)
);

CREATE INDEX IF NOT EXISTS idx_user_intentions_intention_id
  ON user_connection_intentions (intention_id);

CREATE TABLE IF NOT EXISTS user_discovery_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  min_age SMALLINT NOT NULL DEFAULT 18 CHECK (min_age >= 18 AND min_age <= 99),
  max_age SMALLINT NOT NULL DEFAULT 45 CHECK (max_age >= min_age AND max_age <= 100),
  preferred_genders TEXT[] NOT NULL DEFAULT ARRAY['everyone']::TEXT[],
  preferred_distance SMALLINT NOT NULL DEFAULT 25 CHECK (preferred_distance >= 1 AND preferred_distance <= 500),
  preferred_intentions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_user_discovery_preferences_updated_at ON user_discovery_preferences;
CREATE TRIGGER trg_user_discovery_preferences_updated_at
  BEFORE UPDATE ON user_discovery_preferences
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS user_privacy_settings (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  show_online_status BOOLEAN NOT NULL DEFAULT TRUE,
  show_last_active BOOLEAN NOT NULL DEFAULT FALSE,
  profile_visibility VARCHAR(20) NOT NULL DEFAULT 'members'
    CHECK (profile_visibility IN ('public', 'members', 'connections', 'hidden')),
  friend_request_permission VARCHAR(20) NOT NULL DEFAULT 'everyone'
    CHECK (friend_request_permission IN ('everyone', 'shared_interests', 'nobody')),
  message_permission VARCHAR(20) NOT NULL DEFAULT 'connections'
    CHECK (message_permission IN ('connections', 'friends_only', 'nobody')),
  show_intentions_on_profile BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_user_privacy_settings_updated_at ON user_privacy_settings;
CREATE TRIGGER trg_user_privacy_settings_updated_at
  BEFORE UPDATE ON user_privacy_settings
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
