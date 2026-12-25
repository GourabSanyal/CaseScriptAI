import type { DbPool } from '../../db/supabase.js';
import { emptyConsents, type ConsentPatch, type ConsentRepo, type ConsentState } from './types.js';

const KIND: Record<keyof ConsentState, string> = {
  terms: 'terms',
  shareChatSummary: 'share_chat_summary',
  recordSessions: 'record_sessions',
};

const fromRows = (rows: { kind: string; granted: boolean }[]): ConsentState => {
  const state = emptyConsents();
  for (const row of rows) {
    if (row.kind === 'terms') state.terms = row.granted;
    if (row.kind === 'share_chat_summary') state.shareChatSummary = row.granted;
    if (row.kind === 'record_sessions') state.recordSessions = row.granted;
  }
  return state;
};

export const createPgConsents = (pool: DbPool): ConsentRepo => ({
  get: async (patientId) => {
    const result = await pool.query<{ kind: string; granted: boolean }>(
      'SELECT kind, granted FROM consents WHERE patient_id = $1',
      [patientId],
    );
    return fromRows(result.rows);
  },
  put: async (patientId, patch: ConsentPatch) => {
    for (const key of Object.keys(patch) as (keyof ConsentState)[]) {
      const granted = patch[key];
      if (typeof granted !== 'boolean') continue;
      await pool.query(
        `INSERT INTO consents (patient_id, kind, granted, at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (patient_id, kind) DO UPDATE SET granted = EXCLUDED.granted, at = NOW()`,
        [patientId, KIND[key], granted],
      );
    }
    const result = await pool.query<{ kind: string; granted: boolean }>(
      'SELECT kind, granted FROM consents WHERE patient_id = $1',
      [patientId],
    );
    return fromRows(result.rows);
  },
});
