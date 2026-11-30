import { lighten, rgba } from '../../cards/color';
import { canvasFont } from '../../cards/fonts';
import type { BoxTier } from '../../content/types';
import { mulberry32 } from '../../engine/rng';
import type { OpeningSeries } from './types';

/**
 * 盒子和特效贴图的 Canvas 2D 画家（原型 box-v2.html 的 buildTextures，不含卡面和卡背）。
 * 每个画家只在自己的尺寸（TEXTURE_SIZE）里画，开头 save、结尾 restore；3D 贴图和 2D 降级的盒子都用它们
 */
export type TextureName =
  | 'basicFront' | 'basicSide' | 'basicLidTop' | 'basicLidSide'
  | 'premiumBody' | 'premiumEmblem' | 'deluxeEmblem'
  | 'spark' | 'beam' | 'holo' | 'fallbackBox';

export const TEXTURE_SIZE: Record<TextureName, readonly [number, number]> = {
  basicFront: [512, 563],
  basicSide: [512, 563],
  basicLidTop: [512, 512],
  basicLidSide: [512, 102],
  premiumBody: [512, 512],
  premiumEmblem: [512, 512],
  deluxeEmblem: [512, 512],
  spark: [64, 64],
  beam: [8, 256],
  holo: [256, 256],
  fallbackBox: [512, 640],
};

/** 盒面上的品牌（设计文档 §5.1：原型的「萌宠盲盒 / PET BOX」统一改成「萌爪卡盒」，拉丁字同卡背） */
export const BRAND = '萌爪卡盒';
export const BRAND_LATIN = 'MENGZHUA KAHE';

const CREAM = '#FBF6EE';
const MINT = '#9ADCD3';
const LEATHER = '#2A2462';
const GOLD_METAL = '#F2C14E';
const SATIN = '#F6A9BD';
const GEM = '#FF4FA3';

type Ctx = CanvasRenderingContext2D;

interface LabelStyle {
  size: number;
  weight: number;
  color: string | CanvasGradient;
  /** 字间距（像素），有字间距时逐字画 */
  spacing?: number;
  /** 放不下时按 1px 缩小字号，最小到 size 的 60% */
  maxWidth?: number;
}

function labelWidth(ctx: Ctx, text: string, spacing: number): number {
  if (!spacing) return ctx.measureText(text).width;
  const chars = [...text];
  return chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1);
}

/** 以 (x, y) 为中心画一行字 */
function label(ctx: Ctx, text: string, x: number, y: number, s: LabelStyle): void {
  const spacing = s.spacing ?? 0;
  let size = s.size;
  ctx.font = canvasFont('sans', size, s.weight);
  while (s.maxWidth !== undefined && size > s.size * 0.6 && labelWidth(ctx, text, spacing) > s.maxWidth) {
    size -= 1;
    ctx.font = canvasFont('sans', size, s.weight);
  }
  const width = labelWidth(ctx, text, spacing);
  ctx.fillStyle = s.color;
  ctx.textBaseline = 'middle';
  if (!spacing) {
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y);
    return;
  }
  ctx.textAlign = 'left';
  let cx = x - width / 2;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** 四角星（加进当前路径，不 beginPath） */
function sparklePath(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
}

function sparkle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  sparklePath(ctx, x, y, r);
  ctx.fill();
}

/** 原型的金色渐变：从上到下浅金 → 金 → 深金 */
function goldGradient(ctx: Ctx, h = 512): CanvasGradient {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#FFF6CC');
  g.addColorStop(0.45, '#F5CE62');
  g.addColorStop(1, '#D79A2B');
  return g;
}

/** 开始画一张贴图：save + 裁到自己的尺寸 */
function begin(ctx: Ctx, name: TextureName): readonly [number, number] {
  const size = TEXTURE_SIZE[name];
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, size[0], size[1]);
  ctx.clip();
  return size;
}

/** 普通盒的系列色：腰封用主色，问号徽章、盖侧色带、盖顶问号用深色（白字在 4 个系列上都清楚） */
function basicColors(series: OpeningSeries): { band: string; ink: string } {
  return { band: series.color, ink: series.colorDark };
}

/** 普通盒下半截的波浪腰封 */
function waveBand(ctx: Ctx, w: number, h: number, y0: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, y0);
  for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y0 + Math.sin((x / w) * Math.PI * 3) * 10);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
}

