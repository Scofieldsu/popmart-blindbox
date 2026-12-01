import './opening.css';
import { createWebGLImpl } from './boxViewer';
import { createFallbackImpl } from './fallback2d';
import { RenderLoop } from './loop';
import { createOverlay } from './overlay';
import { createStage, type StageDeps } from './stage';
import type { OpeningOptions, OpeningStage } from './types';

export type {
  IdleFrame, OpeningCue, OpeningEnd, OpeningOptions, OpeningParams, OpeningRun, OpeningSeries, OpeningStage, RunFrame, ScreenRect, StageMode,
} from './types';

const browserDeps: StageDeps = {
  createWebGL: (host, o, onLost) => createWebGLImpl(host, o.pixelRatioCap, onLost),
  createFallback: (host, o) => createFallbackImpl(host, o.pixelRatioCap),
  createOverlay,
  createLoop: (host, tick) => new RenderLoop(host, tick),
  watchSize(host, onResize) {
    const report = () => onResize(host.clientWidth, host.clientHeight);
    const ro = new ResizeObserver(report);
    ro.observe(host);
    report();
    return () => ro.disconnect();
  },
};

/** 在 host 里建开盒舞台（host 的尺寸由调用方定，舞台铺满它） */
export function createOpeningStage(host: HTMLElement, options: OpeningOptions = {}): OpeningStage {
  return createStage(host, options, browserDeps);
}
