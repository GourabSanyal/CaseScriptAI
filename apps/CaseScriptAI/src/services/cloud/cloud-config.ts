/**
 * Cloud API base URL. Unset means cloud UI stays hidden (on-device flow only).
 * Public, non-secret config only.
 */
export function getCloudApiBaseUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_CLOUD_API_URL?.trim();
  return raw ? raw.replace(/\/$/, '') : null;
}
