import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import {
  breakDown, checkin, claimDailyAllBonus, claimDailyTask, collectWall, openBox, placeOnWall, removeFromWall,
  settleWall, unlockWallSlot, updateSettings, type ActionResult, type GameEvent,
} from '../src/engine/actions';
import { mulberry32 } from '../src/engine/rng';
import type { SaveState } from '../src/engine/state';
import { T0, card, constRng, days, freshState, hours, seq, withWall } from './helpers';

function ok(r: ActionResult): { state: SaveState; events: GameEvent[] } {
  if (!r.ok) throw new Error(`期望成功，实际失败：${r.error}`);
  return r;
}
const ctx = (now = T0, rng = mulberry32(9)) => ({ now, rng });
const orange = getSeries('cat-orange')!;

describe('开盒', () => {
  it('扣币、发卡、计数，不修改输入', () => {
    const s0 = freshState();
    const before = structuredClone(s0);
    const { state, events } = ok(openBox(s0, { seriesId: 'cat-orange', tier: 'premium', useTicket: false }, ctx()));
    expect(s0).toEqual(before);
    expect(state.coins).toBe(300);
    expect(state.cards).toHaveLength(1);
    expect(state.cards[0]!.id).toBe('c1');
    expect(state.nextCardId).toBe(2);
    expect(state.daily.opened).toBe(1);
    expect(events[0]).toMatchObject({ type: 'cardObtained', isNew: true, pityTriggered: false });
    expect(['shine_silver', 'shine_gold']).toContain(state.cards[0]!.variant);
  });

  it('用免费券不扣币；没券或币不够报错', () => {
    const { state } = ok(openBox(freshState(), { seriesId: 'cat-orange', tier: 'basic', useTicket: true }, ctx()));
    expect(state.coins).toBe(600);
    expect(state.tickets.basic).toBe(2);
    expect(openBox(freshState(), { seriesId: 'cat-orange', tier: 'deluxe', useTicket: true }, ctx())).toEqual({ ok: false, error: 'no_ticket' });
    expect(openBox(freshState(), { seriesId: 'cat-orange', tier: 'deluxe', useTicket: false }, ctx())).toEqual({ ok: false, error: 'insufficient_coins' });
    expect(openBox(freshState(), { seriesId: 'cat-nope', tier: 'basic', useTicket: false }, ctx())).toEqual({ ok: false, error: 'unknown_series' });
  });

  it('同款同版本第二张不是 NEW', () => {
    const p = { seriesId: 'cat-orange', tier: 'basic' as const, useTicket: false };
    const a = ok(openBox(freshState(), p, ctx(T0, constRng(0.1))));
    const b = ok(openBox(a.state, p, ctx(T0, constRng(0.1))));
    expect(a.events[0]).toMatchObject({ isNew: true });
    expect(b.events[0]).toMatchObject({ isNew: false });
    expect(b.state.cards.map(c => c.id)).toEqual(['c1', 'c2']);
  });

  it('连续 39 盒没出隐藏款，第 40 盒必出，之后计数归零', () => {
    let s = freshState({ coins: 100_000 });
    const p = { seriesId: 'cat-orange', tier: 'basic' as const, useTicket: false };
    for (let i = 0; i < 39; i++) s = ok(openBox(s, p, ctx(T0, constRng(0.1)))).state;
    expect(s.pity['cat-orange']).toBe(39);
    expect(s.cards.every(c => c.styleId === 'cat-orange-01')).toBe(true);
    const last = ok(openBox(s, p, ctx(T0, constRng(0.1))));
    expect(last.events[0]).toMatchObject({ type: 'cardObtained', pityTriggered: true });
    expect(last.state.cards.at(-1)!.styleId).toBe('cat-orange-sp');
    expect(last.state.pity['cat-orange']).toBe(0);
  });

  it('开出最后一款日常版时发集齐奖励事件', () => {
    const missing = 'cat-orange-07';
    const s = freshState({ cards: orange.styles.filter(x => x.id !== missing).map(x => card(x.id)) });
    // 稀有度 n → 普通款第 5 个（07）→ 日常版
    const { state, events } = ok(openBox(s, { seriesId: 'cat-orange', tier: 'basic', useTicket: false }, ctx(T0, seq(0, 0.9, 0))));
    expect(state.cards.at(-1)!.styleId).toBe(missing);
    expect(events).toContainEqual({ type: 'setCompleted', seriesId: 'cat-orange', kind: 'daily', coins: 500 });
    expect(state.coins).toBe(600 - 100 + 500);
    expect(state.cosmetics.cardBacks).toEqual(['cat-orange']);
  });

  it('开出最后一个版本格时发全版本奖励', () => {
    const cards = orange.styles.flatMap(x => [card(x.id), card(x.id, 'shine_silver'), ...(x.rarity === 'sp' ? [] : [card(x.id, 'tr_base')])]);
    const s = freshState({ cards, coins: 800, rewards: { dailySet: ['cat-orange'], fullSet: [] } });
    // 稀有度 sp → 唯一的隐藏款 → 烫金厚卡
    const { events } = ok(openBox(s, { seriesId: 'cat-orange', tier: 'deluxe', useTicket: false }, ctx(T0, seq(0.99, 0.5, 0))));
    expect(events).toContainEqual({ type: 'setCompleted', seriesId: 'cat-orange', kind: 'full', coins: 5000 });
  });
});

