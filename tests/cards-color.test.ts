import { describe, expect, it } from 'vitest';
import { darken, lighten, mix, parseHex, rgba, toHex } from '../src/cards/color';

describe('卡面颜色', () => {
  it('十六进制颜色解析和输出', () => {
    expect(parseHex('#F29340')).toEqual([242, 147, 64]);
    expect(parseHex('#f29340')).toEqual([242, 147, 64]);
    expect(toHex([242, 147, 64])).toBe('#F29340');
    expect(toHex([300, -5, 127.6])).toBe('#FF0080');
    expect(() => parseHex('red')).toThrow('bad color red');
  });

  it('mix 同 CSS color-mix(in srgb)：权重是第一个颜色的占比', () => {
    expect(mix('#F29340', '#FFFFFF', 0.55)).toBe('#F8C496');
    expect(mix('#F29340', '#000000', 0.7)).toBe('#A9672D');
    expect(mix('#F29340', '#6F93C9', 1)).toBe('#F29340');
    expect(mix('#F29340', '#6F93C9', 0)).toBe('#6F93C9');
  });

  it('lighten / darken 是和白色、黑色混合', () => {
    expect(lighten('#F29340', 0.45)).toBe('#F8C496');
    expect(darken('#F29340', 0.3)).toBe('#A9672D');
  });

  it('rgba 输出带透明度的颜色', () => {
    expect(rgba('#F29340', 0.5)).toBe('rgba(242, 147, 64, 0.5)');
    expect(rgba('#B8621F', 0.55)).toBe('rgba(184, 98, 31, 0.55)');
  });
});
