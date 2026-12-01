import { describe, expect, it } from 'vitest';
import { VIBRATE_MS, webHaptics, type HapticKind } from '../src/native/haptics';
import { watchAppVisibility, type VisibilitySource } from '../src/native/lifecycle';
import { CUE_HAPTIC, cueFeedback } from '../src/ui/feedback';

describe('震动', () => {
  it('网页版用 navigator.vibrate，强度换成时长', () => {
    const calls: unknown[] = [];
    const h = webHaptics({ vibrate: (p: number) => (calls.push(p), true) });
    h.impact('light');
    h.impact('heavy');
    expect(calls).toEqual([VIBRATE_MS.light, VIBRATE_MS.heavy]);
    expect(VIBRATE_MS.light).toBeLessThan(VIBRATE_MS.medium);
    expect(VIBRATE_MS.medium).toBeLessThan(VIBRATE_MS.heavy);
  });

  it('不支持或抛错时什么都不做', () => {
    expect(() => webHaptics({}).impact('medium')).not.toThrow();
    expect(() => webHaptics(undefined).impact('medium')).not.toThrow();
    expect(() => webHaptics({ vibrate: () => { throw new Error('no gesture'); } }).impact('medium')).not.toThrow();
  });

  it('开盒触感：摇晃 medium、开锁 light、闪爆 heavy；设置关了就不震', () => {
    expect(CUE_HAPTIC).toEqual({ shake: 'medium', unlock: 'light', flash: 'heavy' });
    const got: HapticKind[] = [];
    const haptics = { impact: (k: HapticKind) => got.push(k) };
    const on = cueFeedback(haptics, true);
    on('shake');
    on('flash');
    cueFeedback(haptics, false)('flash');
    expect(got).toEqual(['medium', 'heavy']);
  });
});

describe('前后台', () => {
  function fakeDocument() {
    const listeners = new Set<() => void>();
    const doc = {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: (_: 'visibilitychange', l: () => void) => listeners.add(l),
      removeEventListener: (_: 'visibilitychange', l: () => void) => listeners.delete(l),
    };
    const set = (state: DocumentVisibilityState) => {
      doc.visibilityState = state;
      for (const l of [...listeners]) l();
    };
    return { doc: doc as VisibilitySource, set, count: () => listeners.size };
  }

  it('切到后台、回到前台各回调一次；状态没变不回调；取消订阅后不再回调', () => {
    const f = fakeDocument();
    const seen: boolean[] = [];
    const off = watchAppVisibility(v => seen.push(v), f.doc);
    f.set('hidden');
    f.set('hidden');
    f.set('visible');
    off();
    f.set('hidden');
    expect(seen).toEqual([false, true]);
    expect(f.count()).toBe(0);
  });
});
