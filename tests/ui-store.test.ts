import { describe, expect, it } from 'vitest';
import { breakdownValue } from '../src/engine/collection';
import { getSeries } from '../src/content';
import { mulberry32 } from '../src/engine/rng';
import type { SaveState } from '../src/engine/state';
import { SaveQueue } from '../src/ui/saveQueue';
import { Store, feedbackFor } from '../src/ui/store';
import { T0, card, freshState, seq } from './helpers';

/** 存档写入可以手动放行的假 save */
function deferredSave() {
  const saved: SaveState[] = [];
  const pending: ((ok: boolean) => void)[] = [];
  return {
    saved,
    save: (s: SaveState) => {
      saved.push(s);
      return new Promise<boolean>(resolve => pending.push(resolve));
    },
    finish: async (ok = true) => {
      pending.shift()!(ok);
      for (let i = 0; i < 5; i++) await Promise.resolve();
    },
  };
}

function store(game = freshState(), save: (s: SaveState) => Promise<boolean> = async () => true) {
  return new Store(game, { now: () => T0, rng: mulberry32(7), save });
}

describe('界面状态：派发动作', () => {
  it('先写存档，写完才刷新界面', async () => {
    const d = deferredSave();
    const s = store(freshState(), d.save);
    let notified = 0;
    s.subscribe(() => notified++);
    const result = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    await Promise.resolve();
    expect(d.saved).toHaveLength(1);
    expect(d.saved[0]!.tickets.basic).toBe(2);
    expect(s.snapshot.game.tickets.basic).toBe(3);
    expect(notified).toBe(0);
    await d.finish();
    const r = await result;
    expect(r.ok && r.saved).toBe(true);
    expect(s.snapshot.game.tickets.basic).toBe(2);
    expect(s.snapshot.game.cards).toHaveLength(1);
    expect(notified).toBeGreaterThan(0);
  });

  it('写失败：新状态照样留在内存里，提示「保存失败」', async () => {
    const s = store(freshState(), async () => false);
    const r = await s.dispatch({ type: 'checkin' });
    expect(r.ok && r.saved).toBe(false);
    expect(s.snapshot.game.coins).toBe(700);
    expect(s.snapshot.toasts.map(t => [t.text, t.tone])).toEqual([['保存失败', 'error'], ['签到 +100 爪爪币', 'info']]);
  });

  it('游戏规则不允许：不写存档、状态不变，提示原因', async () => {
    const saves: SaveState[] = [];
    const s = store(freshState(), async st => (saves.push(st), true));
    const r = await s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'deluxe', useTicket: false });
    expect(r).toEqual({ ok: false, error: 'insufficient_coins' });
    expect(saves).toEqual([]);
    expect(s.snapshot.game.coins).toBe(600);
    expect(s.snapshot.toasts.map(t => t.text)).toEqual(['爪爪币不够']);
  });

  it('连点两次：后一次已经算完时，先写完的那次发布最新状态，不闪旧快照', async () => {
    const d = deferredSave();
    const s = store(freshState(), d.save);
    const seen: number[] = [];
    s.subscribe(() => seen.push(s.snapshot.game.tickets.basic));
    const a = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    const b = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    await Promise.resolve();
    expect(d.saved.map(x => x.tickets.basic)).toEqual([2, 1]);
    await d.finish();
    await d.finish();
    await Promise.all([a, b]);
    expect(seen).toEqual([1]);
    expect(s.snapshot.game.tickets.basic).toBe(1);
    expect(s.snapshot.game.cards.map(c => c.id)).toEqual(['c1', 'c2']);
  });

  it('后一次先写完时，前一次写完不会把界面退回旧状态', async () => {
    const resolvers: ((ok: boolean) => void)[] = [];
    const s = store(freshState(), () => new Promise<boolean>(resolve => resolvers.push(resolve)));
    const a = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    const b = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    resolvers[1]!(true);
    await b;
    expect(s.snapshot.game.tickets.basic).toBe(1);
    resolvers[0]!(true);
    await a;
    expect(s.snapshot.game.tickets.basic).toBe(1);
  });

  it('一次分解几张只写一次存档；其中一张是最后一张时整批不做', async () => {
    const copies = [card('cat-orange-01'), card('cat-orange-01'), card('cat-orange-01')];
    const saves: SaveState[] = [];
    const s = store(freshState({ cards: copies }), async st => (saves.push(st), true));
    const r = await s.dispatch({ type: 'breakDown', cardIds: [copies[0]!.id, copies[1]!.id] });
    expect(r.ok && r.events.length).toBe(2);
    expect(saves).toHaveLength(1);
    expect(s.snapshot.game.cards.map(c => c.id)).toEqual([copies[2]!.id]);
    expect(s.snapshot.game.coins).toBe(600 + 2 * breakdownValue(copies[0]!));
    expect(s.snapshot.game.daily.brokeDown).toBe(2);

    const two = [card('cat-orange-02'), card('cat-orange-02')];
    const t = store(freshState({ cards: two }));
    expect(await t.dispatch({ type: 'breakDown', cardIds: two.map(c => c.id) })).toEqual({ ok: false, error: 'last_copy' });
    expect(t.snapshot.game.cards).toHaveLength(2);
    expect(t.snapshot.toasts.map(x => x.text)).toEqual(['最后一张不能分解']);
  });

  it('几次动作合并成一次失败的写入：只弹一条「保存失败」；关掉之后再失败会再弹', async () => {
    const d = deferredSave();
    const s = store(freshState(), d.save);
    const open = () => s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    const failedToasts = () => s.snapshot.toasts.filter(t => t.text === '保存失败');
    const a = open();
    const b = open();
    await d.finish(false);
    await d.finish(false);
    await Promise.all([a, b]);
    expect(failedToasts()).toHaveLength(1);
    expect(failedToasts()[0]!.tone).toBe('error');

    s.dismissToast(failedToasts()[0]!.id);
    expect(failedToasts()).toHaveLength(0);
    const c = open();
    await d.finish(false);
    await c;
    expect(failedToasts()).toHaveLength(1);
  });

  it('提示条最多留 3 条：第 4 条来了，最老的一条就彻底丢掉，关掉别的也不会再冒出来', () => {
    const s = store();
    for (const text of ['一', '二', '三', '四']) s.toast(text);
    expect(s.snapshot.toasts.map(t => t.text)).toEqual(['二', '三', '四']);
    s.dismissToast(s.snapshot.toasts[2]!.id);
    expect(s.snapshot.toasts.map(t => t.text)).toEqual(['二', '三']);
  });

  it('被挤掉的「保存失败」不再挡着新的：后面再失败会再弹', async () => {
    const s = store(freshState(), async () => false);
    expect(await s.persist()).toBe(false);
    expect(s.snapshot.toasts.map(t => t.text)).toEqual(['保存失败']);
    for (const text of ['一', '二', '三']) s.toast(text);
    expect(s.snapshot.toasts.map(t => t.text)).toEqual(['一', '二', '三']);
    expect(await s.persist()).toBe(false);
    expect(s.snapshot.toasts.map(t => t.text)).toEqual(['二', '三', '保存失败']);
  });

  it('persist 写失败时也不重复弹「保存失败」', async () => {
    const s = store(freshState(), async () => false);
    await s.dispatch({ type: 'updateSettings', patch: { haptics: false } });
    expect(await s.persist()).toBe(false);
    expect(s.snapshot.toasts.filter(t => t.text === '保存失败')).toHaveLength(1);
  });

  it('接真的 SaveQueue：三次连点，中间的合并；每次都拿到覆盖它的那次写入的结果；界面停在最新状态', async () => {
    const written: number[] = [];
    const gates: ((ok: boolean) => void)[] = [];
    const queue = new SaveQueue(
      st =>
        new Promise<void>((resolve, reject) => {
          written.push(st.tickets.basic);
          gates.push(ok => (ok ? resolve() : reject(new Error('disk full'))));
        }),
    );
    const s = store(freshState(), st => queue.save(st));
    const flush = async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    };
    const open = () => s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    const a = open();
    const b = open();
    const c = open();
    await flush();
    expect(written).toEqual([2]); // 第一次立刻写，后两次排队
    gates[0]!(true);
    await flush();
    expect(written).toEqual([2, 0]); // 第二次写的是最新那份，中间那份被跳过
    expect(s.snapshot.game.tickets.basic).toBe(0); // 第三次已经算完，不要把界面停在第一次的旧结果
    gates[1]!(false);
    const [ra, rb, rc] = await Promise.all([a, b, c]);
    await queue.idle();
    expect([ra, rb, rc].map(r => r.ok && r.saved)).toEqual([true, false, false]);
    expect(written).toEqual([2, 0]);
    expect(s.snapshot.game.tickets.basic).toBe(0);
    expect(s.snapshot.game.cards).toHaveLength(3);
    expect(s.snapshot.toasts.filter(t => t.text === '保存失败')).toHaveLength(1);
  });

  it('persist 不经过动作写一次当前存档；写失败提示', async () => {
    const saves: SaveState[] = [];
    const game = freshState();
    const ok = store(game, async st => (saves.push(st), true));
    expect(await ok.persist()).toBe(true);
    expect(saves).toEqual([game]);
    const bad = store(game, async () => false);
    expect(await bad.persist()).toBe(false);
    expect(bad.snapshot.toasts.map(t => t.text)).toEqual(['保存失败']);
  });

  it('设置不依赖时间，也走存档', async () => {
    const saves: SaveState[] = [];
    const s = store(freshState(), async st => (saves.push(st), true));
    await s.dispatch({ type: 'updateSettings', patch: { haptics: false } });
    expect(s.snapshot.game.settings).toEqual({ haptics: false, skipAnimation: false });
    expect(saves).toHaveLength(1);
  });
});

