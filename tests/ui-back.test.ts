import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/engine/rng';
import { EXIT_WINDOW_MS } from '../src/native/back';
import { installBackButton } from '../src/ui/back';
import { bootNotices } from '../src/ui/model/notices';
import { Store, type Route } from '../src/ui/store';
import { T0, freshState } from './helpers';

/** 真的 store 接上返回键：press 就是按一下，exits 是退出了几次 */
function wired(route?: Route) {
  const store = new Store(freshState(), { now: () => T0, rng: mulberry32(7), save: async () => true });
  if (route) store.go(route);
  let clock = 0;
  let handler: (() => void) | null = null;
  let watched = 0;
  let unwatched = 0;
  let exits = 0;
  const dispose = installBackButton(store, () => clock, {
    watch: onBack => {
      watched++;
      handler = onBack;
      return () => unwatched++;
    },
    exit: () => exits++,
  });
  return {
    store,
    dispose,
    press: () => handler!(),
    advance: (ms: number) => (clock += ms),
    exits: () => exits,
    watched: () => watched,
    unwatched: () => unwatched,
  };
}

/** 记下一个 promise 有没有结果、结果是什么 */
function track<T>(p: Promise<T>): { settled: boolean; value?: T } {
  const state: { settled: boolean; value?: T } = { settled: false };
  void p.then(value => Object.assign(state, { settled: true, value }));
  return state;
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('返回键接上真的 store', () => {
  it('安装时只注册一次监听', () => {
    const b = wired();
    expect(b.watched()).toBe(1);
    expect(b.unwatched()).toBe(0);
  });

  it('关掉对话框：确认框当取消（false）；只有「知道了」的启动说明得到 ok；页面、提示条都不动', async () => {
    const b = wired();
    const confirmed = b.store.confirm('分解重复卡', '分解 2 张重复卡？');
    b.press();
    await expect(confirmed).resolves.toBe(false);
    expect(b.store.snapshot.dialogs).toEqual([]);
    const [notice] = bootNotices({ source: 'backup', corrupted: true, mainProblem: 'invalid' }, []);
    expect(notice!.actions).toEqual([{ label: '知道了', value: 'ok', primary: true }]);
    const answered = b.store.ask(notice!);
    b.press();
    await expect(answered).resolves.toBe('ok');
    expect(b.store.snapshot.dialogs).toEqual([]);
    expect(b.store.snapshot.route).toEqual({ name: 'open' });
    expect(b.store.snapshot.toasts).toEqual([]);
    expect(b.exits()).toBe(0);
  });

  it('两个对话框排队：只答复正在显示的那个（DialogHost 显示 dialogs[0]），另一个接着显示、还在等', async () => {
    const b = wired();
    const notices = bootNotices({ source: 'new', corrupted: true, mainProblem: 'invalid' }, ['@property']);
    expect(notices.map(n => n.title)).toEqual(['存档无法读取', '请更新 Android System WebView']);
    const shown = track(b.store.confirm('分解重复卡', '分解 2 张重复卡？'));
    const queued = track(b.store.ask(notices[1]!));
    b.press();
    await flush();
    expect(shown).toEqual({ settled: true, value: false });
    expect(queued).toEqual({ settled: false });
    expect(b.store.snapshot.dialogs.map(d => d.title)).toEqual(['请更新 Android System WebView']);
    b.press();
    await flush();
    expect(queued).toEqual({ settled: true, value: 'ok' });
    expect(b.store.snapshot.dialogs).toEqual([]);
    expect(b.store.snapshot.toasts).toEqual([]);
  });

  it('关掉庆祝：先关正在显示的那个（CelebrationHost 显示 celebrations[0]），一次一个', () => {
    const b = wired({ name: 'home' });
    b.store.celebrate({ kind: 'daily', seriesId: 'cat-orange', coins: 500 });
    b.store.celebrate({ kind: 'level', seriesId: 'cat-orange', level: 2, coins: 100 });
    const [, next] = b.store.snapshot.celebrations;
    b.press();
    expect(b.store.snapshot.celebrations).toEqual([next]);
    b.press();
    expect(b.store.snapshot.celebrations).toEqual([]);
    expect(b.store.snapshot.route).toEqual({ name: 'home' });
    expect(b.store.snapshot.toasts).toEqual([]);
    expect(b.exits()).toBe(0);
  });

  it('对话框先于庆祝，庆祝先于回上一页', async () => {
    const b = wired({ name: 'settings', back: { name: 'home' } });
    b.store.celebrate({ kind: 'daily', seriesId: 'cat-orange', coins: 500 });
    const confirmed = track(b.store.confirm('分解重复卡', '分解 2 张重复卡？'));
    b.press();
    await flush();
    expect(confirmed).toEqual({ settled: true, value: false });
    expect(b.store.snapshot.celebrations).toHaveLength(1);
    expect(b.store.snapshot.route.name).toBe('settings');
    b.press();
    expect(b.store.snapshot.celebrations).toEqual([]);
    expect(b.store.snapshot.route.name).toBe('settings');
    b.press();
    expect(b.store.snapshot.route).toEqual({ name: 'home' });
    expect(b.store.snapshot.toasts).toEqual([]);
  });

  it('沉浸时退出沉浸，页面不变、不提示', () => {
    const b = wired();
    b.store.setImmersive(true);
    b.press();
    expect(b.store.snapshot.immersive).toBe(false);
    expect(b.store.snapshot.route).toEqual({ name: 'open' });
    expect(b.store.snapshot.toasts).toEqual([]);
    expect(b.exits()).toBe(0);
  });

  it('设置回到进来的那一页（原样的路由对象），款式再回到它的入口', () => {
    const from: Route = { name: 'style', styleId: 'cat-orange-01', back: 'dex' };
    const b = wired({ name: 'settings', back: from });
    b.press();
    expect(b.store.snapshot.route).toBe(from);
    b.press();
    expect(b.store.snapshot.route).toEqual({ name: 'dex' });
    expect(b.store.snapshot.toasts).toEqual([]);
    expect(b.exits()).toBe(0);
  });

  it.each(['wall', 'dex'] as const)('款式从 %s 进来，返回就回到那里', back => {
    const b = wired({ name: 'style', styleId: 'cat-orange-01', back });
    b.press();
    expect(b.store.snapshot.route).toEqual({ name: back });
    expect(b.store.snapshot.toasts).toEqual([]);
  });

  it.each<Route>([
    { name: 'shop', tab: 'snack', seriesId: 'cat-orange', focus: null },
    { name: 'dress', seriesId: 'cat-orange' },
    { name: 'adopt', seriesId: 'cat-orange' },
  ])('$name 回到家', route => {
    const b = wired(route);
    b.press();
    expect(b.store.snapshot.route).toEqual({ name: 'home' });
    expect(b.store.snapshot.toasts).toEqual([]);
    expect(b.exits()).toBe(0);
  });

  it.each(['open', 'dex', 'wall', 'home', 'tasks'] as const)('主入口 %s：第一下只提示，两秒内第二下退出一次；隔满两秒重新提示', name => {
    const b = wired({ name });
    b.press();
    expect(b.store.snapshot.toasts.map(t => [t.text, t.tone])).toEqual([['再按一次退出', 'info']]);
    expect(b.exits()).toBe(0);
    b.advance(EXIT_WINDOW_MS - 1);
    b.press();
    expect(b.exits()).toBe(1);
    expect(b.store.snapshot.toasts).toHaveLength(1);
    expect(b.store.snapshot.route).toEqual({ name });

    const late = wired({ name });
    late.press();
    late.advance(EXIT_WINDOW_MS);
    late.press();
    expect(late.exits()).toBe(0);
    expect(late.store.snapshot.toasts.map(t => t.text)).toEqual(['再按一次退出', '再按一次退出']);
  });

  it('卸掉之后：监听退订一次；拿着旧回调再按也什么都不做', async () => {
    const b = wired({ name: 'settings', back: { name: 'home' } });
    b.store.setImmersive(true);
    const confirmed = track(b.store.confirm('分解重复卡', '分解 2 张重复卡？'));
    b.dispose();
    expect(b.unwatched()).toBe(1);
    b.press();
    await flush();
    expect(confirmed).toEqual({ settled: false });
    expect(b.store.snapshot.dialogs).toHaveLength(1);
    expect(b.store.snapshot.immersive).toBe(true);
    expect(b.store.snapshot.route).toEqual({ name: 'settings', back: { name: 'home' } });
    expect(b.store.snapshot.toasts).toEqual([]);
    expect(b.exits()).toBe(0);
  });
});
