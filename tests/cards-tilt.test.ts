import { describe, expect, it } from 'vitest';
import { idlePoint, phaseOf, pointFromOrientation, tiltFromPoint, tiltVars } from '../src/cards/tilt';

describe('卡片倾斜', () => {
  it('光点在中间时不倾斜；在角上时上下 ±9°、左右 ±11°；超出卡面按边算', () => {
    expect(tiltFromPoint({ x: 0.5, y: 0.5 })).toEqual({ rx: 0, ry: 0, mx: 50, my: 50 });
    expect(tiltFromPoint({ x: 0, y: 0 })).toEqual({ rx: 9, ry: -11, mx: 0, my: 0 });
    expect(tiltFromPoint({ x: 1, y: 1 })).toEqual({ rx: -9, ry: 11, mx: 100, my: 100 });
    expect(tiltFromPoint({ x: 2, y: -1 })).toEqual({ rx: 9, ry: 11, mx: 100, my: 0 });
  });

  it('自动摆动在卡面中上部画椭圆，同样的时间和相位结果相同', () => {
    const p0 = idlePoint(0, 0);
    expect(p0.x).toBeCloseTo(0.5);
    expect(p0.y).toBeCloseTo(0.65);
    for (let t = 0; t < 20; t += 0.37) {
      const p = idlePoint(t, 1.3);
      expect(p.x).toBeGreaterThanOrEqual(0.25);
      expect(p.x).toBeLessThanOrEqual(0.75);
      expect(p.y).toBeGreaterThanOrEqual(0.25);
      expect(p.y).toBeLessThanOrEqual(0.65);
    }
    expect(idlePoint(3.2, 0.7)).toEqual(idlePoint(3.2, 0.7));
  });

  it('陀螺仪：以开始时的姿态为中心，偏 20° 到边', () => {
    const rest = { beta: 40, gamma: -5 };
    expect(pointFromOrientation(40, -5, rest)).toEqual({ x: 0.5, y: 0.5 });
    expect(pointFromOrientation(50, 15, rest)).toEqual({ x: 1, y: 0.75 });
    expect(pointFromOrientation(-100, -90, rest)).toEqual({ x: 0, y: 0 });
  });

  it('CSS 变量：角度保留两位小数，光点保留一位', () => {
    expect(tiltVars({ rx: 9, ry: -11, mx: 0, my: 33.333 })).toEqual({ '--rx': '9.00deg', '--ry': '-11.00deg', '--mx': '0.0%', '--my': '33.3%' });
  });

  it('相位按卡面 key 固定，不同的卡不同', () => {
    const a = phaseOf('card:cat-orange-01:daily:-');
    expect(phaseOf('card:cat-orange-01:daily:-')).toBe(a);
    expect(phaseOf('card:cat-orange-03:daily:-')).not.toBe(a);
    for (const key of ['', 'locked:cat-orange', 'back:daily:n:-', a.toString()]) {
      const p = phaseOf(key);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(Math.PI * 2);
    }
  });
});
