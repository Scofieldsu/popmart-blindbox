import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FaceArt } from '../src/cards/render';
import type { BoxTier, Rarity } from '../src/content/types';
import type { FrameInput, ImplRun, StageImpl } from '../src/three/opening/impl';
import type { Tick } from '../src/three/opening/loop';
import type { OverlayState } from '../src/three/opening/overlay';
import { createStage, type StageDeps } from '../src/three/opening/stage';
import { FRAME_SEED, FRAME_TIME, TAU_FLASH } from '../src/three/opening/timeline';
import type { OpeningCue, OpeningOptions, OpeningParams, OpeningSeries, StageMode } from '../src/three/opening/types';

const ORANGE: OpeningSeries = { name: '橘猫系列', color: '#F29340', colorDark: '#B8621F' };
const RAGDOLL: OpeningSeries = { name: '布偶猫系列', color: '#E58DB0', colorDark: '#B85C82' };
const front = { key: 'front' } as unknown as FaceArt;
const back = { key: 'back' } as unknown as FaceArt;

type Call = [string, ...unknown[]];

class FakeImpl implements StageImpl {
  calls: Call[] = [];
  frames: FrameInput[] = [];
  disposed = false;
  /** 下一次 setBox 要抛的错 */
  setBoxError: Error | null = null;
  /** 下一次 startRun 要抛的错 */
  startRunError: Error | null = null;
  constructor(readonly mode: StageMode) {}
  setBox(tier: BoxTier, series: OpeningSeries) {
    this.calls.push(['setBox', tier, series.name]);
    if (this.setBoxError) {
      const e = this.setBoxError;
      this.setBoxError = null;
      throw e;
    }
  }
  startRun(run: ImplRun) {
    this.calls.push(['startRun', run.tier, run.rarity, run.seed]);
    if (this.startRunError) {
      const e = this.startRunError;
      this.startRunError = null;
      throw e;
    }
  }
  clearRun() { this.calls.push(['clearRun']); }
  render(frame: FrameInput) { this.frames.push(frame); }
  resize(w: number, h: number) { this.calls.push(['resize', w, h]); }
  cardRect() { return { x: 1, y: 2, width: 3, height: 4 }; }
  dispose() { this.disposed = true; }
}

interface Harness {
  stage: ReturnType<typeof createStage>;
  gl: FakeImpl | null;
  fallbacks: FakeImpl[];
  overlay: (OverlayState | null)[];
  /** 推进 seconds 秒，每帧 dt（默认 60fps） */
  run(seconds: number, dt?: number): void;
  tick(dt: number): void;
  /** rAF 时间戳往前跳（模拟暂停或切到后台），不调 tick */
  jump(seconds: number): void;
  paused: boolean[];
  resize(w: number, h: number): void;
  lose(): void;
  loopDisposed: () => boolean;
  overlayDisposed: () => boolean;
  unwatched: () => boolean;
  host: { classList: Set<string> };
}

interface HarnessExtra {
  /** watchSize 立刻回调的尺寸（默认 270×400） */
  initialSize?: [number, number];
  /** createWebGL 里同步报告上下文丢失 */
  lostSync?: boolean;
  /** 给了就让假循环带上 setFrameGap，把每次设的间隔记在这里（只记录，不限帧） */
  gaps?: number[];
}

