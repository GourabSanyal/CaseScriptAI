import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveBootConfig } from '../boot-config.js';

describe('cloud-api boot config', () => {
  it('defaults PORT to 3002', () => {
    assert.equal(resolveBootConfig({}).port, 3002);
  });

  it('reads PORT from env', () => {
    assert.equal(resolveBootConfig({ PORT: '4000' }).port, 4000);
  });
});
