import type { DbPool } from '../../db/supabase.js';
import type { AgeBand, Profile, ProfileRepo, ProfileRole } from './types.js';

type Row = {
  id: string;
  role: ProfileRole;
  age_band: AgeBand | null;
  guardian_id: string | null;
  display_name: string;
};

const map = (row: Row): Profile => ({
  id: row.id,
  role: row.role,
  ageBand: row.age_band,
  guardianId: row.guardian_id,
  displayName: row.display_name,
});

export const createPgProfiles = (pool: DbPool): ProfileRepo => ({
  get: async (id) => {
    const result = await pool.query<Row>(
      'SELECT id, role, age_band, guardian_id, display_name FROM profiles WHERE id = $1',
      [id],
    );
    return result.rows[0] ? map(result.rows[0]) : null;
  },
  upsert: async (profile) => {
    const result = await pool.query<Row>(
      `INSERT INTO profiles (id, role, age_band, guardian_id, display_name)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET
         age_band = EXCLUDED.age_band,
         guardian_id = EXCLUDED.guardian_id,
         display_name = EXCLUDED.display_name
       WHERE profiles.role = EXCLUDED.role
       RETURNING id, role, age_band, guardian_id, display_name`,
      [profile.id, profile.role, profile.ageBand, profile.guardianId, profile.displayName],
    );
    return result.rows[0] ? map(result.rows[0]) : null;
  },
});
