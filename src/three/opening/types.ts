import type { FaceArt } from '../../cards/render';
import type { BoxTier, Rarity } from '../../content/types';

/** 开盒舞台要的系列信息：系列名印在盒面上；主色、深色给普通盒腰封和问号徽章 */
export interface OpeningSeries {
  name: string;
  color: string;
  colorDark: string;
}

/** 开盒动画里要震动的三个时刻：摇晃开始、豪华盒开锁、翻面闪爆 */
export type OpeningCue = 'shake' | 'unlock' | 'flash';

export interface OpeningParams {
  tier: BoxTier;
  rarity: Rarity;
  series: OpeningSeries;
  /** 卡片正面和背面（第 2 阶段 getCardFace 的结果）。舞台只把它们的画布当贴图或复制，不往上画 */
  cardFront: FaceArt;
  cardBack: FaceArt;
  /** 翻面后显示的结果标题，如「★★ 稀有款  粉肉垫击掌」 */
  resultTitle: string;
  /** 每个时刻只回调一次（跳过时只补翻面闪爆） */
  onCue?: (cue: OpeningCue) => void;
}

export interface OpeningRun {
  /** τ ≥ 3.4（界面该显示按钮了）时完成；被 reset、下一次开盒或 dispose 打断时也完成 */
  done: Promise<void>;
  /** 直接跳到 τ = 2.97（翻面闪爆）；已经过了这个时刻就什么都不做 */
  skip(): void;
}

export type StageMode = 'webgl' | '2d';

export interface OpeningOptions {
  /** 不试 WebGL，直接用 2D 降级 */
  forceFallback?: boolean;
  /** 渲染像素比上限，默认 2（设计文档 §10.3） */
  pixelRatioCap?: number;
  /** 待机摆动的相位、粒子的种子；默认 Math.random */
  random?: () => number;
}

/** 截图用的固定帧：待机的盒子。time 是摆动用的时钟，不给就用固定值 */
export interface IdleFrame {
  tier: BoxTier;
  series: OpeningSeries;
  time?: number;
}

/** 截图用的固定帧：开盒动画在 τ 时刻 */
export interface RunFrame extends Omit<OpeningParams, 'onCue'> {
  tau: number;
  time?: number;
}

/** 舞台上的矩形，CSS 像素，相对舞台左上角 */
export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OpeningStage {
  /** 当前用的是 WebGL 还是 2D 降级；WebGL 上下文丢失后会变成 '2d' */
  readonly mode: StageMode;
  /** 换成某一档、某个系列的待机盒子（在展台上轻轻摆动） */
  setBox(tier: BoxTier, series: OpeningSeries): void;
  /** 播放一次开盒；正在播的上一次直接结束 */
  playOpening(params: OpeningParams): OpeningRun;
  /** 回到待机的盒子 */
  reset(): void;
  /** 暂停时不渲染，开盒的 τ 也不前进 */
  setPaused(paused: boolean): void;
  /** 截图用：只画这一帧。时间相关的效果全部由 τ、time 和固定种子决定；之后渲染循环不再画，直到下一次 setBox、playOpening 或 reset */
  renderFrame(frame: IdleFrame | RunFrame): void;
  /** 卡片当前在舞台上占的矩形；没有卡片时为 null。开发页显示卡面分辨率用 */
  debugCardRect(): ScreenRect | null;
  dispose(): void;
}
