import type { BoxTier, Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import { localDateKey } from './time';

export const SAVE_VERSION = 1 as const;

export interface CardInstance {
  id: string;
  styleId: string;
  variant: Variant;
  serial?: number;
  obtainedAt: number;
}

export interface WallState {
  unlocked: number;
  /** 长度恒为 ECONOMY.wall.maxSlots，未放卡为 null */
  slots: (string | null)[];
  bank: number;
  lastTick: number;
}

export interface DailyState {
  date: string;
  opened: number;
  collected: number;
  brokeDown: number;
  claimed: string[];
}

export interface SaveState {
  version: typeof SAVE_VERSION;
  createdAt: number;
  coins: number;
  tickets: Record<BoxTier, number>;
  cards: CardInstance[];
  nextCardId: number;
  /** seriesId → 自上次出隐藏款以来开的盒数 */
  pity: Record<string, number>;
  wall: WallState;
  checkin: { lastDate: string | null; dayIndex: number };
  daily: DailyState;
  rewards: { dailySet: string[]; fullSet: string[] };
  cosmetics: { cardBacks: string[] };
  settings: { haptics: boolean; skipAnimation: boolean };
}

export function createNewSave(now: number): SaveState {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    coins: ECONOMY.newPlayer.coins,
    tickets: { ...ECONOMY.newPlayer.tickets },
    cards: [],
    nextCardId: 1,
    pity: {},
    wall: { unlocked: ECONOMY.wall.initialSlots, slots: Array(ECONOMY.wall.maxSlots).fill(null), bank: 0, lastTick: now },
    checkin: { lastDate: null, dayIndex: 0 },
    daily: { date: localDateKey(now), opened: 0, collected: 0, brokeDown: 0, claimed: [] },
    rewards: { dailySet: [], fullSet: [] },
    cosmetics: { cardBacks: [] },
    settings: { haptics: true, skipAnimation: false },
  };
}
