import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../src/engine/rng';
import { Services } from '../src/ui/hooks';
import { PerfHud, perfEnabled, resetPerfForTests, tapVersion } from '../src/ui/perf';
import { SettingsScreen } from '../src/ui/screens/SettingsScreen';
import { Store } from '../src/ui/store';
import { fakeRoot, findAll, fire, type FakeNode } from './dom-fake';
import { T0, freshState } from './helpers';

afterEach(() => resetPerfForTests());

describe('帧率浮层', () => {
  it('连点版本五行才打开，再连点五行关掉', () => {
    expect(perfEnabled()).toBe(false);
    for (let i = 0; i < 4; i++) expect(tapVersion(1000 + i * 200)).toBe(false);
    expect(tapVersion(1800)).toBe(true);
    expect(perfEnabled()).toBe(true);
    for (let i = 0; i < 4; i++) expect(tapVersion(2000 + i * 200)).toBe(true);
    expect(tapVersion(2800)).toBe(false);
    expect(perfEnabled()).toBe(false);
  });

  it('两下之间隔了 1.5 秒以上就重新数：点四下、停 1.6 秒、再点一下不打开；停顿后那一下算新的第一下', () => {
    for (let i = 0; i < 4; i++) tapVersion(1000 + i * 200);
    expect(tapVersion(1600 + 1600)).toBe(false);
    expect(perfEnabled()).toBe(false);
    for (let i = 1; i < 4; i++) expect(tapVersion(3200 + i * 200)).toBe(false);
    expect(tapVersion(4000)).toBe(true);
  });

  it('间隔正好 1.5 秒还算连点，多 1 毫秒就重新数', () => {
    for (let i = 0; i < 4; i++) expect(tapVersion(i * 1500)).toBe(false);
    expect(tapVersion(4 * 1500)).toBe(true);
    resetPerfForTests();
    for (let i = 0; i < 4; i++) tapVersion(i * 1501);
    expect(tapVersion(4 * 1501)).toBe(false);
  });
});

describe('帧率浮层组件', () => {
  const huds = (root: FakeNode) => findAll(root, n => n.getAttribute('data-perf') === 'on');

  it('连点五下浮层出现，按帧写出 fps、帧时间和堆；再连点五下消失，帧循环也停掉', () => {
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrame = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frames.set(++nextFrame, cb);
      return nextFrame;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    const step = (now: number) => {
      const [[id, cb]] = [...frames];
      frames.delete(id!);
      cb!(now);
    };
    const root = fakeRoot();
    try {
      act(() => render(h(PerfHud, null), root));
      expect(root.childNodes).toEqual([]);
      act(() => {
        for (let i = 0; i < 4; i++) tapVersion(i * 200);
      });
      expect(huds(root)).toEqual([]);
      expect(frames.size).toBe(0);
      act(() => {
        tapVersion(800);
      });
      const [hud] = huds(root);
      expect(hud).toBeDefined();
      expect(root.childNodes).toEqual([hud]);
      expect(hud!.getAttribute('class')).toBe('mz-perf');
      expect(hud!.textContent).toBe('');
      expect(frames.size).toBe(1);
      act(() => {
        for (let i = 1; i <= 24; i++) step(1000 + i * 20);
      });
      expect(hud!.textContent).toBe('');
      act(() => step(1000 + 25 * 20));
      expect(hud!.textContent).toBe('50 fps\n20.0 ms\nJS 堆不可用');
      expect(frames.size).toBe(1);
      act(() => {
        for (let i = 0; i < 5; i++) tapVersion(2000 + i * 200);
      });
      expect(huds(root)).toEqual([]);
      expect(root.childNodes).toEqual([]);
      expect(frames.size).toBe(0);
    } finally {
      act(() => render(null, root));
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });
});

describe('设置页的版本行', () => {
  function settings() {
    const store = new Store(freshState(), { now: () => T0, rng: mulberry32(7), save: async () => true });
    const root = fakeRoot();
    act(() => render(h(Services.Provider, { value: { store, haptics: { impact() {} }, forceFallback: false } }, h(SettingsScreen, { back: { name: 'open' } })), root));
    const [row] = findAll(root, n => n.getAttribute('role') === 'button');
    return { root, row: row! };
  }
  function key(row: FakeNode, k: string): number {
    let prevented = 0;
    fire(row, 'keydown', { key: k, preventDefault: () => prevented++ });
    return prevented;
  }

  it('能用 Tab 停上去；回车、空格各算点一下，空格不让页面滚动；别的键不算', () => {
    const { root, row } = settings();
    try {
      expect(row.textContent).toContain('版本');
      expect(row.getAttribute('tabIndex')).toBe('0');
      for (let i = 0; i < 3; i++) key(row, 'Enter');
      expect(key(row, 'a')).toBe(0);
      expect(key(row, 'Tab')).toBe(0);
      expect(perfEnabled()).toBe(false);
      key(row, 'Enter');
      expect(perfEnabled()).toBe(false);
      expect(key(row, ' ')).toBe(1);
      expect(perfEnabled()).toBe(true);
    } finally {
      act(() => render(null, root));
    }
  });

  it('点击照旧：连点五下打开', () => {
    const { root, row } = settings();
    try {
      for (let i = 0; i < 4; i++) fire(row, 'click');
      expect(perfEnabled()).toBe(false);
      fire(row, 'click');
      expect(perfEnabled()).toBe(true);
    } finally {
      act(() => render(null, root));
    }
  });
});
