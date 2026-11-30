import type { FrameKind } from '../layout';
import type { CardPaintInput, PaintTarget } from './common';
import { paintHidden, paintPolaroid, paintRare } from './daily';
import { paintShine } from './shine';
import { paintTreasure } from './treasure';

const PAINTERS: Record<FrameKind, (p: PaintTarget, c: CardPaintInput) => void> = {
  polaroid: paintPolaroid,
  rare: paintRare,
  hidden: paintHidden,
  shine_silver: paintShine,
  shine_gold: paintShine,
  tr_base: paintTreasure,
  tr_fur: paintTreasure,
  tr_auto: paintTreasure,
  tr_one: paintTreasure,
};

/** 按卡框画卡片正面 */
export function paintCard(p: PaintTarget, c: CardPaintInput): void {
  PAINTERS[c.frame](p, c);
}

export { paintBack, type BackPaintInput } from './back';
export { paintLocked, type LockedPaintInput } from './locked';
export type { CardPaintInput, PaintTarget } from './common';
