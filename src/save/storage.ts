import { createNewSave, type SaveState } from '../engine/state';
import { migrate } from './migrate';

export interface KV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export const MAIN_KEY = 'mengzhua.save.main';
export const BACKUP_KEY = 'mengzhua.save.backup';

export function memoryKV(initial: Record<string, string> = {}): KV & { data: Record<string, string> } {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    async get(key) { return key in data ? data[key]! : null; },
    async set(key, value) { data[key] = value; },
  };
}

export function localStorageKV(): KV {
  return {
    async get(key) { return localStorage.getItem(key); },
    async set(key, value) { localStorage.setItem(key, value); },
  };
}

function parse(raw: string | null): SaveState | null {
  if (raw === null) return null;
  try {
    return migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

export interface LoadResult {
  state: SaveState;
  source: 'main' | 'backup' | 'new';
  corrupted: boolean;
}

/** 读取出错时返回的占位串：不是合法 JSON，后续流程与损坏存档一致 */
const UNREADABLE = '';

/** 读取出错按"该份存档不可读"处理 */
async function safeGet(kv: KV, key: string): Promise<string | null> {
  try {
    return await kv.get(key);
  } catch {
    return UNREADABLE;
  }
}

export async function loadSave(kv: KV, now: number): Promise<LoadResult> {
  const mainRaw = await safeGet(kv, MAIN_KEY);
  const main = parse(mainRaw);
  if (main) return { state: main, source: 'main', corrupted: false };
  const backupRaw = await safeGet(kv, BACKUP_KEY);
  const backup = parse(backupRaw);
  if (backup) return { state: backup, source: 'backup', corrupted: mainRaw !== null };
  return { state: createNewSave(now), source: 'new', corrupted: mainRaw !== null || backupRaw !== null };
}

/**
 * 先把当前主存档（仅当它完好）转为备份，再写新主存档。
 * 出错约定：读取当前主存档出错时跳过备份轮转，照常写主存档；
 * `kv.set` 出错时不吞掉，返回的 Promise 会 reject，由界面层提示「保存失败」。
 */
export async function writeSave(kv: KV, state: SaveState): Promise<void> {
  let current: string | null = null;
  try {
    current = await kv.get(MAIN_KEY);
  } catch {
    current = null;
  }
  if (current !== null && parse(current)) await kv.set(BACKUP_KEY, current);
  await kv.set(MAIN_KEY, JSON.stringify(state));
}
