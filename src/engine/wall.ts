import { getStyle } from '../content';
import type { Variant } from '../content/types';
import { ECONOMY } from '../config/economy';

/** 单卡每小时基础产量（不含系列和集满加成） */
export function cardBaseRate(styleId: string, variant: Variant): number {
  const found = getStyle(styleId);
  if (!found) throw new Error(`unknown style ${styleId}`);
  return ECONOMY.baseRate[found.style.rarity] * ECONOMY.variantMultiplier[variant];
}
