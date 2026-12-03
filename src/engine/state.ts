import type { Slot } from '../content/shop';
import type { BoxTier, Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import { localDateKey } from './time';

export const SAVE_VERSION = 2 as const;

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

export interface PetState {
  /** 宠物 id，等于系列 id */
  seriesId: string;
  name: string;
  /** 累计亲密度，只增不减 */
  affinity: number;
  /** 已发过礼物的最高等级，领养时为 1 */
  giftedLevel: number;
  outfit: Record<Slot, string | null>;
  /** 穿过的衣服 id，首次穿戴加成用 */
  worn: string[];
  adoptedAt: number;
}

export interface PetDayCount {
  pats: number;
  snacks: number;
  toys: string[];
}

export interface PetsState {
  /** 按领养顺序 */
  adopted: PetState[];
  /** 已买的衣服和玩具 id */
  items: string[];
  /** 零食 id → 库存；为 0 时不保留这个键 */
  snacks: Record<string, number>;
  today: { date: string; perPet: Record<string, PetDayCount> };
}

export function emptyPets(date: string): PetsState {
  return { adopted: [], items: [], snacks: {}, today: { date, perPet: {} } };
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
  pets: PetsState;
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
    pets: emptyPets(localDateKey(now)),
  };
}