describe('展示墙动作', () => {
  it('放卡前先按旧产量结算，再换卡', () => {
    const a = card('cat-orange-01'), b = card('cat-orange-03');
    const s = withWall(freshState(), [a]);
    s.cards.push(b);
    const { state } = ok(placeOnWall(s, { slot: 0, cardId: b.id }, ctx(T0 + hours(2))));
    expect(state.wall.bank).toBeCloseTo(20);
    expect(state.wall.slots[0]).toBe(b.id);
    expect(state.wall.lastTick).toBe(T0 + hours(2));
  });

  it('放卡报错：锁定格、不存在的卡、已在墙上', () => {
    const a = card('cat-orange-01');
    const s = withWall(freshState(), [a]);
    expect(placeOnWall(s, { slot: 6, cardId: a.id }, ctx())).toEqual({ ok: false, error: 'slot_locked' });
    expect(placeOnWall(s, { slot: 1, cardId: 'nope' }, ctx())).toEqual({ ok: false, error: 'card_not_found' });
    expect(placeOnWall(s, { slot: 1, cardId: a.id }, ctx())).toEqual({ ok: false, error: 'card_on_wall' });
  });

  it('取下卡', () => {
    const s = withWall(freshState(), [card('cat-orange-01')]);
    expect(ok(removeFromWall(s, { slot: 0 }, ctx(T0 + hours(1)))).state.wall.slots[0]).toBeNull();
    expect(removeFromWall(s, { slot: 7 }, ctx())).toEqual({ ok: false, error: 'slot_locked' });
  });

  it('解锁第 7 格花 2000，币不够报错，满 12 格报错', () => {
    expect(unlockWallSlot(freshState(), ctx())).toEqual({ ok: false, error: 'insufficient_coins' });
    const { state } = ok(unlockWallSlot(freshState({ coins: 2500 }), ctx()));
    expect(state.wall.unlocked).toBe(7);
    expect(state.coins).toBe(500);
    const full = freshState({ coins: 1e9 });
    full.wall.unlocked = 12;
    expect(unlockWallSlot(full, ctx())).toEqual({ ok: false, error: 'max_slots' });
  });

  it('收取整数部分，计入每日任务；不足 1 时不计', () => {
    const s = withWall(freshState(), [card('cat-orange-01')]);
    const { state, events } = ok(collectWall(s, ctx(T0 + hours(2.55))));
    expect(events).toEqual([{ type: 'coinsGained', amount: 25, source: 'collect' }]);
    expect(state.coins).toBe(625);
    expect(state.wall.bank).toBeCloseTo(0.5);
    expect(state.daily.collected).toBe(1);
    const again = ok(collectWall(state, ctx(T0 + hours(2.56))));
    expect(again.events).toEqual([]);
    expect(again.state.daily.collected).toBe(1);
  });
});

describe('结算展示墙', () => {
  it('settleWall 结算到 now、不修改输入、跨日重置', () => {
    const s = withWall(freshState(), [card('cat-orange-01')]);
    const before = structuredClone(s);
    const r = ok(settleWall(s, ctx(T0 + hours(2))));
    expect(r.events).toEqual([]);
    expect(r.state.wall.bank).toBeCloseTo(20);
    expect(r.state.wall.lastTick).toBe(T0 + hours(2));
    expect(s).toEqual(before);
    expect(ok(settleWall(s, ctx(T0 + days(1)))).state.daily.date).toBe('2026-12-01');
  });
});

describe('分解', () => {

  it('分解重复卡得币并计数；最后一张和墙上的卡报错', () => {
    const a = card('cat-orange-01'), b = card('cat-orange-01');
    const s = withWall(freshState(), [a]);
    s.cards.push(b);
    expect(breakDown(s, { cardId: a.id }, ctx())).toEqual({ ok: false, error: 'card_on_wall' });
    const { state, events } = ok(breakDown(s, { cardId: b.id }, ctx()));
    expect(events).toEqual([{ type: 'coinsGained', amount: 20, source: 'breakdown' }]);
    expect(state.coins).toBe(620);
    expect(state.cards.map(c => c.id)).toEqual([a.id]);
    expect(state.daily.brokeDown).toBe(1);
    const lone = card('cat-orange-02');
    expect(breakDown(freshState({ cards: [lone] }), { cardId: lone.id }, ctx())).toEqual({ ok: false, error: 'last_copy' });
    expect(breakDown(freshState(), { cardId: 'nope' }, ctx())).toEqual({ ok: false, error: 'card_not_found' });
  });
});

