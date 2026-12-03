import { STRIPE_A, STRIPE_B } from './look';

const STRIPE_PX = 18;

/** 暖色竖条纹墙纸。画满 w×h，调用方可以只画一小块再重复 */
export function paintWallpaper(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  const stripe = STRIPE_PX;
  for (let x = 0; x < w; x += stripe * 2) {
    ctx.fillStyle = STRIPE_A;
    ctx.fillRect(x, 0, Math.min(stripe, w - x), h);
    const x2 = x + stripe;
    if (x2 < w) {
      ctx.fillStyle = STRIPE_B;
      ctx.fillRect(x2, 0, Math.min(stripe, w - x2), h);
    }
  }
  ctx.restore();
}

/** 射灯打在墙纸上的光斑：灯口附近很亮，向外铺开后变透 */
export function paintLightPool(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size * 0.08, size * 0.02, size / 2, size * 0.42, size * 0.72);
  g.addColorStop(0, 'rgba(255, 236, 186, 0.95)');
  g.addColorStop(0.38, 'rgba(255, 210, 140, 0.62)');
  g.addColorStop(1, 'rgba(255, 210, 140, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();
}

/** 落在卡面上半部的暖色光锥：顶上能看出来，往下很快淡掉，不把字洗白 */
export function paintCardGlow(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(w / 2, 0, w / 2, h);
  g.addColorStop(0, 'rgba(255, 214, 150, 0.5)');
  g.addColorStop(0.22, 'rgba(255, 206, 140, 0.18)');
  g.addColorStop(0.48, 'rgba(255, 206, 140, 0)');
  g.addColorStop(1, 'rgba(255, 206, 140, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
