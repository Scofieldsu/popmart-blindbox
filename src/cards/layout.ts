import type { Edition, Rarity, Variant } from '../content/types';

/** 卡面画布尺寸（5:7）。所有绘制坐标都以它为准，显示时再缩放 */
export const CARD_W = 600;
export const CARD_H = 840;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 卡面像素 → cqw 的换算：1cqw = 卡宽的 1%，也就是 CARD_W / 100 个卡面像素 */
export const PX_PER_CQW = CARD_W / 100;

/** 签名贴纸的圆角（画布和 DOM 反光层共用） */
export const STICKER_RADIUS = 16;

export const FULL: Rect = { x: 0, y: 0, w: CARD_W, h: CARD_H };

/** 连同嵌套的矩形、边框描述一起冻结：共享表被改动时立刻抛错，而不是悄悄影响所有同卡框的卡 */
function frozen<T extends object>(value: T): Readonly<T> {
  for (const v of Object.values(value)) if (v !== null && typeof v === 'object') frozen(v);
  return Object.freeze(value);
}

/** 卡框：日常版按稀有度分三档（拍立得 / 收藏闪卡 / 圆角全图），其他变体各一种 */
export type FrameKind = 'polaroid' | 'rare' | 'hidden' | 'shine_silver' | 'shine_gold' | 'tr_base' | 'tr_fur' | 'tr_auto' | 'tr_one';

export const FRAMES: readonly FrameKind[] = ['polaroid', 'rare', 'hidden', 'shine_silver', 'shine_gold', 'tr_base', 'tr_fur', 'tr_auto', 'tr_one'];

const DAILY_FRAME: Record<Rarity, FrameKind> = { n: 'polaroid', r: 'rare', sp: 'hidden' };

export function frameOf(variant: Variant, rarity: Rarity): FrameKind {
  return variant === 'daily' ? DAILY_FRAME[rarity] : variant;
}

export interface CardLayout {
  /** 卡片圆角 */
  radius: number;
  /** 照片窗 */
  photo: Rect | null;
  photoRadius: number;
  /** 名牌（闪耀版的折射纹要避开它；隐藏款是毛玻璃名牌） */
  plate: Rect | null;
  /** 毛发窗 */
  fur: Rect | null;
  /** 爪印签名贴纸 */
  sticker: Rect | null;
}

/** 按卡面百分比取矩形（原型 CSS 里的 left / top / width / height 百分比） */
function pct(left: number, top: number, width: number, height: number): Rect {
  return { x: (left * CARD_W) / 100, y: (top * CARD_H) / 100, w: (width * CARD_W) / 100, h: (height * CARD_H) / 100 };
}

const BLANK = { photo: null, photoRadius: 0, plate: null, fur: null, sticker: null };
const treasurePhoto = (height: number): Rect => pct(11, 14.5, 78, height);

const LAYOUTS: Record<FrameKind, Readonly<CardLayout>> = frozen({
  polaroid: { ...BLANK, radius: 13, photo: pct(7, 6, 86, 70) },
  rare: { ...BLANK, radius: 40, photo: pct(7, 11, 86, 60), photoRadius: 25, plate: pct(7, 74.5, 86, 21.5) },
  hidden: { ...BLANK, radius: 55, photo: { x: 10, y: 10, w: 580, h: 820 }, photoRadius: 45, plate: { x: 30, y: 656.4, w: 540, h: 150 } },
  shine_silver: { ...BLANK, radius: 37, photo: pct(7, 11, 86, 63), photoRadius: 21, plate: pct(7, 77.5, 86, 18) },
  shine_gold: { ...BLANK, radius: 37, photo: pct(7, 11, 86, 63), photoRadius: 21, plate: pct(7, 77.5, 86, 18) },
  tr_base: { ...BLANK, radius: 31, photo: treasurePhoto(56), photoRadius: 16 },
  tr_fur: { ...BLANK, radius: 31, photo: treasurePhoto(47), photoRadius: 16, fur: pct(12, 66, 38, 19) },
  tr_auto: { ...BLANK, radius: 31, photo: treasurePhoto(45), photoRadius: 16, sticker: pct(11, 63.5, 78, 21) },
  tr_one: { ...BLANK, radius: 31, photo: treasurePhoto(45), photoRadius: 16, fur: pct(13, 63.5, 30, 21), sticker: pct(47, 63.5, 40, 21) },
});

export function layoutOf(frame: FrameKind): Readonly<CardLayout> {
  return LAYOUTS[frame];
}

/**
 * 卡背版式：圆角和同版本同稀有度的正面一致，翻面时卡的形状不变。
 * 开盒时光柱颜色已经预示了稀有度，卡背圆角跟着变不算剧透。
 */
export function backLayout(edition: Edition, rarity: Rarity): Readonly<CardLayout> {
  const front = edition === 'daily' ? DAILY_FRAME[rarity] : edition === 'shine' ? 'shine_silver' : 'tr_base';
  return frozen({ ...BLANK, radius: LAYOUTS[front].radius });
}

