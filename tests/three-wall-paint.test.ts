import { describe, expect, it } from 'vitest';
import { expectHygiene, fakeContext } from './canvas-fake';
import { STRIPE_A, STRIPE_B } from '../src/three/wall/look';
import { paintCardGlow, paintLightPool, paintWallpaper } from '../src/three/wall/paint';

describe('展示墙贴图', () => {
  it('墙纸是暖色竖条纹，save / restore 成对', () => {
    const fake = fakeContext();
    paintWallpaper(fake.ctx, 72, 40);
    expectHygiene(fake);
    expect(fake.calls.filter(c => c.op === 'set:fillStyle').map(c => c.args[0])).toEqual([STRIPE_A, STRIPE_B, STRIPE_A, STRIPE_B]);
    const rects = fake.calls.filter(c => c.op === 'fillRect');
    expect(rects.map(c => c.args[0])).toEqual([0, 18, 36, 54]);
  });

  it('光斑用径向渐变，中间亮、边上透；卡面光锥只罩住上半截', () => {
    const fake = fakeContext();
    paintLightPool(fake.ctx, 128);
    expectHygiene(fake);
    const stops = fake.calls.filter(c => c.op === 'addColorStop').map(c => c.args[1]);
    expect(stops[0]).toBe('rgba(255, 236, 186, 0.95)');
    expect(stops[2]).toBe('rgba(255, 210, 140, 0)');
    const glow = fakeContext();
    paintCardGlow(glow.ctx, 64, 128);
    expectHygiene(glow);
    const glowStops = glow.calls.filter(c => c.op === 'addColorStop').map(c => c.args[1] as string);
    expect(glowStops[0]?.startsWith('rgba(255, 214, 150,')).toBe(true);
    expect(glowStops[2]).toBe('rgba(255, 206, 140, 0)');
    expect(glowStops[3]).toBe('rgba(255, 206, 140, 0)');
  });
});