describe('界面状态：事件反馈', () => {
  it('得币、得券弹提示；集齐弹庆祝；抽到卡不在这里处理', () => {
    const c = card('cat-orange-01');
    expect(feedbackFor([
      { type: 'cardObtained', card: c, isNew: true, pityTriggered: false },
      { type: 'coinsGained', amount: 37, source: 'collect' },
      { type: 'coinsGained', amount: 20, source: 'breakdown' },
      { type: 'coinsGained', amount: 100, source: 'task' },
      { type: 'ticketGained', tier: 'premium', source: 'checkin' },
      { type: 'setCompleted', seriesId: 'cat-orange', kind: 'daily', coins: 500 },
    ])).toEqual({
      toasts: ['收取 +37 爪爪币', '分解获得 +20 爪爪币', '领取 +100 爪爪币', '获得精品盒免费券 ×1'],
      celebrations: [{ kind: 'daily', seriesId: 'cat-orange', coins: 500 }],
    });
  });

  it('签到第 7 天得精品盒券，弹提示；关掉提示后提示列表清空', async () => {
    const s = store(freshState({ checkin: { lastDate: null, dayIndex: 6 } }));
    await s.dispatch({ type: 'checkin' });
    expect(s.snapshot.game.tickets.premium).toBe(1);
    expect(s.snapshot.toasts.map(t => t.text)).toEqual(['获得精品盒免费券 ×1']);
    s.dismissToast(s.snapshot.toasts[0]!.id);
    expect(s.snapshot.toasts).toEqual([]);
  });

  it('集齐弹庆祝：连着集齐两个系列，庆祝按顺序排队、id 不同；关掉哪个就只少哪个', async () => {
    // 两个系列各缺最后一款日常版（07）；稀有度 n → 普通款第 5 个（07）→ 日常版，和 actions.test.ts 的开盒用例同一组随机数
    const missing = (seriesId: string) => `${seriesId}-07`;
    const owned = ['cat-orange', 'cat-ragdoll'].flatMap(id => getSeries(id)!.styles.filter(x => x.id !== missing(id)).map(x => card(x.id)));
    const game = freshState({ cards: owned, coins: 1000 });
    const s = new Store(game, { now: () => T0, rng: seq(0, 0.9, 0, 0, 0.9, 0), save: async () => true });
    expect(s.snapshot.celebrations).toEqual([]);

    await s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: false });
    expect(s.snapshot.celebrations).toMatchObject([{ kind: 'daily', seriesId: 'cat-orange', coins: 500 }]);
    await s.dispatch({ type: 'openBox', seriesId: 'cat-ragdoll', tier: 'basic', useTicket: false });
    const [first, second] = s.snapshot.celebrations;
    expect(s.snapshot.celebrations).toHaveLength(2);
    expect([first!.seriesId, second!.seriesId]).toEqual(['cat-orange', 'cat-ragdoll']);
    expect(typeof first!.id).toBe('number');
    expect(typeof second!.id).toBe('number');
    expect(first!.id).not.toBe(second!.id);

    s.dismissCelebration(first!.id);
    expect(s.snapshot.celebrations).toEqual([second]);
    s.dismissCelebration(second!.id);
    expect(s.snapshot.celebrations).toEqual([]);
  });
});

