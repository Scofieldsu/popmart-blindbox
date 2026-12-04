import type { BoxTier } from '../../content/types';
import type { FrameInput, ImplRun, StageImpl } from './impl';
import type { Tick } from './loop';
import type { Overlay, OverlayState } from './overlay';
import { CueTracker, FRAME_SEED, MAX_STEP, TAU_DONE, TAU_FLASH, frameTime } from './timeline';
import type { IdleFrame, OpeningCue, OpeningEnd, OpeningOptions, OpeningParams, OpeningRun, OpeningSeries, OpeningStage, RunFrame, ScreenRect, StageMode } from './types';

export interface ImplOptions {
  pixelRatioCap: number;
}

/** 舞台用到的外部能力；createOpeningStage 给浏览器实现，测试给假的 */
export interface StageDeps {
  /**
   * 建 WebGL 实现；不支持 WebGL 时返回 null。onLost 在 WebGL 上下文丢失时调用：
   * 可以在返回之后的任何时候调用，也可以在 createWebGL 返回之前同步调用（此时舞台丢弃返回的实现，直接用 2D）
   */
  createWebGL(host: HTMLElement, options: ImplOptions, onLost: () => void): StageImpl | null;
  createFallback(host: HTMLElement, options: ImplOptions): StageImpl;
  createOverlay(host: HTMLElement): Overlay;
  createLoop(host: HTMLElement, tick: Tick): { setPaused(paused: boolean): void; dispose(): void; setFrameGap?(gapMs: number): void };
  /** 订阅舞台尺寸（CSS 像素），立刻回调一次；返回取消订阅。宿主还没排版时可能报 0×0，舞台会忽略 */
  watchSize(host: HTMLElement, onResize: (width: number, height: number) => void): () => void;
}

interface ActiveRun {
  params: OpeningParams;
  impl: ImplRun;
  tau: number;
  tracker: CueTracker;
  finish: (end: OpeningEnd) => void;
  finished: boolean;
}

/** 开不了盒时给的 run：done 立刻以 interrupted 完成，skip 什么都不做 */
const deadRun = (): OpeningRun => ({ done: Promise.resolve('interrupted'), skip() {} });

/** 截图帧：画好后渲染循环不再画，尺寸变了就重画同一帧 */
interface FrozenFrame {
  frame: FrameInput;
  overlay: OverlayState | null;
}

const sameSeries = (a: OpeningSeries, b: OpeningSeries) => a.name === b.name && a.color === b.color && a.colorDark === b.colorDark;

/**
 * 开盒舞台的外壳：时钟、开盒的 τ、触感时刻、done 都在这里，渲染实现只按给定的帧画。
 * WebGL 上下文丢失时换成 2D 实现，把盒子和这次开盒原样交过去，τ 和已经发过的触感时刻都不变
 */
