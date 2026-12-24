import { readFileSync } from 'node:fs';
import path from 'node:path';

const appRoot = path.resolve(__dirname, '../..');
const read = (rel: string) => readFileSync(path.join(appRoot, rel), 'utf8');

describe('H8 guardrails', () => {
  it('strips console in production babel config', () => {
    const babel = read('babel.config.js');
    expect(babel).toMatch(/transform-remove-console/);
    expect(babel).toMatch(/production/);
  });

  it('does not depend on expo-av', () => {
    const pkg = JSON.parse(read('package.json')) as {
      dependencies: Record<string, string>;
    };
    expect(pkg.dependencies['expo-av']).toBeUndefined();
  });
});
