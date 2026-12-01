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

/**
 * 下一次签到领第几天的奖励（0 起）。存档里的下标先对循环长度取模：以后改循环天数时，
 * 旧存档里超出范围的下标不会让存档失效或崩溃。签到动作和任务页都用它
 */
export function nextCheckinIndex(state: SaveState): number {
  return state.checkin.dayIndex % ECONOMY.checkin.length;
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
