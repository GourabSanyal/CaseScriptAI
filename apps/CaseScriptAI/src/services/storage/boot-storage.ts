import { requireOptionalNativeModule } from 'expo-modules-core';

import { createMemorySecureStore } from '@/services/storage/key-store';
import { loadOrCreateMmkvEncryptionKey } from '@/services/storage/mmkv-encryption';
import { resetAppStorageInstance } from '@/services/storage/mmkv';

const secureStoreFromExpo = async () => {
  if (!requireOptionalNativeModule('ExpoSecureStore')) {
    return createMemorySecureStore();
  }
  const SecureStore = await import('expo-secure-store');
  return {
    getItem: (key: string) => SecureStore.getItemAsync(key),
    setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  };
};

/** Encrypt MMKV before auth persistence writes. */
export const bootAppStorage = async (): Promise<void> => {
  const secure = await secureStoreFromExpo();
  await loadOrCreateMmkvEncryptionKey(secure);
  resetAppStorageInstance();
};
