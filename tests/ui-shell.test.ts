import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIXTURE_SAVES, fixtureKV, fixtureNow, midGame } from '../dev/fixtures';
import { getSeries } from '../src/content';
import { createNewSave } from '../src/engine/state';
import { mulberry32 } from '../src/engine/rng';
import { localDateKey } from '../src/engine/time';
import { loadSave } from '../src/save/storage';
import { validateSave } from '../src/save/schema';
import { TABS, tabOf } from '../src/ui/components/NavBar';
import { fmt, formatHours, seriesBadge, seriesShortName } from '../src/ui/model/format';
import { topDailyProgress } from '../src/ui/model/home';
import { bootNotices } from '../src/ui/model/notices';
import { allBonusClaimed, taskAttention } from '../src/ui/model/tasks';
import { missingFeatures, type WebViewProbe } from '../src/ui/model/webview';
import { Store } from '../src/ui/store';
import { APP_VERSION } from '../src/ui/version';

const NOW = fixtureNow();
const fresh = { source: 'new', corrupted: false, mainProblem: null } as const;
const allOk: WebViewProbe = { supports: () => true, registerProperty: true, conicGradient: true };

describe('启动说明', () => {
  it('新玩家、正常读到主存档：不弹', () => {
    expect(bootNotices(fresh, [])).toEqual([]);
    expect(bootNotices({ source: 'main', corrupted: false, mainProblem: null }, [])).toEqual([]);
    expect(bootNotices({ source: 'backup', corrupted: false, mainProblem: null }, [])).toEqual([]);
  });

  it('主存档坏了、用了备份：提示从备份恢复', () => {
    const [n] = bootNotices({ source: 'backup', corrupted: true, mainProblem: 'invalid' }, []);
    expect(n!.title).toBe('存档已从备份恢复');
    expect(n!.body).toContain('最近一次操作可能没有保存上');
  });

  it('两份都读不出来：提示新开一局', () => {
    const [n] = bootNotices({ source: 'new', corrupted: true, mainProblem: 'read_error' }, []);
    expect(n!.title).toBe('存档无法读取');
    expect(n!.body).toBe('存档和备份都读不出来，已经新开一局。');
  });

  it('存档来自更新版本：说明原因，不承诺能恢复', () => {
    const [n] = bootNotices({ source: 'new', corrupted: true, mainProblem: 'future_version' }, []);
    expect(n!.body).toContain('更新版本');
    expect(n!.body).not.toContain('恢复');
  });

  it('WebView 缺特性：列出缺的特性，提示去更新；和存档说明一起时排在后面', () => {
    const notices = bootNotices({ source: 'new', corrupted: true, mainProblem: 'invalid' }, ['@property', 'Canvas 锥形渐变']);
    expect(notices.map(n => n.title)).toEqual(['存档无法读取', '请更新 Android System WebView']);
    expect(notices[1]!.body).toContain('@property、Canvas 锥形渐变');
    expect(notices.every(n => n.actions.length === 1 && n.actions[0]!.label === '知道了')).toBe(true);
  });
});

describe('WebView 特性检查', () => {
  it('都支持时没有缺的；都不支持时缺 4 个', () => {
    expect(missingFeatures(allOk)).toEqual([]);
    expect(missingFeatures({ supports: () => false, registerProperty: false, conicGradient: false })).toEqual([
      '容器查询单位', '@property', 'mask-composite', 'Canvas 锥形渐变',
    ]);
  });

  it('mask-composite 只有 -webkit- 写法也算支持', () => {
    const probe = { ...allOk, supports: (c: string) => c !== 'mask-composite: exclude' };
    expect(missingFeatures(probe)).toEqual([]);
  });
});

