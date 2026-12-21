-- Migration 005: Real-Time-Ready Inbox Messages, Reactions, Read Receipts & Typing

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
