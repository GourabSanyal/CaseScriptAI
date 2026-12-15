import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveBootConfig } from '../boot-config.js';

describe('UI v0 boot config (Render-safe dev login)', () => {
  it('disables dev login by default', () => {
    const cfg = resolveBootConfig({ NODE_ENV: 'production', AUTH_JWT_SECRET: 'x'.repeat(32) });
    assert.equal(cfg.devLogin, false);
    assert.equal(cfg.jwtSecret, 'x'.repeat(32));
  });

  it('allows ENABLE_DEV_LOGIN when NODE_ENV is not production', () => {
    const cfg = resolveBootConfig({
      NODE_ENV: 'development',
      ENABLE_DEV_LOGIN: 'true',
      AUTH_JWT_SECRET: 'secret',
    });
    assert.equal(cfg.devLogin, true);
  });

  it('refuses ENABLE_DEV_LOGIN in production unless ALLOW_INSECURE_DEV_LOGIN=true', () => {
    assert.throws(
      () =>
        resolveBootConfig({
          NODE_ENV: 'production',
          ENABLE_DEV_LOGIN: 'true',
          AUTH_JWT_SECRET: 'x'.repeat(32),
        }),
      /ALLOW_INSECURE_DEV_LOGIN/,
    );
  });

  it('allows ENABLE_DEV_LOGIN in production when ALLOW_INSECURE_DEV_LOGIN=true (UI v0 only)', () => {
    const cfg = resolveBootConfig({
      NODE_ENV: 'production',
      ENABLE_DEV_LOGIN: 'true',
      ALLOW_INSECURE_DEV_LOGIN: 'true',
      AUTH_JWT_SECRET: 'x'.repeat(32),
    });
    assert.equal(cfg.devLogin, true);
    assert.equal(cfg.insecureDevLogin, true);
  });

  it('requires AUTH_JWT_SECRET in production', () => {
    assert.throws(
      () => resolveBootConfig({ NODE_ENV: 'production' }),
      /AUTH_JWT_SECRET/,
    );
  });

  it('falls back to a marked insecure secret outside production when unset', () => {
    const cfg = resolveBootConfig({ NODE_ENV: 'development' });
    assert.match(cfg.jwtSecret, /dev-only/);
  });
});
