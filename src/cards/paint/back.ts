import type { Edition, Series } from '../../content/types';
import { CARD_H, CARD_W, FULL, inset, type CardLayout } from '../layout';
import { EDITION_NAME } from '../text';
import { drawText, linear, pill, radial, roundRectPath, sparklePath, strokeRoundRect, type PaintTarget } from './common';

export interface BackPaintInput {
  edition: Edition;
  /** 系列限定卡背（集齐日常版解锁）；null 是通用卡背 */
  series: Series | null;
  layout: CardLayout;
}

const BACK_BG: Record<Edition, string> = { daily: '#2B2340', shine: '#4A5566', treasure: '#1C1846' };

/** 卡背：底色（限定卡背用系列色渐变）+ 四角星花纹 + 金色内框 + 徽记 + 名字 + 版本胶囊 */
export function paintBack({ ctx }: PaintTarget, c: BackPaintInput): void {
  const radius = c.layout.radius;
  ctx.save();
  roundRectPath(ctx, FULL, radius);
  ctx.clip();
  if (c.series) {
    ctx.fillStyle = linear(ctx, 160, FULL, [[0, c.series.color], [1, c.series.colorDark]]);
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    ctx.fillStyle = radial(ctx, CARD_W / 2, CARD_H / 2, Math.hypot(CARD_W, CARD_H) / 2, [[0, 'rgba(0, 0, 0, 0)'], [0.6, 'rgba(0, 0, 0, 0)'], [1, 'rgba(0, 0, 0, 0.28)']]);
  } else {
    ctx.fillStyle = BACK_BG[c.edition];
  }
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.beginPath();
  for (let y = 0; y < CARD_H; y += 125.2) {
    for (let x = 0; x < CARD_W; x += 125.2) {
      sparklePath(ctx, x + 31.3, y + 31.3, 20.9);
      sparklePath(ctx, x + 93.9, y + 88.7, 15.65);
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.restore();
  strokeRoundRect(ctx, inset(FULL, 20.25), radius, 'rgba(240, 200, 110, 0.7)', 3.9);

  const limited = c.series !== null;
  const ink = limited ? '#FFE9B0' : '#F0C86E';
  emblem(ctx, CARD_W / 2, 335, 228, ink);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  drawText(ctx, c.series?.name ?? '萌爪卡盒', CARD_W / 2, 489, { role: 'sans', size: 54, weight: 900, color: ink, align: 'center', spacing: 8.1, maxWidth: 460 });
  ctx.globalAlpha = 0.8;
  drawText(ctx, limited ? '萌爪卡盒 · 限定卡背' : 'MENGZHUA KAHE', CARD_W / 2, 543, { role: 'sans', size: 21.6, color: ink, align: 'center', spacing: 6.5 });
  ctx.restore();
  pill(ctx, EDITION_NAME[c.edition], CARD_W / 2, 598, {
    size: 24, weight: 400, padX: 26, padY: 5.2, color: ink, spacing: 4.8, align: 'center',
    ring: { color: limited ? 'rgba(255, 233, 176, 0.6)' : 'rgba(240, 200, 110, 0.6)', width: 2.6 },
  });
}

/** 卡背中间的圆形徽记（原型 SVG，viewBox 100×100）：双圈 + 问号 + 三颗四角星 */
function emblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, ink: string): void {
  const k = size / 100;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(k, k);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(50, 50, 33, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(50, 50, 27.5, 0, Math.PI * 2);
  ctx.stroke();
  drawText(ctx, '?', 50, 53, { role: 'sans', size: 40, weight: 900, color: ink, align: 'center' });
  ctx.beginPath();
  sparklePath(ctx, 83, 21, 8);
  sparklePath(ctx, 15, 76, 6);
  sparklePath(ctx, 86, 82, 4);
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.restore();
}
