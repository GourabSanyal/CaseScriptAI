# Supabase for database and login

Supabase (Mumbai region) replaces the self-managed Postgres, the dev-only JWT login and the Clerk demo sign-in. The existing login was never production-ready, so switching costs little, and one vendor gives India-hosted data plus row-level rules that let only a Patient's own Therapist read their summaries and notes. Google sign-in first; phone OTP later because it needs a paid SMS provider.
