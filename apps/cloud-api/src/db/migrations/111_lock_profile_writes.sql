-- Profiles hold role, Guardian and Therapist links, so only the server may write them (POST /profile).
DROP POLICY profiles_write_own ON profiles;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON profiles FROM anon, authenticated;
