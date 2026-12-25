import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createLlmProviderFromEnv,
  GroqLlamaLlmProvider,
  LlmRateLimitError,
  type LlmProvider,
} from '../providers/llm-provider.js';
import { buildSessionSummaryPrompt, validateSummary } from '../modules/summary/stub.js';
import { chunkTranscript, runLlmWorkerJob } from '../workers/llm-worker.js';

const here = dirname(fileURLToPath(import.meta.url));

const VALID_SUMMARY = JSON.stringify({
  reported: 'Patient said sleep has been uneven this week.',
  next_steps: 'Review the sleep log at the next Session.',
});

describe('C5 LLM summary stub, validation, map-reduce, and persistence', () => {
  it('SOAP prompt and validator files are gone', () => {
    assert.equal(existsSync(join(here, '../services/soap-prompt.ts')), false);
    assert.equal(existsSync(join(here, '../services/validate-structured-note.ts')), false);
  });

  it('C5.5 migration creates notes table linked to sessions', () => {
    const sql = readFileSync(join(here, '../db/migrations/003_c5_notes.sql'), 'utf8');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS notes/);
  });

  it('stub prompt reports what was said and does not diagnose', () => {
    const prompt = buildSessionSummaryPrompt('Patient said sleep is uneven.');
    assert.match(prompt, /report/i);
    assert.match(prompt, /do not diagnose/i);
  });

  it('validateSummary rejects invalid JSON and missing fields', () => {
    assert.equal(validateSummary('not json').ok, false);
    assert.equal(validateSummary(JSON.stringify({ reported: 'short' })).ok, false);
    assert.equal(validateSummary(VALID_SUMMARY).ok, true);
  });

  it('C5.1 GroqLlamaLlmProvider generates via env-configured adapter and maps 429', async () => {
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: VALID_SUMMARY } }] }),
    });
    const llm = createLlmProviderFromEnv(
      { LLM_PROVIDER: 'groq', GROQ_API_KEY: 'test-key' },
      mockFetch as unknown as typeof fetch,
    );
    const text = await llm.generate({ system: 'sys', user: 'user', jsonMode: true });
    assert.equal(text, VALID_SUMMARY);

    const limited = new GroqLlamaLlmProvider({
      apiKey: 'test-key',
      fetchFn: (async () => ({ ok: false, status: 429 })) as unknown as typeof fetch,
    });
    await assert.rejects(() => limited.generate({ system: 's', user: 'u' }), LlmRateLimitError);
  });

  it('C5.4 map-reduce chunks long transcripts then produces a validated summary', async () => {
    const long = 'word '.repeat(2000);
    assert.ok(chunkTranscript(long, 500).length > 1);

    let calls = 0;
    const llm: LlmProvider = {
      name: 'mock-llm',
      async generate(input) {
        calls += 1;
        if (!input.jsonMode) return `Summary chunk ${calls}`;
        return VALID_SUMMARY;
      },
    };

    const saved: Array<{ sessionId: string; body: unknown; provider: string }> = [];
    const statuses: string[] = [];
    const res = await runLlmWorkerJob(
      { sessionId: 'sess_long', transcript: long },
      {
        llm,
        saveNote: async (rec) => {
          saved.push(rec);
        },
        onStatus: (_id, st) => statuses.push(st),
        maxChunkChars: 500,
        sleepFn: async () => {},
      },
    );

    assert.equal(res.ok, true);
    assert.ok(calls > 1);
    assert.equal(saved.length, 1);
    assert.deepEqual(statuses, ['llm_running', 'pdf_running']);
  });

  it('C5.6 retries invalid JSON then fails after policy without persisting', async () => {
    const llm: LlmProvider = {
      name: 'mock-llm',
      async generate() {
        return 'not-json';
      },
    };
    const saved: unknown[] = [];
    const statuses: Array<{ status: string; reason?: string }> = [];
    const res = await runLlmWorkerJob(
      { sessionId: 'sess_bad', transcript: 'Patient said sleep is uneven this week.' },
      {
        llm,
        saveNote: async (rec) => {
          saved.push(rec);
        },
        onStatus: (_id, status, reason) => statuses.push({ status, reason }),
        maxInvalidRetries: 1,
        sleepFn: async () => {},
      },
    );
    assert.deepEqual(res, { ok: false, code: 'invalid_json' });
    assert.equal(saved.length, 0);
    assert.equal(statuses[statuses.length - 1].status, 'failed');
  });
});
