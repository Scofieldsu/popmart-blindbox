import type { BoxTier, Rarity, Variant } from '../content/types';
import type { Weighted } from '../engine/rng';

export type CheckinReward = { coins: number } | { ticket: BoxTier };
export type DailyCounter = 'opened' | 'collected' | 'brokeDown';

export interface DailyTaskDef {
  id: string;
  label: string;
  counter: DailyCounter;
  target: number;
  reward: number;
}

export interface EconomyConfig {
  boxPrice: Record<BoxTier, number>;
  rarityOdds: Weighted<Rarity>;
  /** 第 N 盒必出隐藏款 */
  pityThreshold: number;
  variantOdds: Record<BoxTier, Weighted<Variant>>;
  /** 有编号的变体及编号上限 */
  serialMax: Partial<Record<Variant, number>>;
  baseRate: Record<Rarity, number>;
  variantMultiplier: Record<Variant, number>;
  /** 按 minCards 从高到低排列 */
  seriesBonus: readonly { minCards: number; bonus: number }[];
  fullWallBonus: number;
  offlineCapHours: number;
  wall: { initialSlots: number; maxSlots: number; unlockCost: readonly number[] };
  breakdownFactor: number;
  checkin: readonly CheckinReward[];
  dailyTasks: readonly DailyTaskDef[];
  dailyAllBonus: number;
  setRewards: { dailySet: number; fullSet: number };
  newPlayer: { coins: number; tickets: Record<BoxTier, number> };
}

export const ECONOMY: EconomyConfig = {
  boxPrice: { basic: 100, premium: 300, deluxe: 800 },
  rarityOdds: [['n', 0.8], ['r', 0.17], ['sp', 0.03]],
  pityThreshold: 40,
  variantOdds: {
    basic: [['daily', 1]],
    premium: [['shine_silver', 0.9], ['shine_gold', 0.1]],
    deluxe: [['tr_base', 0.75], ['tr_fur', 0.12], ['tr_auto', 0.12], ['tr_one', 0.01]],
  },
  serialMax: { shine_gold: 50, tr_fur: 25, tr_auto: 25, tr_one: 1 },
  baseRate: { n: 10, r: 30, sp: 80 },
  variantMultiplier: { daily: 1, shine_silver: 2, shine_gold: 3, tr_base: 4, tr_fur: 6, tr_auto: 6, tr_one: 10 },
  seriesBonus: [{ minCards: 4, bonus: 0.2 }, { minCards: 3, bonus: 0.1 }],
  fullWallBonus: 0.1,
  offlineCapHours: 8,
  // 注意：改 initialSlots / maxSlots 会改变存档格式（slots 长度、unlocked 范围），
  // 必须同时在 src/save/migrate.ts 加一步迁移并把 SAVE_VERSION 加一，否则旧存档校验不通过
  wall: { initialSlots: 6, maxSlots: 12, unlockCost: [2000, 5000, 10000, 20000, 40000, 80000] },
  breakdownFactor: 2,
  checkin: [{ coins: 100 }, { coins: 150 }, { coins: 200 }, { coins: 250 }, { coins: 300 }, { coins: 400 }, { ticket: 'premium' }],
  dailyTasks: [
    { id: 'open3', label: '开 3 个盒子', counter: 'opened', target: 3, reward: 100 },
    { id: 'collect1', label: '收取展示墙 1 次', counter: 'collected', target: 1, reward: 50 },
    { id: 'breakdown1', label: '分解 1 张重复卡', counter: 'brokeDown', target: 1, reward: 50 },
  ],
  dailyAllBonus: 150,
  setRewards: { dailySet: 500, fullSet: 5000 },
  newPlayer: { coins: 600, tickets: { basic: 3, premium: 0, deluxe: 0 } },
};
