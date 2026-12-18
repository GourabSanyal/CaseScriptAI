import { useCallback, useEffect, useState } from 'react';

import { wakeDemoApi } from '@/services/api/wake-demo-api';
import { getCloudApiBaseUrl } from '@/services/cloud/cloud-config';

type WakeState = {
  isWaking: boolean;
  isReady: boolean;
  wasColdStart: boolean;
  error: string | null;
  retry: () => void;
};

/** Wakes EXPO_PUBLIC_CLOUD_API_URL only (local :3002 or Render) — never DEMO_API. */
export const useWakeDemoApi = (): WakeState => {
  const [isWaking, setIsWaking] = useState(true);
  const [isReady, setIsReady] = useState(false);
  const [wasColdStart, setWasColdStart] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsWaking(true);
    setIsReady(false);
    setError(null);

    void (async () => {
      const baseUrl = getCloudApiBaseUrl();
      if (!baseUrl) {
        if (cancelled) return;
        // ponytail: no cloud URL → don't probe localhost; auth UI still usable
        console.log('[wake] skipped — EXPO_PUBLIC_CLOUD_API_URL unset');
        setIsWaking(false);
        setIsReady(true);
        return;
      }

      const result = await wakeDemoApi({
        baseUrl,
        envKey: 'EXPO_PUBLIC_CLOUD_API_URL',
      });
      if (cancelled) return;
      setIsWaking(false);
      if (!result.success) {
        setError(result.error);
        setIsReady(false);
        return;
      }
      setWasColdStart(result.data.wasColdStart);
      setIsReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return { isWaking, isReady, wasColdStart, error, retry };
};
