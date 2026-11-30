import { mix } from '../color';
import { CARD_H, CARD_W, FULL, inset, type CardLayout, type Rect } from '../layout';
import { RARITY_BADGE, styleNoLabel } from '../text';
import {
  PINK_BLUE, RAINBOW, conic, drawText, fillRoundRect, linear, pill, rad, roundRectPath, strokeRoundRect, withShadow,
  type CardPaintInput, type PaintTarget,
} from './common';
import { paintPhoto } from './photo';

/** 日常版普通款：拍立得 */
export function paintPolaroid({ ctx }: PaintTarget, c: CardPaintInput): void {
  const photo = c.layout.photo!;
  fillRoundRect(ctx, FULL, c.layout.radius, '#FFFDF7');
  paintPhoto(ctx, c, photo, 0);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(photo.x + 1.25, photo.y + 1.25, photo.w - 2.5, photo.h - 2.5);
  tape(ctx, c.series.tape);
  drawText(ctx, c.style.name, 48, 702, { role: 'kai', size: 60, color: '#4A3B2A', maxWidth: 504 });
  drawText(ctx, c.style.quote, 48, 761, { role: 'kai', size: 33.6, color: '#9A8A78', maxWidth: 372 });
  drawText(ctx, `${c.series.name} · ${styleNoLabel(c.style)}`, 552, 793, { role: 'sans', size: 26.4, color: c.series.color, align: 'right' });
  badge(ctx, c, 513, 626);
}

/** 拍立得顶上的胶带：系列胶带色斜条纹，旋转 -4° */
function tape(ctx: CanvasRenderingContext2D, [base, stripe]: [string, string]): void {
  const w = 240;
  const h = 67.2;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.translate(CARD_W / 2, 10.08 + h / 2);
  ctx.rotate(rad(-4));
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = stripe;
  ctx.beginPath();
  for (let x = -w / 2 - h; x < w / 2; x += 42) {
    ctx.moveTo(x, -h / 2);
    ctx.lineTo(x + 21, -h / 2);
    ctx.lineTo(x + 21 + h, h / 2);
    ctx.lineTo(x + h, h / 2);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

/** 拍立得右下的圆形稀有度贴纸（系列色，旋转 12°） */
function badge(ctx: CanvasRenderingContext2D, c: CardPaintInput, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad(12));
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.2)', blur: 21, y: 8 }, () => {
    ctx.beginPath();
    ctx.arc(0, 0, 63, 0, Math.PI * 2);
    ctx.fillStyle = c.series.color;
    ctx.fill();
  });
  drawText(ctx, RARITY_BADGE[c.style.rarity], 0, 0, { role: 'sans', size: 28.8, weight: 700, color: '#FFFFFF', align: 'center', maxWidth: 110 });
  ctx.restore();
}

/** 日常版稀有款：系列色收藏闪卡 */
export function paintRare({ ctx }: PaintTarget, c: CardPaintInput): void {
  const photo = c.layout.photo!;
  const plate = c.layout.plate!;
  const sc = c.series.color;
  fillRoundRect(ctx, FULL, c.layout.radius, linear(ctx, 160, FULL, [[0, mix(sc, '#FFFFFF', 0.55)], [0.55, sc], [1, mix(sc, '#000000', 0.7)]]));
  strokeRoundRect(ctx, inset(FULL, 3.75), c.layout.radius - 3.75, 'rgba(255, 255, 255, 0.55)', 7.5);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2.5;
  drawText(ctx, c.series.name, 42, 54.6, { role: 'sans', size: 30, weight: 800, color: '#FFFFFF', maxWidth: 360 });
  drawText(ctx, styleNoLabel(c.style), 558, 54.6, { role: 'sans', size: 30, weight: 800, color: '#FFFFFF', align: 'right' });
  ctx.restore();
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.25)', blur: 25, y: 10 }, () => fillRoundRect(ctx, inset(photo, -7.5), c.layout.photoRadius + 7.5, '#FFFFFF'));
  paintPhoto(ctx, c, photo, c.layout.photoRadius);
  fillRoundRect(ctx, plate, 25, '#FFFFFF');
  drawText(ctx, c.style.name, plate.x + 25, 672.5, { role: 'sans', size: 45, weight: 800, color: '#333333', maxWidth: 300 });
  drawText(ctx, c.style.quote, plate.x + 25, 727, { role: 'sans', size: 27.5, color: '#888888', maxWidth: plate.w - 50 });
  drawText(ctx, RARITY_BADGE[c.style.rarity], 540, 660.5, { role: 'sans', size: 27.5, weight: 800, color: sc, align: 'right' });
  ribbon(ctx);
}

