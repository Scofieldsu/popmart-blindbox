import type { FaceArt } from '../../cards/render';
import type { BoxTier, Rarity } from '../../content/types';
import type { OpeningSeries, ScreenRect, StageMode } from './types';

/** 一次开盒交给渲染实现的东西（种子由舞台定，换渲染方式时原样交给新的实现） */
export interface ImplRun {
  tier: BoxTier;
  rarity: Rarity;
  series: OpeningSeries;
  cardFront: FaceArt;
  cardBack: FaceArt;
  seed: number;
}

/** 要画的一帧：舞台时钟、待机摆动的相位、开盒的 τ（null 是待机） */
export interface FrameInput {
  time: number;
  phase: number;
  tau: number | null;
}

/**
 * 渲染实现（WebGL 或 2D 降级）：只管按给定的帧画出来，不管时钟、触感时刻和 done。
 * 舞台负责调用顺序：setBox → startRun / clearRun → render；但舞台的 tick 可能在第一次 setBox 之前就调用 render，所以 render 在没有盒子时什么都不画
 */
export interface StageImpl {
  readonly mode: StageMode;
  setBox(tier: BoxTier, series: OpeningSeries): void;
  /** 准备一次开盒（建卡片、撒粒子），上一次的卡片释放 */
  startRun(run: ImplRun): void;
  /** 收起卡片和粒子 */
  clearRun(): void;
  render(frame: FrameInput): void;
  /** 舞台尺寸变了（CSS 像素） */
  resize(width: number, height: number): void;
  /** 卡片在舞台上的外框（CSS 像素，相对舞台左上角）；没有卡片时为 null */
  cardRect(): ScreenRect | null;
  dispose(): void;
}
