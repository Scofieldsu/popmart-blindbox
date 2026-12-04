/**
 * 展示墙的纯布局（不依赖 three，Node 里就能测）。
 * 世界坐标 y 向上，墙在 z = 0，相机在 +z 朝墙看。三列相框，行从上往下排。
 * 滚动是 DOM 的 scrollTop：相机的 y 跟着它走，覆盖层矩形写在滚动内容里，所以不随滚动变。
 */

export const WALL_COLS = 3;
/** 相框外框宽、高（世界单位） */
export const FRAME_W = 0.9;
export const FRAME_H = 1.26;
/** 列距、行距（中心到中心） */
export const COL_PITCH = 1.05;
export const ROW_PITCH = 1.58;
/** 内容上边留给射灯，下边留一点空隙 */
export const PAD_TOP = 0.42;
export const PAD_BOTTOM = 0.2;
/** 滚动内容的上沿。contentSpan、cameraY、overlayRects 共用，改一处不能把 DOM 和墙错开 */
export const CONTENT_TOP = FRAME_H / 2 + PAD_TOP;
/** 相机正好框住的世界宽度：三列相框加左右边距 */
export const VIEW_WORLD_W = 3.32;
export const CAMERA_Z = 5;

export interface FramePose {
  index: number;
  col: number;
  row: number;
  /** 相框中心 */
  x: number;
  y: number;
}

/** NaN / Infinity 不当成「无限行」。调用方平时传的是格子数 */
function finiteSlots(slotCount: number): number {
  if (!Number.isFinite(slotCount) || slotCount <= 0) return 0;
  return Math.floor(slotCount);
}

export function framePoses(slotCount: number): FramePose[] {
  const n = finiteSlots(slotCount);
  const out: FramePose[] = [];
  for (let index = 0; index < n; index++) {
    const col = index % WALL_COLS;
    const row = Math.floor(index / WALL_COLS);
    const y = -row * ROW_PITCH;
    out.push({ index, col, row, x: (col - 1) * COL_PITCH, y: y === 0 ? 0 : y });
  }
  return out;
}

export function rowCount(slotCount: number): number {
  const n = finiteSlots(slotCount);
  return n === 0 ? 0 : Math.floor((n - 1) / WALL_COLS) + 1;
}

/** 滚动内容在世界坐标里的上沿（y 较大）、下沿和高度。没有格子时高度是 0 */
export function contentSpan(slotCount: number): { top: number; bottom: number; height: number } {
  const rows = rowCount(slotCount);
  if (rows === 0) return { top: 0, bottom: 0, height: 0 };
  const top = CONTENT_TOP;
  const bottom = -(rows - 1) * ROW_PITCH - FRAME_H / 2 - PAD_BOTTOM;
  return { top, bottom, height: top - bottom };
}

export interface WallMetrics {
  cssW: number;
  cssH: number;
  /** 每世界单位对应的 CSS 像素（宽高一样，墙是正对相机的平面） */
  k: number;
  viewWorldW: number;
  viewWorldH: number;
  contentWorldH: number;
  /** 滚动内容的像素高度，至少等于可视高度 */
  scrollHeight: number;
  rows: number;
}

/** 宽或高不是正数时返回 null（隐藏的宿主是 0，不能拿去算相机） */
export function wallMetrics(slotCount: number, cssW: number, cssH: number, viewWorldW = VIEW_WORLD_W): WallMetrics | null {
  if (!(cssW > 0) || !(cssH > 0) || !(viewWorldW > 0)) return null;
  const k = cssW / viewWorldW;
  const viewWorldH = cssH / k;
  const span = contentSpan(slotCount);
  return {
    cssW,
    cssH,
    k,
    viewWorldW,
    viewWorldH,
    contentWorldH: span.height,
    scrollHeight: Math.max(cssH, span.height * k),
    rows: rowCount(slotCount),
  };
}

/** 竖向视野（度）：让 VIEW 的世界宽度正好铺满 css 宽度 */
export function cameraFovDeg(metrics: WallMetrics): number {
  return (2 * Math.atan(metrics.viewWorldH / (2 * CAMERA_Z)) * 180) / Math.PI;
}

/** 相机看的世界 y。scrollTop 限制在能滚的范围内 */
export function cameraY(metrics: WallMetrics, scrollTop: number): number {
  const top = metrics.rows === 0 ? 0 : CONTENT_TOP;
  const maxScroll = Math.max(0, metrics.scrollHeight - metrics.cssH);
  const y = Number.isFinite(scrollTop) ? Math.min(Math.max(scrollTop, 0), maxScroll) : 0;
  return top - metrics.viewWorldH / 2 - y / metrics.k;
}

export interface OverlayRect {
  index: number;
  /** 相对滚动内容左上角，CSS 像素 */
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 每个相框在滚动内容里的矩形。不看 scrollTop：内容坐标不随滚动变 */
export function overlayRects(slotCount: number, metrics: WallMetrics): OverlayRect[] {
  const top = metrics.rows === 0 ? 0 : CONTENT_TOP;
  const width = FRAME_W * metrics.k;
  const height = FRAME_H * metrics.k;
  return framePoses(slotCount).map(p => ({
    index: p.index,
    left: (p.x + metrics.viewWorldW / 2) * metrics.k - width / 2,
    top: (top - p.y) * metrics.k - height / 2,
    width,
    height,
  }));
}

/** 世界坐标里的一点，投影到当前可视区域的 CSS 像素（左上角是原点，y 向下） */
export function viewPoint(metrics: WallMetrics, worldX: number, worldY: number, scrollTop: number): { x: number; y: number } {
  const camY = cameraY(metrics, scrollTop);
  return {
    x: (worldX + metrics.viewWorldW / 2) * metrics.k,
    y: (camY + metrics.viewWorldH / 2 - worldY) * metrics.k,
  };
}
