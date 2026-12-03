import { describe, expect, it } from 'vitest';
import { createWallScene } from '../src/three/wall/scene';

describe('展示墙场景外壳', () => {
  it('没有 document 时是 css 降级，方法都能安全调用', () => {
    const dataset: Record<string, string> = {};
    const host = { dataset, clientWidth: 0, clientHeight: 0 } as unknown as HTMLElement;
    const scene = createWallScene(host, {});
    expect(scene.mode).toBe('css');
    expect(dataset.mode).toBe('css');
    scene.setSlots([{ index: 0, kind: 'empty' }]);
    scene.setScroll(20);
    scene.setPaused(true);
    scene.setMotion(false);
    scene.setOnLayout(() => {});
    scene.setOnReady(() => {});
    scene.renderFrame();
    expect(scene.layout()).toBeNull();
    scene.dispose();
    scene.dispose();
    expect(dataset.mode).toBeUndefined();
  });

  it('forceFallback 不试 WebGL', () => {
    const dataset: Record<string, string> = {};
    const host = { dataset, clientWidth: 10, clientHeight: 10 } as unknown as HTMLElement;
    const scene = createWallScene(host, { forceFallback: true });
    expect(scene.mode).toBe('css');
    scene.dispose();
  });
});
