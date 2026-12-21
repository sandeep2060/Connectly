-- Migration 003: Discovery Actions (Like / Pass) & Mutual Match Support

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
