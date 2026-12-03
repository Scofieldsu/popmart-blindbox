import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import { midGame } from '../dev/fixtures';
import { bestCard, dexBanner, dexCells } from '../src/ui/model/dex';
import { T0, card, freshState } from './helpers';

const ORANGE = getSeries('cat-orange')!;

describe('图鉴网格', () => {
  const cells = dexCells(midGame(T0), ORANGE);
  const by = (k: string) => cells.find(c => c.style.id === `cat-orange-${k}`)!;

  it('按编号排 9 格；名字是「No.01 揣手面包」，没开出的隐藏款是「隐藏款 ？？？」', () => {
    expect(cells.map(c => c.label)).toEqual([
      'No.01 揣手面包', 'No.02 歪头杀', 'No.03 粉肉垫击掌', 'No.04 伸懒腰', 'No.05 抱鱼睡', 'No.06 毛线球', 'No.07 晒太阳', 'No.08 翻肚皮', '隐藏款 ？？？',
    ]);
    expect(by('sp')).toMatchObject({ mystery: true, owned: false, best: null });
    expect(by('08')).toMatchObject({ mystery: false, owned: false, best: null });
  });

  it('三个版本小方块、金色闪耀、全版本', () => {
    expect(by('01')).toMatchObject({ editions: { daily: true, shine: true, treasure: true }, complete: true, gold: false });
    expect(by('02')).toMatchObject({ editions: { daily: true, shine: true, treasure: false }, complete: false, gold: true });
    expect(by('03').editions).toEqual({ daily: true, shine: false, treasure: true });
  });

  it('×N 是可分解的重复张数：墙上的那张不算', () => {
    expect(cells.map(c => c.dup)).toEqual([0, 2, 0, 1, 0, 0, 0, 0, 0]);
  });

  it('缩略图用版本最高的一张', () => {
    expect(by('01').best!.variant).toBe('tr_base');
    expect(by('02').best!.variant).toBe('shine_gold');
    expect(by('03').best!.variant).toBe('tr_auto');
    expect(bestCard([card('cat-orange-01', 'tr_fur', { id: 'a' }), card('cat-orange-01', 'tr_auto', { id: 'b' })])!.id).toBe('a');
    expect(bestCard([card('cat-orange-01', 'shine_gold'), card('cat-orange-01', 'tr_one', { id: 'one' })])!.id).toBe('one');
    expect(bestCard([])).toBeNull();
  });

  it('拥有的隐藏款显示名字', () => {
    const owned = dexCells(freshState({ cards: [card('cat-orange-sp')] }), ORANGE).at(-1)!;
    expect(owned).toMatchObject({ mystery: false, owned: true, label: '隐藏款 橘猫小国王' });
  });
});

describe('图鉴横幅', () => {
  it('系列名、款数、两条进度；下一个要拿的集齐奖励', () => {
    const b = dexBanner(midGame(T0), ORANGE);
    expect(b).toMatchObject({ name: '橘猫系列', summary: '8 款 + 1 隐藏 · 每款 3 个版本', daily: { have: 7, total: 9 }, full: { have: 11, total: 27 }, badge: false, chibi: false });
    expect(dexBanner(midGame(T0), getSeries('cat-sweets')!).chibi).toBe(true);
    expect(b.reward).toEqual({ label: '集齐日常版奖励：', value: '500 爪爪币 + 橘猫限定卡背' });
  });

  it('日常版奖励拿过后显示全版本奖励；都拿过显示金色徽章', () => {
    const daily = freshState({ rewards: { dailySet: ['cat-orange'], fullSet: [] } });
    expect(dexBanner(daily, ORANGE).reward).toEqual({ label: '集齐全版本奖励：', value: '5,000 爪爪币 + 金色系列徽章' });
    const both = freshState({ rewards: { dailySet: ['cat-orange'], fullSet: ['cat-orange'] } });
    expect(dexBanner(both, ORANGE)).toMatchObject({ reward: null, badge: true });
  });
});
