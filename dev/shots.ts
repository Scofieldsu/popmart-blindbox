import type { CardFace } from '../src/cards/face';
import type { Point } from '../src/cards/tilt';
import type { Variant } from '../src/content/types';

export interface Shot {
  id: string;
  caption: string;
  face: CardFace;
}

const card = (styleId: string, variant: Variant, serial?: number): CardFace => ({ kind: 'card', styleId, variant, serial });

/** 截图测试的 16 张：每种卡框、锁定隐藏款、四种卡背、两种缺图占位（画廊页把暹罗猫的图当成加载失败） */
export const SHOTS: readonly Shot[] = [
  { id: 'daily-n', caption: '日常版 · 普通（拍立得）', face: card('cat-orange-01', 'daily') },
  { id: 'daily-r', caption: '日常版 · 稀有（收藏闪卡）', face: card('cat-orange-03', 'daily') },
  { id: 'daily-sp', caption: '日常版 · 隐藏（圆角全图）', face: card('cat-orange-sp', 'daily') },
  { id: 'shine-silver', caption: '闪耀版 · 银色折射', face: card('cat-orange-01', 'shine_silver') },
  { id: 'shine-gold', caption: '闪耀版 · 金色限量', face: card('cat-orange-02', 'shine_gold', 23) },
  { id: 'tr-base', caption: '珍藏版 · 烫金厚卡', face: card('cat-orange-01', 'tr_base') },
  { id: 'tr-fur', caption: '珍藏版 · 毛毛卡', face: card('cat-orange-02', 'tr_fur', 12) },
  { id: 'tr-auto', caption: '珍藏版 · 爪印签名卡', face: card('cat-orange-03', 'tr_auto', 8) },
  { id: 'tr-one', caption: '珍藏版 · 至尊 1/1', face: card('cat-orange-sp', 'tr_one', 1) },
  { id: 'locked', caption: '图鉴 · 未开出的隐藏款', face: { kind: 'locked', seriesId: 'cat-orange' } },
  { id: 'back-daily', caption: '卡背 · 日常版', face: { kind: 'back', edition: 'daily', rarity: 'n' } },
  { id: 'back-shine', caption: '卡背 · 闪耀版', face: { kind: 'back', edition: 'shine', rarity: 'n' } },
  { id: 'back-treasure', caption: '卡背 · 珍藏版', face: { kind: 'back', edition: 'treasure', rarity: 'n' } },
  { id: 'back-limited', caption: '卡背 · 橘猫系列限定', face: { kind: 'back', edition: 'daily', rarity: 'n', seriesId: 'cat-orange' } },
  { id: 'placeholder-daily', caption: '缺图占位 · 拍立得', face: card('cat-siamese-01', 'daily') },
  { id: 'placeholder-fur', caption: '缺图占位 · 毛毛卡', face: card('cat-siamese-03', 'tr_fur', 5) },
];

/** 在 SHOTS 的某一张上换个显示方式：翻到卡背（卡背按 backFace 选）或关掉动态效果层 */
export interface VariantShot {
  id: string;
  base: string;
  flip?: boolean;
  effects?: boolean;
}

export const VARIANT_SHOTS: readonly VariantShot[] = [
  { id: 'flip-daily-n', base: 'daily-n', flip: true },
  { id: 'flip-shine-gold', base: 'shine-gold', flip: true },
  { id: 'nofx-shine-gold', base: 'shine-gold', effects: false },
  { id: 'nofx-tr-one', base: 'tr-one', effects: false },
];

/** ?shot=error 用的卡面：款式不存在，画不出来，显示「卡面加载失败」 */
export const BROKEN_FACE: CardFace = card('cat-orange-99', 'daily');

/** 截图时的固定光点：偏左上，反光和镭射都看得出来 */
export const SHOT_POINT: Point = { x: 0.35, y: 0.3 };

/** README 展示图的 12 张（两行六张） */
export const README_SHOTS: readonly string[] = [
  'daily-n', 'daily-r', 'daily-sp', 'shine-silver', 'shine-gold', 'locked',
  'tr-base', 'tr-fur', 'tr-auto', 'tr-one', 'back-daily', 'placeholder-daily',
];
