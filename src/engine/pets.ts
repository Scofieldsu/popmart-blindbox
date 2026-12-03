import { ECONOMY } from '../config/economy';

/** 按字素计数。一个 emoji 算一个字（宠物设计文档 §4.2） */
export function graphemeLength(text: string): number {
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
}

/**
 * 去掉首尾空白后 1–8 个字素才合法，返回去掉空白的名字。
 * 不合法（空、太长、不是字符串）返回 null。
 */
export function normalizePetName(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  const n = graphemeLength(name);
  if (n < 1 || n > ECONOMY.pets.nameMaxLength) return null;
  return name;
}
