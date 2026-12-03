import { SAVE_VERSION, emptyPets, type SaveState } from '../engine/state';
import { validateSave } from './schema';

export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/**
 * MIGRATIONS[v] 把版本 v 的存档升级到 v + 1。改存档结构时在这里加一步，并把 SAVE_VERSION 加一。
 * 迁移必须保留 createdAt：writeSave 用它区分"同一局"和"另一局"，改了会让旧主存档被误当作另一局存进恢复位。
 */
function dailyDateOf(old: Record<string, unknown>): string {
  const daily = old.daily;
  if (typeof daily === 'object' && daily !== null && !Array.isArray(daily)) {
    const date = (daily as { date?: unknown }).date;
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  }
  return '1970-01-01';
}

/** 第 1 版 → 第 2 版：补上空的 pets，today.date 用存档里的 daily.date。createdAt 原样保留 */
export const MIGRATIONS: Record<number, Migration> = {
  1: old => ({ ...old, version: 2, pets: emptyPets(dailyDateOf(old)) }),
};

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
