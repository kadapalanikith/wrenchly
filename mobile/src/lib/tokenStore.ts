import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Tokens live in the OS keystore on Android/iOS. On web (dev preview only) they stay in memory.
const memory: Record<string, string | null> = {};
const native = Platform.OS !== 'web';
const A = 'wrenchly.access';
const R = 'wrenchly.refresh';

async function get(k: string) {
  return native ? SecureStore.getItemAsync(k) : (memory[k] ?? null);
}
async function set(k: string, v: string) {
  if (native) await SecureStore.setItemAsync(k, v);
  else memory[k] = v;
}
async function del(k: string) {
  if (native) await SecureStore.deleteItemAsync(k);
  else memory[k] = null;
}

export const tokenStore = {
  getAccess: () => get(A),
  getRefresh: () => get(R),
  save: async (access: string, refresh: string) => {
    await set(A, access);
    await set(R, refresh);
  },
  clear: async () => {
    await del(A);
    await del(R);
  },
};
