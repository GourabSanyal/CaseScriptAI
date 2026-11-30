import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const spikesDir = dirname(fileURLToPath(import.meta.url));

describe('S0.1 spike folder layout and decision-matrix template', () => {
  it('provides the three spike track directories', () => {
    for (const track of ['webrtc-record', 'stt-free-tier', 'llm-free-tier']) {
      assert.equal(
        existsSync(join(spikesDir, track)),
        true,
        `expected spikes/${track} directory to exist`,
      );
    }
  });

  it('includes spikes/README.md documenting tracks, gates, and no-PHI rule', () => {
    const readmePath = join(spikesDir, 'README.md');
    assert.equal(existsSync(readmePath), true, 'expected spikes/README.md');
    const content = readFileSync(readmePath, 'utf8');
    assert.match(content, /webrtc-record/);
    assert.match(content, /stt-free-tier/);
    assert.match(content, /llm-free-tier/);
    assert.match(content, /no PHI/i);
  });

  it('includes decision-matrix.template.md with required sections and S0 hard gates', () => {
    const tplPath = join(spikesDir, 'decision-matrix.template.md');
    assert.equal(existsSync(tplPath), true, 'expected spikes/decision-matrix.template.md');
    const content = readFileSync(tplPath, 'utf8');

    for (const section of [
      '## Hard gates',
      '## Candidates',
      '## Measured metrics',
      '## Decision',
      '## Reject reasons',
    ]) {
      assert.ok(content.includes(section), `missing section: ${section}`);
    }

    assert.match(content, /PASS\s*\/\s*FAIL/);
    assert.match(content, /<\s*3s/);
    assert.match(content, /<\s*60s/);
    assert.match(content, /<\s*5\s*min/);
    assert.match(content, /India/i);
  });
});
