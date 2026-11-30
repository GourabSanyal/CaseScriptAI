import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { runLlmBakeoff, scoreStructuredNote } from './llm-bakeoff.mjs';

describe('S0.7 free-tier LLM bake-off (no LangChain)', () => {
  it('rejects invalid JSON and empty SOAP sections', () => {
    assert.equal(scoreStructuredNote('not json').passedGate, false);
    assert.equal(
      scoreStructuredNote(JSON.stringify({ subjective: 'short', objective: '', assessment: '', plan: '' })).passedGate,
      false,
    );
  });

  it('scores and ranks free-tier LLM providers on structured SOAP JSON', async () => {
    const validNote = JSON.stringify({
      subjective: 'Client reports improved sleep quality over the past week.',
      objective: 'Calm affect, coherent speech, engaged throughout session.',
      assessment: 'Positive response to CBT sleep hygiene routine.',
      plan: 'Continue nightly sleep log and review in next weekly session.',
    });
    const results = await runLlmBakeoff({
      transcript: 'Synthetic therapy transcript fixture.',
      providers: [
        { name: 'gemini-2.5-flash-free', generate: async () => '{"subjective":"only one field"}' },
        { name: 'groq-llama-3.3-70b-versatile', generate: async () => validNote },
      ],
    });
    assert.equal(results[0].name, 'groq-llama-3.3-70b-versatile');
    assert.equal(results[0].score, 100);
    assert.equal(results[0].passedGate, true);
  });
});