/** 普通盒正面：米白纸盒、系列色波浪腰封、大问号、「普通盒」和系列名 */
export function paintBasicFront(ctx: Ctx, series: OpeningSeries): void {
  const [w, h] = begin(ctx, 'basicFront');
  const c = basicColors(series);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  waveBand(ctx, w, h, 360, c.band);
  ctx.fillStyle = c.ink;
  circle(ctx, 256, 240, 104);
  ctx.fill();
  label(ctx, '?', 256, 250, { size: 150, weight: 900, color: '#FFFFFF' });
  ctx.fillStyle = c.band;
  sparkle(ctx, 120, 150, 22);
  sparkle(ctx, 400, 300, 16);
  label(ctx, '普通盒', 256, 432, { size: 46, weight: 900, color: '#FFFFFF' });
  label(ctx, `${series.name} · ${BRAND}`, 256, 492, { size: 22, weight: 700, color: 'rgba(255, 255, 255, 0.92)', maxWidth: 440 });
  ctx.restore();
}

/** 普通盒侧面：腰封 + 淡淡的问号花纹 */
export function paintBasicSide(ctx: Ctx, series: OpeningSeries): void {
  const [w, h] = begin(ctx, 'basicSide');
  const c = basicColors(series);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  waveBand(ctx, w, h, 360, c.band);
  for (let i = 0; i < 6; i++) {
    label(ctx, '?', 70 + (i % 3) * 186, 160 + Math.floor(i / 3) * 120, { size: 70, weight: 900, color: rgba(c.ink, 0.16) });
  }
  ctx.restore();
}

/** 普通盒盖顶：系列色圆角框 + 大问号 */
export function paintBasicLidTop(ctx: Ctx, series: OpeningSeries): void {
  const [w, h] = begin(ctx, 'basicLidTop');
  const c = basicColors(series);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = c.band;
  ctx.lineWidth = 14;
  roundRect(ctx, 30, 30, w - 60, h - 60, 30);
  ctx.stroke();
  label(ctx, '?', w / 2, h / 2 + 8, { size: 230, weight: 900, color: c.ink });
  ctx.restore();
}

/** 普通盒盖侧：深色色带 + 品牌名 */
export function paintBasicLidSide(ctx: Ctx, series: OpeningSeries): void {
  const [w, h] = begin(ctx, 'basicLidSide');
  ctx.fillStyle = basicColors(series).ink;
  ctx.fillRect(0, 0, w, h);
  label(ctx, `${BRAND} · ${BRAND_LATIN}`, w / 2, h / 2 + 2, { size: 30, weight: 800, color: '#FFFFFF', spacing: 6, maxWidth: 470 });
  ctx.restore();
}

/** 精品盒盒身：薄荷底 + 同色星星暗纹（不随系列变） */
export function paintPremiumBody(ctx: Ctx): void {
  const [w, h] = begin(ctx, 'premiumBody');
  ctx.fillStyle = MINT;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let y = 32, row = 0; y < h + 64; y += 64, row++) {
    for (let x = (row % 2) * 32; x < w + 64; x += 64) sparkle(ctx, x, y, row % 2 ? 9 : 13);
  }
  ctx.restore();
}

/** 精品盒正面的烫金徽章（透明底）：双圈问号、星星、「精品盒」和系列名 */
export function paintPremiumEmblem(ctx: Ctx, series: OpeningSeries): void {
  begin(ctx, 'premiumEmblem');
  const gold = goldGradient(ctx);
  ctx.fillStyle = gold;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 14;
  circle(ctx, 256, 200, 165);
  ctx.stroke();
  ctx.lineWidth = 4;
  circle(ctx, 256, 200, 140);
  ctx.stroke();
  label(ctx, '?', 256, 212, { size: 210, weight: 900, color: gold });
  sparkle(ctx, 72, 70, 26);
  sparkle(ctx, 448, 92, 20);
  sparkle(ctx, 430, 330, 16);
  label(ctx, '精品盒', 256, 432, { size: 60, weight: 900, color: gold });
  label(ctx, `${series.name} · ${BRAND}`, 256, 486, { size: 24, weight: 700, color: gold, maxWidth: 440 });
  ctx.restore();
}

