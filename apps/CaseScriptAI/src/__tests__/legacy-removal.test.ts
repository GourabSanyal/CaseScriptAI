import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const appRoot = path.resolve(__dirname, '../..');
const exists = (rel: string) => existsSync(path.join(appRoot, rel));
const read = (rel: string) => readFileSync(path.join(appRoot, rel), 'utf8');

const removedPaths = [
  'src/app/poc.tsx',
  'src/app/explore.tsx',
  'src/app/paywall.tsx',
  'src/app/(onboarding)/model-download.tsx',
  'src/app/(onboarding)/device-check.tsx',
  'src/app/(app)/record.tsx',
  'src/app/(app)/queue.tsx',
  'src/app/(app)/drafts.tsx',
  'src/app/(app)/account.tsx',
  'src/app/(app)/demo-note.tsx',
  'src/app/(app)/processing.tsx',
  'src/app/(app)/preview.tsx',
  'src/app/(app)/export.tsx',
  'src/services/ai',
  'src/services/audio',
  'src/services/download',
  'src/hooks/ai',
  'scripts/manage-ffmpeg.js',
];

const remainingScreens = [
  'src/app/(auth)/welcome.tsx',
  'src/app/(auth)/therapist-login.tsx',
  'src/app/(auth)/patient-join.tsx',
  'src/app/(patient)/waiting-room.tsx',
  'src/app/cloud/therapist.tsx',
  'src/app/cloud/patient.tsx',
  'src/app/cloud/call.tsx',
];

const droppedDeps = [
  'ffmpeg-kit-react-native',
  'react-native-executorch',
  'react-native-executorch-expo-resource-fetcher',
  'expo-audio',
  'expo-document-picker',
  'expo-print',
  'expo-sharing',
  '@op-engineering/op-sqlite',
];

describe('legacy on-device product is gone', () => {
  it('does not keep removed routes, on-device modules, or FFmpeg scripts', () => {
    for (const rel of removedPaths) {
      expect(exists(rel)).toBe(false);
    }
  });

  it('keeps the current auth, patient, and cloud session screens', () => {
    for (const rel of remainingScreens) {
      expect(exists(rel)).toBe(true);
    }
  });

  it('drops unused on-device dependencies from package.json', () => {
    const pkg = JSON.parse(read('package.json')) as {
      dependencies: Record<string, string>;
      scripts: Record<string, string>;
    };
    for (const dep of droppedDeps) {
      expect(pkg.dependencies[dep]).toBeUndefined();
    }
    expect(pkg.scripts.postinstall ?? '').not.toMatch(/ffmpeg/i);
    expect(pkg.scripts.android ?? '').not.toMatch(/ffmpeg/i);
  });

  it('does not send signed-in Therapists to the old note-taker', () => {
    expect(read('src/app/index.tsx')).not.toMatch(/\(app\)\/record/);
    expect(read('src/app/(auth)/therapist-login.tsx')).not.toMatch(/\(app\)\/record/);
    expect(read('src/app/(auth)/welcome.tsx')).not.toMatch(/\(app\)\/record/);
    expect(read('src/app/index.tsx')).toMatch(/homeHrefForRole/);
    expect(read('src/utils/home-href.ts')).toMatch(/\(therapist\)\/today/);
  });
});
