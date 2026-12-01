CREATE TABLE IF NOT EXISTS transcripts (
  session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
  full_text TEXT NOT NULL,
  segments JSONB NOT NULL DEFAULT '[]'::jsonb,
  provider TEXT NOT NULL,
  object_backup_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
