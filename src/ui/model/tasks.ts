import { ALL_BONUS_ID, canCheckin, dailyTasks } from '../../engine/daily';
import type { SaveState } from '../../engine/state';
import { localDateKey } from '../../engine/time';

/** 今天的全勤奖励领过没有（跨天后存档里的 claimed 还是昨天的，不算） */
export function allBonusClaimed(state: SaveState, now: number): boolean {
  return state.daily.date === localDateKey(now) && state.daily.claimed.includes(ALL_BONUS_ID);
}

/** 任务入口要不要亮红点：今天还没签到，或者有做完没领的任务、全勤奖励 */
export function taskAttention(state: SaveState, now: number): boolean {
  if (canCheckin(state, now)) return true;
  const tasks = dailyTasks(state, now);
  if (tasks.some(t => t.done && !t.claimed)) return true;
  return tasks.every(t => t.done) && !allBonusClaimed(state, now);
}