function harness(options: OpeningOptions = {}, webgl = true, extra: HarnessExtra = {}): Harness {
  let tick: Tick = () => {};
  let onResize: (w: number, h: number) => void = () => {};
  let lost: () => void = () => {};
  let loopPaused = false;
  let now = 0;
  let loopDisposed = false;
  let overlayDisposed = false;
  let unwatched = false;
  const h = {
    gl: null as FakeImpl | null,
    fallbacks: [] as FakeImpl[],
    overlay: [] as (OverlayState | null)[],
    paused: [] as boolean[],
  };
  const classes = new Set<string>();
  const host = { classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } } as unknown as HTMLElement;
  const deps: StageDeps = {
    createWebGL(_host, _o, onLost) {
      if (!webgl) return null;
      lost = onLost;
      h.gl = new FakeImpl('webgl');
      if (extra.lostSync) onLost();
      return h.gl;
    },
    createFallback() {
      const f = new FakeImpl('2d');
      h.fallbacks.push(f);
      return f;
    },
    createOverlay: () => ({ update: s => h.overlay.push(s), dispose: () => void (overlayDisposed = true) }),
    createLoop(_host, t) {
      // 暂停时循环不再调舞台的 tick，和真实渲染循环（RenderLoop）一样
      tick = (dt, ts) => {
        if (!loopPaused) t(dt, ts);
      };
      const gaps = extra.gaps;
      return {
        setPaused: p => { loopPaused = p; h.paused.push(p); },
        dispose: () => void (loopDisposed = true),
        ...(gaps && { setFrameGap: (gap: number) => void gaps.push(gap) }),
      };
    },
    watchSize(_host, cb) {
      onResize = cb;
      cb(...(extra.initialSize ?? [270, 400]));
      return () => void (unwatched = true);
    },
  };
  let rnd = 0;
  const stage = createStage(host, { random: () => (rnd = (rnd + 0.25) % 1), ...options }, deps);
  const step = (dt: number) => {
    now += dt * 1000;
    tick(dt, now);
  };
  return {
    stage,
    ...h,
    get gl() { return h.gl; },
    run(seconds, dt = 1 / 60) {
      for (let t = 0; t < seconds - 1e-9; t += dt) step(dt);
    },
    tick: step,
    jump: seconds => void (now += seconds * 1000),
    resize: (w, hh) => onResize(w, hh),
    lose: () => lost(),
    loopDisposed: () => loopDisposed,
    overlayDisposed: () => overlayDisposed,
    unwatched: () => unwatched,
    host: { classList: classes },
  };
}

function params(tier: BoxTier, rarity: Rarity, cues: OpeningCue[] = [], series = ORANGE): OpeningParams {
  return { tier, rarity, series, cardFront: front, cardBack: back, resultTitle: '★★ 稀有款  测试', onCue: c => cues.push(c) };
}

const settled = async (p: Promise<unknown>) => {
  let done = false;
  void p.then(() => (done = true));
  await Promise.resolve();
  await Promise.resolve();
  return done;
};

const lastTau = (impl: FakeImpl) => impl.frames[impl.frames.length - 1]!.tau;

describe('开盒舞台：选择渲染方式', () => {
  it('默认用 WebGL；forceFallback 或建不了 WebGL 时用 2D', () => {
    expect(harness().stage.mode).toBe('webgl');
    const forced = harness({ forceFallback: true });
    expect(forced.stage.mode).toBe('2d');
    expect(forced.gl).toBeNull();
    expect(harness({}, false).stage.mode).toBe('2d');
  });

  it('宿主加上 mzo-stage；一开始就按宿主尺寸设一次', () => {
    const h = harness();
    expect(h.host.classList.has('mzo-stage')).toBe(true);
    expect(h.gl!.calls).toContainEqual(['resize', 270, 400]);
  });
});

describe('开盒舞台：一次开盒', () => {
  it('playOpening 立刻发 shake；豪华盒 0.5 发 unlock；2.97 发 flash；每个只发一次', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    h.stage.playOpening(params('deluxe', 'sp', cues));
    expect(cues).toEqual(['shake']);
    h.run(0.48);
    expect(cues).toEqual(['shake']);
    h.run(0.03);
    expect(cues).toEqual(['shake', 'unlock']);
    h.run(3);
    expect(cues).toEqual(['shake', 'unlock', 'flash']);
    h.run(5);
    expect(cues).toEqual(['shake', 'unlock', 'flash']);
  });

  it('普通盒、精品盒没有 unlock', () => {
    for (const tier of ['basic', 'premium'] as const) {
      const h = harness();
      const cues: OpeningCue[] = [];
      h.stage.playOpening(params(tier, 'n', cues));
      h.run(4);
      expect(cues).toEqual(['shake', 'flash']);
    }
  });

  it('done 在 τ ≥ 3.4 时完成；之后场景继续画（恢复亮度、卡片浮动）', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.run(3.38);
    expect(await settled(run.done)).toBe(false);
    h.run(0.05);
    expect(await settled(run.done)).toBe(true);
    const before = h.gl!.frames.length;
    h.run(2);
    expect(h.gl!.frames.length).toBeGreaterThan(before + 100);
    expect(lastTau(h.gl!)).toBeGreaterThan(5);
  });

  it('卡顿时 τ 每帧最多前进 0.1 秒', () => {
    const h = harness();
    h.stage.playOpening(params('basic', 'n'));
    h.tick(2);
    expect(lastTau(h.gl!)).toBeCloseTo(0.1, 10);
  });

  it('每次开盒用 random 定粒子种子；舞台先换上这一档盒子', () => {
    const h = harness();
    h.stage.playOpening(params('premium', 'r', [], RAGDOLL));
    expect(h.gl!.calls.slice(-2)).toEqual([['setBox', 'premium', '布偶猫系列'], ['startRun', 'premium', 'r', 500000]]);
  });

  it('同一档同一系列不重建盒子', () => {
    const h = harness();
    h.stage.setBox('basic', ORANGE);
    h.stage.playOpening(params('basic', 'n'));
    expect(h.gl!.calls.filter(c => c[0] === 'setBox').length).toBe(1);
  });

  it('叠加层每帧拿到 τ、稀有度和标题；待机时是 null', () => {
    const h = harness();
    h.run(0.1);
    expect(h.overlay[h.overlay.length - 1]).toBeNull();
    h.stage.playOpening(params('basic', 'sp'));
    h.run(0.5);
    expect(h.overlay[h.overlay.length - 1]).toMatchObject({ rarity: 'sp', title: '★★ 稀有款  测试' });
  });
});