export function createStage(host: HTMLElement, options: OpeningOptions, deps: StageDeps): OpeningStage {
  const random = options.random ?? Math.random;
  const implOptions: ImplOptions = { pixelRatioCap: options.pixelRatioCap ?? 2 };
  const phase = random() * 6;
  host.classList.add('mzo-stage');

  let box: { tier: BoxTier; series: OpeningSeries } | null = null;
  let active: ActiveRun | null = null;
  let frozen: FrozenFrame | null = null;
  /** 截图帧的开盒参数（上下文丢失后要交给新的实现） */
  let frozenRun: ImplRun | null = null;
  /** 最近一次有效的舞台尺寸；还没有有效尺寸时为 null */
  let size: { width: number; height: number } | null = null;
  let time = 0;
  let disposed = false;
  /** createWebGL 还没返回；这期间报告的丢失记在 lostEarly */
  let building = true;
  let lostEarly = false;

  const gl = options.forceFallback ? null : deps.createWebGL(host, implOptions, contextLost);
  building = false;
  let impl: StageImpl;
  if (gl && lostEarly) {
    gl.dispose();
    impl = deps.createFallback(host, implOptions);
  } else {
    impl = gl ?? deps.createFallback(host, implOptions);
  }
  const overlay = deps.createOverlay(host);

  const loop = deps.createLoop(host, tick);
  const unwatch = deps.watchSize(host, (width, height) => {
    if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) return;
    size = { width, height };
    impl.resize(width, height);
    redraw();
  });

  function ensureBox(tier: BoxTier, series: OpeningSeries): void {
    if (box && box.tier === tier && sameSeries(box.series, series)) return;
    impl.setBox(tier, series);
    box = { tier, series };
  }

  /** 回调或渲染实现抛的错不能打断状态机：异步再抛出去，交给全局错误处理 */
  function rethrow(e: unknown): void {
    queueMicrotask(() => {
      throw e;
    });
  }

  /** 触感时刻交给调用方 */
  function emit(run: ActiveRun, cues: OpeningCue[]): void {
    for (const cue of cues) {
      try {
        run.params.onCue?.(cue);
      } catch (e) {
        rethrow(e);
      }
    }
  }

  function finishRun(run: ActiveRun, end: OpeningEnd): void {
    if (run.finished) return;
    run.finished = true;
    run.finish(end);
  }

  /** 打断当前开盒（done 以 interrupted 完成），收起卡片 */
  function endRun(): void {
    if (!active) return;
    finishRun(active, 'interrupted');
    active = null;
    impl.clearRun();
  }

  /** 离开截图帧：渲染循环接着画，截图帧的卡片收起 */
  function unfreeze(): void {
    frozen = null;
    if (frozenRun) {
      frozenRun = null;
      impl.clearRun();
    }
  }

  function overlayState(): OverlayState | null {
    return active ? { tau: active.tau, rarity: active.params.rarity, title: active.params.resultTitle } : null;
  }

  function draw(): void {
    impl.render({ time, phase, tau: active?.tau ?? null });
    overlay.update(overlayState());
  }

  function drawFrozen(): void {
    if (!frozen) return;
    impl.render(frozen.frame);
    overlay.update(frozen.overlay);
  }

  /**
   * 补画一次当前画面（不推进 τ、不发触感时刻）：尺寸变了、换了实现、换盒子、开盒、跳过、回到待机之后都画，
   * 渲染循环停着（暂停、不可见）时画面也是对的；循环在跑时只是多画一帧。还没有盒子时实现没东西可画
   */
  function redraw(): void {
    if (frozen) drawFrozen();
    else if (box) draw();
  }

  function tick(dt: number): void {
    if (disposed || frozen) return;
    // 舞台时钟只按帧间隔走：暂停或切到后台回来时 dt 是 0，摆动、宝石呼吸这些不会跳一下
    const step = Math.min(dt, MAX_STEP);
    time += step;
    const run = active;
    if (run) {
      run.tau += step;
      emit(run, run.tracker.advance(run.tau));
      if (active === run && run.tau >= TAU_DONE) finishRun(run, 'completed');
    }
    if (!disposed && !frozen) draw();
    // 待机摆动 30fps 就够。开盒过程中恢复 60fps。测试用的假循环没有 setFrameGap，不受影响
    loop.setFrameGap?.(active === null && frozen === null ? 1000 / 30 : 0);
  }

  function contextLost(): void {
    if (building) {
      lostEarly = true;
      return;
    }
    if (disposed || impl.mode === '2d') return;
    const lost = impl;
    impl = deps.createFallback(host, implOptions);
    lost.dispose();
    if (size) impl.resize(size.width, size.height);
    if (box) impl.setBox(box.tier, box.series);
    const run = active?.impl ?? frozenRun;
    if (run) impl.startRun(run);
    redraw();
  }

  function skip(run: ActiveRun): void {
    if (disposed || run !== active || run.tau >= TAU_FLASH) return;
    run.tau = TAU_FLASH;
    emit(run, run.tracker.skipTo(TAU_FLASH));
    redraw();
  }

  return {
    get mode(): StageMode {
      return impl.mode;
    },
    setBox(tier, series) {
      if (disposed) return;
      endRun();
      unfreeze();
      ensureBox(tier, series);
      redraw();
    },
    playOpening(params): OpeningRun {
      if (disposed) return deadRun();
      endRun();
      unfreeze();
      const implRun: ImplRun = {
        tier: params.tier,
        rarity: params.rarity,
        series: params.series,
        cardFront: params.cardFront,
        cardBack: params.cardBack,
        seed: Math.floor(random() * 1e6),
      };
      try {
        ensureBox(params.tier, params.series);
        impl.startRun(implRun);
      } catch (e) {
        // 建盒子或卡片失败（比如内存紧张拿不到画布）：不抛给调用方，界面照样能显示结果
        impl.clearRun();
        rethrow(e);
        redraw();
        return deadRun();
      }
      let finish!: (end: OpeningEnd) => void;
      const done = new Promise<OpeningEnd>(resolve => (finish = resolve));
      const run: ActiveRun = { params, impl: implRun, tau: 0, tracker: new CueTracker(params.tier), finish, finished: false };
      active = run;
      emit(run, run.tracker.advance(0));
      if (active === run) redraw();
      return { done, skip: () => skip(run) };
    },
    reset() {
      if (disposed) return;
      endRun();
      unfreeze();
      redraw();
    },
    setPaused(paused) {
      if (!disposed) loop.setPaused(paused);
    },
    renderFrame(frame: IdleFrame | RunFrame) {
      if (disposed) return;
      endRun();
      ensureBox(frame.tier, frame.series);
      if ('tau' in frame) {
        frozenRun = { tier: frame.tier, rarity: frame.rarity, series: frame.series, cardFront: frame.cardFront, cardBack: frame.cardBack, seed: FRAME_SEED };
        impl.startRun(frozenRun);
        frozen = { frame: { time: frameTime(frame.tau, frame.time), phase: 0, tau: frame.tau }, overlay: { tau: frame.tau, rarity: frame.rarity, title: frame.resultTitle } };
      } else {
        unfreeze();
        frozen = { frame: { time: frameTime(null, frame.time), phase: 0, tau: null }, overlay: null };
      }
      drawFrozen();
    },
    debugCardRect(): ScreenRect | null {
      return disposed ? null : impl.cardRect();
    },
    dispose() {
      if (disposed) return;
      endRun();
      disposed = true;
      loop.dispose();
      unwatch();
      overlay.dispose();
      impl.dispose();
      host.classList.remove('mzo-stage');
    },
  };
}
