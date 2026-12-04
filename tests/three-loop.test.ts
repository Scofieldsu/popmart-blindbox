import { describe, expect, it } from 'vitest';
import { RenderLoop, type LoopDeps } from '../src/three/opening/loop';

/** 假 rAF：手动推进；可见性由测试切换 */
function fakeDeps() {
  let next = 1;
  const frames = new Map<number, (now: number) => void>();
  let setVisible: (v: boolean) => void = () => {};
  let unwatched = 0;
  const deps: LoopDeps = {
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
    /** 跑一帧：把当前排着的回调都调一遍 */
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

describe('渲染循环', () => {
  it('可见时一直跑；dt 是秒，第一帧是 0', () => {
    const f = fakeDeps();
    const ticks: [number, number][] = [];
    const loop = new RenderLoop(host, (dt, now) => ticks.push([dt, now]), f.deps);
    expect(loop.running).toBe(true);
    f.frame(1000);
    f.frame(1016);
    f.frame(1050);
    expect(ticks.map(([dt]) => +dt.toFixed(3))).toEqual([0, 0.016, 0.034]);
    expect(ticks.map(([, now]) => now)).toEqual([1000, 1016, 1050]);
    expect(f.pending()).toBe(1);
  });

  it('看不见时停下、不排帧；恢复后第一帧 dt 又是 0（τ 不会因为后台时间猛跳）', () => {
    const f = fakeDeps();
    const dts: number[] = [];
    const loop = new RenderLoop(host, dt => dts.push(dt), f.deps);
    f.frame(0);
    f.frame(16);
    f.visible(false);
    expect(loop.running).toBe(false);
    expect(f.pending()).toBe(0);
    f.visible(true);
    f.frame(60_000);
    f.frame(60_016);
    expect(dts.map(d => +d.toFixed(3))).toEqual([0, 0.016, 0, 0.016]);
  });

  it('暂停时停下，取消暂停后继续', () => {
    const f = fakeDeps();
    let ticks = 0;
    const loop = new RenderLoop(host, () => ticks++, f.deps);
    loop.setPaused(true);
    expect(f.pending()).toBe(0);
    f.frame(0);
    expect(ticks).toBe(0);
    loop.setPaused(false);
    f.frame(16);
    expect(ticks).toBe(1);
  });

  it('看不见又暂停，变可见也不跑，取消暂停才跑', () => {
    const f = fakeDeps();
    const loop = new RenderLoop(host, () => {}, f.deps);
    f.visible(false);
    loop.setPaused(true);
    f.visible(true);
    expect(loop.running).toBe(false);
    loop.setPaused(false);
    expect(loop.running).toBe(true);
  });

  it('待机间隔大约 30fps：来得太密的帧只排下一次，不推进时钟', () => {
    const f = fakeDeps();
    const ticks: number[] = [];
    const loop = new RenderLoop(host, (_dt, now) => ticks.push(now), f.deps);
    loop.setFrameGap(1000 / 30);
    f.frame(1000);
    f.frame(1016);
    f.frame(1032);
    f.frame(1048);
    expect(ticks).toEqual([1000, 1048]);
  });

  it('dispose 取消排着的帧、取消订阅，之后什么都不再跑；可以重复调用', () => {
    const f = fakeDeps();
    let ticks = 0;
    const loop = new RenderLoop(host, () => ticks++, f.deps);
    loop.dispose();
    loop.dispose();
    expect(f.pending()).toBe(0);
    expect(f.unwatched()).toBe(1);
    loop.setPaused(false);
    f.visible(true);
    f.frame(0);
    expect(ticks).toBe(0);
    expect(loop.running).toBe(false);
  });
});
