import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'hereforyou.auth.session';
const memory = new Map<string, string>();

export const readAuthBlob = async (): Promise<string | null> => {
  if (Platform.OS === 'web') return memory.get(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
};

export const writeAuthBlob = async (value: string): Promise<void> => {
  if (Platform.OS === 'web') {
    memory.set(KEY, value);
    return;
  }
  await SecureStore.setItemAsync(KEY, value);
};

export const clearAuthBlob = async (): Promise<void> => {
  if (Platform.OS === 'web') {
    memory.delete(KEY);
    return;
  }
  await SecureStore.deleteItemAsync(KEY);
};
