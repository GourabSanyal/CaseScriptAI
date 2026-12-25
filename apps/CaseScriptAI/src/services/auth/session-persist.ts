import type { AuthSession } from '@/types/auth';

import { readAuthBlob, writeAuthBlob } from './auth-storage';

export const persistSession = async (session: AuthSession): Promise<void> => {
  const raw = await readAuthBlob();
  let refreshToken = '';
  if (raw) {
    try {
      refreshToken = (JSON.parse(raw) as { refreshToken?: string }).refreshToken ?? '';
    } catch {
      refreshToken = '';
    }
  }
  await writeAuthBlob(JSON.stringify({ ...session, refreshToken }));
};
