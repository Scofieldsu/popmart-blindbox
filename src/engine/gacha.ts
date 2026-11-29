import { getSeries } from '../content';
import type { BoxTier, Rarity, Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import { pickOne, pickWeighted, randInt, type Rng, type Weighted } from './rng';
import type { SaveState } from './state';

export interface RollResult {
  styleId: string;
  rarity: Rarity;
  variant: Variant;
  serial?: number;
  pityTriggered: boolean;
}

/** 某款在某档盒子里的变体概率；已拥有该款 1/1 时，1/1 的概率平分给毛毛卡和签名卡 */
export function variantOddsFor(state: SaveState, styleId: string, tier: BoxTier): Weighted<Variant> {
  const odds = ECONOMY.variantOdds[tier];
  const ownsOne = state.cards.some(c => c.styleId === styleId && c.variant === 'tr_one');
  if (!ownsOne) return odds;
  const oneWeight = odds.find(([v]) => v === 'tr_one')?.[1] ?? 0;
  return odds
    .filter(([v]) => v !== 'tr_one')
    .map(([v, w]) => [v, v === 'tr_fur' || v === 'tr_auto' ? w + oneWeight / 2 : w] as const);
}

/** 再开几盒必出隐藏款（含必出的那一盒），最小为 1 */
export function boxesUntilPity(state: SaveState, seriesId: string): number {
  return Math.max(1, ECONOMY.pityThreshold - (state.pity[seriesId] ?? 0));
}

export function rollCard(state: SaveState, seriesId: string, tier: BoxTier, rng: Rng): RollResult {
  const series = getSeries(seriesId);
  if (!series) throw new Error(`unknown series ${seriesId}`);
  const forced = (state.pity[seriesId] ?? 0) >= ECONOMY.pityThreshold - 1;
  const rarity: Rarity = forced ? 'sp' : pickWeighted(rng, ECONOMY.rarityOdds);
  const style = pickOne(rng, series.styles.filter(s => s.rarity === rarity));
  const variant = pickWeighted(rng, variantOddsFor(state, style.id, tier));
  const result: RollResult = { styleId: style.id, rarity, variant, pityTriggered: forced };
  const max = ECONOMY.serialMax[variant];
  if (max !== undefined) result.serial = randInt(rng, 1, max);
  return result;
}