describe('开盒舞台：跳过', () => {
  it('跳到 2.97：补发 flash，跳过的 unlock 不再发；再跳没有用', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening(params('deluxe', 'r', cues));
    h.run(0.2);
    run.skip();
    expect(cues).toEqual(['shake', 'flash']);
    run.skip();
    h.run(1);
    expect(cues).toEqual(['shake', 'flash']);
    expect(lastTau(h.gl!)).toBeGreaterThan(TAU_FLASH);
  });

  it('2.97 以后跳过什么都不做', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening(params('basic', 'n', cues));
    h.run(3.1);
    const tau = lastTau(h.gl!)!;
    run.skip();
    h.tick(0);
    expect(lastTau(h.gl!)).toBeCloseTo(tau, 10);
    expect(cues).toEqual(['shake', 'flash']);
  });

  it('跳过后约 0.43 秒 done 完成', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'n'));
    run.skip();
    h.run(0.41);
    expect(await settled(run.done)).toBe(false);
    h.run(0.03);
    expect(await settled(run.done)).toBe(true);
  });

  it('上一次开盒的 skip 不影响这一次', () => {
    const h = harness();
    const first = h.stage.playOpening(params('basic', 'n'));
    const cues: OpeningCue[] = [];
    h.stage.playOpening(params('basic', 'n', cues));
    first.skip();
    expect(cues).toEqual(['shake']);
  });
});

describe('开盒舞台：打断', () => {
  it('reset：done 完成，卡片收起，回到待机', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.run(1);
    h.stage.reset();
    expect(await settled(run.done)).toBe(true);
    expect(h.gl!.calls[h.gl!.calls.length - 1]).toEqual(['clearRun']);
    h.run(0.1);
    expect(lastTau(h.gl!)).toBeNull();
  });

  it('再开一次：上一次的 done 完成，新的一次从 τ = 0 开始', async () => {
    const h = harness();
    const first = h.stage.playOpening(params('basic', 'r'));
    h.run(1);
    h.stage.playOpening(params('basic', 'r'));
    expect(await settled(first.done)).toBe(true);
    h.tick(1 / 60);
    expect(lastTau(h.gl!)).toBeCloseTo(1 / 60, 10);
  });

  it('setBox 会结束正在进行的开盒', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.stage.setBox('deluxe', ORANGE);
    expect(await settled(run.done)).toBe(true);
    h.run(0.1);
    expect(lastTau(h.gl!)).toBeNull();
  });

  it('onCue 里再开一次也安全：旧的一次不再推进', () => {
    const h = harness();
    const second: OpeningCue[] = [];
    h.stage.playOpening({ ...params('basic', 'n'), onCue: c => { if (c === 'flash') h.stage.playOpening(params('basic', 'n', second)); } });
    h.run(3.2);
    expect(second).toEqual(['shake']);
    expect(lastTau(h.gl!)).toBeLessThan(0.3);
  });

  it('setPaused 交给渲染循环', () => {
    const h = harness();
    h.stage.setPaused(true);
    h.stage.setPaused(false);
    expect(h.paused).toEqual([true, false]);
  });
});

