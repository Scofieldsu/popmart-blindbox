import type { WebViewProbe } from './model/webview';

/** 在当前浏览器里探测 §9 的特性清单 */
export function browserProbe(): WebViewProbe {
  const css = typeof CSS === 'undefined' ? null : CSS;
  return {
    supports: condition => css?.supports(condition) ?? false,
    registerProperty: css !== null && 'registerProperty' in css,
    conicGradient: typeof CanvasRenderingContext2D !== 'undefined' && 'createConicGradient' in CanvasRenderingContext2D.prototype,
  };
}
