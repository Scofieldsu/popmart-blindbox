import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import {
  breakableCount, breakdownValue, canBreakDown, grantSetRewards, isOnWall, ownedEditions, seriesProgress,
} from '../src/engine/collection';
import { cardBaseRate } from '../src/engine/wall';
import { card, freshState, withWall } from './helpers';

const orange = getSeries('cat-orange')!;

describe('单卡基础产量', () => {
  it('稀有度基础 × 变体倍率', () => {
    expect(cardBaseRate('cat-orange-01', 'daily')).toBe(10);
    expect(cardBaseRate('cat-orange-03', 'shine_gold')).toBe(90);
    expect(cardBaseRate('cat-orange-sp', 'tr_one')).toBe(800);
    expect(cardBaseRate('cat-ragdoll-06', 'tr_auto')).toBe(180);
    expect(() => cardBaseRate('cat-orange-99', 'daily')).toThrow('unknown style');
  });
});

describe('图鉴进度', () => {
  it('统计日常版和全版本点亮数', () => {
    const s = freshState({
      cards: [
        card('cat-orange-01'), card('cat-orange-01'), card('cat-orange-01', 'shine_gold', { serial: 3 }),
        card('cat-orange-02', 'tr_base'), card('cat-ragdoll-01'),
      ],
    });
    expect([...ownedEditions(s, 'cat-orange-01')].sort()).toEqual(['daily', 'shine']);
    expect(seriesProgress(s, 'cat-orange')).toEqual({ daily: 1, full: 3, dailyTotal: 9, fullTotal: 27 });
    expect(seriesProgress(s, 'cat-ragdoll')).toEqual({ daily: 1, full: 1, dailyTotal: 9, fullTotal: 27 });
  });
});

describe('分解', () => {
  it('同变体至少留一张，墙上的卡不能分解', () => {
    const a = card('cat-orange-01'), b = card('cat-orange-01'), c = card('cat-orange-01');
    const s = withWall(freshState(), [a]);
    s.cards.push(b, c);
    expect(isOnWall(s, a.id)).toBe(true);
    expect(canBreakDown(s, a)).toBe(false);
    expect(canBreakDown(s, b)).toBe(true);
    expect(breakableCount(s, 'cat-orange-01')).toBe(2);
  });

  it('只剩一张或两张都在墙上时不能分解', () => {
    const only = card('cat-orange-02');
    expect(canBreakDown(freshState({ cards: [only] }), only)).toBe(false);
    const x = card('cat-orange-04'), y = card('cat-orange-04');
    expect(breakableCount(withWall(freshState(), [x, y]), 'cat-orange-04')).toBe(0);
  });

  it('银色和金色是不同变体，各一张都不能分解', () => {
    const s = freshState({ cards: [card('cat-orange-05', 'shine_silver'), card('cat-orange-05', 'shine_gold', { serial: 9 })] });
    expect(breakableCount(s, 'cat-orange-05')).toBe(0);
  });

  it('分解所得 = 单卡基础产量 × 2', () => {
    expect(breakdownValue(card('cat-orange-01'))).toBe(20);
    expect(breakdownValue(card('cat-orange-03', 'tr_fur', { serial: 2 }))).toBe(360);
  });
});

describe('集齐奖励', () => {
  it('日常版 9/9 发 500 + 限定卡背，只发一次', () => {
    const s = freshState({ cards: orange.styles.map(x => card(x.id)) });
    const coins = s.coins;
    expect(grantSetRewards(s, 'cat-orange')).toEqual([{ seriesId: 'cat-orange', kind: 'daily', coins: 500 }]);
    expect(s.coins).toBe(coins + 500);
    expect(s.rewards.dailySet).toEqual(['cat-orange']);
    expect(s.cosmetics.cardBacks).toEqual(['cat-orange']);
    expect(grantSetRewards(s, 'cat-orange')).toEqual([]);
    expect(s.coins).toBe(coins + 500);
  });

  it('全版本 27/27 发 5000，只发一次', () => {
    const cards = orange.styles.flatMap(x => [card(x.id), card(x.id, 'shine_silver'), card(x.id, 'tr_base')]);
    const s = freshState({ cards, rewards: { dailySet: ['cat-orange'], fullSet: [] } });
    const coins = s.coins;
    expect(grantSetRewards(s, 'cat-orange')).toEqual([{ seriesId: 'cat-orange', kind: 'full', coins: 5000 }]);
    expect(s.coins).toBe(coins + 5000);
    expect(s.rewards.fullSet).toEqual(['cat-orange']);
    expect(grantSetRewards(s, 'cat-orange')).toEqual([]);
  });

  it('差一款时不发', () => {
    const s = freshState({ cards: orange.styles.slice(0, 8).map(x => card(x.id)) });
    expect(grantSetRewards(s, 'cat-orange')).toEqual([]);
  });
});