describe('开盒舞台：截图帧', () => {
  it('开盒帧：固定种子、相位 0、time = 1.2 + τ；不发触感时刻；之后循环不再画', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    h.stage.renderFrame({ ...params('premium', 'sp', cues), tau: 1.9 });
    expect(h.gl!.calls.slice(-2)).toEqual([['setBox', 'premium', '橘猫系列'], ['startRun', 'premium', 'sp', FRAME_SEED]]);
    expect(h.gl!.frames[h.gl!.frames.length - 1]).toEqual({ time: FRAME_TIME + 1.9, phase: 0, tau: 1.9 });
    expect(h.overlay[h.overlay.length - 1]).toEqual({ tau: 1.9, rarity: 'sp', title: '★★ 稀有款  测试' });
    const count = h.gl!.frames.length;
    h.run(1);
    expect(h.gl!.frames.length).toBe(count);
    expect(cues).toEqual([]);
  });

  it('待机帧：time 默认 1.2，可以指定', () => {
    const h = harness();
    h.stage.renderFrame({ tier: 'deluxe', series: ORANGE });
    expect(h.gl!.frames[h.gl!.frames.length - 1]).toEqual({ time: FRAME_TIME, phase: 0, tau: null });
    h.stage.renderFrame({ tier: 'deluxe', series: ORANGE, time: 3 });
    expect(h.gl!.frames[h.gl!.frames.length - 1]).toEqual({ time: 3, phase: 0, tau: null });
  });

  it('尺寸变了重画同一帧', () => {
    const h = harness();
    h.stage.renderFrame({ ...params('basic', 'r'), tau: 3.6 });
    h.resize(390, 844);
    expect(h.gl!.calls[h.gl!.calls.length - 1]).toEqual(['resize', 390, 844]);
    expect(h.gl!.frames[h.gl!.frames.length - 1]).toEqual({ time: FRAME_TIME + 3.6, phase: 0, tau: 3.6 });
  });

  it('截图帧会结束正在进行的开盒；reset 或 playOpening 后循环接着画', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.stage.renderFrame({ tier: 'basic', series: ORANGE });
    expect(await settled(run.done)).toBe(true);
    h.stage.reset();
    const count = h.gl!.frames.length;
    h.run(0.1);
    expect(h.gl!.frames.length).toBeGreaterThan(count);
  });
});

describe('开盒舞台：WebGL 上下文丢失', () => {
  it('换成 2D：盒子和这次开盒原样交过去，τ 接着走，触感时刻不重发，done 照常完成', async () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening(params('deluxe', 'sp', cues));
    h.run(1);
    h.lose();
    expect(h.stage.mode).toBe('2d');
    expect(h.gl!.disposed).toBe(true);
    const fb = h.fallbacks[0]!;
    expect(fb.calls).toEqual([['resize', 270, 400], ['setBox', 'deluxe', '橘猫系列'], ['startRun', 'deluxe', 'sp', 500000]]);
    h.tick(1 / 60);
    expect(fb.frames[1]!.tau).toBeGreaterThan(1);
    h.run(3);
    expect(cues).toEqual(['shake', 'unlock', 'flash']);
    expect(await settled(run.done)).toBe(true);
  });

  it('截图帧时丢失：2D 立刻重画同一帧', () => {
    const h = harness();
    h.stage.renderFrame({ ...params('basic', 'r'), tau: 3.6 });
    h.lose();
    const fb = h.fallbacks[0]!;
    expect(fb.calls[fb.calls.length - 1]).toEqual(['startRun', 'basic', 'r', FRAME_SEED]);
    expect(fb.frames).toEqual([{ time: FRAME_TIME + 3.6, phase: 0, tau: 3.6 }]);
  });

  it('已经是 2D 时再报丢失不做事', () => {
    const h = harness();
    h.lose();
    h.lose();
    expect(h.fallbacks.length).toBe(1);
  });
});