/** 稀有款右上角的 RARE 斜彩带 */
function ribbon(ctx: CanvasRenderingContext2D): void {
  const box: Rect = { x: -129, y: -22.5, w: 258, h: 45 };
  ctx.save();
  ctx.translate(546, 148.5);
  ctx.rotate(rad(40));
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.25)', blur: 15, y: 5 }, () => {
    ctx.fillStyle = linear(ctx, 90, box, [[0, '#FFE38A'], [1, '#E9A93A']]);
    ctx.fillRect(box.x, box.y, box.w, box.h);
  });
  ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
  ctx.shadowBlur = 2.5;
  ctx.shadowOffsetY = 2.5;
  drawText(ctx, 'RARE', 0, 0, { role: 'sans', size: 25, weight: 900, color: '#FFFFFF', align: 'center', spacing: 5 });
  ctx.restore();
}

/** 隐藏款卡框的内容（日常版隐藏款和图鉴锁定卡共用） */
export interface HiddenShell {
  chips: [string, string];
  name: string;
  quote: string;
  badge: string;
  /** 画照片窗里的内容（照片、占位或星空）。会调用两次：一次正常画，一次在名牌里做毛玻璃底 */
  inner: (ctx: CanvasRenderingContext2D, r: Rect, radius: number) => void;
}

/** 隐藏款卡框：彩虹边 + 圆角全图 + 左上两枚小标签 + 底部毛玻璃名牌 + 粉蓝稀有度胶囊 */
export function paintHiddenShell(ctx: CanvasRenderingContext2D, layout: CardLayout, s: HiddenShell): void {
  const photo = layout.photo!;
  const plate = layout.plate!;
  fillRoundRect(ctx, FULL, layout.radius, conic(ctx, 0, CARD_W / 2, CARD_H / 2, RAINBOW));
  s.inner(ctx, photo, layout.photoRadius);
  let x = 36;
  for (const text of s.chips) {
    x += pill(ctx, text, x, 57.6, { size: 27.5, padX: 22.5, padY: 7.5, color: '#8A5A00', bg: 'rgba(255, 255, 255, 0.78)' }).w + 12.5;
  }
  ctx.save();
  roundRectPath(ctx, plate, 40);
  ctx.clip();
  ctx.filter = 'blur(24px)';
  s.inner(ctx, photo, layout.photoRadius);
  ctx.filter = 'none';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.66)';
  ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
  ctx.restore();
  drawText(ctx, s.name, plate.x + 30, 710.4, { role: 'sans', size: 45, weight: 800, color: '#2B2B2B', maxWidth: plate.w - 60 });
  drawText(ctx, s.quote, plate.x + 30, 762.4, { role: 'sans', size: 27.5, color: '#555555', maxWidth: plate.w - 230 });
  pill(ctx, s.badge, 552, 755, { size: 27.5, padX: 20, padY: 5, color: '#FFFFFF', bg: box => linear(ctx, 90, box, PINK_BLUE), align: 'right' });
}

/** 日常版隐藏款：圆角全图 */
export function paintHidden({ ctx }: PaintTarget, c: CardPaintInput): void {
  paintHiddenShell(ctx, c.layout, {
    chips: [c.series.name, styleNoLabel(c.style)],
    name: c.style.name,
    quote: c.style.quote,
    badge: RARITY_BADGE[c.style.rarity],
    inner: (g, r, radius) => paintPhoto(g, c, r, radius),
  });
}
