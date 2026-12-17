export type CloudApiConfig =
  | { ok: true; baseUrl: string }
  | { ok: false; reason: 'missing' | 'invalid'; message: string };

/**
 * Validates EXPO_PUBLIC_CLOUD_API_URL for cloud test screens.
 * Unset hides cloud entry; invalid URL must not crash the UI.
 */
export function resolveCloudApiConfig(
  env: NodeJS.ProcessEnv = process.env,
): CloudApiConfig {
  const raw = env.EXPO_PUBLIC_CLOUD_API_URL?.trim();
  if (!raw) {
    return {
      ok: false,
      reason: 'missing',
      message:
        'EXPO_PUBLIC_CLOUD_API_URL is missing. Add your Render cloud-api URL to apps/CaseScriptAI/.env and restart Expo.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return {
      ok: false,
      reason: 'invalid',
      message: `EXPO_PUBLIC_CLOUD_API_URL is not a valid URL: "${raw}"`,
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      reason: 'invalid',
      message: `EXPO_PUBLIC_CLOUD_API_URL must start with http:// or https:// (got ${parsed.protocol})`,
    };
  }

  return { ok: true, baseUrl: raw.replace(/\/$/, '') };
}

/** Convenience for welcome links — only a valid base URL enables cloud entry. */
export function getCloudApiBaseUrl(): string | null {
  const cfg = resolveCloudApiConfig();
  return cfg.ok ? cfg.baseUrl : null;
}

/** Machine codes → short UI copy. Never include transcripts/PHI. */
export function describeCloudError(code: string): string {
  switch (code) {
    case 'network_error':
      return 'Cannot reach the cloud API. Check EXPO_PUBLIC_CLOUD_API_URL, Wi‑Fi, and that Render is awake.';
    case 'not_signed_in':
      return 'Sign in first, then try again.';
    case 'dev_login_failed_404':
      return 'Dev login is off or you hit the wrong API. On Render set ENABLE_DEV_LOGIN=true and ALLOW_INSECURE_DEV_LOGIN=true.';
    case 'dev_login_failed_400':
      return 'Dev login rejected the user id. Use letters, numbers, _ or - only (no spaces).';
    case 'realtime_token_failed_503':
      return 'Server LiveKit/R2 is not configured. Set LIVEKIT_* and RECORDING_S3_* on Render, then redeploy.';
    case 'realtime_token_failed_401':
      return 'Session token expired or invalid. Sign in again.';
    case 'realtime_token_failed_403':
      return 'Not allowed to join this call. Use the correct therapist/patient account.';
    case 'redeem_invite_failed_404':
      return 'Invite code not found. Check the code or ask the therapist to create a new session.';
    case 'redeem_invite_failed_403':
      return 'Invite rejected (wrong role or patient).';
    case 'redeem_invite_failed_410':
      return 'Invite expired or revoked. Ask the therapist for a new code.';
    case 'livekit_connect_failed':
      return 'Could not connect to LiveKit. Check LIVEKIT_URL/keys on the server and your network.';
    case 'livekit_media_failed':
      return 'Microphone/camera failed. Allow permissions and try again.';
    default:
      break;
  }

  if (code.startsWith('create_session_failed_')) {
    return `Create session failed (${code.replace('create_session_failed_', '')}). Check auth and API health.`;
  }
  if (code.startsWith('end_call_failed_')) {
    return `End call failed (${code.replace('end_call_failed_', '')}). Recording may be incomplete.`;
  }
  if (code.startsWith('join_session_failed_') || code.startsWith('redeem_invite_failed_')) {
    return `Join failed (${code}). Check invite code and role.`;
  }

  return `Cloud error: ${code}`;
}

/** Metro / Xcode / adb terminal — codes only, never PHI. */
export function logCloudError(scope: string, code: string): void {
  console.error(`[cloud] ${scope}: ${code} — ${describeCloudError(code)}`);
}
