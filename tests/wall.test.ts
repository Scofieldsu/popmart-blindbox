import { describe, expect, it } from 'vitest';
import { bubbleAmounts, tickWall, wallRates, wallView } from '../src/engine/wall';
import { T0, card, freshState, hours, withWall } from './helpers';

const o = (no: string) => card(`cat-orange-${no}`);
const r = (no: string) => card(`cat-ragdoll-${no}`);

describe('展示墙产量', () => {
  it('不同系列各 1 张，无加成', () => {
    const w = wallRates(withWall(freshState(), [o('01'), r('01')]));
    expect(w.total).toBe(20);
    expect(w.fullBonus).toBe(0);
    expect(w.seriesBonus).toEqual({ 'cat-orange': 0, 'cat-ragdoll': 0 });
  });

  it('同系列 3 张 +10%，4 张 +20%', () => {
    expect(wallRates(withWall(freshState(), [o('01'), o('02'), o('04')])).total).toBeCloseTo(33);
    const four = wallRates(withWall(freshState(), [o('01'), o('02'), o('04'), o('06')]));
    expect(four.total).toBeCloseTo(48);
    expect(four.seriesBonus['cat-orange']).toBe(0.2);
  });

  it('集满所有已解锁格再 +10%', () => {
    const w = wallRates(withWall(freshState(), [o('01'), o('02'), o('04'), o('06'), r('01'), r('02')]));
    expect(w.fullBonus).toBe(0.1);
    expect(w.total).toBeCloseTo(4 * 12 * 1.1 + 2 * 10 * 1.1);
    expect(Object.keys(w.perCard)).toHaveLength(6);
  });

  it('空墙产量为 0', () => {
    expect(wallRates(freshState()).total).toBe(0);
  });
});

describe('离线累计', () => {
  it('按小时累计，最多 8 小时', () => {
    const s = withWall(freshState(), [o('01')]);
    tickWall(s, T0 + hours(2));
    expect(s.wall.bank).toBeCloseTo(20);
    tickWall(s, T0 + hours(12));
    expect(s.wall.bank).toBeCloseTo(80);
    expect(s.wall.lastTick).toBe(T0 + hours(12));
  });

  it('一次离开很久也只算 8 小时', () => {
    const s = withWall(freshState(), [o('01')]);
    tickWall(s, T0 + hours(100));
    expect(s.wall.bank).toBeCloseTo(80);
  });

  it('时钟往回调：不发放，只更新时间', () => {
    const s = withWall(freshState(), [o('01')]);
    tickWall(s, T0 + hours(1));
    tickWall(s, T0 - hours(5));
    expect(s.wall.bank).toBeCloseTo(10);
    expect(s.wall.lastTick).toBe(T0 - hours(5));
  });

  it('取下卡后上限变低，已累计的不扣', () => {
    const s = withWall(freshState(), [o('01'), o('02')]);
    tickWall(s, T0 + hours(8));
    expect(s.wall.bank).toBeCloseTo(160);
    s.wall.slots[1] = null;
    tickWall(s, T0 + hours(9));
    expect(s.wall.bank).toBeCloseTo(160);
  });
});

describe('气泡金额', () => {
  it('按单卡产量占比分配并取整，bank 不足 1 时为空', () => {
    const s = withWall(freshState(), [o('01'), o('02'), o('04')]);
    s.wall.bank = 33.9;
    expect(Object.values(bubbleAmounts(s))).toEqual([11, 11, 11]);
    s.wall.bank = 0.5;
    expect(bubbleAmounts(s)).toEqual({});
  });
});

describe('展示墙只读视图', () => {
  it('wallView 不修改 state，按 now 结算', () => {
    const o01 = o('01'), r03 = r('03');
    const s = withWall(freshState(), [o01, r03]);
    const before = structuredClone(s);
    const v = wallView(s, T0 + hours(2));
    expect(s).toEqual(before);
    expect(v.bank).toBeCloseTo(80);
    expect(v.collectable).toBe(80);
    expect(v.bubbles[o01.id]).toBe(20);
    expect(v.bubbles[r03.id]).toBe(60);
    expect(Object.keys(v.bubbles)).toHaveLength(2);
    expect(v.accruedHours).toBeCloseTo(2);
    expect(v.capHours).toBe(8);
    expect(v.rates.total).toBeCloseTo(40);
  });

  it('wallView 与 tickWall 结果一致（封顶、时钟回调、超出上限）', () => {
    const same = (s: ReturnType<typeof freshState>, now: number) => {
      const ticked = structuredClone(s);
      tickWall(ticked, now);
      expect(wallView(s, now).bank).toBeCloseTo(ticked.wall.bank);
    };
    const capped = withWall(freshState(), [o('01')]);
    same(capped, T0 + hours(12));
    const back = withWall(freshState(), [o('01')]);
    tickWall(back, T0 + hours(1));
    same(back, T0 - hours(5));
    const over = withWall(freshState(), [o('01'), o('02')]);
    tickWall(over, T0 + hours(8));
    over.wall.slots[1] = null;
    same(over, T0 + hours(9));
    expect(wallView(over, T0 + hours(9)).bank).toBeCloseTo(160);
  });

  it('wallView 累计时长封顶 8 小时，空墙为 0', () => {
    expect(wallView(withWall(freshState(), [o('01')]), T0 + hours(12)).accruedHours).toBe(8);
    const empty = wallView(freshState(), T0 + hours(3));
    expect(empty.accruedHours).toBe(0);
    expect(empty.collectable).toBe(0);
    expect(empty.bubbles).toEqual({});
  });
});
