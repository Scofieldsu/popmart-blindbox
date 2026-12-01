import { describe, expect, it } from 'vitest';
import { fixtureNow, midGame } from '../dev/fixtures';
import { createNewSave } from '../src/engine/state';
import { newPlayerHint, openButton, stepTier, swipeStep, SWIPE_PX } from '../src/ui/model/open';

const NOW = fixtureNow();

describe('开盒按钮', () => {
  it('有这一档的免费券：用券，显示还剩几张', () => {
    expect(openButton(createNewSave(NOW), 'basic')).toEqual({ kind: 'ticket', label: '用免费券开盒（剩 3）', useTicket: true });
  });

  it('没有券、币够：显示价格', () => {
    expect(openButton(midGame(NOW), 'deluxe')).toEqual({ kind: 'coins', label: '开盒 · 800 爪爪币', useTicket: false });
  });

  it('没有券、币不够：置灰，显示还差多少', () => {
    const s = createNewSave(NOW);
    expect(openButton(s, 'deluxe')).toEqual({ kind: 'short', label: '还差 200 爪爪币', short: 200 });
    s.coins = 0;
    s.tickets.basic = 0;
    expect(openButton(s, 'basic')).toEqual({ kind: 'short', label: '还差 100 爪爪币', short: 100 });
  });
});

describe('新玩家提示', () => {
  it('一张卡都没有、在普通盒页、还有普通盒免费券：提示免费开 N 盒', () => {
    expect(newPlayerHint(createNewSave(NOW), 'basic')).toBe('免费开 3 盒');
  });

  it('换到别的档、开过盒、券用完：都不提示', () => {
    const s = createNewSave(NOW);
    expect(newPlayerHint(s, 'premium')).toBeNull();
    expect(newPlayerHint(midGame(NOW), 'basic')).toBeNull();
    expect(newPlayerHint({ ...s, tickets: { basic: 0, premium: 0, deluxe: 0 } }, 'basic')).toBeNull();
  });
});

describe('左右滑动换档', () => {
  it('往左划露出右边一档，往右划回左边一档，到头不动', () => {
    expect(stepTier('basic', 1)).toBe('premium');
    expect(stepTier('deluxe', 1)).toBe('deluxe');
    expect(stepTier('premium', -1)).toBe('basic');
    expect(stepTier('basic', -1)).toBe('basic');
  });

  it(`水平划过 ${SWIPE_PX}px 才算；竖着划不算`, () => {
    expect(swipeStep(-60, 5)).toBe(1);
    expect(swipeStep(60, -5)).toBe(-1);
    expect(swipeStep(-SWIPE_PX + 1, 0)).toBe(0);
    expect(swipeStep(-50, 80)).toBe(0);
  });
});
