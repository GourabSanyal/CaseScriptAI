import { readFileSync } from 'node:fs';
import path from 'node:path';

const theme = readFileSync(
  path.resolve(__dirname, '../../constants/theme.ts'),
  'utf8',
);

describe('Serene Clinical theme tokens', () => {
  it('matches the Stitch light palette', () => {
    expect(theme).toMatch(/background: '#fcf9f5'/);
    expect(theme).toMatch(/surface: '#fcf9f5'/);
    expect(theme).toMatch(/backgroundElement: '#f0ede9'/);
    expect(theme).toMatch(/primary: '#3a6750'/);
    expect(theme).toMatch(/onPrimary: '#ffffff'/);
    expect(theme).toMatch(/text: '#1c1c19'/);
    expect(theme).toMatch(/textSecondary: '#414943'/);
    expect(theme).toMatch(/secondary: '#4c616d'/);
  });

  it('uses DM Sans, 16px cards, 20px mobile margins, and pill radius', () => {
    expect(theme).toMatch(/sans: 'DMSans'/);
    expect(theme).toMatch(/md: 16/);
    expect(theme).toMatch(/full: 9999/);
    expect(theme).toMatch(/marginMobile: 20/);
    expect(theme).toMatch(/marginTablet: 40/);
  });
});
