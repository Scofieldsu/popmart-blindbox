import { describe, expect, it } from 'vitest';
import { canCheckin, dailyTasks, nextCheckinIndex, rollDaily } from '../src/engine/daily';
import { localDateKey } from '../src/engine/time';
import { T0, days, freshState } from './helpers';

describe('本地日期', () => {
  it('YYYY-MM-DD，跨零点换日', () => {
    expect(localDateKey(new Date(2026, 10, 30, 23, 59).getTime())).toBe('2026-11-30');
    expect(localDateKey(new Date(2026, 11, 1, 0, 1).getTime())).toBe('2026-12-01');
    expect(localDateKey(new Date(2027, 0, 5, 12, 0).getTime())).toBe('2027-01-05');
  });
});

describe('每日重置', () => {
  it('日期前进时清零', () => {
    const s = freshState();
    s.daily.opened = 2;
    s.daily.claimed = ['open3'];
    rollDaily(s, T0 + days(1));
    expect(s.daily).toEqual({ date: '2026-12-01', opened: 0, collected: 0, brokeDown: 0, claimed: [] });
  });

  it('同一天和时钟往回调都不清零', () => {
    const s = freshState();
    s.daily.opened = 2;
    rollDaily(s, T0 + 3_600_000);
    rollDaily(s, T0 - days(2));
    expect(s.daily.opened).toBe(2);
    expect(s.daily.date).toBe('2026-11-30');
  });
});

describe('签到判定', () => {
  it('从未签到可签；签过后同一天和更早的日期不可签', () => {
    const s = freshState();
    expect(canCheckin(s, T0)).toBe(true);
    s.checkin.lastDate = '2026-11-30';
    expect(canCheckin(s, T0)).toBe(false);
    expect(canCheckin(s, T0 - days(1))).toBe(false);
    expect(canCheckin(s, T0 + days(1))).toBe(true);
  });
});

describe('每日任务进度', () => {
  it('进度封顶在目标值，记录完成和已领', () => {
    const s = freshState();
    s.daily.opened = 5;
    s.daily.collected = 1;
    s.daily.claimed = ['collect1'];
    const t = dailyTasks(s, T0);
    expect(t.map(x => [x.id, x.progress, x.done, x.claimed])).toEqual([
      ['open3', 3, true, false],
      ['collect1', 1, true, true],
      ['breakdown1', 0, false, false],
    ]);
  });

  it('存档日期是昨天时按全 0 显示，且不修改 state', () => {
    const s = freshState();
    s.daily.opened = 3;
    const t = dailyTasks(s, T0 + days(1));
    expect(t.every(x => x.progress === 0 && !x.claimed)).toBe(true);
    expect(s.daily.opened).toBe(3);
  });
});

describe('下一次签到的下标', () => {
  it('按循环长度取模：旧存档里超出范围的下标也落在 0–6', () => {
    for (const [dayIndex, idx] of [[0, 0], [6, 6], [7, 0], [13, 6], [15, 1]] as const) {
      expect(nextCheckinIndex(freshState({ checkin: { lastDate: null, dayIndex } })), String(dayIndex)).toBe(idx);
    }
  });
});
