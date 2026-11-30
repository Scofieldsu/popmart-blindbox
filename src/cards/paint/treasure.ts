import type { Rarity } from '../../content/types';
import { CARD_H, CARD_W, FULL, STICKER_RADIUS, inset, type Rect } from '../layout';
import { RARITY_BADGE, formatSerial, styleNoLabel } from '../text';
import {
  PINK_BLUE, RAINBOW, conic, dotGrid, drawGoldText, drawPaw, drawText, fillRoundRect, goldShape, goldWindow, linear, pill, rad,
  radial, roundRectPath, serialChip, strokeRoundRect, withShadow, type CardPaintInput, type PaintTarget, type Stops,
} from './common';
import { paintFur, paintPhoto } from './photo';

const DOTS = 'rgba(240, 200, 110, 0.1)';
const DIM_GOLD = 'rgba(240, 200, 110, 0.7)';
const GOLD_PILL: Stops = [[0, '#E9C468'], [1, '#B9852A']];
/** 至尊卡的彩虹金外圈；effects.css 的 .mz-edge-gold 要和它同色 */
export const GOLD_EDGE: Stops = [
  [0, '#FFE9A8'], [1 / 6, '#E2B04A'], [2 / 6, '#FFF6D8'], [3 / 6, '#FFA6DA'], [4 / 6, '#C48A2C'], [5 / 6, '#A6E6FF'], [1, '#FFE9A8'],
];
/** 底栏（名字 + 编号小牌）的竖直中线 */
const BAR_Y = 782;

/** 珍藏版四种：烫金厚卡、毛毛卡、爪印签名卡、至尊 1/1（厚卡的金色侧边在 DOM 效果层） */
export function paintTreasure(p: PaintTarget, c: CardPaintInput): void {
  const one = c.frame === 'tr_one';
  const photo = c.layout.photo!;
  background(p.ctx, c.layout.radius, one);
  goldFrame(p, one ? 23.5 : 15.65, one ? 36.5 : 28.7);
  drawGoldText(p, one ? '珍藏版 · 至尊' : '珍藏版', CARD_W / 2, 60.4, { role: 'sans', size: 33.6, weight: 900, align: 'center', spacing: 15.1 });
  drawGoldText(p, one ? 'ONE OF ONE' : 'TREASURE EDITION', CARD_W / 2, 95.8, { role: 'sans', size: 16.8, weight: 700, align: 'center', spacing: 6.7 });
  goldWindow(p.ctx, photo, c.layout.photoRadius);
  paintPhoto(p.ctx, c, photo, c.layout.photoRadius);
  if (c.frame === 'tr_fur') furBottom(p, c);
  else if (c.frame === 'tr_auto') autoBottom(p, c);
  else if (one) oneBottom(p, c);
  else baseBottom(p, c);
}

/** 深靛蓝点阵底；至尊是彩虹金外圈 + 深色内底 */
function background(ctx: CanvasRenderingContext2D, radius: number, one: boolean): void {
  if (!one) {
    fillRoundRect(ctx, FULL, radius, radial(ctx, CARD_W / 2, 0, Math.hypot(CARD_W / 2, CARD_H), [[0, '#3B3584'], [0.62, '#1C1846'], [1, '#120F2E']]));
    dotGrid(ctx, FULL, 23.5, 3, DOTS, 11.75);
    return;
  }
  fillRoundRect(ctx, FULL, radius, conic(ctx, 0, CARD_W / 2, CARD_H / 2, GOLD_EDGE));
  const inner = inset(FULL, 10.4);
  fillRoundRect(ctx, inner, 23.5, radial(ctx, CARD_W / 2, inner.y, Math.hypot(inner.w / 2, inner.h), [[0, '#2A2236'], [0.65, '#0F0B16'], [1, '#0F0B16']]));
  ctx.save();
  roundRectPath(ctx, inner, 23.5);
  ctx.clip();
  dotGrid(ctx, inner, 23.5, 3, DOTS, 11.75);
  ctx.restore();
}

