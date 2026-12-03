import { describe, expect, it, vi } from 'vitest';
import type { FaceArt } from '../src/cards/render';
import { mulberry32 } from '../src/engine/rng';
import type { SaveState } from '../src/engine/state';
import type { HapticKind } from '../src/native/haptics';
import type { OpeningCue, OpeningEnd, OpeningParams, OpeningStage } from '../src/three/opening';
import { firstEmptySlot, resultCardRect, resultTitle, variantLine } from '../src/ui/model/result';
import { OpeningFlow, SETTLE_MS, type FlowDeps } from '../src/ui/screens/open/flow';
import { Store } from '../src/ui/store';
import { T0, card, freshState, withWall } from './helpers';

const ART = {} as FaceArt;

function fakeStage() {
  const played: OpeningParams[] = [];
  const paused: boolean[] = [];
  let finish: (end: OpeningEnd) => void = () => {};
  const skip = vi.fn();
  const stage = {
    mode: 'webgl',
    playOpening(params: OpeningParams) {
      played.push(params);
      return { done: new Promise<OpeningEnd>(r => (finish = r)), skip };
    },
    setPaused: (p: boolean) => paused.push(p),
    debugCardRect: () => ({ x: 100, y: 200, width: 180, height: 252 }),
  } as unknown as OpeningStage;
  return { stage, played, paused, skip, finish: (end: OpeningEnd = 'completed') => finish(end) };
}

function setup(o: { game?: SaveState; stage?: OpeningStage | null; skip?: boolean; faces?: FlowDeps['faces']; save?: () => Promise<boolean> } = {}) {
  const order: string[] = [];
  const store = new Store(o.game ?? freshState(), {
    now: () => T0,
    rng: mulberry32(3),
    save: async () => {
      order.push('save');
      return o.save ? o.save() : true;
    },
  });
  const timers: { fn: () => void; ms: number; cancelled: boolean }[] = [];
  const buzz: HapticKind[] = [];
  let onVisibility: (visible: boolean) => void = () => {};
  const watching = { count: 0 };
  const flow = new OpeningFlow({
    store,
    stage: () => (o.stage === undefined ? null : o.stage),
    faces: o.faces ?? (async () => ({ front: ART, back: ART })),
    haptics: { impact: k => buzz.push(k) },
    skipAnimation: () => o.skip ?? false,
    later: (fn, ms) => {
      const t = { fn, ms, cancelled: false };
      timers.push(t);
      return () => (t.cancelled = true);
    },
    onVisibility: cb => {
      onVisibility = cb;
      watching.count++;
      return () => void watching.count--;
    },
    onChange: () => order.push(flow.phase),
  });
  return { store, flow, order, timers, buzz, watching, visibility: (visible: boolean) => onVisibility(visible) };
}

const flush = () => new Promise(r => setTimeout(r, 0));

