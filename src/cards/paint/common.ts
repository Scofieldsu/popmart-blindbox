import type { Series, Style, Variant } from '../../content/types';
import type { CardImage } from '../assets';
import { canvasFont, type FontRole } from '../fonts';
import { coverCrop, gradientLine, inset, type CardLayout, type FrameKind, type Rect } from '../layout';
import { fitText } from '../text';

/** 画家函数的画布：ctx 是卡面；gold 是金箔遮罩（只画金箔元素的白色剪影），没有金箔流光的卡为 null */
export interface PaintTarget {
  ctx: CanvasRenderingContext2D;
  gold: CanvasRenderingContext2D | null;
}

/** 画一张卡正面需要的全部输入；photo / fur 为 null 表示缺图，画占位 */
export interface CardPaintInput {
  series: Series;
  style: Style;
  variant: Variant;
  serial?: number;
  frame: FrameKind;
  layout: CardLayout;
  photo: CardImage | null;
  fur: CardImage | null;
}

export type Paint = string | CanvasGradient;

/** 渐变色标：[位置 0–1, 颜色] */
export type Stops = readonly (readonly [number, string])[];

/** 金箔字（原型 .gold-text 在光点居中时的色标） */
export const GOLD_TEXT: Stops = [[0, '#B9852A'], [0.38, '#FFF3C4'], [0.54, '#E2B04A'], [0.72, '#FFF8DE'], [1, '#A87420']];
/** 金线（原型 .gold-line） */
export const GOLD_LINE: Stops = [[0, '#FFF0B8'], [0.3, '#C9952E'], [0.5, '#FFF6D6'], [0.75, '#A8741C'], [1, '#F3D27A']];
export const RAINBOW: Stops = [[0, '#FF8FD8'], [0.25, '#8FD8FF'], [0.5, '#FFF08F'], [0.75, '#FFB38F'], [1, '#FF8FD8']];
export const PINK_BLUE: Stops = [[0, '#FF7AC6'], [1, '#7AD7FF']];

export const rad = (deg: number): number => (deg * Math.PI) / 180;

export function roundRectPath(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  const k = Math.max(0, Math.min(radius, r.w / 2, r.h / 2));
  ctx.beginPath();
  ctx.moveTo(r.x + k, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, k);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, k);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, k);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, k);
  ctx.closePath();
}

function addStops(g: CanvasGradient, stops: Stops): CanvasGradient {
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

/** 同 CSS linear-gradient(angleDeg, ...)，铺在矩形 r 上 */
export function linear(ctx: CanvasRenderingContext2D, angleDeg: number, r: Rect, stops: Stops): CanvasGradient {
  const l = gradientLine(angleDeg, r);
  return addStops(ctx.createLinearGradient(l.x0, l.y0, l.x1, l.y1), stops);
}

export function radial(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, stops: Stops): CanvasGradient {
  return addStops(ctx.createRadialGradient(cx, cy, 0, cx, cy, radius), stops);
}

/** 同 CSS conic-gradient(from fromDeg at cx cy, ...)；canvas 的 0 度朝右，CSS 的 0 度朝上 */
export function conic(ctx: CanvasRenderingContext2D, fromDeg: number, cx: number, cy: number, stops: Stops): CanvasGradient {
  return addStops(ctx.createConicGradient(rad(fromDeg - 90), cx, cy), stops);
}

export function fillRoundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number, style: Paint): void {
  roundRectPath(ctx, r, radius);
  ctx.fillStyle = style;
  ctx.fill();
}