describe('开盒舞台：dispose', () => {
  it('done 完成；循环、尺寸订阅、叠加层、渲染实现都释放；宿主去掉 mzo-stage；之后的调用不做事', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.stage.dispose();
    h.stage.dispose();
    expect(await settled(run.done)).toBe(true);
    expect([h.loopDisposed(), h.unwatched(), h.overlayDisposed(), h.gl!.disposed]).toEqual([true, true, true, true]);
    expect(h.host.classList.has('mzo-stage')).toBe(false);
    const after = h.stage.playOpening(params('basic', 'r'));
    expect(await settled(after.done)).toBe(true);
    h.stage.reset();
    h.stage.renderFrame({ tier: 'basic', series: ORANGE });
    expect(h.stage.debugCardRect()).toBeNull();
    h.lose();
    expect(h.fallbacks.length).toBe(0);
  });

  it('debugCardRect 交给渲染实现', () => {
    expect(harness().stage.debugCardRect()).toEqual({ x: 1, y: 2, width: 3, height: 4 });
  });
});

describe('开盒舞台：无效尺寸', () => {
  const resizes = (impl: FakeImpl) => impl.calls.filter(c => c[0] === 'resize');

  it('0、负数、NaN、Infinity 的尺寸不转给渲染实现，也不重画截图帧；保留上一次的好尺寸', () => {
    const h = harness();
    h.stage.renderFrame({ ...params('basic', 'r'), tau: 3.6 });
    const frames = h.gl!.frames.length;
    for (const [w, hh] of [[0, 0], [0, 400], [270, 0], [-1, 400], [270, -5], [NaN, 400], [270, NaN], [Infinity, 400], [270, Infinity]] as const) h.resize(w, hh);
    expect(resizes(h.gl!)).toEqual([['resize', 270, 400]]);
    expect(h.gl!.frames.length).toBe(frames);
    h.lose();
    expect(resizes(h.fallbacks[0]!)).toEqual([['resize', 270, 400]]);
  });

  it('第一个好尺寸到来之前什么都不转；到了以后照常转', () => {
    const h = harness({}, true, { initialSize: [0, 0] });
    expect(resizes(h.gl!)).toEqual([]);
    h.resize(0, 300);
    expect(resizes(h.gl!)).toEqual([]);
    h.resize(390, 844);
    expect(resizes(h.gl!)).toEqual([['resize', 390, 844]]);
  });

  it('从没有好尺寸就丢上下文：新的 2D 实现也不收到尺寸', () => {
    const h = harness({}, true, { initialSize: [0, 0] });
    h.stage.setBox('basic', ORANGE);
    h.lose();
    expect(resizes(h.fallbacks[0]!)).toEqual([]);
  });
});

describe('开盒舞台：循环停着时不留空白', () => {
  it('尺寸变了：待机时画一帧当前状态', () => {
    const h = harness();
    h.stage.setBox('basic', ORANGE);
    const count = h.gl!.frames.length;
    h.resize(390, 844);
    expect(h.gl!.calls[h.gl!.calls.length - 1]).toEqual(['resize', 390, 844]);
    expect(h.gl!.frames.length).toBe(count + 1);
    expect(h.gl!.frames[count]!.tau).toBeNull();
  });

  it('尺寸变了：开盒中画当前 τ 一帧，τ 不前进、不发触感时刻、叠加层同步', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    h.stage.playOpening(params('deluxe', 'sp', cues));
    h.run(0.4);
    const tau = lastTau(h.gl!)!;
    const count = h.gl!.frames.length;
    h.resize(390, 844);
    expect(h.gl!.frames.length).toBe(count + 1);
    expect(lastTau(h.gl!)).toBe(tau);
    expect(h.overlay[h.overlay.length - 1]).toMatchObject({ tau });
    expect(cues).toEqual(['shake']);
    h.tick(1 / 60);
    expect(lastTau(h.gl!)).toBeCloseTo(tau + 1 / 60, 10);
  });

  it('待机每帧把间隔设成 1000/30；开盒时设 0；播完卡片还在浮动时仍是 0，reset 回到待机后又是 1000/30', async () => {
    const gaps: number[] = [];
    const h = harness({}, true, { gaps });
    h.stage.setBox('basic', ORANGE);
    h.tick(1 / 60);
    h.tick(1 / 60);
    expect(gaps).toEqual([1000 / 30, 1000 / 30]);
    const run = h.stage.playOpening(params('basic', 'n'));
    h.tick(1 / 60);
    expect(gaps.at(-1)).toBe(0);
    h.run(3.5);
    expect(await run.done).toBe('completed');
    expect(gaps.at(-1)).toBe(0);
    h.stage.reset();
    h.tick(1 / 60);
    expect(gaps.at(-1)).toBe(1000 / 30);
  });

  it('还没有盒子时尺寸变了不画（渲染实现还没有盒子）', () => {
    const h = harness();
    h.resize(390, 844);
    expect(h.gl!.frames.length).toBe(0);
  });

  it('丢上下文：开盒中的新 2D 实现立刻画当前 τ 一帧，τ 不前进、不重发触感时刻', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    h.stage.playOpening(params('deluxe', 'sp', cues));
    h.run(0.6);
    const tau = lastTau(h.gl!)!;
    h.lose();
    const fb = h.fallbacks[0]!;
    expect(fb.frames.length).toBe(1);
    expect(fb.frames[0]!.tau).toBe(tau);
    expect(h.overlay[h.overlay.length - 1]).toMatchObject({ tau });
    expect(cues).toEqual(['shake', 'unlock']);
  });

  it('丢上下文：待机时新的 2D 实现立刻画一帧待机；没有盒子时不画', () => {
    const h = harness();
    h.stage.setBox('basic', ORANGE);
    h.lose();
    expect(h.fallbacks[0]!.frames).toEqual([{ time: 0, phase: expect.any(Number), tau: null }]);
    const bare = harness();
    bare.lose();
    expect(bare.fallbacks[0]!.frames).toEqual([]);
  });
});

