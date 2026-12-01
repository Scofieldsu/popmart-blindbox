/** 启动时要检查的浏览器能力（设计文档 §9）；探测本身在 src/ui/webview.ts 的 browserProbe */
export interface WebViewProbe {
  /** CSS.supports(条件) */
  supports(condition: string): boolean;
  /** 'registerProperty' in CSS */
  registerProperty: boolean;
  /** 'createConicGradient' in CanvasRenderingContext2D.prototype */
  conicGradient: boolean;
}

/** 卡面依赖、旧 WebView 可能没有的特性；缺任何一个都提示更新 Android System WebView */
export const WEBVIEW_FEATURES: readonly { name: string; ok(p: WebViewProbe): boolean }[] = [
  { name: '容器查询单位', ok: p => p.supports('width: 1cqw') },
  { name: '@property', ok: p => p.registerProperty },
  { name: 'mask-composite', ok: p => p.supports('mask-composite: exclude') || p.supports('-webkit-mask-composite: xor') },
  { name: 'Canvas 锥形渐变', ok: p => p.conicGradient },
];

/** 缺了哪些特性（名字列表）；都有就是空数组 */
export function missingFeatures(probe: WebViewProbe): string[] {
  return WEBVIEW_FEATURES.filter(f => !f.ok(probe)).map(f => f.name);
}