export function strokeRoundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number, style: Paint, width: number): void {
  roundRectPath(ctx, r, radius);
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** 阴影参数；blur 和 CSS 的模糊半径数值相同 */
export interface Shadow {
  color: string;
  blur: number;
  x?: number;
  y?: number;
}

/** 带外阴影画一次（同 CSS box-shadow / drop-shadow） */
export function withShadow(ctx: CanvasRenderingContext2D, s: Shadow, draw: () => void): void {
  ctx.save();
  ctx.shadowColor = s.color;
  ctx.shadowBlur = s.blur;
  ctx.shadowOffsetX = s.x ?? 0;
  ctx.shadowOffsetY = s.y ?? 0;
  draw();
  ctx.restore();
}

/** 内阴影（同 CSS box-shadow: inset）：裁到 r 里面，在 r 外面画一圈粗线，只让它的阴影落进来 */
export function innerShadow(ctx: CanvasRenderingContext2D, r: Rect, radius: number, s: Shadow): void {
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  ctx.shadowColor = s.color;
  ctx.shadowBlur = s.blur;
  ctx.shadowOffsetX = s.x ?? 0;
  ctx.shadowOffsetY = s.y ?? 0;
  roundRectPath(ctx, inset(r, -20), radius + 20);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 40;
  ctx.stroke();
  ctx.restore();
}

/** 照片按 object-fit: cover 画进圆角矩形 */
export function drawCover(ctx: CanvasRenderingContext2D, img: CardImage, r: Rect, radius: number): void {
  const c = coverCrop(img.width, img.height, r.w, r.h);
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  ctx.drawImage(img.source, c.sx, c.sy, c.sw, c.sh, r.x, r.y, r.w, r.h);
  ctx.restore();
}

export interface TextStyle {
  role: FontRole;
  size: number;
  weight?: number;
  italic?: boolean;
  /** 颜色；传函数时按文字实际占的矩形生成渐变 */
  color: Paint | ((box: Rect) => Paint);
  align?: 'left' | 'center' | 'right';
  /** 给了就先缩字号（不小于 minSize，默认 size 的 70%）再截断 */
  maxWidth?: number;
  minSize?: number;
  /** 字间距（像素）；有字间距时逐字画 */
  spacing?: number;
}

function measureWith(ctx: CanvasRenderingContext2D, text: string, font: string, spacing: number): number {
  ctx.font = font;
  if (!spacing) return ctx.measureText(text).width;
  const chars = [...text];
  return chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1);
}

/** 画一行字，y 是竖直中线；返回实际宽度和字号 */
export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, s: TextStyle): { width: number; size: number } {
  const weight = s.weight ?? 400;
  const spacing = s.spacing ?? 0;
  const font = (size: number) => canvasFont(s.role, size, weight, s.italic);
  const fit = s.maxWidth === undefined
    ? { text, size: s.size }
    : fitText((t, size) => measureWith(ctx, t, font(size), spacing), text, s.maxWidth, s.size, s.minSize ?? s.size * 0.7);
  const width = measureWith(ctx, fit.text, font(fit.size), spacing);
  const align = s.align ?? 'left';
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  ctx.fillStyle = typeof s.color === 'function' ? s.color({ x: left, y: y - fit.size / 2, w: width, h: fit.size }) : s.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (!spacing) {
    ctx.fillText(fit.text, left, y);
  } else {
    let cx = left;
    for (const ch of fit.text) {
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + spacing;
    }
  }
  return { width, size: fit.size };
}

/** 金箔字：卡面上画金色渐变，金箔遮罩上在同一位置画白色剪影 */
export function drawGoldText(p: PaintTarget, text: string, x: number, y: number, s: Omit<TextStyle, 'color'>): { width: number; size: number } {
  const out = drawText(p.ctx, text, x, y, { ...s, color: box => linear(p.ctx, 100, box, GOLD_TEXT) });
  if (p.gold) drawText(p.gold, text, x, y, { ...s, color: '#FFFFFF' });
  return out;
}

/** 金色图形：卡面上用金线渐变，金箔遮罩上用白色；draw 对两张画布各调用一次 */
export function goldShape(p: PaintTarget, bounds: Rect, draw: (ctx: CanvasRenderingContext2D, style: Paint) => void): void {
  draw(p.ctx, linear(p.ctx, 135, bounds, GOLD_LINE));
  if (p.gold) draw(p.gold, '#FFFFFF');
}

export interface PillStyle {
  size: number;
  weight?: number;
  padX: number;
  padY: number;
  color: string;
  bg?: Paint | ((box: Rect) => Paint);
  ring?: { color: string; width: number };
  spacing?: number;
  /** x 是标签的左边、右边还是中线，默认左边 */
  align?: 'left' | 'center' | 'right';
}

