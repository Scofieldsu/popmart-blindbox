import { ECONOMY } from '../../config/economy';
import { SERIES, getStyle } from '../../content';
import type { CardInstance, SaveState } from '../../engine/state';
import { cardBaseRate, type WallView } from '../../engine/wall';
import { VARIANT_RANK } from './dex';
import { fmt } from './format';

export type SlotView =
  | { kind: 'card'; index: number; card: CardInstance; bubble: number }
  | { kind: 'empty'; index: number }
  /** next：下一个能解锁的格子（只能按顺序解锁）；affordable：币够 */
  | { kind: 'locked'; index: number; cost: number; next: boolean; affordable: boolean };

/**
 * 第 index 格的解锁价（index 从 0 起）。还没到要解锁的格子，或者价格表里没有这一格，返回 null。
 * 价格表比格子短时不要用非空断言：调用方把 null 当成不能解锁
 */
export function unlockPrice(index: number, initialSlots: number, costs: readonly number[]): number | null {
  if (index < initialSlots) return null;
  const cost = costs[index - initialSlots];
  return cost === undefined ? null : cost;
}

/** 有卡的格子的标题。款式数据查不到时不把 undefined 写进标题 */
export function slotHeading(index: number, styleName: string | null | undefined): string {
  return `第 ${index + 1} 格 · ${styleName ?? '未知款式'}`;
}

/** 展示墙的 12 格（设计文档 §7.1）：已解锁的放卡或空着，其余锁着并标价 */
export function wallSlots(state: SaveState, view: Pick<WallView, 'bubbles'>): SlotView[] {
  const { initialSlots, maxSlots, unlockCost } = ECONOMY.wall;
  return Array.from({ length: maxSlots }, (_, index): SlotView => {
    if (index >= state.wall.unlocked) {
      const cost = unlockPrice(index, initialSlots, unlockCost);
      if (cost === null) return { kind: 'locked', index, cost: 0, next: false, affordable: false };
      return { kind: 'locked', index, cost, next: index === state.wall.unlocked, affordable: state.coins >= cost };
    }
    const id = state.wall.slots[index];
    const card = id ? state.cards.find(c => c.id === id) : undefined;
    return card ? { kind: 'card', index, card, bubble: view.bubbles[card.id] ?? 0 } : { kind: 'empty', index };
  });
}

export interface BonusTag {
  label: string;
  value: string;
}

/** 墙下面的加成标签：生效中的系列加成和集满加成 */
export function bonusTags(state: SaveState, view: Pick<WallView, 'rates'>): BonusTag[] {
  const tags: BonusTag[] = [];
  const counts = new Map<string, number>();
  for (const id of state.wall.slots.slice(0, state.wall.unlocked)) {
    const card = id ? state.cards.find(c => c.id === id) : undefined;
    const sid = card ? getStyle(card.styleId)?.series.id : undefined;
    if (sid) counts.set(sid, (counts.get(sid) ?? 0) + 1);
  }
  for (const series of SERIES) {
    const bonus = view.rates.seriesBonus[series.id] ?? 0;
    if (bonus > 0) tags.push({ label: `${series.name} ${counts.get(series.id)} 张同墙`, value: `产量 +${Math.round(bonus * 100)}%` });
  }
  if (view.rates.fullBonus > 0) tags.push({ label: `集满 ${state.wall.unlocked} 格`, value: `+${Math.round(view.rates.fullBonus * 100)}%` });
  return tags;
}

/** 没有加成时的提示 */
export const BONUS_HINT = '同系列 3 张同墙产量 +10%、4 张 +20%；放满所有格子再 +10%';

export interface Pickable {
  card: CardInstance;
  /** 一模一样的卡（同款、同变体、同编号）有几张 */
  count: number;
  rate: number;
}

const styleOrder = (styleId: string): number => {
  const found = getStyle(styleId);
  return found ? SERIES.indexOf(found.series) * 100 + found.style.no : 0;
};

/** 能放上墙的卡：不在墙上，一模一样的合成一项；按基础产量从高到低，再按版本、系列和编号 */
export function pickableCards(state: SaveState): Pickable[] {
  const groups = new Map<string, Pickable>();
  for (const card of state.cards) {
    if (state.wall.slots.includes(card.id)) continue;
    const key = `${card.styleId}:${card.variant}:${card.serial ?? '-'}`;
    const g = groups.get(key);
    if (g) g.count++;
    else groups.set(key, { card, count: 1, rate: cardBaseRate(card.styleId, card.variant) });
  }
  return [...groups.values()].sort(
    (a, b) => b.rate - a.rate || VARIANT_RANK[b.card.variant] - VARIANT_RANK[a.card.variant] || styleOrder(a.card.styleId) - styleOrder(b.card.styleId),
  );
}

/** 每小时总产出（收益卡大字）：「+342」 */
export function rateText(total: number): string {
  return `+${fmt(total)}`;
}
