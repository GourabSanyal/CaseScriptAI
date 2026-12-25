CREATE TABLE IF NOT EXISTS summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('chat', 'session')),
  patient_id UUID NOT NULL REFERENCES profiles(id),
  therapist_id UUID NOT NULL REFERENCES profiles(id),
  session_id UUID REFERENCES sessions(id),
  body JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS therapist_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  summary_id UUID NOT NULL REFERENCES summaries(id) ON DELETE CASCADE,
  therapist_id UUID NOT NULL REFERENCES profiles(id),
  body TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS patient_records (
  patient_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  pdf_key TEXT,
  version INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS record_shares (
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  therapist_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (patient_id, therapist_id)
);

CREATE TABLE IF NOT EXISTS push_tokens (
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  PRIMARY KEY (user_id, token)
);

CREATE TABLE IF NOT EXISTS ai_config (
  version INT PRIMARY KEY,
  system_prompt TEXT NOT NULL,
  crisis_words JSONB NOT NULL,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  live BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN (
    'stt', 'session_summary', 'chat_summary', 'record_pdf',
    'purge_audio', 'purge_guest', 'reminder'
  )),
  ref_id TEXT,
  attempts INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'queued'
);