/** 烫金边框：外圈金线（画进金箔遮罩）、内圈细金线、四角菱形 */
function goldFrame(p: PaintTarget, outer: number, innerInset: number): void {
  const ring = inset(FULL, outer + 2.6);
  goldShape(p, FULL, (g, style) => {
    roundRectPath(g, ring, 20.9 - 2.6);
    g.strokeStyle = style;
    g.lineWidth = 5.2;
    g.stroke();
  });
  strokeRoundRect(p.ctx, inset(FULL, innerInset + 1.3), 13 - 1.3, 'rgba(240, 200, 110, 0.5)', 2.6);
  for (const [x, y] of [[43, 43], [CARD_W - 43, 43], [43, CARD_H - 43], [CARD_W - 43, CARD_H - 43]] as const) {
    goldShape(p, FULL, (g, style) => {
      g.save();
      g.translate(x, y);
      g.rotate(rad(45));
      g.fillStyle = style;
      g.fillRect(-9.15, -9.15, 18.3, 18.3);
      g.restore();
    });
  }
}

/** 编号小牌（右对齐到 right），返回小牌宽度；没有编号返回 0 */
function chip(p: PaintTarget, c: CardPaintInput, right: number): number {
  const serial = formatSerial(c.variant, c.serial);
  return serial ? serialChip(p, serial, right, BAR_Y, 'right', 'treasure').w : 0;
}

/** 烫金厚卡：金箔名字、楷体台词、系列 · 编号 · 稀有度 */
function baseBottom(p: PaintTarget, c: CardPaintInput): void {
  drawGoldText(p, c.style.name, CARD_W / 2, 679.4, { role: 'kai', size: 63, weight: 700, align: 'center', maxWidth: 480 });
  drawText(p.ctx, c.style.quote, CARD_W / 2, 737.7, { role: 'kai', size: 30, color: 'rgba(240, 222, 178, 0.75)', align: 'center', maxWidth: 480 });
  drawText(p.ctx, `${c.series.name} · ${styleNoLabel(c.style)} · ${RARITY_BADGE[c.style.rarity]}`, CARD_W / 2, 780.6, {
    role: 'sans', size: 21.6, color: DIM_GOLD, align: 'center', spacing: 3.24,
  });
}

/** 毛毛卡：左下毛发窗，右边「毛发质感」和名字，底栏系列稀有度 + 编号 */
function furBottom(p: PaintTarget, c: CardPaintInput): void {
  const fur = c.layout.fur!;
  goldWindow(p.ctx, fur, c.layout.photoRadius);
  paintFur(p.ctx, c, fur, c.layout.photoRadius);
  drawGoldText(p, '毛发质感', 336, 576.6, { role: 'sans', size: 27.6, weight: 900, spacing: 3.3 });
  drawText(p.ctx, 'FUR PATCH', 336, 608, { role: 'sans', size: 16.8, weight: 700, color: 'rgba(240, 200, 110, 0.75)', spacing: 5 });
  drawGoldText(p, c.style.name, 336, 668, { role: 'kai', size: 45.6, weight: 700, maxWidth: 210 });
  const w = chip(p, c, 540);
  drawText(p.ctx, `${c.series.name} · ${RARITY_BADGE[c.style.rarity]}`, 60, BAR_Y, {
    role: 'sans', size: 21.6, color: DIM_GOLD, spacing: 3.24, maxWidth: 480 - w - 20,
  });
}

/** 爪印签名卡：签名贴纸，系列稀有度，底栏名字 + 编号 */
function autoBottom(p: PaintTarget, c: CardPaintInput): void {
  paintSticker(p.ctx, c.layout.sticker!, c, { sig: { x: 0.33, y: 0.18, size: 66 }, swoosh: true, cert: '爪印认证 · PAW AUTOGRAPH', certSpacing: 4.2 });
  drawText(p.ctx, `${c.series.name} · ${RARITY_BADGE[c.style.rarity]}`, CARD_W / 2, 735, { role: 'sans', size: 21.6, color: DIM_GOLD, align: 'center', spacing: 3.24 });
  const w = chip(p, c, 540);
  drawGoldText(p, c.style.name, 60, BAR_Y, { role: 'kai', size: 42, weight: 700, maxWidth: 480 - w - 20 });
}

