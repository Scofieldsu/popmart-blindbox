import { EDITION_NAME, formatSerial } from '../../cards/text';
import { EDITIONS, editionOf, type Edition, type Variant } from '../../content/types';
import { breakdownValue } from '../../engine/collection';
import type { CardInstance, SaveState } from '../../engine/state';
import { cardBaseRate } from '../../engine/wall';
import { VARIANT_RANK } from './dex';
import { fmt, TIER_NAME } from './format';

/** 版本切换格里的变体短名 */
export const VARIANT_SHORT: Record<Variant, string> = {
  daily: '日常',
  shine_silver: '银色',
  shine_gold: '金色',
  tr_base: '烫金',
  tr_fur: '毛毛卡',
  tr_auto: '签名卡',
  tr_one: '至尊 1/1',
};

/** 没拥有的版本用哪个变体的卡面和产量来展示 */
export const SHOWCASE_VARIANT: Record<Edition, Variant> = { daily: 'daily', shine: 'shine_silver', treasure: 'tr_base' };

const EDITION_TIER = { daily: 'basic', shine: 'premium', treasure: 'deluxe' } as const;

/** 同一版本的几张卡的顺序（大卡下面左右切换）：版本高的在前，再按编号、拿到的先后 */
export function sortCards(cards: readonly CardInstance[]): CardInstance[] {
  return [...cards].sort(
    (a, b) => VARIANT_RANK[b.variant] - VARIANT_RANK[a.variant] || (a.serial ?? 0) - (b.serial ?? 0) || a.obtainedAt - b.obtainedAt,
  );
}

export interface EditionTab {
  edition: Edition;
  cards: CardInstance[];
  /** 格子第二行：「✓ 拥有 ×2」「✓ 金色 23/50」；没拥有是「精品盒开出」 */
  note: string;
}

function ownedNote(cards: readonly CardInstance[]): string {
  if (cards.length > 1) return `✓ 拥有 ×${cards.length}`;
  const c = cards[0]!;
  if (c.variant === 'daily') return '✓ 拥有';
  const serial = c.variant === 'tr_one' ? null : formatSerial(c.variant, c.serial);
  return `✓ ${VARIANT_SHORT[c.variant]}${serial ? ` ${serial}` : ''}`;
}

/** 款式详情的三个版本切换格（设计文档 §6.2） */
export function editionTabs(state: SaveState, styleId: string): EditionTab[] {
  const mine = state.cards.filter(c => c.styleId === styleId);
  return EDITIONS.map(edition => {
    const cards = sortCards(mine.filter(c => editionOf(c.variant) === edition));
    return { edition, cards, note: cards.length > 0 ? ownedNote(cards) : `${TIER_NAME[EDITION_TIER[edition]]}开出` };
  });
}

/** 进详情页时选中的版本：拥有的最高版本，一张都没有就是日常版 */
export function defaultEdition(tabs: readonly EditionTab[]): Edition {
  return [...tabs].reverse().find(t => t.cards.length > 0)?.edition ?? 'daily';
}

/**
 * 「分解重复」要分解的卡：每个变体留一张（墙上的那张优先留下，否则留最早拿到的），墙上的卡不分解。
 * 张数和 engine 的 breakableCount 一致
 */
export function breakableCards(state: SaveState, styleId: string): CardInstance[] {
  const groups = new Map<Variant, CardInstance[]>();
  for (const c of state.cards) if (c.styleId === styleId) groups.set(c.variant, [...(groups.get(c.variant) ?? []), c]);
  const out: CardInstance[] = [];
  for (const cards of groups.values()) {
    const onWall = cards.filter(c => state.wall.slots.includes(c.id)).length;
    const off = cards.filter(c => !state.wall.slots.includes(c.id)).sort((a, b) => a.obtainedAt - b.obtainedAt);
    out.push(...off.slice(onWall > 0 ? 0 : 1));
  }
  return out;
}

export function breakdownTotal(cards: readonly CardInstance[]): number {
  return cards.reduce((sum, c) => sum + breakdownValue(c), 0);
}

/** 信息栏「重复」那一行：「日常版多 2 张 → 分解 +40」；不同版本都有重复时不写版本 */
export function duplicateLine(cards: readonly CardInstance[]): string {
  if (cards.length === 0) return '没有可分解的重复';
  const editions = new Set(cards.map(c => editionOf(c.variant)));
  const which = editions.size === 1 ? EDITION_NAME[[...editions][0]!] : '';
  return `${which}多 ${cards.length} 张 → 分解 +${fmt(breakdownTotal(cards))}`;
}

/** 信息栏「放上展示墙」那一行（基础产量，不含系列和集满加成） */
export function rateLine(styleId: string, variant: Variant): string {
  return `+${fmt(cardBaseRate(styleId, variant))} 爪爪币 / 小时`;
}
