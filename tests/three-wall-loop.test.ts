import { describe, expect, it } from 'vitest';
import { DemandLoop, type DemandDeps } from '../src/three/wall/loop';

function fakeDeps() {
  let next = 1;
  const frames = new Map<number, (now: number) => void>();
  let setVisible: (v: boolean) => void = () => {};
  let unwatched = 0;
  const deps: DemandDeps = {
    requestFrame(cb) {
      frames.set(next, cb);
      return next++;
    },
    cancelFrame(id) {
      frames.delete(id);
    },
    watchVisible(_host, onChange) {
      setVisible = onChange;
      onChange(true);
      return () => void unwatched++;
    },
  };
  return {
    deps,
    frame(now: number) {
      const due = [...frames.values()];
      frames.clear();
      for (const cb of due) cb(now);
    },
    pending: () => frames.size,
    visible: (v: boolean) => setVisible(v),
    unwatched: () => unwatched,
  };
}

const host = {} as Element;

describe('展示墙按需渲染', () => {
  it('没有 motion 时 invalidate 只画一帧，画完就停', () => {
    const f = fakeDeps();
    const drawn: number[] = [];
    const loop = new DemandLoop(host, now => drawn.push(now), f.deps);
    expect(loop.running).toBe(false);
    loop.invalidate();
    expect(f.pending()).toBe(1);
    f.frame(1000);
    expect(drawn).toEqual([1000]);
    expect(f.pending()).toBe(0);
    expect(loop.running).toBe(false);
  });

  it('motion 开着时一直画；关掉之后停', () => {
    const f = fakeDeps();
    let n = 0;
    const loop = new DemandLoop(host, () => n++, f.deps);
    loop.setMotion(true);
    expect(loop.running).toBe(true);
    f.frame(1);
    f.frame(2);
    expect(n).toBe(2);
    expect(f.pending()).toBe(1);
    loop.setMotion(false);
    expect(f.pending()).toBe(0);
  });

  it('看不见或暂停时 invalidate 先记着，恢复后补画一帧', () => {
    const f = fakeDeps();
    let n = 0;
    const loop = new DemandLoop(host, () => n++, f.deps);
    f.visible(false);
    loop.invalidate();
    expect(f.pending()).toBe(0);
    f.visible(true);
    expect(f.pending()).toBe(1);
    f.frame(5);
    expect(n).toBe(1);
    loop.invalidate();
    loop.setPaused(true);
    expect(f.pending()).toBe(0);
    loop.setPaused(false);
    f.frame(6);
    expect(n).toBe(2);
  });

  it('dispose 取消排着的帧和订阅，之后什么都不做；可以重复调用', () => {
    const f = fakeDeps();
    let n = 0;
    const loop = new DemandLoop(host, () => n++, f.deps);
    loop.setMotion(true);
    loop.dispose();
    loop.dispose();
    expect(f.pending()).toBe(0);
    expect(f.unwatched()).toBe(1);
    f.frame(1);
    expect(n).toBe(0);
    loop.invalidate();
    expect(f.pending()).toBe(0);
  });

  it('减少动态效果时，回到前台补一帧', () => {
    const f = fakeDeps();
    let n = 0;
    const loop = new DemandLoop(host, () => n++, f.deps);
    f.visible(false);
    f.visible(true);
    expect(f.pending()).toBe(1);
    f.frame(1);
    expect(n).toBe(1);
    expect(f.pending()).toBe(0);
  });

  it('上下文丢了之后不再排帧', () => {
    const f = fakeDeps();
    const loop = new DemandLoop(host, () => {}, f.deps);
    loop.setMotion(true);
    expect(f.pending()).toBe(1);
    loop.noteLost();
    expect(f.pending()).toBe(0);
    loop.setPaused(false);
    loop.invalidate();
    expect(f.pending()).toBe(0);
  });
});
