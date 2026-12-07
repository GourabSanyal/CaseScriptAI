/** Unset hides cloud test screens (on-device flow only). */
export function getCloudApiBaseUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_CLOUD_API_URL?.trim();
  return raw ? raw.replace(/\/$/, '') : null;
}
