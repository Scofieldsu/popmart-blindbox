import { describe, expect, it } from 'vitest';
import { fixtureNow, midGame } from '../dev/fixtures';
import { wallView } from '../src/engine/wall';
import { BONUS_HINT, bonusTags, pickableCards, rateText, wallSlots } from '../src/ui/model/wall';
import { card, freshState, withWall } from './helpers';

const NOW = fixtureNow();
const MID = midGame(NOW);
const VIEW = wallView(MID, NOW);

describe('展示墙', () => {
  it('中期存档：每小时 +342，2.5 小时累计 855，气泡加起来等于可收取', () => {
    expect(rateText(VIEW.rates.total)).toBe('+342');
    expect(VIEW.collectable).toBe(855);
    expect(VIEW.accruedHours).toBeCloseTo(2.5);
    expect(Object.values(VIEW.bubbles).reduce((a, b) => a + b, 0)).toBe(855);
  });

  it('12 格：6 张卡、1 个空格、下一个锁着的格子 5,000 能解锁，后面的不能', () => {
    const slots = wallSlots(MID, VIEW);
    expect(slots.map(s => s.kind)).toEqual(['card', 'card', 'card', 'card', 'card', 'card', 'empty', 'locked', 'locked', 'locked', 'locked', 'locked']);
    expect(slots[0]).toMatchObject({ kind: 'card', bubble: 120 });
    expect(slots.slice(7)).toEqual([
      { kind: 'locked', index: 7, cost: 5000, next: true, affordable: true },
      { kind: 'locked', index: 8, cost: 10000, next: false, affordable: true },
      { kind: 'locked', index: 9, cost: 20000, next: false, affordable: false },
      { kind: 'locked', index: 10, cost: 40000, next: false, affordable: false },
      { kind: 'locked', index: 11, cost: 80000, next: false, affordable: false },
    ]);
  });

  it('加成标签：生效的系列加成和集满加成；都没有时是提示', () => {
    expect(bonusTags(MID, VIEW)).toEqual([{ label: '橘猫系列 4 张同墙', value: '产量 +20%' }]);
    const full = withWall(freshState(), ['01', '02', '03', '04', '05', '06'].map(k => card(`cat-ragdoll-${k}`)));
    expect(bonusTags(full, wallView(full, NOW))).toEqual([
      { label: '布偶猫系列 6 张同墙', value: '产量 +20%' },
      { label: '集满 6 格', value: '+10%' },
    ]);
    expect(bonusTags(freshState(), wallView(freshState(), NOW))).toEqual([]);
    expect(BONUS_HINT).toContain('3 张');
  });

  it('能放上墙的卡：不在墙上的，一模一样的合成一项，按产量从高到低', () => {
    expect(pickableCards(MID).map(p => [p.card.id, p.count, p.rate])).toEqual([
      ['c5', 1, 30],
      ['c8', 1, 30],
      ['c12', 1, 20],
      ['c1', 1, 10],
      ['c2', 3, 10],
      ['c7', 1, 10],
      ['c9', 1, 10],
      ['c10', 1, 10],
    ]);
  });
});
