CREATE TABLE IF NOT EXISTS memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  sessions_left INT NOT NULL DEFAULT 4,
  chat_seconds_left INT NOT NULL DEFAULT 144000,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'expired', 'refunded'))
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id UUID NOT NULL REFERENCES memberships(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'manual_upi')),
  amount_paise INT NOT NULL DEFAULT 349900,
  status TEXT NOT NULL CHECK (status IN ('created', 'paid', 'refunded', 'failed')),
  provider_ref TEXT
);
