import { SAVE_VERSION, createNewSave, type SaveState } from '../engine/state';
import { migrate } from './migrate';

export interface KV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export const MAIN_KEY = 'mengzhua.save.main';
export const BACKUP_KEY = 'mengzhua.save.backup';
/** 恢复位：内容完整但当前无法采用的存档，在被覆盖前原样存入这里（只写一次） */
export const RECOVERY_KEY = 'mengzhua.save.recovery';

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

/** 一份存档原文的分类结果 */
type Classified =
  | { kind: 'ok'; state: SaveState }
  /** 能解析，版本号比当前代码新（例如装回了旧版 App） */
  | { kind: 'future_version' }
  /** 能解析、有数字版本号，但迁移或校验没通过 */
  | { kind: 'invalid' }
  /** 解析失败，或不是带数字版本号的对象，没有保留价值 */
  | { kind: 'garbage' };

function classify(raw: string): Classified {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { kind: 'garbage' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { kind: 'garbage' };
  const version = (parsed as { version?: unknown }).version;
  if (typeof version !== 'number') return { kind: 'garbage' };
  if (version > SAVE_VERSION) return { kind: 'future_version' };
  try {
    const state = migrate(parsed);
    return state ? { kind: 'ok', state } : { kind: 'invalid' };
  } catch {
    return { kind: 'invalid' };
  }
}

/** 主存档没被采用的原因；采用了主存档或主存档不存在时为 null */
export type MainProblem = 'read_error' | 'invalid' | 'future_version';

export interface LoadResult {
  state: SaveState;
  source: 'main' | 'backup' | 'new';
  corrupted: boolean;
  /** 主存档没被采用的原因；采用了主存档或主存档不存在时为 null */
  mainProblem: MainProblem | null;
}

/** 读取出错的标记：与"不存在"（null）和任何真实内容都区分开 */
const READ_ERROR = Symbol('read_error');

/** 读取出错按"该份存档不可读"处理 */
async function safeGet(kv: KV, key: string): Promise<string | null | typeof READ_ERROR> {
  try {
    return await kv.get(key);
  } catch {
    return READ_ERROR;
  }
}

export async function loadSave(kv: KV, now: number): Promise<LoadResult> {
  const mainRaw = await safeGet(kv, MAIN_KEY);
  let mainProblem: MainProblem | null = null;
  if (mainRaw === READ_ERROR) {
    mainProblem = 'read_error';
  } else if (mainRaw !== null) {
    const c = classify(mainRaw);
    if (c.kind === 'ok') return { state: c.state, source: 'main', corrupted: false, mainProblem: null };
    mainProblem = c.kind === 'future_version' ? 'future_version' : 'invalid';
  }
  const backupRaw = await safeGet(kv, BACKUP_KEY);
  if (backupRaw !== null && backupRaw !== READ_ERROR) {
    const c = classify(backupRaw);
    if (c.kind === 'ok') return { state: c.state, source: 'backup', corrupted: mainProblem !== null, mainProblem };
  }
  return { state: createNewSave(now), source: 'new', corrupted: mainProblem !== null || backupRaw !== null, mainProblem };
}

/**
 * 写入新主存档。顺序：
 * 1. 读当前主存档（读取出错则当作没有，跳过 2–3，照常写主存档）。
 * 2. 当前主存档若"内容完整但无法采用"——更高版本、校验不通过，或属于另一局
 *    （createdAt 与要写入的不同，例如读取出错后新开的一局）——先原样存入恢复位，且不轮转备份。
 *    恢复位只写一次：已有内容就不再覆盖。读写恢复位出错时直接 reject，不动主存档。
 * 3. 当前主存档完好且是同一局：转为备份。无法解析的垃圾既不进恢复位也不轮转。
 * 4. 写新主存档。
 * `kv.set` 出错时不吞掉，返回的 Promise 会 reject，由界面层提示「保存失败」。
 */
export async function writeSave(kv: KV, state: SaveState): Promise<void> {
  let current: string | null = null;
  try {
    current = await kv.get(MAIN_KEY);
  } catch {
    current = null;
  }
  if (current !== null) {
    const c = classify(current);
    if (c.kind === 'ok' && c.state.createdAt === state.createdAt) {
      await kv.set(BACKUP_KEY, current);
    } else if (c.kind !== 'garbage') {
      if ((await kv.get(RECOVERY_KEY)) === null) await kv.set(RECOVERY_KEY, current);
    }
  }
  await kv.set(MAIN_KEY, JSON.stringify(state));
}
