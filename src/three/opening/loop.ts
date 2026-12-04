/** 渲染循环用到的浏览器能力；测试时换成假的 */
export interface LoopDeps {
  requestFrame(cb: (now: number) => void): number;
  cancelFrame(id: number): void;
  /** 订阅「舞台在不在屏幕上、页面是不是在前台」，立刻回调一次当前状态；返回取消订阅 */
  watchVisible(host: Element, onChange: (visible: boolean) => void): () => void;
}

export const browserLoopDeps: LoopDeps = {
  requestFrame: cb => requestAnimationFrame(cb),
  cancelFrame: id => cancelAnimationFrame(id),
  watchVisible(host, onChange) {
    let inView = true;
    const report = () => onChange(inView && document.visibilityState === 'visible');
    const io = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1]!.isIntersecting;
      report();
    });
    io.observe(host);
    document.addEventListener('visibilitychange', report);
    report();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', report);
    };
  },
};

/** 每帧回调：dt 是距上一帧的秒数（刚开始或刚恢复时是 0），now 是 rAF 时间戳（毫秒） */
export type Tick = (dt: number, now: number) => void;

/**
 * 舞台唯一的 rAF 循环：只在舞台可见、页面在前台、没有暂停时跑。
 * 停下再恢复时第一帧 dt 为 0，开盒的 τ 不会因为后台时间猛跳
 */
export class RenderLoop {
  private frame: number | null = null;
  private last: number | null = null;
  private visible = false;
  private paused = false;
  private disposed = false;
  /** 两帧之间至少隔这么多毫秒。0 表示来一帧画一帧。待机用 1000/30 */
  private gapMs = 0;
  private readonly unwatch: () => void;
  private readonly tick: Tick;
  private readonly deps: LoopDeps;

  constructor(host: Element, tick: Tick, deps: LoopDeps = browserLoopDeps) {
    this.tick = tick;
    this.deps = deps;
    this.unwatch = deps.watchVisible(host, v => {
      this.visible = v;
      this.update();
    });
  }

  get running(): boolean {
    return this.frame !== null;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.update();
  }

  /** 限制帧间隔，从下一次 step 起生效：已经排上的那一帧到点时也按新间隔判断，可能被跳过 */
  setFrameGap(gapMs: number): void {
    this.gapMs = gapMs;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unwatch();
    this.update();
  }

  private update(): void {
    const want = this.visible && !this.paused && !this.disposed;
    if (want && this.frame === null) {
      this.last = null;
      this.frame = this.deps.requestFrame(this.step);
    } else if (!want && this.frame !== null) {
      this.deps.cancelFrame(this.frame);
      this.frame = null;
    }
  }

  private readonly step = (now: number): void => {
    if (this.gapMs > 0 && this.last !== null && now - this.last < this.gapMs - 0.5) {
      this.frame = this.deps.requestFrame(this.step);
      return;
    }
    const dt = this.last === null ? 0 : Math.max(0, (now - this.last) / 1000);
    this.last = now;
    this.frame = this.deps.requestFrame(this.step);
    this.tick(dt, now);
  };
}
