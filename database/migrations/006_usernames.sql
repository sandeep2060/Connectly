-- Migration 006: Unique Usernames + 45-Day Change Cooldown

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS username VARCHAR(32) NULL,
  ADD COLUMN IF NOT EXISTS username_changed_at TIMESTAMPTZ NULL;

DO $$
DECLARE
  rec RECORD;
  base_slug TEXT;
  candidate TEXT;
  suffix INT;
BEGIN
  FOR rec IN
    SELECT id, full_name, email
    FROM users
    WHERE username IS NULL OR BTRIM(username) = ''
    ORDER BY created_at ASC
  LOOP
    base_slug := REGEXP_REPLACE(LOWER(COALESCE(rec.full_name, SPLIT_PART(rec.email, '@', 1), 'member')), '[^a-z0-9]+', '_', 'g');
    base_slug := REGEXP_REPLACE(base_slug, '^_+|_+$', '', 'g');
    IF LENGTH(base_slug) < 3 THEN
      base_slug := RPAD(COALESCE(NULLIF(base_slug, ''), 'user'), 3, '0');
    END IF;
    base_slug := LEFT(base_slug, 24);

    candidate := base_slug;
    suffix := 1;
    WHILE EXISTS (
      SELECT 1 FROM users WHERE LOWER(username) = LOWER(candidate) AND id <> rec.id
    ) LOOP
      suffix := suffix + 1;
      candidate := LEFT(base_slug, 24) || '_' || suffix::TEXT;
    END LOOP;

    UPDATE users SET username = candidate WHERE id = rec.id;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
  ON users (LOWER(username));
