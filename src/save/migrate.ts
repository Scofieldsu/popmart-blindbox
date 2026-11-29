import { SAVE_VERSION, type SaveState } from '../engine/state';
import { validateSave } from './schema';

export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/**
 * MIGRATIONS[v] 把版本 v 的存档升级到 v + 1。改存档结构时在这里加一步，并把 SAVE_VERSION 加一。
 * 迁移必须保留 createdAt：writeSave 用它区分"同一局"和"另一局"，改了会让旧主存档被误当作另一局存进恢复位。
 */
export const MIGRATIONS: Record<number, Migration> = {};

export function migrate(raw: unknown, migrations: Record<number, Migration> = MIGRATIONS): SaveState | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  let cur = raw as Record<string, unknown>;
  let v = cur.version;
  if (typeof v !== 'number' || v > SAVE_VERSION) return null;
  while (v < SAVE_VERSION) {
    const step = migrations[v];
    if (!step) return null;
    cur = step(cur);
    v += 1;
    if (cur.version !== v) return null;
  }
  return validateSave(cur) ? cur : null;
}