describe('开盒舞台：回调出错', () => {
  const thrown: unknown[] = [];

  afterEach(() => {
    vi.unstubAllGlobals();
    thrown.length = 0;
  });

  const captureAsync = () => {
    const queued: (() => void)[] = [];
    vi.stubGlobal('queueMicrotask', (fn: () => void) => queued.push(fn));
    return () => {
      for (const fn of queued.splice(0)) {
        try {
          fn();
        } catch (e) {
          thrown.push(e);
        }
      }
    };
  };

  it('playOpening 里 onCue 抛错：照样拿到 { done, skip }，错误异步抛出，这次开盒正常往下走', async () => {
    const flush = captureAsync();
    const h = harness();
    const boom = new Error('boom');
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening({ ...params('basic', 'n'), onCue: c => { cues.push(c); throw boom; } });
    expect(typeof run.skip).toBe('function');
    h.run(3.5);
    expect(cues).toEqual(['shake', 'flash']);
    expect(await settled(run.done)).toBe(true);
    flush();
    expect(thrown).toEqual([boom, boom]);
  });

  it('tick 里 onCue 抛错：这一帧照样检查 done、照样画', async () => {
    captureAsync();
    const h = harness();
    const run = h.stage.playOpening({ ...params('basic', 'n'), onCue: c => { if (c === 'flash') throw new Error('flash'); } });
    h.run(2.9);
    const frames = h.gl!.frames.length;
    h.tick(0.1);
    expect(h.gl!.frames.length).toBe(frames + 1);
    h.run(0.5);
    expect(await settled(run.done)).toBe(true);
  });

  it('同一次里一个 cue 抛错不影响别的 cue（skip 也一样）', () => {
    const flush = captureAsync();
    const h = harness();
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening({ ...params('deluxe', 'r'), onCue: c => { cues.push(c); throw new Error(c); } });
    run.skip();
    expect(cues).toEqual(['shake', 'flash']);
    flush();
    expect(thrown.length).toBe(2);
  });

  it('impl.setBox 抛错：不记成已换好，下一次同样的调用会再试', () => {
    const h = harness();
    h.gl!.setBoxError = new Error('texture');
    expect(() => h.stage.setBox('basic', ORANGE)).toThrow('texture');
    h.stage.setBox('basic', ORANGE);
    h.stage.setBox('basic', ORANGE);
    expect(h.gl!.calls.filter(c => c[0] === 'setBox')).toEqual([['setBox', 'basic', '橘猫系列'], ['setBox', 'basic', '橘猫系列']]);
  });

  it('WebGL 实现在 createWebGL 里同步报告丢失：直接用 2D，WebGL 实现被释放', () => {
    const h = harness({}, true, { lostSync: true });
    expect(h.stage.mode).toBe('2d');
    expect(h.gl!.disposed).toBe(true);
    expect(h.fallbacks.length).toBe(1);
    expect(h.fallbacks[0]!.calls).toEqual([['resize', 270, 400]]);
    h.stage.playOpening(params('basic', 'n'));
    h.run(0.1);
    expect(lastTau(h.fallbacks[0]!)).toBeGreaterThan(0);
  });
});

