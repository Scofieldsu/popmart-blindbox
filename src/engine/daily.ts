import { ECONOMY, type DailyTaskDef } from '../config/economy';
import type { DailyState, SaveState } from './state';
import { localDateKey } from './time';

export const ALL_BONUS_ID = 'all';

const emptyDaily = (date: string): DailyState => ({ date, opened: 0, collected: 0, brokeDown: 0, claimed: [] });

/** 本地日期前进时清零每日计数。直接修改传入的 state，调用方应传入克隆 */
export function rollDaily(state: SaveState, now: number): void {
  const today = localDateKey(now);
  if (today > state.daily.date) state.daily = emptyDaily(today);
}

export function canCheckin(state: SaveState, now: number): boolean {
  const last = state.checkin.lastDate;
  return last === null || localDateKey(now) > last;
}

export interface TaskStatus extends DailyTaskDef {
  progress: number;
  done: boolean;
  claimed: boolean;
}

export function dailyTasks(state: SaveState, now: number): TaskStatus[] {
  const today = localDateKey(now);
  const d = today > state.daily.date ? emptyDaily(today) : state.daily;
  return ECONOMY.dailyTasks.map(t => {
    const progress = Math.min(d[t.counter], t.target);
    return { ...t, progress, done: progress >= t.target, claimed: d.claimed.includes(t.id) };
  });
}