/** 豪华盒盖顶的金冠徽章（透明底）：皇冠、星星、「豪华盒」和系列名 */
export function paintDeluxeEmblem(ctx: Ctx, series: OpeningSeries): void {
  begin(ctx, 'deluxeEmblem');
  const gold = goldGradient(ctx);
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(116, 300);
  for (const [x, y] of [[96, 140], [176, 210], [256, 96], [336, 210], [416, 140], [396, 300]] as const) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, 110, 318, 292, 40, 10);
  ctx.fill();
  for (const [x, y] of [[96, 130], [256, 84], [416, 130]] as const) {
    circle(ctx, x, y, 20);
    ctx.fill();
  }
  ctx.fillStyle = LEATHER;
  for (const x of [176, 256, 336]) {
    circle(ctx, x, 270, 14);
    ctx.fill();
  }
  ctx.fillStyle = gold;
  sparkle(ctx, 60, 250, 22);
  sparkle(ctx, 452, 250, 22);
  label(ctx, '豪华盒', 256, 432, { size: 58, weight: 900, color: gold });
  label(ctx, `${series.name} · ${BRAND}`, 256, 486, { size: 24, weight: 700, color: gold, maxWidth: 440 });
  ctx.restore();
}

/** 光点（粒子、光晕、宝石闪光共用）：白色径向渐变 */
export function paintSpark(ctx: Ctx): void {
  const [w] = begin(ctx, 'spark');
  const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.25, 'rgba(255, 255, 255, 0.8)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, w);
  ctx.restore();
}

