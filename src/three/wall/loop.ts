/** 按需渲染循环用的浏览器能力；测试时换成假的 */
export interface DemandDeps {
  requestFrame(cb: (now: number) => void): number;
  cancelFrame(id: number): void;
  /** 订阅「舞台在不在屏幕上、页面是不是在前台」，立刻回调一次当前状态；返回取消订阅 */
  watchVisible(host: Element, onChange: (visible: boolean) => void): () => void;
}

export const browserDemandDeps: DemandDeps = {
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

/**
 * 展示墙的渲染循环：看不见、暂停或已销毁时不排帧。
 * motion 开着时一直画（射灯轻闪）；关着时只在 invalidate 之后画一帧（滚动、换卡、改尺寸）
 */
export class DemandLoop {
  private frame: number | null = null;
  private visible = false;
  private paused = false;
  private disposed = false;
  private motion = false;
  private dirty = false;
  /** 第一次可见性回调是初始状态，不算「回到前台」 */
  private primed = false;
  /** 上下文丢了就不再排帧，之后 setPaused(false) 也不能把死循环叫起来 */
  private lost = false;
  private readonly unwatch: () => void;
  private readonly draw: (now: number) => void;
  private readonly deps: DemandDeps;

  constructor(host: Element, draw: (now: number) => void, deps: DemandDeps = browserDemandDeps) {
    this.draw = draw;
    this.deps = deps;
    this.unwatch = deps.watchVisible(host, v => {
      const resume = this.primed && v && !this.visible && !this.motion;
      this.visible = v;
      this.primed = true;
      if (resume) this.dirty = true;
      this.schedule();
    });
  }

  get running(): boolean {
    return this.frame !== null;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.schedule();
  }

  setMotion(motion: boolean): void {
    this.motion = motion;
    this.schedule();
  }

  /** 上下文已经丢了：停掉正在排的帧，之后也不再排 */
  noteLost(): void {
    this.lost = true;
    this.dirty = false;
    this.schedule();
  }

  /** 下一帧画一次。看不见或暂停时先记着，恢复后补画 */
  invalidate(): void {
    this.dirty = true;
    this.schedule();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unwatch();
    this.dirty = false;
    this.motion = false;
    this.schedule();
  }

  private schedule(): void {
    const want = !this.lost && this.visible && !this.paused && !this.disposed && (this.motion || this.dirty);
    if (want && this.frame === null) this.frame = this.deps.requestFrame(this.step);
    else if (!want && this.frame !== null) {
      this.deps.cancelFrame(this.frame);
      this.frame = null;
    }
  }

  private readonly step = (now: number): void => {
    this.frame = null;
    const shouldDraw = (this.motion || this.dirty) && !this.disposed;
    this.dirty = false;
    if (shouldDraw) this.draw(now);
    this.schedule();
  };
}
