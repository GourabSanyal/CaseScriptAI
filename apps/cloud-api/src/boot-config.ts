export interface BootConfig {
  jwtSecret: string;
  /** When true, POST /dev/login is exposed. Never leave on for real PHI. */
  devLogin: boolean;
  /** True only when production + explicit insecure override. */
  insecureDevLogin: boolean;
}

/**
 * Resolves server boot flags from env.
 * UI v0 on Render: NODE_ENV=production + ENABLE_DEV_LOGIN=true needs
 * ALLOW_INSECURE_DEV_LOGIN=true so the process can start without flipping NODE_ENV.
 */
export function resolveBootConfig(env: Record<string, string | undefined>): BootConfig {
  const isProd = env.NODE_ENV === 'production';
  const jwtSecret = env.AUTH_JWT_SECRET ?? '';
  if (!jwtSecret && isProd) {
    throw new Error('AUTH_JWT_SECRET is required in production');
  }

  const wantDevLogin = env.ENABLE_DEV_LOGIN === 'true';
  const allowInsecure = env.ALLOW_INSECURE_DEV_LOGIN === 'true';
  if (wantDevLogin && isProd && !allowInsecure) {
    throw new Error(
      'ENABLE_DEV_LOGIN requires ALLOW_INSECURE_DEV_LOGIN=true when NODE_ENV=production (UI v0 only)',
    );
  }

  return {
    jwtSecret: jwtSecret || 'dev-only-secret-change-me',
    devLogin: wantDevLogin,
    insecureDevLogin: wantDevLogin && isProd && allowInsecure,
  };
}
