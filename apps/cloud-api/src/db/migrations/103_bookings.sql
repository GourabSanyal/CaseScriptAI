CREATE TABLE IF NOT EXISTS availability_rules (
  therapist_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  weekday INT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_min INT NOT NULL CHECK (start_min BETWEEN 0 AND 1439),
  end_min INT NOT NULL CHECK (end_min BETWEEN 1 AND 1440),
  PRIMARY KEY (therapist_id, weekday, start_min)
);

CREATE TABLE IF NOT EXISTS blocked_dates (
  therapist_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  PRIMARY KEY (therapist_id, day)
);

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES profiles(id),
  therapist_id UUID NOT NULL REFERENCES profiles(id),
  starts_at TIMESTAMPTZ NOT NULL,
  leftover_min INT NOT NULL DEFAULT 0,
  paid_with TEXT NOT NULL CHECK (paid_with IN ('membership', 'credit')),
  status TEXT NOT NULL CHECK (status IN ('booked', 'rescheduled', 'cancelled', 'completed'))
);

CREATE TABLE IF NOT EXISTS session_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('interrupted', 'therapist_cancel', 'operator')),
  expires_at TIMESTAMPTZ NOT NULL,
  used_by_booking UUID REFERENCES bookings(id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id),
  status TEXT NOT NULL DEFAULT 'scheduled',
  recording_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  elapsed_sec INT NOT NULL DEFAULT 0,
  buffer_ends_at TIMESTAMPTZ,
  audio_key TEXT
);

CREATE TABLE IF NOT EXISTS session_presence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id),
  event TEXT NOT NULL CHECK (event IN ('join', 'leave')),
  at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
