import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const appRoot = path.resolve(__dirname, '../..');

describe('Google return route', () => {
  it('has a screen for hereforyou://auth/callback', () => {
    const route = path.join(appRoot, 'src/app/auth/callback.tsx');
    expect(existsSync(route)).toBe(true);
    const hook = readFileSync(path.join(appRoot, 'src/hooks/use-auth-callback.ts'), 'utf8');
    expect(readFileSync(route, 'utf8')).toMatch(/useAuthCallback/);
    expect(hook).toMatch(/finishGoogleRedirect/);
  });
});
