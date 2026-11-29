import { getStyle } from '../content';
import type { Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import type { CardInstance, SaveState } from './state';
import { HOUR_MS } from './time';

/** 单卡每小时基础产量（不含系列和集满加成） */
export function cardBaseRate(styleId: string, variant: Variant): number {
  const found = getStyle(styleId);
  if (!found) throw new Error(`unknown style ${styleId}`);
  return ECONOMY.baseRate[found.style.rarity] * ECONOMY.variantMultiplier[variant];
}

export interface WallRates {
  perCard: Record<string, number>;
  total: number;
  seriesBonus: Record<string, number>;
  fullBonus: number;
}

function placedCards(state: SaveState): CardInstance[] {
  const out: CardInstance[] = [];
  for (const id of state.wall.slots.slice(0, state.wall.unlocked)) {
    if (id === null) continue;
    const c = state.cards.find(x => x.id === id);
    if (c) out.push(c);
  }
  return out;
}

const seriesIdOf = (c: CardInstance) => getStyle(c.styleId)!.series.id;

export function wallRates(state: SaveState): WallRates {
  const placed = placedCards(state);
  const count: Record<string, number> = {};
  for (const c of placed) count[seriesIdOf(c)] = (count[seriesIdOf(c)] ?? 0) + 1;
  const seriesBonus: Record<string, number> = {};
  for (const [sid, n] of Object.entries(count)) seriesBonus[sid] = ECONOMY.seriesBonus.find(b => n >= b.minCards)?.bonus ?? 0;
  const fullBonus = placed.length === state.wall.unlocked ? ECONOMY.fullWallBonus : 0;
  const perCard: Record<string, number> = {};
  let total = 0;
  for (const c of placed) {
    const rate = cardBaseRate(c.styleId, c.variant) * (1 + seriesBonus[seriesIdOf(c)]!) * (1 + fullBonus);
    perCard[c.id] = rate;
    total += rate;
  }
  return { perCard, total, seriesBonus, fullBonus };
}

/** 按当前产量结算到 now。直接修改传入的 state，调用方应传入克隆 */
export function tickWall(state: SaveState, now: number): void {
  const w = state.wall;
  const capMs = ECONOMY.offlineCapHours * HOUR_MS;
  const dt = Math.min(Math.max(0, now - w.lastTick), capMs);
  const { total } = wallRates(state);
  const cap = total * ECONOMY.offlineCapHours;
  w.bank = Math.max(w.bank, Math.min(w.bank + total * (dt / HOUR_MS), cap));
  w.lastTick = now;
}

/** 每张墙上卡头顶显示的金额：bank 按单卡产量占比分配，取整，为 0 的不显示 */
export function bubbleAmounts(state: SaveState): Record<string, number> {
  const { perCard, total } = wallRates(state);
  const out: Record<string, number> = {};
  if (total <= 0 || state.wall.bank < 1) return out;
  for (const [id, rate] of Object.entries(perCard)) {
    const amount = Math.floor((state.wall.bank * rate) / total);
    if (amount > 0) out[id] = amount;
  }
  return out;
}
