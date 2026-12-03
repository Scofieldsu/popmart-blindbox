import type { BoxTier, Series } from '../../content/types';

/** 千分位：12860 → 12,860 */
export function fmt(n: number): string {
  return Math.floor(n).toLocaleString('en-US');
}

/** 小时数 → 「5 小时 12 分」；不到 1 分钟是「不到 1 分」 */
export function formatHours(hours: number): string {
  const minutes = Math.floor(hours * 60 + 1e-9);
  if (minutes < 1) return '不到 1 分';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} 分`;
  return m === 0 ? `${h} 小时` : `${h} 小时 ${m} 分`;
}

export const TIER_NAME: Record<BoxTier, string> = { basic: '普通盒', premium: '精品盒', deluxe: '豪华盒' };

/** 系列标签上的短名：去掉「系列」 */
export function seriesShortName(series: Pick<Series, 'name'>): string {
  return series.name.replace(/系列$/, '');
}

/** Q 版系列在标签和图鉴横幅上的角标；写实系列没有 */
export function seriesBadge(series: Pick<Series, 'art'>): string | null {
  return series.art === 'chibi' ? 'Q版' : null;
}
