import { Linking } from 'react-native';

import type { Result } from '@/types/result';

export const dataRequestEmail = (): string =>
  process.env.EXPO_PUBLIC_DATA_REQUEST_EMAIL?.trim() ?? '';

export const openDataRequest = async (kind: 'copy' | 'deletion'): Promise<Result<true>> => {
  const email = dataRequestEmail();
  if (!email) return { success: false, error: 'data_request_unconfigured' };
  const subject =
    kind === 'copy' ? 'HereForYou data copy request' : 'HereForYou data deletion request';
  try {
    await Linking.openURL(
      `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}`,
    );
    return { success: true, data: true };
  } catch {
    return { success: false, error: 'mail_unavailable' };
  }
};
