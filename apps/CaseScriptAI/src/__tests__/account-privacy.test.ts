import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const appRoot = path.resolve(__dirname, '../..');
const read = (rel: string) => readFileSync(path.join(appRoot, rel), 'utf8');

describe('Patient Account privacy copy', () => {
  it('states Mumbai storage, HTTPS, Therapist-only clinical access, and hosted AI', () => {
    const account = read('src/app/(patient)/account.tsx');
    expect(account).toMatch(/Mumbai/);
    expect(account).toMatch(/HTTPS/);
    expect(account).toMatch(/Therapist/);
    expect(account).toMatch(/hosted AI/);
  });

  it('does not offer data copy or deletion on Account', () => {
    const account = read('src/app/(patient)/account.tsx');
    expect(account).not.toMatch(/Request a copy of my data/);
    expect(account).not.toMatch(/Request deletion of my data/);
    expect(account).not.toMatch(/data-request/);
    expect(existsSync(path.join(appRoot, 'src/services/data-request.ts'))).toBe(false);
  });
});
