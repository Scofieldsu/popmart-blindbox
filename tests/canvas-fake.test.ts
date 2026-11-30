import { describe, expect, it } from 'vitest';
import { DEFAULT_DRAWING_STATE, fakeContext } from './canvas-fake';

describe('假 canvas context', () => {
  it('save 栈为空时 restore 抛错', () => {
    const { ctx } = fakeContext();
    expect(() => ctx.restore()).toThrow(/save/);
  });

  it('depth 跟着 save / restore 增减，save 和 restore 都记进 calls', () => {
    const { ctx, calls, depth } = fakeContext();
    ctx.save();
    ctx.save();
    expect(depth()).toBe(2);
    ctx.restore();
    expect(depth()).toBe(1);
    ctx.restore();
    expect(depth()).toBe(0);
    expect(calls.map(c => c.op)).toEqual(['save', 'save', 'restore', 'restore']);
  });

  it('drawState 起始是默认值，restore 把改过的状态和变换一起还原', () => {
    const { ctx, drawState } = fakeContext();
    expect(drawState()).toEqual(DEFAULT_DRAWING_STATE);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.filter = 'blur(4px)';
    ctx.shadowBlur = 9;
    ctx.shadowColor = 'red';
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 2;
    ctx.globalCompositeOperation = 'overlay';
    ctx.translate(10, 20);
    expect(drawState()).toMatchObject({
      globalAlpha: 0.5, filter: 'blur(4px)', shadowBlur: 9, shadowColor: 'red', shadowOffsetX: 1, shadowOffsetY: 2,
      globalCompositeOperation: 'overlay', transform: [1, 0, 0, 1, 10, 20],
    });
    ctx.restore();
    expect(drawState()).toEqual(DEFAULT_DRAWING_STATE);
  });

  it('变换按 canvas 的顺序累乘：translate 之后 scale', () => {
    const { ctx, drawState } = fakeContext();
    ctx.translate(100, 50);
    ctx.scale(2, 3);
    expect(drawState().transform).toEqual([2, 0, 0, 3, 100, 50]);
    ctx.translate(1, 1);
    expect(drawState().transform).toEqual([2, 0, 0, 3, 102, 53]);
    ctx.resetTransform();
    expect(drawState().transform).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('漏掉 restore 时 drawState 不等于默认值（测试能抓到泄漏）', () => {
    const { ctx, drawState, depth } = fakeContext();
    ctx.save();
    ctx.globalAlpha = 0.5;
    expect(depth()).toBe(1);
    expect(drawState()).not.toEqual(DEFAULT_DRAWING_STATE);
  });

  it('没登记的方法和属性一律抛错，登记过的照常记录', () => {
    const { ctx, calls } = fakeContext();
    const loose = ctx as unknown as Record<string, unknown>;
    expect(() => (loose.noSuchMethod as () => void)()).toThrow(/noSuchMethod/);
    expect(() => (loose.roundRect as () => void)()).toThrow(/roundRect/);
    expect(() => { loose.noSuchProp = 1; }).toThrow(/noSuchProp/);
    expect(calls).toEqual([]);
    ctx.fillRect(0, 0, 1, 1);
    ctx.lineWidth = 3;
    expect(calls.map(c => c.op)).toEqual(['fillRect', 'set:lineWidth']);
  });
});