describe('界面状态：导航、对话框', () => {
  it('切页、选系列、沉浸模式；没变化时不通知', () => {
    const s = store();
    let n = 0;
    const off = s.subscribe(() => n++);
    expect(s.snapshot.route).toEqual({ name: 'open' });
    s.go({ name: 'style', styleId: 'cat-orange-01', back: 'dex' });
    s.selectSeries('cat-ragdoll');
    s.selectSeries('cat-ragdoll');
    s.setImmersive(true);
    s.setImmersive(true);
    expect(n).toBe(3);
    expect(s.snapshot).toMatchObject({ route: { name: 'style', styleId: 'cat-orange-01', back: 'dex' }, seriesId: 'cat-ragdoll', immersive: true });
    off();
    s.go({ name: 'wall' });
    expect(n).toBe(3);
  });

  it('对话框排队；点哪个按钮就返回哪个值', async () => {
    const s = store();
    const a = s.confirm('分解重复', '分解 2 张，得 40 爪爪币', '分解');
    const b = s.ask({ title: '存档无法读取', body: '已经新开一局。', actions: [{ label: '知道了', value: 'ok' }] });
    expect(s.snapshot.dialogs.map(d => d.title)).toEqual(['分解重复', '存档无法读取']);
    expect(s.snapshot.dialogs[0]!.actions.map(x => x.label)).toEqual(['取消', '分解']);
    s.answer(s.snapshot.dialogs[0]!.id, 'cancel');
    expect(await a).toBe(false);
    s.answer(s.snapshot.dialogs[0]!.id, 'ok');
    expect(await b).toBe('ok');
    expect(s.snapshot.dialogs).toEqual([]);
  });
});
