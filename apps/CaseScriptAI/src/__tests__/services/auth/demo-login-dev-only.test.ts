import { readFileSync } from 'node:fs';
import path from 'node:path';

describe('demo therapist login is gone', () => {
  it('welcome screen uses Google sign-in and has no demo continue', () => {
    const file = path.join(__dirname, '../../../app/(auth)/welcome.tsx');
    const src = readFileSync(file, 'utf8');
    expect(src).toMatch(/Continue with Google/);
    expect(src).not.toMatch(/Continue as therapist \(demo\)/);
    expect(src).not.toMatch(/auth-welcome-therapist-demo/);
  });
});