describe('开盒流程', () => {
  it('先存档再播动画：存档写完才 playOpening，播完进结果页，矩形取舞台卡片的位置', async () => {
    const s = fakeStage();
    const { store, flow, order, timers } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    expect(flow.phase).toBe('busy');
    expect(store.snapshot.immersive).toBe(true);
    await flush();
    expect(order).toEqual(['busy', 'save', 'playing']);
    expect(s.played).toHaveLength(1);
    expect(store.snapshot.game.cards).toHaveLength(1);
    const got = store.snapshot.game.cards[0]!;
    expect(s.played[0]!).toMatchObject({ tier: 'basic', resultTitle: resultTitle(got), cardFront: ART, cardBack: ART });
    expect(s.played[0]!.series.name).toBe('橘猫系列');
    s.finish();
    await opening;
    expect(flow.phase).toBe('result');
    expect(flow.result).toMatchObject({ card: got, isNew: true, veiled: false, tier: 'basic', seriesId: 'cat-orange', rect: { x: 100, y: 200 } });
    expect(timers.map(t => t.ms)).toEqual([SETTLE_MS]);
    expect(flow.settled).toBe(false);
    timers[0]!.fn();
    expect(s.paused).toEqual([true]);
    expect(flow.settled).toBe(true);
  });

  it('被打断（interrupted）也进结果页', async () => {
    const s = fakeStage();
    const { flow } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    await flush();
    s.finish('interrupted');
    await opening;
    expect(flow.phase).toBe('result');
    expect(flow.result!.veiled).toBe(false);
  });

  it('设置里跳过动画、没有舞台、卡面画不出来：不播动画，结果页自己翻面', async () => {
    const s = fakeStage();
    const skipped = setup({ stage: s.stage, skip: true });
    await skipped.flow.open('cat-orange', 'basic', true);
    expect(skipped.flow.result).toMatchObject({ veiled: true, rect: null });

    const noStage = setup({ stage: null });
    await noStage.flow.open('cat-orange', 'basic', true);
    expect(noStage.flow.result!.veiled).toBe(true);

    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = setup({ stage: s.stage, faces: () => Promise.reject(new Error('坏了')) });
    await broken.flow.open('cat-orange', 'basic', true);
    expect(broken.flow.result!.veiled).toBe(true);
    expect(err).toHaveBeenCalledOnce();
    err.mockRestore();

    expect(s.played).toHaveLength(0);
    expect(skipped.timers).toHaveLength(0);
  });

  it('开不了（币不够）：退出 immersive 回到待机，不播动画', async () => {
    const s = fakeStage();
    const { store, flow } = setup({ stage: s.stage, game: freshState({ coins: 50, tickets: { basic: 0, premium: 0, deluxe: 0 } }) });
    await flow.open('cat-orange', 'basic', false);
    expect(flow.phase).toBe('idle');
    expect(store.snapshot.immersive).toBe(false);
    expect(store.snapshot.toasts.map(t => t.text)).toEqual(['爪爪币不够']);
    expect(s.played).toHaveLength(0);
  });

  it('震动反馈：开着时舞台的三个时刻各震一次，关了不震', async () => {
    const on = fakeStage();
    const a = setup({ stage: on.stage, game: freshState({ coins: 100_000 }) });
    void a.flow.open('cat-orange', 'deluxe', false);
    await flush();
    for (const cue of ['shake', 'unlock', 'flash'] as OpeningCue[]) on.played[0]!.onCue!(cue);
    expect(a.buzz).toEqual(['medium', 'light', 'heavy']);

    const off = fakeStage();
    const b = setup({ stage: off.stage, game: freshState({ settings: { ...freshState().settings, haptics: false } }) });
    void b.flow.open('cat-orange', 'basic', true);
    await flush();
    off.played[0]!.onCue!('flash');
    expect(b.buzz).toEqual([]);
  });

  it('播放中点屏幕跳到翻面；只在待机时能开下一盒', async () => {
    const s = fakeStage();
    const { flow, store } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    await flush();
    await flow.open('cat-orange', 'basic', true);
    expect(s.played).toHaveLength(1);
    flow.skip();
    expect(s.skip).toHaveBeenCalledOnce();
    s.finish();
    await opening;
    expect(store.snapshot.game.cards).toHaveLength(1);
  });

  it('关掉结果页：回到待机、退出 immersive；还没暂停的计时器取消', async () => {
    const s = fakeStage();
    const { flow, store, timers } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    await flush();
    s.finish();
    await opening;
    flow.close();
    expect(flow.phase).toBe('idle');
    expect(flow.result).toBeNull();
    expect(store.snapshot.immersive).toBe(false);
    expect(timers[0]!.cancelled).toBe(true);
  });

  it('定格计时只在看得见时走：切后台取消，回前台重新计满 1.2 秒', async () => {
    const s = fakeStage();
    const { flow, timers, visibility } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    await flush();
    s.finish();
    await opening;
    expect(flow.settled).toBe(false);
    visibility(false);
    expect(timers[0]!.cancelled).toBe(true);
    expect(flow.settled).toBe(false);
    visibility(true);
    expect(timers).toHaveLength(2);
    expect(timers[1]!.ms).toBe(SETTLE_MS);
    expect(timers[1]!.cancelled).toBe(false);
    timers[1]!.fn();
    expect(s.paused).toEqual([true]);
    expect(flow.settled).toBe(true);
    // 定格完成后再后台 / 回前台，不排新计时
    visibility(false);
    visibility(true);
    expect(timers).toHaveLength(2);
  });

  it('后台里关掉结果页：回前台不再排定格计时', async () => {
    const s = fakeStage();
    const { flow, store, timers, visibility } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    await flush();
    s.finish();
    await opening;
    visibility(false);
    flow.close();
    expect(flow.phase).toBe('idle');
    expect(store.snapshot.immersive).toBe(false);
    expect(timers[0]!.cancelled).toBe(true);
    visibility(true);
    expect(timers).toHaveLength(1);
  });

  it('dispose：退订前后台事件，取消还没触发的定格', async () => {
    const s = fakeStage();
    const { flow, timers, watching } = setup({ stage: s.stage });
    expect(watching.count).toBe(1);
    const opening = flow.open('cat-orange', 'basic', true);
    await flush();
    s.finish();
    await opening;
    flow.dispose();
    expect(watching.count).toBe(0);
    expect(timers[0]!.cancelled).toBe(true);
  });

  it('集齐的庆祝在 dispatch 里排队；结果页期间 immersive 为真（庆祝弹窗等结果页关掉再弹）', async () => {
    const owned = ['02', '03', '04', '05', '06', '07', '08', 'sp'].map(k => card(`cat-orange-${k}`));
    const { flow, store } = setup({ game: freshState({ cards: owned, coins: 100_000 }), skip: true });
    for (let i = 0; i < 60 && store.snapshot.celebrations.length === 0; i++) {
      flow.close();
      await flow.open('cat-orange', 'basic', false);
    }
    expect(store.snapshot.celebrations.map(c => c.kind)).toEqual(['daily']);
    expect(flow.phase).toBe('result');
    expect(store.snapshot.immersive).toBe(true);
    flow.close();
    expect(store.snapshot.immersive).toBe(false);
  });
});