/** 至尊 1/1：照片右下 1/1 印章、左上稀有度胶囊、毛发窗 + 小签名贴纸、底栏名字 + 1 / 1 */
function oneBottom(p: PaintTarget, c: CardPaintInput): void {
  const { ctx } = p;
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.7)', blur: 7.8, y: 5.2 }, () => {
    drawGoldText(p, '1/1', 516, 454.6, { role: 'sans', size: 66, weight: 900, italic: true, align: 'right' });
  });
  rarityTag(ctx, c.style.rarity, 78, 161.7);
  const fur = c.layout.fur!;
  goldWindow(ctx, fur, c.layout.photoRadius);
  paintFur(ctx, c, fur, c.layout.photoRadius);
  paintSticker(ctx, c.layout.sticker!, c, { sig: { x: 0.3, y: 0.3, size: 51 }, swoosh: false, cert: '爪印认证', certSpacing: 1.7 });
  const w = chip(p, c, 522);
  drawGoldText(p, c.style.name, 78, BAR_Y, { role: 'kai', size: 42, weight: 700, maxWidth: 444 - w - 20 });
}

/** 稀有度胶囊：隐藏款粉蓝渐变，其他金色 */
function rarityTag(ctx: CanvasRenderingContext2D, rarity: Rarity, x: number, cy: number): void {
  const stops = rarity === 'sp' ? PINK_BLUE : GOLD_PILL;
  pill(ctx, RARITY_BADGE[rarity], x, cy, { size: 22.8, padX: 18.3, padY: 5.2, color: '#FFFFFF', bg: box => linear(ctx, 90, box, stops) });
}

interface StickerOpts {
  /** 签名位置（相对贴纸的比例）和字号 */
  sig: { x: number; y: number; size: number };
  swoosh: boolean;
  cert: string;
  certSpacing: number;
}

/** 爪印签名贴纸：粉色印泥爪印、毛笔签名、签名花线（可选）、认证小字、镭射防伪圆标 */
function paintSticker(ctx: CanvasRenderingContext2D, s: Rect, c: CardPaintInput, o: StickerOpts): void {
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.45)', blur: 15.7, y: 5.2 }, () => fillRoundRect(ctx, s, STICKER_RADIUS, linear(ctx, 160, s, [[0, '#FFFFFF'], [1, '#F2EEE6']])));
  ctx.save();
  roundRectPath(ctx, s, STICKER_RADIUS);
  ctx.clip();
  ctx.globalAlpha = 0.9;
  drawPaw(ctx, s.x + s.w * 0.06, s.y + s.h * 0.08, s.w * 0.34, -16, '#E8508A');
  ctx.globalAlpha = 1;
  if (o.swoosh) swoosh(ctx, s.x + s.w * 0.3, s.y + s.h * 0.5, s.w * 0.64);
  ctx.save();
  ctx.translate(s.x + s.w * o.sig.x, s.y + s.h * o.sig.y + o.sig.size * 0.65);
  ctx.rotate(rad(-8));
  ctx.transform(1, 0, Math.tan(rad(-14)), 1, 0, 0);
  drawText(ctx, c.style.signName, 0, 0, { role: 'brush', size: o.sig.size, weight: 700, color: '#1F2A6B' });
  ctx.restore();
  drawText(ctx, o.cert, s.x + s.w / 2, s.y + s.h * 0.95 - 10.9, { role: 'sans', size: 16.8, color: '#8B8475', align: 'center', spacing: o.certSpacing });
  const sx = s.x + s.w * 0.95 - 24;
  const sy = s.y + s.h * 0.9 - 24;
  ctx.beginPath();
  ctx.arc(sx, sy, 24, 0, Math.PI * 2);
  ctx.fillStyle = conic(ctx, 0, sx, sy, RAINBOW);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
  strokeRoundRect(ctx, inset(s, 1.3), STICKER_RADIUS - 1.3, 'rgba(255, 255, 255, 0.7)', 2.6);
}

/** 签名下面的花线（原型 SVG，viewBox 200×40），(x, y) 是左上角 */
function swoosh(ctx: CanvasRenderingContext2D, x: number, y: number, width: number): void {
  const k = width / 200;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.strokeStyle = '#1F2A6B';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(4, 30);
  ctx.bezierCurveTo(40, 12, 80, 34, 120, 22);
  ctx.bezierCurveTo(150, 13, 172, 10, 196, 16);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(150, 26);
  ctx.bezierCurveTo(162, 30, 176, 30, 190, 26);
  ctx.stroke();
  ctx.restore();
}
