import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { loadEnvFile, createPool } from '../db/supabase.js';
import { runMigrations } from '../db/migrate.js';
import { createPgProfiles } from '../modules/profile/pg.js';

loadEnvFile();
const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);

describe('S1.4 RLS access', { skip: !hasDatabaseUrl }, () => {
  it('blocks Therapist A from Patient of B, hides clinical rows from operator, and keeps notes author-only', async () => {
    await runMigrations();
    const pool = await createPool();
    const therapistA = randomUUID();
    const therapistB = randomUUID();
    const patientB = randomUUID();
    const operator = randomUUID();
    const chatId = randomUUID();
    const guestChatId = randomUUID();
    const summaryId = randomUUID();
    try {
      await pool.query(
        `INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
         VALUES
           ($1, 'authenticated', 'authenticated', $2, 'x', NOW(), NOW(), NOW(), '{}', '{}'),
           ($3, 'authenticated', 'authenticated', $4, 'x', NOW(), NOW(), NOW(), '{}', '{}'),
           ($5, 'authenticated', 'authenticated', $6, 'x', NOW(), NOW(), NOW(), '{}', '{}'),
           ($7, 'authenticated', 'authenticated', $8, 'x', NOW(), NOW(), NOW(), '{}', '{}')`,
        [
          therapistA, `${therapistA}@example.com`,
          therapistB, `${therapistB}@example.com`,
          patientB, `${patientB}@example.com`,
          operator, `${operator}@example.com`,
        ],
      );
      await pool.query(
        `INSERT INTO profiles (id, role, display_name, current_therapist_id) VALUES
           ($1, 'therapist', 'A', NULL),
           ($2, 'therapist', 'B', NULL),
           ($3, 'patient', 'PB', $2),
           ($4, 'operator', 'Op', NULL)`,
        [therapistA, therapistB, patientB, operator],
      );
      await pool.query(`INSERT INTO chats (id, patient_id) VALUES ($1, $2)`, [chatId, patientB]);
      await pool.query(`INSERT INTO chats (id, patient_id) VALUES ($1, NULL)`, [guestChatId]);
      await pool.query(
        `INSERT INTO summaries (id, kind, patient_id, therapist_id, body) VALUES ($1, 'chat', $2, $3, '{}')`,
        [summaryId, patientB, therapistB],
      );
      await pool.query(
        `INSERT INTO therapist_notes (summary_id, therapist_id, body) VALUES ($1, $2, 'private')`,
        [summaryId, therapistB],
      );
      await pool.query(
        `INSERT INTO patient_records (patient_id, version) VALUES ($1, 1)`,
        [patientB],
      );

      const asUser = async (userId: string, sql: string) => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [userId]);
          await client.query(`SELECT set_config('request.jwt.claims', $1, true)`, [
            JSON.stringify({ sub: userId, role: 'authenticated' }),
          ]);
          await client.query('SET LOCAL ROLE authenticated');
          return await client.query(sql);
        } finally {
          await client.query('ROLLBACK');
          client.release();
        }
      };

      const denied = { code: '42501' };
      await assert.rejects(asUser(patientB, `UPDATE profiles SET role = 'therapist' WHERE id = '${patientB}'`), denied);
      await assert.rejects(asUser(patientB, `DELETE FROM profiles WHERE id = '${patientB}'`), denied);
      const newUser = randomUUID();
      await assert.rejects(
        asUser(newUser, `INSERT INTO profiles (id, role, display_name) VALUES ('${newUser}', 'operator', 'X')`),
        denied,
      );
      const ownProfile = await asUser(patientB, `SELECT role FROM profiles WHERE id = '${patientB}'`);
      assert.equal(ownProfile.rows[0]?.role, 'patient');

      const repo = createPgProfiles(pool);
      const saved = { id: patientB, ageBand: '18_plus', guardianId: null, displayName: 'PB' } as const;
      assert.equal(await repo.upsert({ ...saved, role: 'guardian' }), null);
      assert.equal((await repo.upsert({ ...saved, role: 'patient' }))?.role, 'patient');

      const aChats = await asUser(therapistA, `SELECT id FROM chats WHERE id = '${chatId}'`);
      assert.equal(aChats.rowCount, 0);

      const bChats = await asUser(therapistB, `SELECT id FROM chats WHERE id = '${chatId}'`);
      assert.equal(bChats.rowCount, 1);

      const opChats = await asUser(operator, 'SELECT id FROM chats');
      assert.equal(opChats.rowCount, 0);
      const opSummaries = await asUser(operator, 'SELECT id FROM summaries');
      assert.equal(opSummaries.rowCount, 0);
      const opNotes = await asUser(operator, 'SELECT id FROM therapist_notes');
      assert.equal(opNotes.rowCount, 0);
      const opRecords = await asUser(operator, 'SELECT patient_id FROM patient_records');
      assert.equal(opRecords.rowCount, 0);

      const aNotes = await asUser(therapistA, 'SELECT id FROM therapist_notes');
      assert.equal(aNotes.rowCount, 0);
      const bNotes = await asUser(therapistB, 'SELECT id FROM therapist_notes');
      assert.equal(bNotes.rowCount, 1);

      const unclaimed = await asUser(therapistB, `SELECT id FROM chats WHERE id = '${guestChatId}'`);
      assert.equal(unclaimed.rowCount, 0);
      await pool.query('UPDATE chats SET patient_id = $1 WHERE id = $2', [patientB, guestChatId]);
      const claimedOwner = await asUser(patientB, `SELECT id FROM chats WHERE id = '${guestChatId}'`);
      assert.equal(claimedOwner.rowCount, 1);
      const claimedTherapist = await asUser(therapistB, `SELECT id FROM chats WHERE id = '${guestChatId}'`);
      assert.equal(claimedTherapist.rowCount, 1);
      const claimedOther = await asUser(therapistA, `SELECT id FROM chats WHERE id = '${guestChatId}'`);
      assert.equal(claimedOther.rowCount, 0);
    } finally {
      await pool.query('DELETE FROM therapist_notes WHERE summary_id = $1', [summaryId]);
      await pool.query('DELETE FROM summaries WHERE id = $1', [summaryId]);
      await pool.query('DELETE FROM patient_records WHERE patient_id = $1', [patientB]);
      await pool.query('DELETE FROM chats WHERE id = ANY($1::uuid[])', [[chatId, guestChatId]]);
      await pool.query('DELETE FROM profiles WHERE id = ANY($1::uuid[])', [
        [therapistA, therapistB, patientB, operator],
      ]);
      await pool.query('DELETE FROM auth.users WHERE id = ANY($1::uuid[])', [
        [therapistA, therapistB, patientB, operator],
      ]);
      await pool.end();
    }
  });
});
