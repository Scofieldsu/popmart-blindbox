/** 卡面配色小工具，颜色都用 #RRGGBB */
export type RGB = [number, number, number];

export function parseHex(hex: string): RGB {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`bad color ${hex}`);
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function toHex(c: RGB): string {
  return `#${c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** 同 CSS color-mix(in srgb, a w, b)：w 是 a 的占比 */
export function mix(a: string, b: string, w: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  return toHex([0, 1, 2].map(i => x[i] * w + y[i] * (1 - w)) as RGB);
}

/** 和白色混合，amount 是白色的占比 */
export function lighten(hex: string, amount: number): string {
  return mix(hex, '#FFFFFF', 1 - amount);
}

/** 和黑色混合，amount 是黑色的占比 */
export function darken(hex: string, amount: number): string {
  return mix(hex, '#000000', 1 - amount);
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