/** 胶囊形小标签，cy 是竖直中线；返回标签占的矩形 */
export function pill(ctx: CanvasRenderingContext2D, text: string, x: number, cy: number, p: PillStyle): Rect {
  const weight = p.weight ?? 800;
  const spacing = p.spacing ?? 0;
  const w = measureWith(ctx, text, canvasFont('sans', p.size, weight), spacing) + p.padX * 2;
  const h = p.size * 1.2 + p.padY * 2;
  const align = p.align ?? 'left';
  const box: Rect = { x: align === 'left' ? x : align === 'right' ? x - w : x - w / 2, y: cy - h / 2, w, h };
  if (p.bg) fillRoundRect(ctx, box, h / 2, typeof p.bg === 'function' ? p.bg(box) : p.bg);
  if (p.ring) strokeRoundRect(ctx, inset(box, p.ring.width / 2), h / 2 - p.ring.width / 2, p.ring.color, p.ring.width);
  drawText(ctx, text, box.x + w / 2, cy, { role: 'sans', size: p.size, weight, color: p.color, align: 'center', spacing });
  return box;
}

const CHIPS = {
  shine: { size: 36, padX: 18.3, padY: 5.2, radius: 15.7, bg: 'rgba(20, 14, 4, 0.62)', ring: '#F1CF73' },
  treasure: { size: 27.6, padX: 15.7, padY: 2.6, radius: 13, bg: 'rgba(0, 0, 0, 0.3)', ring: 'rgba(240, 200, 110, 0.75)' },
} as const;

/** 收藏编号小牌：深色底 + 金色细边 + 金箔字。x 是 align 那一边，cy 是竖直中线；返回小牌矩形 */
export function serialChip(p: PaintTarget, text: string, x: number, cy: number, align: 'left' | 'right', look: keyof typeof CHIPS): Rect {
  const s = CHIPS[look];
  const w = measureWith(p.ctx, text, canvasFont('sans', s.size, 900), 0) + s.padX * 2;
  const h = s.size * 1.2 + s.padY * 2;
  const box: Rect = { x: align === 'right' ? x - w : x, y: cy - h / 2, w, h };
  fillRoundRect(p.ctx, box, s.radius, s.bg);
  strokeRoundRect(p.ctx, inset(box, 1.3), s.radius - 1.3, s.ring, 2.6);
  drawGoldText(p, text, box.x + w / 2, cy, { role: 'sans', size: s.size, weight: 900, align: 'center' });
  return box;
}

/** 猫爪印（原型 SVG，viewBox 100×100）。第一版只有猫，以后每种动物换自己的爪印 */
const PAW_PAD = 'M50 50 C36 50 26 62 27 72 C28 82 38 84 50 81 C62 84 72 82 73 72 C74 62 64 50 50 50Z';
const PAW_TOES: readonly (readonly [number, number, number, number, number])[] = [
  [22, 42, 8.5, 11, -24], [38, 27, 9, 12, -8], [62, 27, 9, 12, 8], [78, 42, 8.5, 11, 24],
];
let pawPad: Path2D | null = null;

/** 画爪印：(x, y) 是左上角，size 是边长，绕中心旋转 rotateDeg */
export function drawPaw(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rotateDeg: number, color: string): void {
  pawPad ??= new Path2D(PAW_PAD);
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate(rad(rotateDeg));
  ctx.scale(size / 100, size / 100);
  ctx.translate(-50, -50);
  ctx.fillStyle = color;
  ctx.fill(pawPad);
  for (const [cx, cy, rx, ry, rot] of PAW_TOES) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rad(rot), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 四角星路径（卡背花纹、锁定卡星空），中心 (cx, cy)，半径 r；只加路径不填充 */
export function sparklePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
}

/** 点阵（同 CSS radial-gradient 圆点 + background-size 平铺） */
export function dotGrid(ctx: CanvasRenderingContext2D, area: Rect, step: number, r: number, color: string, offset = 0): void {
  ctx.beginPath();
  for (let y = area.y + offset; y < area.y + area.h; y += step) {
    for (let x = area.x + offset; x < area.x + area.w; x += step) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  ctx.fillStyle = color;
  ctx.fill();
}

/** 珍藏版窗口的三层金边 + 投影（原型 box-shadow: 0 0 0 2px #E9C468, 0 0 0 3.5px #6E4C14, 0 0 0 5px #F5D98A, 0 6px 12px） */
export function goldWindow(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  const ring = (d: number, color: string) => fillRoundRect(ctx, inset(r, -d), radius + d, color);
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.55)', blur: 31, y: 16 }, () => ring(13, '#F5D98A'));
  ring(9.1, '#6E4C14');
  ring(5.2, '#E9C468');
}
