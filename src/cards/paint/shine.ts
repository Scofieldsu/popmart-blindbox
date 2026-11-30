import { CARD_H, CARD_W, FULL, inset } from '../layout';
import { RARITY_BADGE, formatSerial, styleNoLabel } from '../text';
import {
  conic, drawText, fillRoundRect, linear, rad, serialChip, strokeRoundRect, withShadow,
  type CardPaintInput, type PaintTarget, type Stops,
} from './common';
import { paintPhoto } from './photo';

interface Chrome {
  stops: Stops;
  ink: string;
  badge: string;
  prism: number;
}

const CHROME: Record<'shine_silver' | 'shine_gold', Chrome> = {
  shine_silver: {
    stops: [[0, '#E6EBF1'], [0.22, '#9AA6B5'], [0.42, '#F2F5F9'], [0.64, '#7F8B9C'], [0.82, '#D5DBE3'], [1, '#A4AEBB']],
    ink: '#2E3642', badge: '#DDE6F2', prism: 0.45,
  },
  shine_gold: {
    stops: [[0, '#FFF0B0'], [0.22, '#D29A30'], [0.42, '#FFF4CC'], [0.64, '#A87018'], [0.82, '#F1CF6E'], [1, '#C08A28']],
    ink: '#4A2F06', badge: '#FFE08A', prism: 0.3,
  },
};

/** 闪耀版：金属卡面 + 静态折射纹 + 深色名牌；金色限量多一块编号小牌 */
export function paintShine(p: PaintTarget, c: CardPaintInput): void {
  const { ctx } = p;
  const look = CHROME[c.frame === 'shine_gold' ? 'shine_gold' : 'shine_silver'];
  const photo = c.layout.photo!;
  const plate = c.layout.plate!;
  fillRoundRect(ctx, FULL, c.layout.radius, linear(ctx, 135, FULL, look.stops));
  paintPrism(ctx, look.prism);
  strokeRoundRect(ctx, inset(FULL, 1.95), c.layout.radius - 1.95, 'rgba(255, 255, 255, 0.75)', 3.9);
  const title = drawText(ctx, '闪耀版', 42, 54.6, { role: 'sans', size: 38.4, weight: 900, color: look.ink, spacing: 3 });
  ctx.save();
  ctx.globalAlpha = 0.75;
  drawText(ctx, 'SHINE', 42 + title.width + 10.4, 60.5, { role: 'sans', size: 21.6, weight: 900, color: look.ink, spacing: 4.3 });
  ctx.restore();
  drawText(ctx, styleNoLabel(c.style), 558, 54.6, { role: 'sans', size: 31.2, weight: 900, color: look.ink, align: 'right' });
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.3)', blur: 21, y: 8 }, () => fillRoundRect(ctx, inset(photo, -5.2), c.layout.photoRadius + 5.2, 'rgba(255, 255, 255, 0.9)'));
  paintPhoto(ctx, c, photo, c.layout.photoRadius);
  const serial = formatSerial(c.variant, c.serial);
  if (serial) serialChip(p, serial, 540, 136, 'right', 'shine');
  fillRoundRect(ctx, plate, 21, linear(ctx, 180, plate, [[0, 'rgba(22, 26, 36, 0.9)'], [1, 'rgba(44, 50, 64, 0.94)']]));
  strokeRoundRect(ctx, inset(plate, 1.3), 21 - 1.3, 'rgba(255, 255, 255, 0.25)', 2.6);
  drawText(ctx, c.style.name, 66, 698, { role: 'sans', size: 46.8, weight: 800, color: '#FFFFFF', maxWidth: 340 });
  drawText(ctx, RARITY_BADGE[c.style.rarity], 540, 693.4, { role: 'sans', size: 26.4, weight: 800, color: look.badge, align: 'right' });
  drawText(ctx, `${c.series.name} · ${c.style.quote}`, 66, 760.6, { role: 'sans', size: 26.4, color: 'rgba(255, 255, 255, 0.7)', maxWidth: 468 });
}

/** 折射纹的色带顺序；effects.css 的 .mz-prizm 要和它同色同序 */
export const PRISM_COLORS: readonly string[] = ['#FF4FB8', '#4FD8FF', '#FFE94F', '#7CFF9E', '#B07CFF'];

/** 静态折射纹：重复的彩色锥形色带（每 6° 一种颜色）+ 两组细斜线，用 overlay 叠在金属底上 */
export function paintPrism(ctx: CanvasRenderingContext2D, alpha: number): void {
  const stops: [number, string][] = [];
  for (let i = 0; i < 60; i++) {
    const color = PRISM_COLORS[i % PRISM_COLORS.length]!;
    stops.push([i / 60, color], [(i + 1) / 60, color]);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = conic(ctx, 0, CARD_W / 2, CARD_H * 0.4, stops);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  hatch(ctx, 60, 34, 'rgba(255, 255, 255, 0.55)');
  hatch(ctx, -60, 44, 'rgba(255, 255, 255, 0.4)');
  ctx.restore();
}

/** 平行细线，同 CSS repeating-linear-gradient(angleDeg, 色 0 1px, transparent 1px step) */
function hatch(ctx: CanvasRenderingContext2D, angleDeg: number, step: number, color: string): void {
  const half = Math.hypot(CARD_W, CARD_H) / 2;
  ctx.save();
  ctx.translate(CARD_W / 2, CARD_H / 2);
  ctx.rotate(rad(angleDeg - 90));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let x = -half; x <= half; x += step) {
    ctx.moveTo(x, -half);
    ctx.lineTo(x, half);
  }
  ctx.stroke();
  ctx.restore();
}
