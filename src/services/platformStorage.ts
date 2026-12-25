import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { BACKUP, PRIMARY, type SaveStorage } from './saveService';

// The browser can flush synchronously on pagehide. Native writes are serialized so
// a slower previous checkpoint cannot overwrite the newest one.
export const browserStorage: SaveStorage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value)
};
export async function platformStorage(onFailure: () => void): Promise<SaveStorage> {
  if (!Capacitor.isNativePlatform()) return browserStorage;
  const values = new Map<string, string | null>();
  try {
    for (const key of [PRIMARY, BACKUP]) values.set(key, (await Preferences.get({ key })).value);
    if (!values.get(PRIMARY) && !values.get(BACKUP)) {
      for (const key of [PRIMARY, BACKUP]) values.set(key, browserStorage.getItem(key));
    }
  } catch {
    return {
      getItem() {
        throw new Error('읽기 실패');
      },
      setItem() {
        throw new Error('쓰기 실패');
      }
    };
  }
  let pending = Promise.resolve();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) {
      values.set(key, value);
      pending = pending.then(() => Preferences.set({ key, value })).catch(onFailure);
    }
  };
}