describe('开盒舞台：第 4 阶段补强', () => {
  const thrown: unknown[] = [];
  afterEach(() => {
    vi.unstubAllGlobals();
    thrown.length = 0;
  });
  const captureAsync = () => {
    const queued: (() => void)[] = [];
    vi.stubGlobal('queueMicrotask', (fn: () => void) => queued.push(fn));
    return () => {
      for (const fn of queued.splice(0)) {
        try {
          fn();
        } catch (e) {
          thrown.push(e);
        }
      }
    };
  };
  const lastTime = (impl: FakeImpl) => impl.frames[impl.frames.length - 1]!.time;

  it('舞台时钟按帧间隔走：暂停或切到后台回来（dt = 0）不跳；卡顿一帧最多走 0.1 秒', () => {
    const h = harness();
    h.stage.setBox('basic', ORANGE);
    h.run(1);
    const t = lastTime(h.gl!);
    expect(t).toBeCloseTo(1, 6);
    h.jump(600);
    h.tick(0);
    expect(lastTime(h.gl!)).toBeCloseTo(t, 10);
    h.tick(3);
    expect(lastTime(h.gl!)).toBeCloseTo(t + 0.1, 10);
  });

  it('暂停时 setBox、playOpening、skip、reset 各画一帧，画面不停在旧状态；时钟不再画新帧', () => {
    const h = harness();
    h.stage.setPaused(true);
    h.stage.setBox('basic', ORANGE);
    expect(h.gl!.frames).toEqual([{ time: 0, phase: expect.any(Number), tau: null }]);
    const run = h.stage.playOpening(params('basic', 'r'));
    expect(lastTau(h.gl!)).toBe(0);
    run.skip();
    expect(lastTau(h.gl!)).toBe(TAU_FLASH);
    expect(h.overlay[h.overlay.length - 1]).toMatchObject({ tau: TAU_FLASH });
    h.stage.reset();
    expect(lastTau(h.gl!)).toBeNull();
    expect(h.gl!.frames.length).toBe(4);
    // 推进一秒：暂停着的循环一帧都不画（去掉 setPaused(true) 这里就会画约 60 帧）
    h.run(1);
    expect(h.gl!.frames.length).toBe(4);
  });

  it('done 说明结束原因：播完是 completed；reset、setBox、下一次开盒、截图帧、dispose 打断是 interrupted', async () => {
    const h = harness();
    const done = h.stage.playOpening(params('basic', 'r'));
    h.run(3.5);
    expect(await done.done).toBe('completed');
    const interrupted: Promise<unknown>[] = [];
    const cut = (fn: () => void) => {
      interrupted.push(h.stage.playOpening(params('basic', 'r')).done);
      fn();
    };
    cut(() => h.stage.reset());
    cut(() => h.stage.setBox('premium', ORANGE));
    cut(() => h.stage.playOpening(params('basic', 'n')));
    cut(() => h.stage.renderFrame({ tier: 'basic', series: ORANGE }));
    cut(() => h.stage.dispose());
    expect(await Promise.all(interrupted)).toEqual(Array(5).fill('interrupted'));
    expect(await h.stage.playOpening(params('basic', 'r')).done).toBe('interrupted');
  });

  it('跳过后播完仍是 completed', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'n'));
    run.skip();
    h.run(0.5);
    expect(await run.done).toBe('completed');
  });

  it.each(['startRun', 'setBox'] as const)('playOpening 时 impl.%s 抛错：不抛给调用方，done 立刻 interrupted，错误异步抛出，舞台照常能用', async which => {
    const flush = captureAsync();
    const h = harness();
    const boom = new Error(which);
    if (which === 'startRun') h.gl!.startRunError = boom;
    else h.gl!.setBoxError = boom;
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening(params('basic', 'r', cues));
    expect(await run.done).toBe('interrupted');
    expect(cues).toEqual([]);
    run.skip();
    flush();
    expect(thrown).toEqual([boom]);
    const again = h.stage.playOpening(params('basic', 'r', cues));
    h.run(3.5);
    expect(await again.done).toBe('completed');
    expect(cues).toEqual(['shake', 'flash']);
  });
});
