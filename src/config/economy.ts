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
  /** 宠物亲密度、等级礼物（宠物设计文档 §4） */
  pets: {
    patAffinity: number;
    patsPerDay: number;
    snacksPerDay: number;
    firstWearAffinity: number;
    nameMaxLength: number;
    /** 升到 2–10 级需要的累计亲密度 */
    levelThresholds: readonly number[];
    /** 没有条目的等级（1 和 10）不发币、不发券 */
    levelGifts: { readonly [level: number]: { coins: number } | { ticket: BoxTier } | undefined };
    unlockLevel: { belly: number; roll: number; special: number; exclusive: number };
  };
  /** 商店价格和亲密度。键是可出售商品 id，专属装扮不在这里 */
  shop: {
    price: Readonly<Record<string, number>>;
    toyAffinity: Readonly<Record<string, number>>;
    snackAffinity: Readonly<Record<string, number>>;
    maxPerPurchase: number;
    maxSnackStock: number;
  };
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
  pets: {
    patAffinity: 5,
    patsPerDay: 3,
    snacksPerDay: 3,
    firstWearAffinity: 10,
    nameMaxLength: 8,
    levelThresholds: [40, 120, 240, 400, 600, 850, 1150, 1500, 2000],
    levelGifts: {
      2: { coins: 100 },
      3: { ticket: 'basic' },
      4: { coins: 300 },
      5: { ticket: 'premium' },
      6: { coins: 600 },
      7: { ticket: 'premium' },
      8: { coins: 1000 },
      9: { ticket: 'deluxe' },
    },
    unlockLevel: { belly: 5, roll: 7, special: 10, exclusive: 10 },
  },
  shop: {
    price: {
      bow: 300, beret: 600, 'strawberry-hat': 900, 'duck-hat': 1200, 'wizard-hat': 1800,
      'bell-collar': 200, scarf: 500, bowtie: 700, pearls: 1500,
      sweater: 800, raincoat: 1000, overalls: 1300, cape: 2000,
      yarn: 300, wand: 600, box: 1000, laser: 1500, tower: 3000,
      fish: 20, stick: 50, 'freeze-dried': 100, can: 180,
    },
    toyAffinity: { yarn: 8, wand: 10, box: 12, laser: 15, tower: 20 },
    snackAffinity: { fish: 5, stick: 12, 'freeze-dried': 25, can: 45 },
    maxPerPurchase: 99,
    maxSnackStock: 999,
  },
};
