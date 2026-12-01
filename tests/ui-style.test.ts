import { describe, expect, it } from 'vitest';
import { midGame } from '../dev/fixtures';
import { breakableCount } from '../src/engine/collection';
import { mulberry32 } from '../src/engine/rng';
import { breakableCards, defaultEdition, duplicateLine, editionTabs, rateLine, sortCards } from '../src/ui/model/style';
import { Store, feedbackFor } from '../src/ui/store';
import { T0, card, freshState, withWall } from './helpers';

const MID = midGame(T0);

describe('款式详情', () => {
  it('三个版本格：张数、变体和编号；没拥有的写从哪种盒子开', () => {
    expect(editionTabs(MID, 'cat-orange-02').map(t => t.note)).toEqual(['✓ 拥有 ×3', '✓ 金色 23/50', '豪华盒开出']);
    expect(editionTabs(MID, 'cat-orange-03').map(t => t.note)).toEqual(['✓ 拥有', '精品盒开出', '✓ 签名卡 08/25']);
    expect(editionTabs(MID, 'cat-orange-08').map(t => t.note)).toEqual(['普通盒开出', '精品盒开出', '豪华盒开出']);
    const one = freshState({ cards: [card('cat-orange-01', 'tr_one', { serial: 1 })] });
    expect(editionTabs(one, 'cat-orange-01')[2]!.note).toBe('✓ 至尊 1/1');
  });

  it('默认选拥有的最高版本，一张都没有是日常版', () => {
    expect(defaultEdition(editionTabs(MID, 'cat-orange-02'))).toBe('shine');
    expect(defaultEdition(editionTabs(MID, 'cat-orange-03'))).toBe('treasure');
    expect(defaultEdition(editionTabs(MID, 'cat-orange-08'))).toBe('daily');
  });

  it('同一版本的几张：版本高的在前，再按编号', () => {
    const cards = [card('cat-orange-01', 'shine_silver', { id: 's' }), card('cat-orange-01', 'shine_gold', { id: 'g30', serial: 30 }), card('cat-orange-01', 'shine_gold', { id: 'g7', serial: 7 })];
    expect(sortCards(cards).map(c => c.id)).toEqual(['g7', 'g30', 's']);
  });

  it('分解重复：每个变体留一张（墙上那张优先留），张数和 breakableCount 一致', () => {
    expect(breakableCards(MID, 'cat-orange-02').map(c => c.id)).toEqual(['c3', 'c4']);
    expect(breakableCards(MID, 'cat-orange-04').map(c => c.id)).toEqual(['c7']);
    expect(breakableCards(MID, 'cat-orange-01')).toEqual([]);
    for (const id of ['cat-orange-01', 'cat-orange-02', 'cat-orange-04']) expect(breakableCards(MID, id)).toHaveLength(breakableCount(MID, id));
    const mixed = withWall(freshState(), [card('cat-orange-05', 'shine_silver', { id: 'w' })]);
    mixed.cards.push(card('cat-orange-05', 'shine_silver', { id: 'x' }), card('cat-orange-05', 'daily', { id: 'd1' }), card('cat-orange-05', 'daily', { id: 'd2' }));
    expect(breakableCards(mixed, 'cat-orange-05').map(c => c.id).sort()).toEqual(['d2', 'x']);
  });

  it('信息栏文字', () => {
    expect(duplicateLine(breakableCards(MID, 'cat-orange-02'))).toBe('日常版多 2 张 → 分解 +40');
    expect(duplicateLine([])).toBe('没有可分解的重复');
    expect(duplicateLine([card('cat-orange-03'), card('cat-orange-03', 'shine_silver')])).toBe('多 2 张 → 分解 +180');
    expect(rateLine('cat-orange-02', 'shine_gold')).toBe('+30 爪爪币 / 小时');
    expect(rateLine('cat-orange-sp', 'tr_one')).toBe('+800 爪爪币 / 小时');
  });

  it('一次分解好几张：同一来源的得币合成一条提示', async () => {
    expect(feedbackFor([
      { type: 'coinsGained', amount: 20, source: 'breakdown' },
      { type: 'ticketGained', tier: 'basic', source: 'checkin' },
      { type: 'coinsGained', amount: 20, source: 'breakdown' },
    ]).toasts).toEqual(['分解获得 +40 爪爪币', '获得普通盒免费券 ×1']);
    const store = new Store(MID, { now: () => T0, rng: mulberry32(1), save: async () => true });
    await store.dispatch({ type: 'breakDown', cardIds: breakableCards(MID, 'cat-orange-02').map(c => c.id) });
    expect(store.snapshot.toasts.map(t => t.text)).toEqual(['分解获得 +40 爪爪币']);
    expect(store.snapshot.game.coins).toBe(12_900);
  });
});
