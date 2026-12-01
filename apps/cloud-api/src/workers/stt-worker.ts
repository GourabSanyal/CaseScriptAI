import {
  SttRateLimitError,
  type SttProvider,
  type SttResult,
  type TranscriptSegment,
} from '../providers/stt-provider.js';

export const DEFAULT_MAX_CHUNK_BYTES = 20 * 1024 * 1024;

export function chunkAudioBuffer(audio: Uint8Array, maxChunkBytes = DEFAULT_MAX_CHUNK_BYTES): Uint8Array[] {
  if (audio.byteLength === 0) return [];
  if (audio.byteLength <= maxChunkBytes) return [audio];
  const chunks: Uint8Array[] = [];
  for (let offset = 0; offset < audio.byteLength; offset += maxChunkBytes) {
    chunks.push(audio.subarray(offset, Math.min(offset + maxChunkBytes, audio.byteLength)));
  }
  return chunks;
}

export interface SttWorkerDeps {
  stt: SttProvider;
  readObject: (key: string) => Promise<Uint8Array>;
  saveTranscript: (record: {
    sessionId: string;
    fullText: string;
    segments: TranscriptSegment[];
    provider: string;
  }) => Promise<void>;
  onStatus: (sessionId: string, status: 'stt_running' | 'llm_running' | 'failed', reasonCode?: string) => void;
  maxChunkBytes?: number;
  maxRetries?: number;
  sleepFn?: (ms: number) => Promise<void>;
}

async function transcribeWithRetry(
  stt: SttProvider,
  chunk: Uint8Array,
  filename: string,
  maxRetries: number,
  sleepFn: (ms: number) => Promise<void>,
): Promise<SttResult> {
  let attempt = 0;
  while (true) {
    try {
      return await stt.transcribe({ audio: chunk, filename, mimeType: 'audio/ogg' });
    } catch (err) {
      attempt += 1;
      if (!(err instanceof SttRateLimitError) || attempt > maxRetries) {
        throw err;
      }
      await sleepFn(Math.min(5000, 100 * 2 ** (attempt - 1)));
    }
  }
}

export async function runSttWorkerJob(
  input: { sessionId: string; canonicalAudioKey: string },
  deps: SttWorkerDeps,
): Promise<{ ok: true; fullText: string; segments: TranscriptSegment[] } | { ok: false; code: string }> {
  deps.onStatus(input.sessionId, 'stt_running');
  const maxRetries = deps.maxRetries ?? 3;
  const sleepFn = deps.sleepFn ?? ((ms) => new Promise((r) => setTimeout(r, ms)));

  try {
    const audio = await deps.readObject(input.canonicalAudioKey);
    const chunks = chunkAudioBuffer(audio, deps.maxChunkBytes ?? DEFAULT_MAX_CHUNK_BYTES);
    if (chunks.length === 0) throw new Error('empty_audio_object');

    const texts: string[] = [];
    const segments: TranscriptSegment[] = [];
    let timeOffsetSec = 0;

    for (let i = 0; i < chunks.length; i += 1) {
      const res = await transcribeWithRetry(
        deps.stt,
        chunks[i],
        `${input.sessionId}-part-${i}.ogg`,
        maxRetries,
        sleepFn,
      );
      if (res.text) texts.push(res.text);
      for (const seg of res.segments) {
        segments.push({
          startSec: Number((seg.startSec + timeOffsetSec).toFixed(2)),
          endSec: Number((seg.endSec + timeOffsetSec).toFixed(2)),
          text: seg.text,
        });
      }
      const chunkMaxEnd = res.segments.reduce((m, s) => Math.max(m, s.endSec), 0);
      timeOffsetSec += chunkMaxEnd;
    }

    const fullText = texts.join(' ').trim();
    await deps.saveTranscript({
      sessionId: input.sessionId,
      fullText,
      segments,
      provider: deps.stt.name,
    });
    deps.onStatus(input.sessionId, 'llm_running');
    return { ok: true, fullText, segments };
  } catch (err) {
    const code = err instanceof Error ? err.message : 'stt_failed';
    deps.onStatus(input.sessionId, 'failed', code);
    return { ok: false, code };
  }
}
