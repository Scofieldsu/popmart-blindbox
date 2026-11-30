import { getSeries, getStyle } from '../content';
import { editionOf, type Edition, type Rarity, type Series, type Style, type Variant } from '../content/types';
import type { CardInstance } from '../engine/state';
import { frameOf, type FrameKind } from './layout';

/** 要画的一面：卡片正面、图鉴里没开出的隐藏款、卡背 */
export type CardFace =
  | { kind: 'card'; styleId: string; variant: Variant; serial?: number }
  | { kind: 'locked'; seriesId: string }
  | { kind: 'back'; edition: Edition; rarity: Rarity; seriesId?: string };

/** 查好内容数据的卡面 */
export type ResolvedFace =
  | { kind: 'card'; series: Series; style: Style; variant: Variant; serial?: number; frame: FrameKind }
  | { kind: 'locked'; series: Series }
  | { kind: 'back'; edition: Edition; rarity: Rarity; series: Series | null };

export function cardFace(c: Pick<CardInstance, 'styleId' | 'variant' | 'serial'>): CardFace {
  return { kind: 'card', styleId: c.styleId, variant: c.variant, serial: c.serial };
}

/**
 * 一张卡的背面：版本跟变体走，稀有度决定圆角（和正面一致）。
 * 这个系列的限定卡背解锁后（存档 cosmetics.cardBacks 里有系列 id）换成限定卡背。
 */
export function backFace(c: Pick<CardInstance, 'styleId' | 'variant'>, unlockedBacks: readonly string[]): CardFace {
  const found = getStyle(c.styleId);
  if (!found) throw new Error(`unknown style ${c.styleId}`);
  const edition = editionOf(c.variant);
  const rarity = found.style.rarity;
  return unlockedBacks.includes(found.series.id)
    ? { kind: 'back', edition, rarity, seriesId: found.series.id }
    : { kind: 'back', edition, rarity };
}

/** 缓存 key：正面按 (styleId, variant, serial)（设计文档 4.5 节） */
export function faceKey(face: CardFace): string {
  switch (face.kind) {
    case 'card': return `card:${face.styleId}:${face.variant}:${face.serial ?? '-'}`;
    case 'locked': return `locked:${face.seriesId}`;
    case 'back': return `back:${face.edition}:${face.rarity}:${face.seriesId ?? '-'}`;
  }
}

function requireSeries(id: string): Series {
  const series = getSeries(id);
  if (!series) throw new Error(`unknown series ${id}`);
  return series;
}

export function resolveFace(face: CardFace): ResolvedFace {
  switch (face.kind) {
    case 'card': {
      const found = getStyle(face.styleId);
      if (!found) throw new Error(`unknown style ${face.styleId}`);
      return {
        kind: 'card', series: found.series, style: found.style, variant: face.variant, serial: face.serial,
        frame: frameOf(face.variant, found.style.rarity),
      };
    }
    case 'locked':
      return { kind: 'locked', series: requireSeries(face.seriesId) };
    case 'back':
      return { kind: 'back', edition: face.edition, rarity: face.rarity, series: face.seriesId ? requireSeries(face.seriesId) : null };
  }
}
