import { describe, expect, it, vi } from 'vitest';
import { ImpactStyle } from '@capacitor/haptics';
import { VIBRATE_MS, nativeHaptics, webHaptics, type HapticKind } from '../src/native/haptics';
import { watchAppVisibility, watchNativeVisibility, type AppVisibility, type VisibilitySource } from '../src/native/lifecycle';
import { bootNative, type NativeShell } from '../src/native/shell';
import { preferencesKV } from '../src/native/storage';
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

  const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0));

  it('真机 pause / resume 各回调一次；取消订阅后插件晚到的事件也不回调', async () => {
    const listeners = new Map<'pause' | 'resume', () => void>();
    const removed: string[] = [];
    const app: AppVisibility = {
      async addListener(event, listener) {
        listeners.set(event, listener);
        // 卸载只记一笔，监听还留着：模拟卸载之后插件还送来一次事件
        return { remove: () => void removed.push(event) };
      },
    };
    const seen: boolean[] = [];
    const off = watchNativeVisibility(v => seen.push(v), app);
    await flush();
    listeners.get('pause')!();
    listeners.get('resume')!();
    off();
    listeners.get('pause')!();
    expect(removed.sort()).toEqual(['pause', 'resume']);
    expect(seen).toEqual([false, true]);
  });

  it('真机：监听还没注册完就取消订阅，拿到 handle 后马上卸掉，事件也不回调', async () => {
    const listeners = new Map<'pause' | 'resume', () => void>();
    const removed: string[] = [];
    const ready: (() => void)[] = [];
    const app: AppVisibility = {
      addListener(event, listener) {
        listeners.set(event, listener);
        return new Promise(resolve => ready.push(() => resolve({ remove: () => void removed.push(event) })));
      },
    };
    const seen: boolean[] = [];
    const off = watchNativeVisibility(v => seen.push(v), app);
    off();
    expect(removed).toEqual([]);
    for (const r of ready) r();
    await flush();
    expect(removed.sort()).toEqual(['pause', 'resume']);
    listeners.get('pause')!();
    listeners.get('resume')!();
    expect(seen).toEqual([]);
  });

  it('真机：注册监听失败只打控制台', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const err = new Error('没有 App 插件');
      const off = watchNativeVisibility(() => {}, { addListener: () => Promise.reject(err) });
      await flush();
      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy).toHaveBeenCalledWith('前后台监听注册失败', err);
      off();
    } finally {
      spy.mockRestore();
    }
  });
});

describe('原生存档', () => {
  it('Preferences 的值原样读写，不经过 localStorage', async () => {
    const data = new Map<string, string>();
    const kv = preferencesKV({
      async get({ key }) { return { value: data.get(key) ?? null }; },
      async set({ key, value }) { data.set(key, value); },
    });
    expect(await kv.get('mengzhua.save.main')).toBeNull();
    await kv.set('mengzhua.save.main', '{"version":2}');
    expect(await kv.get('mengzhua.save.main')).toBe('{"version":2}');
    expect(data.size).toBe(1);
  });
});

describe('原生震动', () => {
  it('light / medium / heavy 对应 ImpactStyle，插件抛错时不往外抛', async () => {
    const styles: ImpactStyle[] = [];
    const haptics = nativeHaptics(async style => { styles.push(style); });
    haptics.impact('light');
    haptics.impact('medium');
    haptics.impact('heavy');
    expect(styles).toEqual([ImpactStyle.Light, ImpactStyle.Medium, ImpactStyle.Heavy]);
    expect(() => nativeHaptics(async () => { throw new Error('no vibrator'); }).impact('medium')).not.toThrow();
    await Promise.resolve();
  });
});

describe('真机启动图', () => {
  function fakeShell(statusBarError?: Error) {
    const calls: string[] = [];
    const shell: NativeShell = {
      isNative: () => true,
      statusBar: {
        async setOverlaysWebView() {
          calls.push('overlay');
          if (statusBarError) throw statusBarError;
        },
        async setStyle() { calls.push('style'); },
      },
      splash: { async hide() { calls.push('hide'); } },
    };
    return { shell, calls };
  }

  it('启动失败时先写上失败页，再收启动图', async () => {
    const { shell, calls } = fakeShell();
    const err = new Error('存档读不出来');
    const failed: unknown[] = [];
    await bootNative(() => Promise.reject(err), e => { failed.push(e); calls.push('fail'); }, shell);
    expect(failed).toEqual([err]);
    expect(calls).toEqual(['fail', 'hide']);
  });

  it('start 同步抛错也先写上失败页，再收启动图', async () => {
    const { shell, calls } = fakeShell();
    const err = new Error('参数求值时抛错');
    const failed: unknown[] = [];
    await bootNative(() => { throw err; }, e => { failed.push(e); calls.push('fail'); }, shell);
    expect(failed).toEqual([err]);
    expect(calls).toEqual(['fail', 'hide']);
  });

  it('onFail 自己抛错时照样收启动图，错误交给调用方', async () => {
    const { shell, calls } = fakeShell();
    const boom = new Error('失败页也写不上');
    await expect(bootNative(() => Promise.reject(new Error('存档读不出来')), () => { calls.push('fail'); throw boom; }, shell)).rejects.toBe(boom);
    expect(calls).toEqual(['fail', 'hide']);
  });

  it('启动成功：先设系统栏再收启动图，不调 onFail', async () => {
    const { shell, calls } = fakeShell();
    await bootNative(async () => {}, () => calls.push('fail'), shell);
    expect(calls).toEqual(['overlay', 'style', 'hide']);
  });

  it('不是真机：启动失败照样调 onFail，成功失败都不碰插件', async () => {
    const { shell, calls } = fakeShell();
    const web = { ...shell, isNative: () => false };
    const err = new Error('存档读不出来');
    const failed: unknown[] = [];
    await bootNative(() => Promise.reject(err), e => failed.push(e), web);
    await bootNative(async () => {}, () => calls.push('fail'), web);
    expect(failed).toEqual([err]);
    expect(calls).toEqual([]);
  });

  it('状态栏设置抛错时照样收启动图，只打控制台', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const err = new Error('没有状态栏');
      const { shell, calls } = fakeShell(err);
      await bootNative(async () => {}, () => calls.push('fail'), shell);
      expect(calls).toEqual(['overlay', 'hide']);
      expect(spy).toHaveBeenCalledWith('系统栏设置失败', err);
    } finally {
      spy.mockRestore();
    }
  });
});
