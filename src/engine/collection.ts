import { getSeries } from '../content';
import { EDITIONS, editionOf, type Edition, type Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import type { CardInstance, SaveState } from './state';
import { cardBaseRate } from './wall';

export function ownedEditions(state: SaveState, styleId: string): Set<Edition> {
  return new Set(state.cards.filter(c => c.styleId === styleId).map(c => editionOf(c.variant)));
}

export function seriesProgress(state: SaveState, seriesId: string) {
  const series = getSeries(seriesId);
  if (!series) throw new Error(`unknown series ${seriesId}`);
  let daily = 0;
  let full = 0;
  for (const style of series.styles) {
    const owned = ownedEditions(state, style.id);
    if (owned.has('daily')) daily++;
    full += owned.size;
  }
  return { daily, full, dailyTotal: series.styles.length, fullTotal: series.styles.length * EDITIONS.length };
}

export function isOnWall(state: SaveState, cardId: string): boolean {
  return state.wall.slots.includes(cardId);
}

/** 不在墙上，且同款同变体还有别的卡 */
export function canBreakDown(state: SaveState, card: CardInstance): boolean {
  if (isOnWall(state, card.id)) return false;
  return state.cards.some(c => c.id !== card.id && c.styleId === card.styleId && c.variant === card.variant);
}

/** 该款可分解的张数：每个变体保留一张，墙上的卡不算 */
export function breakableCount(state: SaveState, styleId: string): number {
  const byVariant = new Map<Variant, CardInstance[]>();
  for (const c of state.cards) {
    if (c.styleId !== styleId) continue;
    byVariant.set(c.variant, [...(byVariant.get(c.variant) ?? []), c]);
  }
  let n = 0;
  for (const cards of byVariant.values()) {
    const offWall = cards.filter(c => !isOnWall(state, c.id)).length;
    n += Math.min(cards.length - 1, offWall);
  }
  return n;
}

export function breakdownValue(card: CardInstance): number {
  return cardBaseRate(card.styleId, card.variant) * ECONOMY.breakdownFactor;
}

export interface SetCompletion {
  seriesId: string;
  kind: 'daily' | 'full';
  coins: number;
}

/** 发放尚未发放的集齐奖励。直接修改传入的 state，调用方应传入克隆 */
export function grantSetRewards(state: SaveState, seriesId: string): SetCompletion[] {
  const p = seriesProgress(state, seriesId);
  const out: SetCompletion[] = [];
  if (p.daily === p.dailyTotal && !state.rewards.dailySet.includes(seriesId)) {
    state.rewards.dailySet.push(seriesId);
    state.cosmetics.cardBacks.push(seriesId);
    state.coins += ECONOMY.setRewards.dailySet;
    out.push({ seriesId, kind: 'daily', coins: ECONOMY.setRewards.dailySet });
  }
  if (p.full === p.fullTotal && !state.rewards.fullSet.includes(seriesId)) {
    state.rewards.fullSet.push(seriesId);
    state.coins += ECONOMY.setRewards.fullSet;
    out.push({ seriesId, kind: 'full', coins: ECONOMY.setRewards.fullSet });
  }
  return out;
}