/** 光柱：从下往上变透明 */
export function paintBeam(ctx: Ctx): void {
  const [w, h] = begin(ctx, 'beam');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)');
  g.addColorStop(0.6, 'rgba(255, 255, 255, 0.35)');
  g.addColorStop(1, 'rgba(255, 255, 255, 1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** 镭射：彩虹斜向渐变 + 60 个白色小亮点（固定种子 3，同原型） */
export function paintHolo(ctx: Ctx): void {
  const [w, h] = begin(ctx, 'holo');
  const g = ctx.createLinearGradient(0, 0, w, h);
  ['#FF5FC0', '#FFE15F', '#5FFFB0', '#5FC8FF', '#B45FFF', '#FF5FC0'].forEach((c, i) => g.addColorStop(i / 5, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rnd = mulberry32(3);
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 60; i++) {
    ctx.globalAlpha = 0.4 + rnd() * 0.6;
    circle(ctx, rnd() * w, rnd() * h, 0.8 + rnd() * 1.6);
    ctx.fill();
  }
  ctx.restore();
}

/** 在 (x, y) 处按 (w, h) 缩放画另一张贴图 */
function placed(ctx: Ctx, name: TextureName, x: number, y: number, w: number, h: number, paint: () => void): void {
  const [sw, sh] = TEXTURE_SIZE[name];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / sw, h / sh);
  paint();
  ctx.restore();
}

/**
 * 2D 降级盒子图里盖子的位置（画布像素）：split 以上是盖子（连蝴蝶结 / 箱盖徽章），以下是盒身；
 * origin 是盖子转动的中心高度（普通盒、精品盒绕盖子中间飞走，豪华盒绕后沿翻开）
 */
export const FALLBACK_LID: Record<BoxTier, { split: number; origin: number }> = {
  basic: { split: 100, origin: 50 },
  premium: { split: 208, origin: 140 },
  deluxe: { split: 266, origin: 100 },
};

/** 2D 降级的盒子正面（512×640，透明底）：用上面同一套盒面画家拼出盖子和盒身 */
export function paintFallbackBox(ctx: Ctx, tier: BoxTier, series: OpeningSeries): void {
  begin(ctx, 'fallbackBox');
  if (tier === 'basic') fallbackBasic(ctx, series);
  else if (tier === 'premium') fallbackPremium(ctx, series);
  else fallbackDeluxe(ctx, series);
  ctx.restore();
}

function fallbackBasic(ctx: Ctx, series: OpeningSeries): void {
  placed(ctx, 'basicFront', 12, 80, 488, 560, () => paintBasicFront(ctx, series));
  placed(ctx, 'basicLidSide', 0, 0, 512, 100, () => paintBasicLidSide(ctx, series));
}

function fallbackPremium(ctx: Ctx, series: OpeningSeries): void {
  ctx.save();
  roundRect(ctx, 12, 190, 488, 450, 10);
  ctx.clip();
  placed(ctx, 'premiumBody', 12, 190, 488, 488, () => paintPremiumBody(ctx));
  ctx.restore();
  placed(ctx, 'premiumEmblem', 106, 270, 300, 300, () => paintPremiumEmblem(ctx, series));
  // 盖子：比盒身宽一点、颜色浅一点，中间一道竖缎带
  ctx.save();
  roundRect(ctx, 0, 72, 512, 136, 10);
  ctx.clip();
  placed(ctx, 'premiumBody', 0, 72, 512, 512, () => paintPremiumBody(ctx));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(0, 72, 512, 136);
  ctx.fillStyle = SATIN;
  ctx.fillRect(222, 72, 68, 136);
  ctx.restore();
  // 蝴蝶结：两个环 + 结
  ctx.fillStyle = SATIN;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(256 + s * 62, 46);
    ctx.rotate(s * 0.35);
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = lighten(SATIN, 0.25);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(256 + s * 62, 46, 30, 13, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = SATIN;
  circle(ctx, 256, 56, 26);
  ctx.fill();
}

function fallbackDeluxe(ctx: Ctx, series: OpeningSeries): void {
  // 金球脚
  ctx.fillStyle = GOLD_METAL;
  for (const x of [70, 442]) {
    circle(ctx, x, 612, 24);
    ctx.fill();
  }
  // 盒身：靛蓝皮面、金色上下包边、两条竖金条
  ctx.fillStyle = LEATHER;
  roundRect(ctx, 12, 260, 488, 350, 22);
  ctx.fill();
  ctx.fillStyle = GOLD_METAL;
  ctx.fillRect(12, 262, 488, 18);
  ctx.fillRect(12, 584, 488, 20);
  for (const x of [96, 392]) ctx.fillRect(x, 280, 24, 304);
  // 箱盖：靛蓝、金色下沿，正面贴金冠徽章
  ctx.fillStyle = LEATHER;
  roundRect(ctx, 0, 100, 512, 168, 26);
  ctx.fill();
  ctx.fillStyle = GOLD_METAL;
  ctx.fillRect(0, 246, 512, 18);
  placed(ctx, 'deluxeEmblem', 186, 92, 140, 140, () => paintDeluxeEmblem(ctx, series));
  // 金锁扣 + 宝石
  ctx.fillStyle = goldGradient(ctx, 640);
  ctx.beginPath();
  ctx.moveTo(206, 270);
  ctx.lineTo(306, 270);
  ctx.lineTo(306, 330);
  ctx.quadraticCurveTo(306, 370, 256, 395);
  ctx.quadraticCurveTo(206, 370, 206, 330);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = GEM;
  ctx.beginPath();
  ctx.moveTo(256, 296);
  ctx.lineTo(282, 330);
  ctx.lineTo(256, 366);
  ctx.lineTo(230, 330);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  sparkle(ctx, 248, 318, 9);
}

/** 3D 贴图里随系列变的那几张（换系列时只重画它们） */
export const SERIES_TEXTURES: Record<BoxTier, readonly TextureName[]> = {
  basic: ['basicFront', 'basicSide', 'basicLidTop', 'basicLidSide'],
  premium: ['premiumEmblem'],
  deluxe: ['deluxeEmblem'],
};

/** 按名字画一张贴图 */
export function paintTexture(ctx: Ctx, name: TextureName, tier: BoxTier, series: OpeningSeries): void {
  switch (name) {
    case 'basicFront': return paintBasicFront(ctx, series);
    case 'basicSide': return paintBasicSide(ctx, series);
    case 'basicLidTop': return paintBasicLidTop(ctx, series);
    case 'basicLidSide': return paintBasicLidSide(ctx, series);
    case 'premiumBody': return paintPremiumBody(ctx);
    case 'premiumEmblem': return paintPremiumEmblem(ctx, series);
    case 'deluxeEmblem': return paintDeluxeEmblem(ctx, series);
    case 'spark': return paintSpark(ctx);
    case 'beam': return paintBeam(ctx);
    case 'holo': return paintHolo(ctx);
    case 'fallbackBox': return paintFallbackBox(ctx, tier, series);
  }
}