describe('界面小工具', () => {
  it('千分位、时长、系列短名', () => {
    expect(fmt(12860)).toBe('12,860');
    expect(fmt(999.9)).toBe('999');
    expect(formatHours(0.01)).toBe('不到 1 分');
    expect(formatHours(0.5)).toBe('30 分');
    expect(formatHours(2)).toBe('2 小时');
    expect(formatHours(5.2)).toBe('5 小时 12 分');
    expect(seriesShortName({ name: '英短蓝猫系列' })).toBe('英短蓝猫');
  });

  it('导航五个入口的顺序；详情页和设置页算进打开它们的入口', () => {
    expect(TABS.map(t => t.label)).toEqual(['开盒', '图鉴', '展示墙', '家', '任务']);
    expect(tabOf({ name: 'wall' })).toBe('wall');
    expect(tabOf({ name: 'style', styleId: 'cat-orange-01', back: 'dex' })).toBe('dex');
    expect(tabOf({ name: 'settings', back: { name: 'home' } })).toBe('home');
    expect(tabOf({ name: 'settings', back: { name: 'style', styleId: 'cat-orange-01', back: 'dex' } })).toBe('dex');
  });

  it('设置页的版本号和 package.json 一致', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('store.celebrate 排队，每个有自己的 id', () => {
    const store = new Store(createNewSave(NOW), { now: () => NOW, rng: mulberry32(1), save: async () => true });
    store.celebrate({ kind: 'daily', seriesId: 'cat-orange', coins: 500 });
    store.celebrate({ kind: 'full', seriesId: 'cat-orange', coins: 5000 });
    const [a, b] = store.snapshot.celebrations;
    expect([a!.kind, b!.kind]).toEqual(['daily', 'full']);
    expect(a!.id).not.toBe(b!.id);
  });
});

describe('任务入口的红点', () => {
  const checkedIn = () => {
    const s = midGame(NOW);
    s.checkin.lastDate = localDateKey(NOW);
    return s;
  };

  it('今天还没签到：亮', () => {
    expect(taskAttention(createNewSave(NOW), NOW)).toBe(true);
    expect(taskAttention(midGame(NOW), NOW)).toBe(true);
  });

  it('签到过、没有做完没领的任务：不亮；开满 3 盒（任务做完没领）：亮', () => {
    const s = checkedIn();
    expect(taskAttention(s, NOW)).toBe(false);
    s.daily.opened = 3;
    expect(taskAttention(s, NOW)).toBe(true);
  });

  it('三个任务都领了：全勤奖励没领时亮，领了不亮', () => {
    const s = checkedIn();
    s.daily = { ...s.daily, opened: 3, collected: 1, brokeDown: 1, claimed: ['open3', 'collect1', 'breakdown1'] };
    expect(taskAttention(s, NOW)).toBe(true);
    s.daily.claimed.push('all');
    expect(taskAttention(s, NOW)).toBe(false);
  });

  it('跨天后昨天领过的全勤奖励不算今天的', () => {
    const s = checkedIn();
    s.daily = { date: localDateKey(NOW - 24 * 3_600_000), opened: 3, collected: 1, brokeDown: 1, claimed: ['open3', 'collect1', 'breakdown1', 'all'] };
    expect(allBonusClaimed(s, NOW)).toBe(false);
    expect(taskAttention(s, NOW)).toBe(false);
  });
});

describe('家（占位页）的系列进度', () => {
  it('Q 版系列角标是「Q版」，写实系列没有', () => {
    expect(seriesBadge(getSeries('cat-orange')!)).toBeNull();
    expect(seriesBadge(getSeries('cat-sweets')!)).toBe('Q版');
    expect(seriesBadge(getSeries('cat-wuxia')!)).toBe('Q版');
    expect(seriesBadge(getSeries('cat-office')!)).toBe('Q版');
  });

  it('新玩家：按系列顺序取前 3 个，都是 0/9', () => {
    expect(topDailyProgress(createNewSave(NOW)).map(r => [r.seriesId, r.daily, r.total])).toEqual([
      ['cat-orange', 0, 9], ['cat-ragdoll', 0, 9], ['cat-british', 0, 9],
    ]);
  });

  it('按日常版进度从高到低', () => {
    expect(topDailyProgress(midGame(NOW)).map(r => [r.seriesId, r.daily])).toEqual([
      ['cat-orange', 7], ['cat-ragdoll', 1], ['cat-british', 0],
    ]);
  });
});

describe('开发页的存档', () => {
  it('midGame 能通过存档校验', () => {
    expect(validateSave(midGame(NOW))).toBe(true);
  });

  it.each([
    ['new', 'new', false, null],
    ['mid', 'main', false, null],
    ['corrupt', 'new', true, 'invalid'],
    ['backup', 'backup', true, 'invalid'],
    ['future', 'new', true, 'future_version'],
    ['pets', 'main', false, null],
    ['adopt', 'main', false, null],
  ] as const)('?save=%s 读出来是 source=%s corrupted=%s', async (save, source, corrupted, mainProblem) => {
    const loaded = await loadSave(fixtureKV(save, NOW), NOW);
    expect([loaded.source, loaded.corrupted, loaded.mainProblem]).toEqual([source, corrupted, mainProblem]);
  });

  it('每种存档都有用例', () => {
    expect([...FIXTURE_SAVES]).toEqual(['new', 'mid', 'corrupt', 'backup', 'future', 'pets', 'adopt']);
  });
});
