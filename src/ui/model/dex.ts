import { styleNoLabel } from '../../cards/text';
import { ECONOMY } from '../../config/economy';
import { EDITIONS, editionOf, type Edition, type Series, type Style, type Variant } from '../../content/types';
import { breakableCount, seriesProgress } from '../../engine/collection';
import type { CardInstance, SaveState } from '../../engine/state';
import { fmt, seriesShortName } from './format';

/** 图鉴缩略图用拥有的哪一张：版本越高越靠前 */
export const VARIANT_RANK: Record<Variant, number> = { daily: 0, shine_silver: 1, shine_gold: 2, tr_base: 3, tr_fur: 4, tr_auto: 4, tr_one: 5 };

/** 版本最高的一张；一样高时取先拿到的 */
export function bestCard(cards: readonly CardInstance[]): CardInstance | null {
  let best: CardInstance | null = null;
  for (const c of cards) if (!best || VARIANT_RANK[c.variant] > VARIANT_RANK[best.variant]) best = c;
  return best;
}

export interface DexCell {
  style: Style;
  /** 没开出的隐藏款：缩略图是神秘问号，名字写「隐藏款 ？？？」，点不开 */
  mystery: boolean;
  owned: boolean;
  /** 缩略图那一张；没拥有为 null（常规款用灰色的日常版卡面） */
  best: CardInstance | null;
  /** 三个版本小方块 */
  editions: Record<Edition, boolean>;
  /** 闪耀版有金色：「闪」方块是金色 */
  gold: boolean;
  /** 角标「×N」：可分解的重复张数 */
  dup: number;
  /** 角标「全版本」 */
  complete: boolean;
  label: string;
}

/** 图鉴网格（设计文档 §6.1），按款式编号顺序 */
export function dexCells(state: SaveState, series: Series): DexCell[] {
  return series.styles.map(style => {
    const cards = state.cards.filter(c => c.styleId === style.id);
    const has = new Set(cards.map(c => editionOf(c.variant)));
    const owned = cards.length > 0;
    const mystery = !owned && style.rarity === 'sp';
    return {
      style,
      mystery,
      owned,
      best: bestCard(cards),
      editions: { daily: has.has('daily'), shine: has.has('shine'), treasure: has.has('treasure') },
      gold: cards.some(c => c.variant === 'shine_gold'),
      dup: breakableCount(state, style.id),
      complete: has.size === EDITIONS.length,
      label: mystery ? '隐藏款 ？？？' : `${styleNoLabel(style)} ${style.name}`,
    };
  });
}

export interface Progress {
  have: number;
  total: number;
}

export interface DexBanner {
  name: string;
  /** 「8 款 + 1 隐藏 · 每款 3 个版本」 */
  summary: string;
  daily: Progress;
  full: Progress;
  /** 下一个还没拿到的集齐奖励；两个都拿了是 null */
  reward: { label: string; value: string } | null;
  /** 全版本集齐后横幅上的金色系列徽章（设计文档 §6.3） */
  badge: boolean;
  /** Q 版系列在横幅上标「Q版」 */
  chibi: boolean;
}

export function dexBanner(state: SaveState, series: Series): DexBanner {
  const p = seriesProgress(state, series.id);
  const hidden = series.styles.filter(s => s.rarity === 'sp').length;
  const dailyDone = state.rewards.dailySet.includes(series.id);
  const fullDone = state.rewards.fullSet.includes(series.id);
  const reward = !dailyDone
    ? { label: '集齐日常版奖励：', value: `${fmt(ECONOMY.setRewards.dailySet)} 爪爪币 + ${seriesShortName(series)}限定卡背` }
    : !fullDone
      ? { label: '集齐全版本奖励：', value: `${fmt(ECONOMY.setRewards.fullSet)} 爪爪币 + 金色系列徽章` }
      : null;
  return {
    name: series.name,
    summary: `${series.styles.length - hidden} 款 + ${hidden} 隐藏 · 每款 ${EDITIONS.length} 个版本`,
    daily: { have: p.daily, total: p.dailyTotal },
    full: { have: p.full, total: p.fullTotal },
    reward,
    badge: fullDone,
    chibi: series.art === 'chibi',
  };
}
