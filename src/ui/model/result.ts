import { formatSerial, VARIANT_NAME } from '../../cards/text';
import { getStyle } from '../../content';
import type { Rarity } from '../../content/types';
import type { CardInstance, SaveState } from '../../engine/state';

/** 翻面时的结果标题（同开盒实验室）：「★★ 稀有款  粉肉垫击掌」 */
export const RARITY_TITLE: Record<Rarity, string> = { n: '★ 普通款', r: '★★ 稀有款', sp: '✦ 隐藏款 ✦' };

export function rarityOf(card: Pick<CardInstance, 'styleId'>): Rarity {
  return getStyle(card.styleId)?.style.rarity ?? 'n';
}

export function resultTitle(card: Pick<CardInstance, 'styleId'>): string {
  const found = getStyle(card.styleId);
  return found ? `${RARITY_TITLE[found.style.rarity]}  ${found.style.name}` : '';
}

/** 结果页大卡下面的版本行：「闪耀版 · 金色限量 23/50」 */
export function variantLine(card: Pick<CardInstance, 'variant' | 'serial'>): string {
  const serial = formatSerial(card.variant, card.serial);
  return `${VARIANT_NAME[card.variant]}${serial ? ` ${serial}` : ''}`;
}

/** 展示墙第一个空着的已解锁格子；没有就是 null */
export function firstEmptySlot(state: SaveState): number | null {
  const i = state.wall.slots.slice(0, state.wall.unlocked).indexOf(null);
  return i < 0 ? null : i;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** DOM 大卡比舞台上的卡大一点点，盖住舞台卡在 τ 3.4–4.6 的轻微浮动 */
export const RESULT_CARD_SCALE = 1.06;

/**
 * 结果页大卡的位置：盖在舞台卡片当时的矩形上（以中心放大 RESULT_CARD_SCALE）；
 * 没有矩形（不播动画、舞台没建好）时放在舞台中间偏上，宽度取舞台宽的 56%（最多 240px），5:7
 */
export function resultCardRect(from: Rect | null, stage: { width: number; height: number }): Rect {
  if (from && from.width > 0 && from.height > 0) {
    const cx = from.x + from.width / 2;
    const cy = from.y + from.height / 2;
    const width = from.width * RESULT_CARD_SCALE;
    const height = from.height * RESULT_CARD_SCALE;
    return { x: cx - width / 2, y: cy - height / 2, width, height };
  }
  const width = Math.min(stage.width * 0.56, 240);
  const height = (width * 7) / 5;
  return { x: (stage.width - width) / 2, y: stage.height * 0.44 - height / 2, width, height };
}
