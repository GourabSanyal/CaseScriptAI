CREATE TABLE IF NOT EXISTS chats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ,
  metered_seconds INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trials (
  device_hash TEXT PRIMARY KEY,
  used_seconds INT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  chat_id UUID REFERENCES chats(id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  author TEXT NOT NULL CHECK (author IN ('patient', 'ai', 'system')),
  body TEXT NOT NULL,
  crisis BOOLEAN NOT NULL DEFAULT FALSE,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crisis_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  "trigger" TEXT NOT NULL CHECK ("trigger" IN ('keyword', 'classifier', 'both')),
  therapist_notified BOOLEAN NOT NULL DEFAULT FALSE
);
