import { localStorageKV, type KV } from '../save/storage';

/** App 的存档存储。网页版用 localStorage；第 8 阶段打包时换成 Capacitor Preferences（接口不变） */
export function appStorage(): KV {
  return localStorageKV();
}
