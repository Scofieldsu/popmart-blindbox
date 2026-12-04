import { describe, expect, it } from 'vitest';
import { antialiasForDpr } from '../src/three/opening/antialias';

describe('WebGL 抗锯齿', () => {
  it('DPR 不到 2 时开着，到了 2 就关掉', () => {
    expect(antialiasForDpr(1)).toBe(true);
    expect(antialiasForDpr(1.5)).toBe(true);
    expect(antialiasForDpr(2)).toBe(false);
    expect(antialiasForDpr(3)).toBe(false);
  });
});
