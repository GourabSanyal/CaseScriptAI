import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeWer, runSttBakeoff } from './stt-bakeoff.mjs';

describe('S0.6 free-tier STT bake-off', () => {
  it('computes 0 WER for identical text and non-zero for substitutions', () => {
    assert.equal(computeWer('Patient reports mild anxiety.', 'patient reports mild anxiety'), 0);
    assert.equal(computeWer('patient reports mild anxiety', 'patient reports severe anxiety'), 0.25);
  });

  it('ranks STT providers by WER and validates the 30-min latency budget', async () => {
    const ref = 'Client reports better sleep this week after cognitive reframing exercises';
    const results = await runSttBakeoff({
      fixtureDurationSec: 30,
      referenceTranscript: ref,
      providers: [
        {
          name: 'deepgram-nova-2-free',
          transcribe: async () => 'Client reports better sleep this week after cognitive framing exercises',
        },
        {
          name: 'groq-whisper-large-v3-turbo',
          transcribe: async () => ref,
        },
      ],
    });
    assert.equal(results[0].name, 'groq-whisper-large-v3-turbo');
    assert.equal(results[0].wer, 0);
    assert.equal(results[0].passedGate, true);
  });
});
