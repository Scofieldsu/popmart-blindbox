import { describe, expect, it } from 'vitest';
import { cryptoRng, mulberry32, pickOne, pickWeighted, randInt } from '../src/engine/rng';
import { seq } from './helpers';

describe('随机源', () => {
  it('同一种子得到同一序列，值在 [0, 1)', () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 1000; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  it('cryptoRng 值在 [0, 1)', () => {
    const r = cryptoRng();
    for (let i = 0; i < 100; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('pickWeighted 按累计权重取值，每次只消耗一个随机数', () => {
    const entries = [['a', 0.5], ['b', 0.3], ['c', 0.2]] as const;
    const r = seq(0, 0.49, 0.5, 0.79, 0.8, 0.999);
    expect([1, 2, 3, 4, 5, 6].map(() => pickWeighted(r, entries))).toEqual(['a', 'a', 'b', 'b', 'c', 'c']);
    expect(pickWeighted(seq(0.7), [['only', 1]] as const)).toBe('only');
  });

  it('pickWeighted 大样本接近权重', () => {
    const r = mulberry32(7), n = 100_000;
    let a = 0;
    for (let i = 0; i < n; i++) if (pickWeighted(r, [['a', 0.25], ['b', 0.75]] as const) === 'a') a++;
    expect(a / n).toBeCloseTo(0.25, 2);
  });

  it('randInt 含两端，pickOne 均匀取元素', () => {
    expect(randInt(seq(0), 1, 50)).toBe(1);
    expect(randInt(seq(0.9999), 1, 50)).toBe(50);
    expect(pickOne(seq(0.99), ['x', 'y', 'z'])).toBe('z');
    expect(pickOne(seq(0), ['x', 'y', 'z'])).toBe('x');
  });
});
