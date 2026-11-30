import { mix } from '../../cards/color';
import type { BoxTier, Rarity } from '../../content/types';

/** 每一档的舞台：背景色、展台颜色、展台金圈（只有豪华盒有） */
export const STAGE_LOOK: Record<BoxTier, { bg: string; pedestal: string; ring: boolean }> = {
  basic: { bg: '#F6F1EA', pedestal: '#E6DCCB', ring: false },
  premium: { bg: '#E6F6F3', pedestal: '#C6E9E3', ring: false },
  deluxe: { bg: '#ECE8F8', pedestal: '#3B356E', ring: true },
};

/** 开盒时背景变暗的目标色 */
export const DARK_BG = '#1B1426';

/** 变暗 dim（0–1）时的背景色：在 sRGB 里从舞台底色混向深紫，最多混到 90% */
export function stageBackground(tier: BoxTier, dim: number): string {
  return mix(DARK_BG, STAGE_LOOK[tier].bg, dim * 0.9);
}

/** 变暗时的灯光：平行光、环境光、环境贴图强度 */
export function lightLevels(dim: number): { sun: number; ambient: number; environment: number } {
  return { sun: 1.7 * (1 - 0.6 * dim), ambient: 0.5 * (1 - 0.6 * dim), environment: 0.55 * (1 - 0.5 * dim) };
}

const hex2 = (v: number): string => Math.round(Math.min(255, Math.max(0, v * 255))).toString(16).padStart(2, '0');

/** HSL（0–1）→ RGB（0–1），同 CSS hsl() */
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 1) + 1) % 1;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + hue * 12) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

const toHex = ([r, g, b]: readonly number[]): string => `#${hex2(r!)}${hex2(g!)}${hex2(b!)}`.toUpperCase();

/** HSL（0–1）→ #RRGGBB，同 CSS hsl() */
export function hslToHex(h: number, s: number, l: number): string {
  return toHex(hslToRgb(h, s, l));
}

/** 线性亮度 → sRGB 编码 */
export function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/**
 * 预兆色（盒缝漏光、盒内光、光柱、光晕）：暖白 = 普通款，金 = 稀有款，彩虹 = 隐藏款（色相随时钟转）。
 * 原型的彩虹色用 three 的 setHSL，HSL 算出的是线性值；这里换成同一个颜色的 sRGB 写法，3D 和 2D 都直接用
 */
export function omenColor(rarity: Rarity, time: number): string {
  if (rarity === 'sp') return toHex(hslToRgb((time * 0.35) % 1, 0.9, 0.62).map(linearToSrgb));
  return rarity === 'r' ? '#FFC53D' : '#FFF1D6';
}
