import { ECONOMY, type CheckinReward } from '../../config/economy';
import { ALL_BONUS_ID, canCheckin, dailyTasks, nextCheckinIndex } from '../../engine/daily';
import type { SaveState } from '../../engine/state';
import { localDateKey } from '../../engine/time';
import { fmt, TIER_NAME } from './format';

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

/** 签到奖励的文字：「+250 爪爪币」「精品盒免费券」 */
export function rewardText(r: CheckinReward): string {
  return 'coins' in r ? `+${fmt(r.coins)} 爪爪币` : `${TIER_NAME[r.ticket]}免费券`;
}

export interface CheckinDay {
  day: number;
  reward: CheckinReward;
  /** done 这一轮已签；today 今天能签的这一格；tomorrow 今天签过了，明天签这一格；later 之后 */
  state: 'done' | 'today' | 'tomorrow' | 'later';
}

/** 7 天签到的格子（设计文档 §7.4：漏签不重置，第 7 天后回到第 1 天） */
export function checkinDays(state: SaveState, now: number): CheckinDay[] {
  const next = nextCheckinIndex(state);
  const can = canCheckin(state, now);
  // 今天刚签完第 7 天（下标绕回 0）：这一轮的勾留到明天，明天起才换成新一轮
  if (!can && next === 0 && state.checkin.dayIndex > 0) {
    return ECONOMY.checkin.map((reward, i) => ({ day: i + 1, reward, state: 'done' as const }));
  }
  return ECONOMY.checkin.map((reward, i) => ({
    day: i + 1,
    reward,
    state: i < next ? 'done' : i > next ? 'later' : can ? 'today' : 'tomorrow',
  }));
}

export function checkinButton(state: SaveState, now: number): { label: string; enabled: boolean } {
  if (!canCheckin(state, now)) return { label: '今天已签到', enabled: false };
  return { label: `签到领 ${rewardText(ECONOMY.checkin[nextCheckinIndex(state)]!)}`, enabled: true };
}

/** 每日任务没做完时「去完成」去哪一页 */
export const TASK_GOTO: Record<string, { tab: 'open' | 'wall' | 'dex'; label: string }> = {
  open3: { tab: 'open', label: '去开盒' },
  collect1: { tab: 'wall', label: '去收取' },
  breakdown1: { tab: 'dex', label: '去分解' },
};

export interface TaskRow {
  id: string;
  label: string;
  progress: number;
  target: number;
  reward: number;
  done: boolean;
  claimed: boolean;
}

/** 三个每日任务，最后一行是「三项都完成」的全勤奖励 */
export function taskRows(state: SaveState, now: number): TaskRow[] {
  const tasks = dailyTasks(state, now);
  const doneCount = tasks.filter(t => t.done).length;
  return [
    ...tasks.map(t => ({ id: t.id, label: t.label, progress: t.progress, target: t.target, reward: t.reward, done: t.done, claimed: t.claimed })),
    {
      id: ALL_BONUS_ID,
      label: '三项都完成',
      progress: doneCount,
      target: tasks.length,
      reward: ECONOMY.dailyAllBonus,
      done: doneCount === tasks.length,
      claimed: allBonusClaimed(state, now),
    },
  ];
}
