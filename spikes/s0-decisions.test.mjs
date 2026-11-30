import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const spikesDir = dirname(fileURLToPath(import.meta.url));

describe('S0.8 published spike decision records', () => {
  const tracks = [
    { dir: 'webrtc-record', winner: /LiveKit Cloud/i, port: /RealtimeProvider/ },
    { dir: 'stt-free-tier', winner: /Groq Whisper/i, port: /SttProvider/ },
    { dir: 'llm-free-tier', winner: /Groq Llama/i, port: /LlmProvider/ },
  ];

  for (const { dir, winner, port } of tracks) {
    it(`publishes complete decision.md for ${dir}`, () => {
      const file = join(spikesDir, dir, 'decision.md');
      assert.equal(existsSync(file), true, `missing ${file}`);
      const content = readFileSync(file, 'utf8');
      assert.match(content, /## Decision/);
      assert.match(content, /## Reject reasons/);
      assert.match(content, winner);
      assert.match(content, port);
      assert.match(content, /\|\s*PASS\s*\|/);
    });
  }
});
