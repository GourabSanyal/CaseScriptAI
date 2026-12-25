import { useState } from 'react';

import { useAuthStore } from '@/stores/auth-store';
import type { Result } from '@/types/result';

export const useGoogleSignIn = () => {
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const [isBusy, setIsBusy] = useState(false);

  const start = async (): Promise<Result<void>> => {
    setIsBusy(true);
    try {
      const result = await signInWithGoogle();
      if (!result.success) return result;
      return { success: true, data: undefined };
    } finally {
      setIsBusy(false);
    }
  };

  return { signInWithGoogle: start, isBusy };
};
