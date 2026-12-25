CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('patient', 'therapist', 'guardian', 'operator')),
  age_band TEXT CHECK (age_band IN ('under_13', '13_17', '18_plus')),
  guardian_id UUID REFERENCES profiles(id),
  current_therapist_id UUID REFERENCES profiles(id),
  display_name TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS consents (
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('terms', 'share_chat_summary', 'record_sessions')),
  granted BOOLEAN NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (patient_id, kind)
);
