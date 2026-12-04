import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { localStorageKV, type KV } from '../save/storage';

/** Preferences 的那一点。测试传入假的，避免碰到真插件 */
export interface PreferenceStore {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
}

/**
 * App 的存档存储。
 * 真机用 Capacitor Preferences。网页、开发和单测用 localStorage。
 * 不把网页版 localStorage 迁进 App：WebView 里就算残留旧键也不读。
 */
export function appStorage(): KV {
  if (Capacitor.isNativePlatform()) return preferencesKV(Preferences);
  return localStorageKV();
}

export function preferencesKV(store: PreferenceStore): KV {
  return {
    async get(key) {
      const { value } = await store.get({ key });
      return value;
    },
    async set(key, value) {
      await store.set({ key, value });
    },
  };
}
