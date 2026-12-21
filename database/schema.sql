-- Connectly PostgreSQL Schema (Neon PostgreSQL compatible)
-- Includes Step 2 (Auth) + Step 3 (Onboarding & Profile Management)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(80) NOT NULL,
  username VARCHAR(32) NULL,
  username_changed_at TIMESTAMPTZ NULL,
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

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
  ON users (LOWER(username));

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

CREATE TABLE IF NOT EXISTS discovery_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action VARCHAR(16) NOT NULL CHECK (action IN ('like', 'pass')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT discovery_actions_no_self CHECK (actor_user_id <> target_user_id),
  CONSTRAINT discovery_actions_unique_pair UNIQUE (actor_user_id, target_user_id)
);

CREATE INDEX IF NOT EXISTS idx_discovery_actions_actor
  ON discovery_actions (actor_user_id, action);

CREATE INDEX IF NOT EXISTS idx_discovery_actions_target_like
  ON discovery_actions (target_user_id, actor_user_id)
  WHERE action = 'like';

DROP TRIGGER IF EXISTS trg_discovery_actions_updated_at ON discovery_actions;
CREATE TRIGGER trg_discovery_actions_updated_at
  BEFORE UPDATE ON discovery_actions
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  caption VARCHAR(1000) NOT NULL DEFAULT '',
  image_url TEXT NULL,
  provider_asset_id VARCHAR(255) NULL,
  location VARCHAR(100) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_posts_created_at
  ON posts (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_posts_user_id_created_at
  ON posts (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_posts_updated_at ON posts;
CREATE TRIGGER trg_posts_updated_at
  BEFORE UPDATE ON posts
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS post_likes (
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_post_likes_user_id
  ON post_likes (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS post_saves (
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_post_saves_user_id
  ON post_saves (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS post_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body VARCHAR(400) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_post_comments_post_created
  ON post_comments (post_id, created_at ASC);

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_temp_id VARCHAR(80) NULL,
  message_type VARCHAR(16) NOT NULL DEFAULT 'text'
    CHECK (message_type IN ('text', 'image', 'video', 'voice')),
  body VARCHAR(2000) NOT NULL DEFAULT '',
  media_url TEXT NULL,
  media_mime VARCHAR(80) NULL,
  media_duration_sec SMALLINT NULL,
  reply_to_id UUID NULL REFERENCES messages(id) ON DELETE SET NULL,
  delivered_at TIMESTAMPTZ NULL,
  read_at TIMESTAMPTZ NULL,
  deleted_by_sender BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_by_recipient BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_pair_created
  ON messages (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_messages_recipient_unread
  ON messages (recipient_id, sender_id, read_at)
  WHERE read_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_sender_client_temp
  ON messages (sender_id, client_temp_id)
  WHERE client_temp_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS message_reactions (
  message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji VARCHAR(16) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS conversation_typing (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, partner_id)
);
