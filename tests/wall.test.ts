import { describe, expect, it } from 'vitest';
import { bubbleAmounts, tickWall, wallRates } from '../src/engine/wall';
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
