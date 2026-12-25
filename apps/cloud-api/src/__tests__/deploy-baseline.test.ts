import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '../../../..');

describe('UI v0 Render deploy baseline', () => {
  it('render.cloud-mvp.yaml targets cloud-api with health, UI v0 login, and secret placeholders', () => {
    const yaml = readFileSync(join(repoRoot, 'render.cloud-mvp.yaml'), 'utf8');
    assert.match(yaml, /name:\s*casescriptai-cloud-api/);
    assert.match(yaml, /yarn workspaces focus cloud-api/);
    assert.match(yaml, /yarn workspace cloud-api start/);
    assert.match(yaml, /healthCheckPath:\s*\/health/);
    for (const key of [
      'SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
      'DATABASE_URL',
      'LIVEKIT_URL',
      'LIVEKIT_API_KEY',
      'LIVEKIT_API_SECRET',
      'RECORDING_S3_ACCESS_KEY',
      'RECORDING_S3_SECRET_KEY',
      'RECORDING_S3_BUCKET',
      'RECORDING_S3_ENDPOINT',
    ]) {
      assert.match(yaml, new RegExp(key));
    }
  });

  it('.env.example lists LiveKit + R2 keys and never documents EXPO_PUBLIC secrets', () => {
    const example = readFileSync(join(here, '../../.env.example'), 'utf8');
    assert.match(example, /SUPABASE_URL=/);
    assert.match(example, /LIVEKIT_API_SECRET=/);
    assert.match(example, /RECORDING_S3_SECRET_KEY=/);
    assert.doesNotMatch(example, /EXPO_PUBLIC_LIVEKIT|EXPO_PUBLIC_AUTH_JWT|EXPO_PUBLIC_GROQ/);
  });
});
