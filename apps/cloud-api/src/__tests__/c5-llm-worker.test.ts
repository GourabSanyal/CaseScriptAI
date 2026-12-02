import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createLlmProviderFromEnv,
  GroqLlamaLlmProvider,
  LlmRateLimitError,
  type LlmProvider,
} from '../providers/llm-provider.js';
import { buildSoapSystemPrompt } from '../services/soap-prompt.js';
import {
  hasHallucinatedVitals,
  validateStructuredNote,
} from '../services/validate-structured-note.js';
import { chunkTranscript, runLlmWorkerJob } from '../workers/llm-worker.js';

const here = dirname(fileURLToPath(import.meta.url));

const VALID_NOTE = JSON.stringify({
  subjective: 'Client reports improved sleep quality over the past week.',
  objective: 'Calm affect, coherent speech, engaged throughout session.',
  assessment: 'Positive response to CBT sleep hygiene routine.',
  plan: 'Continue nightly sleep log and review in next weekly session.',
});

describe('C5 LLM structured note adapter, validation, map-reduce, and persistence', () => {
  it('C5.5 migration creates notes table linked to sessions', () => {
    const sql = readFileSync(join(here, '../db/migrations/003_c5_notes.sql'), 'utf8');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS notes/);
    assert.match(sql, /soap JSONB NOT NULL/);
    assert.match(sql, /REFERENCES sessions\(id\)/);
  });

  it('C5.2 SOAP prompt requires JSON keys and anti-hallucination rules', () => {
    const prompt = buildSoapSystemPrompt();
    assert.match(prompt, /subjective, objective, assessment, plan/);
    assert.match(prompt, /Do not invent/);
    assert.match(prompt, /\[not documented\]/);
  });

  it('C5.3 & C5.6 validateStructuredNote rejects invalid JSON and empty sections', () => {
    assert.equal(validateStructuredNote('not json').ok, false);
    assert.equal(
      validateStructuredNote(JSON.stringify({ subjective: 'short', objective: '', assessment: '', plan: '' })).ok,
      false,
    );
    const ok = validateStructuredNote(VALID_NOTE);
    assert.equal(ok.ok, true);
    assert.equal(
      hasHallucinatedVitals(
        {
          subjective: 'Client reports anxiety.',
          objective: 'BP 140/90 documented in clinic.',
          assessment: 'Hypertension noted.',
          plan: 'Follow up next week.',
        },
        'Client reports anxiety. No vitals discussed.',
      ),
      true,
    );
  });

  it('C5.1 GroqLlamaLlmProvider generates via env-configured adapter and maps 429', async () => {
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: VALID_NOTE } }] }),
    });
    const llm = createLlmProviderFromEnv(
      { LLM_PROVIDER: 'groq', GROQ_API_KEY: 'test-key' },
      mockFetch as unknown as typeof fetch,
    );
    const text = await llm.generate({ system: 'sys', user: 'user', jsonMode: true });
    assert.equal(text, VALID_NOTE);

    const limited = new GroqLlamaLlmProvider({
      apiKey: 'test-key',
      fetchFn: (async () => ({ ok: false, status: 429 })) as unknown as typeof fetch,
    });
    await assert.rejects(
      () => limited.generate({ system: 's', user: 'u' }),
      LlmRateLimitError,
    );
  });

  it('C5.4 map-reduce chunks long transcripts then produces a validated SOAP note', async () => {
    const long = 'word '.repeat(2000);
    assert.ok(chunkTranscript(long, 500).length > 1);

    let calls = 0;
    const llm: LlmProvider = {
      name: 'mock-llm',
      async generate(input) {
        calls += 1;
        if (!input.jsonMode) return `Summary chunk ${calls}`;
        return VALID_NOTE;
      },
    };

    const saved: Array<{ sessionId: string; soap: unknown; provider: string }> = [];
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
    assert.equal(saved[0].provider, 'mock-llm');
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
      { sessionId: 'sess_bad', transcript: 'Client reports mild anxiety this week.' },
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
