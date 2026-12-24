import { readFileSync } from 'node:fs';
import path from 'node:path';

const appRoot = path.resolve(__dirname, '../..');
const read = (rel: string) => readFileSync(path.join(appRoot, rel), 'utf8');

const liveScreens = [
  'src/app/(auth)/welcome.tsx',
  'src/app/(auth)/therapist-login.tsx',
  'src/app/(auth)/patient-join.tsx',
  'src/app/(patient)/waiting-room.tsx',
  'src/app/(app)/record.tsx',
  'src/app/(app)/queue.tsx',
  'src/app/(app)/drafts.tsx',
  'src/app/(app)/account.tsx',
  'src/app/(app)/demo-note.tsx',
  'src/app/(app)/processing.tsx',
  'src/app/(app)/preview.tsx',
  'src/app/(app)/export.tsx',
  'src/app/cloud/therapist.tsx',
  'src/app/cloud/patient.tsx',
  'src/app/cloud/call.tsx',
  'src/app/paywall.tsx',
  'src/components/splash-screen.tsx',
  'src/components/home/home-record-view.tsx',
];

describe('UI design guardrails', () => {
  it('keeps live screens on themed text and off raw placeholder screens', () => {
    for (const file of liveScreens) {
      const source = read(file);
      expect(source).toMatch(
        /ThemedText|ThemedView|AuthScreenShell|HomeRecordView|SplashScreenOverlay|ProcessingView/,
      );
      expect(source).not.toMatch(/<Text>Screen<\/Text>/);
      expect(source).not.toMatch(/paywall\.tsx Screen/);
      expect(source).not.toMatch(/\(app\)\/export\.tsx Screen/);
    }
  });

  it('does not hardcode palette hex values in live screens', () => {
    for (const file of liveScreens) {
      expect(read(file)).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    }
  });

  it('shows ApiLoader on API-wait screens and keeps chat loader-free', () => {
    expect(read('src/app/(auth)/welcome.tsx')).toMatch(/ApiLoader/);
    expect(read('src/app/(auth)/therapist-login.tsx')).toMatch(/ApiLoader/);
    expect(read('src/app/(app)/account.tsx')).toMatch(/ApiLoader/);
    expect(read('src/app/(app)/demo-note.tsx')).toMatch(/ApiLoader/);
    expect(read('src/app/cloud/therapist.tsx')).toMatch(/ApiLoader/);
    expect(read('src/app/cloud/patient.tsx')).toMatch(/ApiLoader/);
    expect(read('src/app/cloud/call.tsx')).toMatch(/ApiLoader/);
    expect(read('src/components/api-loader.tsx')).toMatch(/shouldShowApiLoader/);
    expect(read('src/utils/api-loader.ts')).toMatch(/surface === 'api'/);
  });

  it('uses a flat pill primary button with no heavy shadow', () => {
    const button = read('src/components/gradient-button.tsx');
    expect(button).toMatch(/Radius\.full/);
    expect(button).not.toMatch(/elevation:/);
    expect(button).not.toMatch(/shadowOpacity/);
    expect(button).toMatch(/0\.8/);
  });

  it('keeps enter motion on the shared FadeIn budget', () => {
    expect(read('src/components/auth/auth-screen-shell.tsx')).toMatch(/FadeIn/);
    expect(read('src/app/(auth)/welcome.tsx')).toMatch(/AuthScreenShell|FadeIn/);
    expect(read('src/components/motion/fade-in.tsx')).toMatch(/useMotionBudget/);
  });
});
