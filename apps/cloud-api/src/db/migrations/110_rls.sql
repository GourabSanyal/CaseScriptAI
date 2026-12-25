CREATE OR REPLACE FUNCTION public.profile_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.treats_patient(pid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = pid
      AND (
        p.current_therapist_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM record_shares s
          WHERE s.patient_id = pid AND s.therapist_id = auth.uid()
        )
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.owns_or_guards(pid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT pid = auth.uid()
    OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = pid AND p.guardian_id = auth.uid())
$$;

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE trials ENABLE ROW LEVEL SECURITY;
ALTER TABLE crisis_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE availability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE therapist_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE record_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

CREATE POLICY profiles_self ON profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR guardian_id = auth.uid()
    OR public.treats_patient(id)
    OR public.profile_role() = 'operator'
  );
CREATE POLICY profiles_write_own ON profiles
  FOR ALL TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY consents_own ON consents
  FOR ALL TO authenticated
  USING (public.owns_or_guards(patient_id) OR public.treats_patient(patient_id))
  WITH CHECK (public.owns_or_guards(patient_id));

CREATE POLICY chats_access ON chats
  FOR SELECT TO authenticated
  USING (public.owns_or_guards(patient_id) OR public.treats_patient(patient_id));
CREATE POLICY chats_write_own ON chats
  FOR ALL TO authenticated
  USING (public.owns_or_guards(patient_id))
  WITH CHECK (public.owns_or_guards(patient_id));

CREATE POLICY chat_messages_access ON chat_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chats c
      WHERE c.id = chat_id
        AND (public.owns_or_guards(c.patient_id) OR public.treats_patient(c.patient_id))
    )
  );
CREATE POLICY chat_messages_write_own ON chat_messages
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM chats c WHERE c.id = chat_id AND public.owns_or_guards(c.patient_id))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM chats c WHERE c.id = chat_id AND public.owns_or_guards(c.patient_id))
  );

CREATE POLICY crisis_therapist ON crisis_events
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chats c
      WHERE c.id = chat_id AND public.treats_patient(c.patient_id)
    )
  );

CREATE POLICY memberships_own ON memberships
  FOR SELECT TO authenticated
  USING (public.owns_or_guards(patient_id) OR public.profile_role() = 'operator');
CREATE POLICY payments_own ON payments
  FOR SELECT TO authenticated
  USING (
    public.profile_role() = 'operator'
    OR EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.id = membership_id AND public.owns_or_guards(m.patient_id)
    )
  );
CREATE POLICY credits_own ON session_credits
  FOR SELECT TO authenticated
  USING (public.owns_or_guards(patient_id) OR public.profile_role() = 'operator');

CREATE POLICY availability_read ON availability_rules
  FOR SELECT TO authenticated USING (true);
CREATE POLICY availability_write ON availability_rules
  FOR ALL TO authenticated
  USING (therapist_id = auth.uid())
  WITH CHECK (therapist_id = auth.uid());
CREATE POLICY blocked_read ON blocked_dates
  FOR SELECT TO authenticated USING (true);
CREATE POLICY blocked_write ON blocked_dates
  FOR ALL TO authenticated
  USING (therapist_id = auth.uid())
  WITH CHECK (therapist_id = auth.uid());

CREATE POLICY bookings_access ON bookings
  FOR SELECT TO authenticated
  USING (
    public.owns_or_guards(patient_id)
    OR therapist_id = auth.uid()
    OR public.profile_role() = 'operator'
  );
CREATE POLICY sessions_access ON sessions
  FOR SELECT TO authenticated
  USING (
    public.profile_role() = 'operator'
    OR EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.id = booking_id
        AND (public.owns_or_guards(b.patient_id) OR b.therapist_id = auth.uid())
    )
  );
CREATE POLICY presence_access ON session_presence
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.profile_role() = 'operator');

CREATE POLICY summaries_therapist ON summaries
  FOR SELECT TO authenticated
  USING (public.treats_patient(patient_id) OR therapist_id = auth.uid());

CREATE POLICY notes_author ON therapist_notes
  FOR ALL TO authenticated
  USING (therapist_id = auth.uid())
  WITH CHECK (therapist_id = auth.uid());

CREATE POLICY records_therapist ON patient_records
  FOR SELECT TO authenticated
  USING (public.treats_patient(patient_id));

CREATE POLICY shares_own ON record_shares
  FOR SELECT TO authenticated
  USING (patient_id = auth.uid() OR therapist_id = auth.uid());

CREATE POLICY push_own ON push_tokens
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY ai_config_read ON ai_config
  FOR SELECT TO authenticated
  USING (live = TRUE OR public.profile_role() = 'operator');
CREATE POLICY ai_config_operator ON ai_config
  FOR ALL TO authenticated
  USING (public.profile_role() = 'operator')
  WITH CHECK (public.profile_role() = 'operator');