describe('签到', () => {
  it('7 天循环：100…400，第 7 天精品盒券，第 8 天回到 100', () => {
    let s = freshState();
    const got: (number | string)[] = [];
    for (let d = 0; d < 8; d++) {
      const { state, events } = ok(checkin(s, ctx(T0 + days(d))));
      const e = events[0]!;
      got.push(e.type === 'coinsGained' ? e.amount : e.type === 'ticketGained' ? e.tier : '?');
      s = state;
    }
    expect(got).toEqual([100, 150, 200, 250, 300, 400, 'premium', 100]);
    expect(s.tickets.premium).toBe(1);
  });

  it('签到下标超出循环长度时取模', () => {
    const a = freshState({ checkin: { lastDate: null, dayIndex: 7 } });
    const r1 = ok(checkin(a, ctx()));
    expect(r1.events).toEqual([{ type: 'coinsGained', amount: 100, source: 'checkin' }]);
    expect(r1.state.checkin.dayIndex).toBe(1);
    const b = freshState({ checkin: { lastDate: null, dayIndex: 13 } });
    const r2 = ok(checkin(b, ctx()));
    expect(r2.events).toEqual([{ type: 'ticketGained', tier: 'premium', source: 'checkin' }]);
    expect(r2.state.checkin.dayIndex).toBe(0);
  });

  it('同一天不能签两次，漏签不重置，时钟往回调不能签', () => {
    const a = ok(checkin(freshState(), ctx(T0))).state;
    expect(checkin(a, ctx(T0 + hours(3)))).toEqual({ ok: false, error: 'already_checked_in' });
    const b = ok(checkin(a, ctx(T0 + days(3))));
    expect(b.events[0]).toEqual({ type: 'coinsGained', amount: 150, source: 'checkin' });
    expect(checkin(b.state, ctx(T0 + days(1)))).toEqual({ ok: false, error: 'already_checked_in' });
  });
});

describe('每日任务', () => {
  it('完成后领取，不能重复领；三项都完成才能领额外奖励', () => {
    let s = freshState({ coins: 1000 });
    expect(claimDailyTask(s, { taskId: 'open3' }, ctx())).toEqual({ ok: false, error: 'task_not_done' });
    expect(claimDailyTask(s, { taskId: 'nope' }, ctx())).toEqual({ ok: false, error: 'unknown_task' });
    for (let i = 0; i < 3; i++) s = ok(openBox(s, { seriesId: 'cat-orange', tier: 'basic', useTicket: true }, ctx())).state;
    const claimed = ok(claimDailyTask(s, { taskId: 'open3' }, ctx()));
    expect(claimed.events).toEqual([{ type: 'coinsGained', amount: 100, source: 'task' }]);
    expect(claimDailyTask(claimed.state, { taskId: 'open3' }, ctx())).toEqual({ ok: false, error: 'already_claimed' });
    expect(claimDailyAllBonus(claimed.state, ctx())).toEqual({ ok: false, error: 'task_not_done' });
    const done = structuredClone(claimed.state);
    done.daily.collected = 1;
    done.daily.brokeDown = 1;
    const bonus = ok(claimDailyAllBonus(done, ctx()));
    expect(bonus.events).toEqual([{ type: 'coinsGained', amount: 150, source: 'task' }]);
    expect(claimDailyAllBonus(bonus.state, ctx())).toEqual({ ok: false, error: 'already_claimed' });
  });

  it('第二天任务重置', () => {
    let s = freshState();
    for (let i = 0; i < 3; i++) s = ok(openBox(s, { seriesId: 'cat-orange', tier: 'basic', useTicket: true }, ctx())).state;
    s = ok(claimDailyTask(s, { taskId: 'open3' }, ctx())).state;
    expect(claimDailyTask(s, { taskId: 'open3' }, ctx(T0 + days(1)))).toEqual({ ok: false, error: 'task_not_done' });
  });
});

describe('设置', () => {
  it('合并补丁，不修改输入', () => {
    const s = freshState();
    const { state: next, events } = ok(updateSettings(s, { skipAnimation: true }));
    expect(events).toEqual([]);
    expect(next.settings).toEqual({ haptics: true, skipAnimation: true });
    expect(s.settings.skipAnimation).toBe(false);
  });
});