describe('结果页的小工具', () => {
  it('结果标题、版本行', () => {
    expect(resultTitle({ styleId: 'cat-orange-03' })).toBe('★★ 稀有款  粉肉垫击掌');
    expect(resultTitle({ styleId: 'nope' })).toBe('');
    expect(variantLine({ variant: 'daily' })).toBe('日常版');
    expect(variantLine({ variant: 'shine_gold', serial: 23 })).toBe('闪耀版 · 金色限量 23/50');
  });

  it('大卡盖在舞台卡片上（以中心放大 1.06）；没有矩形时放在舞台中间偏上', () => {
    const r = resultCardRect({ x: 100, y: 200, width: 100, height: 140 }, { width: 390, height: 844 });
    expect(r.width).toBeCloseTo(106);
    expect(r.x + r.width / 2).toBeCloseTo(150);
    expect(r.y + r.height / 2).toBeCloseTo(270);
    const c = resultCardRect(null, { width: 390, height: 844 });
    expect(c.width).toBeCloseTo(218.4);
    expect(c.height).toBeCloseTo(305.76);
    expect(c.x + c.width / 2).toBeCloseTo(195);
    expect(c.y + c.height / 2).toBeCloseTo(371.36);
    expect(resultCardRect(null, { width: 800, height: 600 }).width).toBe(240);
  });

  it('展示墙第一个空的已解锁格子', () => {
    const game = withWall(freshState(), [card('cat-orange-01'), card('cat-orange-02')]);
    expect(firstEmptySlot(game)).toBe(2);
    expect(firstEmptySlot({ ...game, wall: { ...game.wall, unlocked: 2 } })).toBeNull();
    const gap = structuredClone(game);
    gap.wall.slots[0] = null;
    expect(firstEmptySlot(gap)).toBe(0);
  });
});
