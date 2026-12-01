import { ECONOMY } from '../config/economy';
import { getSeries, getStyle } from '../content';
import type { Edition, Rarity, Style, Variant } from '../content/types';
import type { CardFace } from './face';

export const RARITY_BADGE: Record<Rarity, string> = { n: '★ 普通', r: '★★ 稀有', sp: '✦ 隐藏' };

export const EDITION_NAME: Record<Edition, string> = { daily: '日常版', shine: '闪耀版', treasure: '珍藏版' };

export const VARIANT_NAME: Record<Variant, string> = {
  daily: '日常版',
  shine_silver: '闪耀版 · 银色折射',
  shine_gold: '闪耀版 · 金色限量',
  tr_base: '珍藏版 · 烫金厚卡',
  tr_fur: '珍藏版 · 毛毛卡',
  tr_auto: '珍藏版 · 爪印签名卡',
  tr_one: '珍藏版 · 至尊 1/1',
};

/** 款式编号：常规款 No.01，隐藏款「隐藏款」 */
export function styleNoLabel(style: Style): string {
  return style.rarity === 'sp' ? '隐藏款' : `No.${String(style.no).padStart(2, '0')}`;
}

/** 收藏编号文字，按上限位数补零（23/50、08/25）；至尊每款只有一张，固定写 1 / 1；没有编号的变体返回 null */
export function formatSerial(variant: Variant, serial: number | undefined): string | null {
  if (variant === 'tr_one') return '1 / 1';
  const max = ECONOMY.serialMax[variant];
  if (max === undefined || serial === undefined) return null;
  return `${String(serial).padStart(String(max).length, '0')}/${max}`;
}

/** 读屏用的卡片说明（CardView 的 aria-label），如「歪头杀 · 闪耀版 · 金色限量 23/50」；查不到内容数据时只写「卡片」，不抛错 */
export function faceLabel(face: CardFace): string {
  switch (face.kind) {
    case 'card': {
      const found = getStyle(face.styleId);
      if (!found) return '卡片';
      const serial = formatSerial(face.variant, face.serial);
      return `${found.style.name} · ${VARIANT_NAME[face.variant]}${serial ? ` ${serial}` : ''}`;
    }
    case 'locked':
      return `${getSeries(face.seriesId)?.name ?? ''}隐藏款 · 还没开出`;
    case 'back': {
      const series = face.seriesId ? getSeries(face.seriesId) : undefined;
      return series ? `卡背 · ${series.name}限定 · ${EDITION_NAME[face.edition]}` : `卡背 · ${EDITION_NAME[face.edition]}`;
    }
  }
}

/** 量文字宽度：(文字, 字号) → 像素宽 */
export type Measure = (text: string, size: number) => number;

/** 一行放不下时先按 1px 缩小字号，缩到 minSize 还放不下就截断并加「…」 */
export function fitText(measure: Measure, text: string, maxWidth: number, size: number, minSize: number): { text: string; size: number } {
  let s = size;
  while (s > minSize && measure(text, s) > maxWidth) s -= 1;
  s = Math.max(s, minSize);
  if (measure(text, s) <= maxWidth) return { text, size: s };
  const chars = [...text];
  while (chars.length > 1 && measure(`${chars.join('')}…`, s) > maxWidth) chars.pop();
  return { text: `${chars.join('')}…`, size: s };
}