/** 转动的流光边：宽度是卡面像素 */
export interface EdgeSpec {
  width: number;
  palette: 'rainbow' | 'gold';
}

/** 一张卡在 DOM 上叠哪些动态效果层（设计文档 4.5 节）；数字是层的不透明度，0 表示没有 */
export interface EffectSpec {
  /** 反光：所有卡都有 */
  glare: boolean;
  /** 整卡镭射 */
  holo: number;
  /** 照片窗里的镭射 */
  photoHolo: number;
  /** 闪耀版折射纹（只在金属边框上） */
  prizm: number;
  /** 金箔流光（只在金箔字和金边上） */
  shimmer: boolean;
  /** 毛发视差 + 光泽 */
  fur: boolean;
  /** 签名贴纸的反光 */
  sticker: boolean;
  /** 转动的流光边 */
  edge: EdgeSpec | null;
  /** 珍藏版厚卡的金色侧边 */
  thick: boolean;
  /** 图鉴锁定隐藏款的问号光晕 */
  pulse: boolean;
}

const NO_EFFECTS: Readonly<EffectSpec> = frozen({
  glare: true, holo: 0, photoHolo: 0, prizm: 0, shimmer: false, fur: false, sticker: false, edge: null, thick: false, pulse: false,
});
const TREASURE: Readonly<EffectSpec> = { ...NO_EFFECTS, photoHolo: 0.14, shimmer: true, thick: true };

const EFFECTS: Record<FrameKind, Readonly<EffectSpec>> = frozen({
  polaroid: NO_EFFECTS,
  rare: { ...NO_EFFECTS, holo: 0.3 },
  hidden: { ...NO_EFFECTS, holo: 0.34, edge: { width: 10, palette: 'rainbow' } },
  shine_silver: { ...NO_EFFECTS, photoHolo: 0.22, prizm: 0.8 },
  shine_gold: { ...NO_EFFECTS, photoHolo: 0.22, prizm: 0.55, shimmer: true },
  tr_base: TREASURE,
  tr_fur: { ...TREASURE, fur: true },
  tr_auto: { ...TREASURE, sticker: true },
  tr_one: { ...TREASURE, holo: 0.22, fur: true, sticker: true, edge: { width: 10.4, palette: 'gold' } },
});

export function effectsOf(frame: FrameKind): Readonly<EffectSpec> {
  return EFFECTS[frame];
}

/** 图鉴里没开出的隐藏款：隐藏款卡框的彩虹边 + 镭射 + 问号光晕 */
export const LOCKED_EFFECTS: Readonly<EffectSpec> = frozen({ ...NO_EFFECTS, holo: 0.25, edge: { width: 10, palette: 'rainbow' }, pulse: true });

export function backEffects(edition: Edition): Readonly<EffectSpec> {
  return frozen({ ...NO_EFFECTS, thick: edition === 'treasure' });
}

/** CSS linear-gradient(角度) 铺在矩形 r 上的起止点（0deg 朝上，顺时针） */
export function gradientLine(angleDeg: number, r: Rect): { x0: number; y0: number; x1: number; y1: number } {
  const a = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const half = (Math.abs(r.w * dx) + Math.abs(r.h * dy)) / 2;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  return { x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half };
}

/** 同 object-fit: cover：在源图里居中裁出和目标同比例的一块 */
export function coverCrop(srcW: number, srcH: number, dstW: number, dstH: number): { sx: number; sy: number; sw: number; sh: number } {
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const sw = dstW / scale;
  const sh = dstH / scale;
  return { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh };
}

/** 四边各缩进 d（d 为负时向外扩） */
export function inset(r: Rect, d: number): Rect {
  return { x: r.x + d, y: r.y + d, w: r.w - 2 * d, h: r.h - 2 * d };
}

const pc = (v: number, total: number): string => `${+((v / total) * 100).toFixed(3)}%`;

/** 卡面矩形 → CSS 百分比定位（DOM 效果层用，任何显示尺寸都对得上） */
export function pctRect(r: Rect): { left: string; top: string; width: string; height: string } {
  return { left: pc(r.x, CARD_W), top: pc(r.y, CARD_H), width: pc(r.w, CARD_W), height: pc(r.h, CARD_H) };
}

/** 圆角 → CSS 椭圆圆角百分比（相对 rect 的宽和高） */
export function pctRadius(radius: number, rect: Rect = FULL): string {
  return `${pc(radius, rect.w)} / ${pc(radius, rect.h)}`;
}

/** 在整卡遮罩上为矩形 r 挖洞用的 mask-size / mask-position */
export function maskHole(r: Rect): { size: string; position: string } {
  const pos = (v: number, size: number, total: number) => (size >= total ? '0%' : pc(v, total - size));
  return { size: `${pc(r.w, CARD_W)} ${pc(r.h, CARD_H)}`, position: `${pos(r.x, r.w, CARD_W)} ${pos(r.y, r.h, CARD_H)}` };
}
