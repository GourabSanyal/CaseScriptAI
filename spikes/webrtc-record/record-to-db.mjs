import { RECORD_FINALIZE_GATE_MS } from './egress-record.mjs';

export const INSERT_SPIKE_SESSION_SQL = `
  INSERT INTO spike_sessions (session_id, audio_object_key, duration_sec, size_bytes, status)
  VALUES ($1, $2, $3, $4, $5)
  RETURNING session_id, audio_object_key, status
`;

export async function persistRecordedSession({
  sessionId,
  objectKey,
  headObjectFn,
  queryFn,
}) {
  const t0 = performance.now();
  const meta = await headObjectFn(objectKey);
  if (!meta || !meta.exists || meta.sizeBytes <= 0) {
    throw new Error(`Object missing or empty: ${objectKey}`);
  }

  const row = await queryFn(INSERT_SPIKE_SESSION_SQL, [
    sessionId,
    objectKey,
    meta.durationSec,
    meta.sizeBytes,
    'queued',
  ]);
  const elapsedMs = Math.round(performance.now() - t0);

  return {
    sessionId: row.session_id,
    objectKey: row.audio_object_key,
    status: row.status,
    sizeBytes: meta.sizeBytes,
    durationSec: meta.durationSec,
    elapsedMs,
    passedGate: elapsedMs < RECORD_FINALIZE_GATE_MS,
  };
}
