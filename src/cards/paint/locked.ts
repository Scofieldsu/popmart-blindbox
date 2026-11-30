import type { Series } from '../../content/types';
import type { CardLayout, Rect } from '../layout';
import { RARITY_BADGE } from '../text';
import { dotGrid, drawText, linear, radial, roundRectPath, sparklePath, type PaintTarget } from './common';
import { paintHiddenShell } from './daily';

export interface LockedPaintInput {
  series: Series;
  layout: CardLayout;
}

const SPARKLES: readonly (readonly [number, number, number])[] = [[0.18, 0.16, 14], [0.8, 0.24, 18], [0.26, 0.62, 11], [0.74, 0.7, 15], [0.5, 0.12, 9]];

/** 图鉴里没开出的隐藏款：隐藏款卡框 + 紫色星空 + 金色问号，不透露款式名和图片 */
export function paintLocked({ ctx }: PaintTarget, c: LockedPaintInput): void {
  paintHiddenShell(ctx, c.layout, {
    chips: [c.series.name, '隐藏款'],
    name: '？？？',
    quote: '开出后才会揭晓',
    badge: RARITY_BADGE.sp,
    inner: mystery,
  });
}

function mystery(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  ctx.fillStyle = radial(ctx, r.x + r.w / 2, r.y + r.h * 0.45, Math.hypot(r.w / 2, r.h * 0.55), [[0, '#6A4AB4'], [0.75, '#22123F'], [1, '#170C2C']]);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  dotGrid(ctx, r, 46, 1.6, 'rgba(255, 255, 255, 0.55)', 9);
  dotGrid(ctx, r, 71, 2.4, 'rgba(255, 236, 180, 0.4)', 33);
  ctx.beginPath();
  for (const [fx, fy, size] of SPARKLES) sparklePath(ctx, r.x + r.w * fx, r.y + r.h * fy, size);
  ctx.fillStyle = 'rgba(255, 240, 200, 0.8)';
  ctx.fill();
  ctx.shadowColor = 'rgba(255, 214, 102, 0.65)';
  ctx.shadowBlur = 35;
  drawText(ctx, '?', r.x + r.w / 2, r.y + r.h * 0.45, {
    role: 'sans', size: 230, weight: 900, align: 'center',
    color: box => linear(ctx, 180, box, [[0, '#FFF3BF'], [0.6, '#E9B949'], [1, '#B9801E']]),
  });
  ctx.restore();
}
