import type { Series, Style } from '../../content/types';
import { lighten, mix, rgba } from '../color';
import type { Rect } from '../layout';
import { drawCover, drawPaw, drawText, innerShadow, linear, roundRectPath, type CardPaintInput } from './common';

export interface PlaceholderPalette {
  top: string;
  bottom: string;
  text: string;
  paw: string;
  shadow: string;
}

/** 缺图占位的配色：系列色竖向渐变、淡白爪印、白色款式名 */
export function placeholderPalette(series: Series): PlaceholderPalette {
  return { top: lighten(series.color, 0.45), bottom: series.color, text: '#FFFFFF', paw: 'rgba(255, 255, 255, 0.18)', shadow: rgba(series.colorDark, 0.55) };
}

/** 照片缺失时的占位：系列色渐变底、爪印平铺、居中款式名（设计文档 §9） */
export function paintPhotoPlaceholder(ctx: CanvasRenderingContext2D, r: Rect, radius: number, series: Series, style: Style): void {
  const p = placeholderPalette(series);
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  ctx.fillStyle = linear(ctx, 180, r, [[0, p.top], [1, p.bottom]]);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  for (let row = 0, y = r.y + 18; y < r.y + r.h; row++, y += 96) {
    for (let x = r.x + (row % 2 ? 66 : 18); x < r.x + r.w; x += 96) drawPaw(ctx, x, y, 44, -14, p.paw);
  }
  ctx.shadowColor = p.shadow;
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  drawText(ctx, style.name, r.x + r.w / 2, r.y + r.h / 2, {
    role: 'kai', size: Math.min(72, r.w / 6), weight: 700, color: p.text, align: 'center', maxWidth: r.w * 0.8,
  });
  ctx.restore();
}

/** 照片窗：有照片按 cover 贴图，没有就画占位 */
export function paintPhoto(ctx: CanvasRenderingContext2D, c: CardPaintInput, r: Rect, radius: number): void {
  if (c.photo) drawCover(ctx, c.photo, r, radius);
  else paintPhotoPlaceholder(ctx, r, radius, c.series, c.style);
}

/** 毛发窗：毛发图放大 2.4 倍取中间一块（同原型 background-size: 240%），缺图时画系列色细斜线；最后加内阴影 */
export function paintFur(ctx: CanvasRenderingContext2D, c: CardPaintInput, r: Rect, radius: number): void {
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  if (c.fur) {
    const sw = c.fur.width / 2.4;
    const sh = (sw * r.h) / r.w;
    ctx.drawImage(c.fur.source, (c.fur.width - sw) / 2, Math.max(0, (c.fur.height - sh) / 2), sw, sh, r.x, r.y, r.w, r.h);
  } else {
    ctx.fillStyle = linear(ctx, 160, r, [[0, lighten(c.series.color, 0.2)], [1, c.series.colorDark]]);
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = rgba(mix(c.series.color, '#FFFFFF', 0.4), 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = r.x - r.h; x < r.x + r.w; x += 9) {
      ctx.moveTo(x, r.y + r.h);
      ctx.lineTo(x + r.h * 0.7, r.y);
    }
    ctx.stroke();
  }
  ctx.restore();
  innerShadow(ctx, r, radius, { color: 'rgba(0, 0, 0, 0.65)', blur: 26, y: 13 });
}
