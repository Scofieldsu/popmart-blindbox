import { describe, expect, it } from 'vitest';
import {
  CAMERA_Z, COL_PITCH, CONTENT_TOP, FRAME_H, FRAME_W, PAD_TOP, ROW_PITCH, VIEW_WORLD_W,
  cameraFovDeg, cameraY, contentSpan, framePoses, overlayRects, rowCount, viewPoint, wallMetrics,
} from '../src/three/wall/layout';

describe('展示墙布局', () => {
  it('12 格是 4 行 3 列，中心按列距和行距排', () => {
    const poses = framePoses(12);
    expect(poses).toHaveLength(12);
    expect(rowCount(12)).toBe(4);
    expect(poses[0]).toMatchObject({ col: 0, row: 0, x: -COL_PITCH, y: 0 });
    expect(poses[1]).toMatchObject({ col: 1, row: 0, x: 0, y: 0 });
    expect(poses[2]).toMatchObject({ col: 2, row: 0, x: COL_PITCH, y: 0 });
    expect(poses[3]).toMatchObject({ col: 0, row: 1, y: -ROW_PITCH });
    expect(poses[11]).toMatchObject({ col: 2, row: 3, x: COL_PITCH, y: -3 * ROW_PITCH });
  });

  it('7 格是 3 行，0 格没有内容高度', () => {
    expect(rowCount(7)).toBe(3);
    expect(framePoses(7)).toHaveLength(7);
    expect(contentSpan(0)).toEqual({ top: 0, bottom: 0, height: 0 });
    expect(framePoses(0)).toEqual([]);
    expect(framePoses(-3)).toEqual([]);
  });

  it('宽度正好铺满三列时，滚动高度和视野能手算', () => {
    // css 宽 332 → 每世界单位 100 像素
    const m = wallMetrics(12, 332, 498)!;
    expect(m.k).toBeCloseTo(100);
    expect(m.viewWorldW).toBe(VIEW_WORLD_W);
    expect(m.viewWorldH).toBeCloseTo(4.98);
    expect(m.rows).toBe(4);
    const span = contentSpan(12);
    expect(span.top).toBeCloseTo(FRAME_H / 2 + 0.42);
    expect(span.height).toBeCloseTo(6.62);
    expect(m.contentWorldH).toBeCloseTo(6.62);
    expect(m.scrollHeight).toBeCloseTo(662);
    expect(cameraFovDeg(m)).toBeGreaterThan(10);
    expect(cameraFovDeg(m)).toBeLessThan(80);
    expect(CAMERA_Z).toBe(5);
  });

  it('视口比内容还高时不滚动；宽或高不是正数时不算', () => {
    const m = wallMetrics(1, 332, 2000)!;
    expect(m.scrollHeight).toBe(2000);
    expect(wallMetrics(12, 0, 100)).toBeNull();
    expect(wallMetrics(12, 100, -1)).toBeNull();
    expect(wallMetrics(12, Number.NaN, 100)).toBeNull();
  });

  it('覆盖层矩形不随滚动变，投影回去和矩形中心重合', () => {
    const m = wallMetrics(12, 332, 498)!;
    const rects = overlayRects(12, m);
    expect(rects).toHaveLength(12);
    const frame = rects[0]!;
    expect(frame.width).toBeCloseTo(FRAME_W * 100);
    expect(frame.height).toBeCloseTo(FRAME_H * 100);
    expect(frame.top).toBeGreaterThanOrEqual(0);
    const last = rects[11]!;
    expect(last.top + last.height).toBeLessThanOrEqual(m.scrollHeight + 0.01);
    for (const scroll of [0, 100, 164]) {
      const pose = framePoses(12)[3]!;
      const rect = rects[3]!;
      const view = viewPoint(m, pose.x, pose.y, scroll);
      expect(view.x).toBeCloseTo(rect.left + rect.width / 2);
      expect(view.y + scroll).toBeCloseTo(rect.top + rect.height / 2);
    }
  });

  it('往下滚时相机 y 下降，滚过头停在底部', () => {
    const m = wallMetrics(12, 332, 498)!;
    const top = cameraY(m, 0);
    const mid = cameraY(m, 100);
    expect(mid).toBeCloseTo(top - 1);
    const max = m.scrollHeight - m.cssH;
    expect(cameraY(m, max + 500)).toBeCloseTo(cameraY(m, max));
    expect(cameraY(m, Number.NaN)).toBeCloseTo(top);
    expect(cameraY(m, Number.POSITIVE_INFINITY)).toBeCloseTo(top);
  });

  it('NaN 和 Infinity 不当成无限行，内容顶只有一处', () => {
    expect(rowCount(Number.NaN)).toBe(0);
    expect(rowCount(Number.POSITIVE_INFINITY)).toBe(0);
    expect(framePoses(Number.NaN)).toEqual([]);
    expect(framePoses(Number.POSITIVE_INFINITY)).toEqual([]);
    expect(CONTENT_TOP).toBe(FRAME_H / 2 + PAD_TOP);
    expect(contentSpan(12).top).toBe(CONTENT_TOP);
  });
});
