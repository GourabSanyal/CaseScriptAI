import type { LlmProvider } from '../providers/llm-provider.js';
import { LlmRateLimitError } from '../providers/llm-provider.js';
import {
  buildSectionSummaryPrompt,
  buildSoapSystemPrompt,
  buildSoapUserPrompt,
  type StructuredSoapNote,
} from '../services/soap-prompt.js';
import {
  hasHallucinatedVitals,
  validateStructuredNote,
} from '../services/validate-structured-note.js';

export const DEFAULT_CHUNK_CHARS = 6_000;

export function chunkTranscript(text: string, maxChars = DEFAULT_CHUNK_CHARS): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [trimmed];
  const chunks: string[] = [];
  for (let i = 0; i < trimmed.length; i += maxChars) {
    chunks.push(trimmed.slice(i, i + maxChars));
  }
  return chunks;
}

export interface LlmWorkerDeps {
  llm: LlmProvider;
  saveNote: (record: {
    sessionId: string;
    soap: StructuredSoapNote;
    provider: string;
  }) => Promise<void>;
  onStatus: (sessionId: string, status: 'llm_running' | 'pdf_running' | 'failed', reasonCode?: string) => void;
  maxChunkChars?: number;
  maxInvalidRetries?: number;
  sleepFn?: (ms: number) => Promise<void>;
}

async function generateWithRetry(
  llm: LlmProvider,
  input: { system: string; user: string; jsonMode?: boolean },
  maxRetries: number,
  sleepFn: (ms: number) => Promise<void>,
): Promise<string> {
  let attempt = 0;
  while (true) {
    try {
      return await llm.generate(input);
    } catch (err) {
      attempt += 1;
      if (!(err instanceof LlmRateLimitError) || attempt > maxRetries) throw err;
      await sleepFn(Math.min(5000, 100 * 2 ** (attempt - 1)));
    }
  }
}

export async function runLlmWorkerJob(
  input: { sessionId: string; transcript: string },
  deps: LlmWorkerDeps,
): Promise<{ ok: true; note: StructuredSoapNote } | { ok: false; code: string }> {
  deps.onStatus(input.sessionId, 'llm_running');
  const maxInvalid = deps.maxInvalidRetries ?? 2;
  const sleepFn = deps.sleepFn ?? ((ms) => new Promise((r) => setTimeout(r, ms)));

  try {
    const chunks = chunkTranscript(input.transcript, deps.maxChunkChars ?? DEFAULT_CHUNK_CHARS);
    if (chunks.length === 0) throw new Error('empty_transcript');

    let sourceForFinal = input.transcript;
    if (chunks.length > 1) {
      const summaries: string[] = [];
      for (let i = 0; i < chunks.length; i += 1) {
        const summary = await generateWithRetry(
          deps.llm,
          {
            system: 'You summarize therapy transcript chunks accurately.',
            user: buildSectionSummaryPrompt(chunks[i], i, chunks.length),
            jsonMode: false,
          },
          3,
          sleepFn,
        );
        summaries.push(summary);
      }
      sourceForFinal = summaries.join('\n\n');
    }

    let lastCode = 'invalid_json';
    for (let attempt = 0; attempt <= maxInvalid; attempt += 1) {
      const raw = await generateWithRetry(
        deps.llm,
        {
          system: buildSoapSystemPrompt(),
          user: buildSoapUserPrompt(sourceForFinal),
          jsonMode: true,
        },
        3,
        sleepFn,
      );
      const validated = validateStructuredNote(raw);
      if (!validated.ok) {
        lastCode = validated.code;
        continue;
      }
      if (hasHallucinatedVitals(validated.note, input.transcript)) {
        lastCode = 'hallucinated_vitals';
        continue;
      }
      await deps.saveNote({
        sessionId: input.sessionId,
        soap: validated.note,
        provider: deps.llm.name,
      });
      deps.onStatus(input.sessionId, 'pdf_running');
      return { ok: true, note: validated.note };
    }

    deps.onStatus(input.sessionId, 'failed', lastCode);
    return { ok: false, code: lastCode };
  } catch (err) {
    const code = err instanceof Error ? err.message : 'llm_failed';
    deps.onStatus(input.sessionId, 'failed', code);
    return { ok: false, code };
  }
}
