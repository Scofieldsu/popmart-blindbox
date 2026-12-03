export type Rarity = 'n' | 'r' | 'sp';
export type BoxTier = 'basic' | 'premium' | 'deluxe';
export type Edition = 'daily' | 'shine' | 'treasure';
export type Variant = 'daily' | 'shine_silver' | 'shine_gold' | 'tr_base' | 'tr_fur' | 'tr_auto' | 'tr_one';

export interface Animal {
  id: string;
  name: string;
  status: 'live' | 'coming';
}

export interface Style {
  id: string;
  no: number;
  name: string;
  quote: string;
  rarity: Rarity;
  image: string;
  signName: string;
}

/** 写实照片 / Q 版漫画。只用于系列标签和图鉴横幅的角标，卡面绘制不读它 */
export type ArtStyle = 'photo' | 'chibi';

export interface Series {
  id: string;
  animalId: string;
  name: string;
  color: string;
  colorDark: string;
  tape: [string, string];
  furImage: string;
  styles: Style[];
  art: ArtStyle;
}

export const BOX_TIERS: readonly BoxTier[] = ['basic', 'premium', 'deluxe'];
export const EDITIONS: readonly Edition[] = ['daily', 'shine', 'treasure'];
export const VARIANTS: readonly Variant[] = ['daily', 'shine_silver', 'shine_gold', 'tr_base', 'tr_fur', 'tr_auto', 'tr_one'];
export const TIER_EDITION: Record<BoxTier, Edition> = { basic: 'daily', premium: 'shine', deluxe: 'treasure' };

export function editionOf(v: Variant): Edition {
  if (v === 'daily') return 'daily';
  return v.startsWith('shine') ? 'shine' : 'treasure';
}
