/** 一格交给 3D 场景的描述。场景不读存档：卡面画布由界面画好传进来 */
export type WallSlotKind = 'card' | 'empty' | 'locked' | 'next';

export interface WallSlotDesc {
  index: number;
  kind: WallSlotKind;
  /** 卡面画布。只有 kind 为 card 时才有；场景把它当贴图，不往上画 */
  canvas?: HTMLCanvasElement;
}

export interface WallLayoutSnapshot {
  scrollHeight: number;
  rects: { index: number; left: number; top: number; width: number; height: number }[];
}

export interface WallSceneOptions {
  /** 不试 WebGL，直接用 CSS 网格降级 */
  forceFallback?: boolean;
  /** 渲染像素比上限，默认 2（设计文档 §10.3） */
  pixelRatioCap?: number;
  /** 减少动态效果：射灯不闪，只在有变化时画一帧 */
  reducedMotion?: boolean;
  /** 相机框住的世界宽度，默认能放下三列。近景截图把它调小 */
  viewWorldW?: number;
  /** WebGL 上下文丢失时调用（场景自己的 mode 已经变成 css） */
  onLost?: () => void;
}

export interface WallScene {
  /** 当前是 WebGL 还是 CSS 降级。上下文丢失后变成 css */
  readonly mode: 'webgl' | 'css';
  setSlots(slots: readonly WallSlotDesc[]): void;
  /** 滚动容器的 scrollTop（CSS 像素），相机的 y 跟着走 */
  setScroll(scrollTop: number): void;
  setPaused(paused: boolean): void;
  /** true：射灯轻轻闪，渲染循环一直跑。false：只在内容或滚动变化时画 */
  setMotion(motion: boolean): void;
  /** 视口或格子数变了（覆盖层要重算）。滚动不调这个 */
  setOnLayout(cb: (() => void) | null): void;
  /** 这一帧已经把当前卡面贴图画上去了 */
  setOnReady(cb: (() => void) | null): void;
  layout(): WallLayoutSnapshot | null;
  renderFrame(): void;
  dispose(): void;
}
