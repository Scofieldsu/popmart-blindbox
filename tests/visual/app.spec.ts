import { expect, test } from '@playwright/test';
import { PHONE, cardsReady, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

test('新玩家：直接进开盒页，没有对话框；底部 5 个入口，任务有红点', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new');
  await expect(page.locator('[data-screen="open"]')).toBeVisible();
  await expect(page.getByTestId('dialog')).toHaveCount(0);
  await expect(page.locator('.mz-nav button')).toHaveText(['开盒', '图鉴', '展示墙', '家', '任务']);
  await expect(page.locator('.mz-nav [data-tab="tasks"] .mz-dot')).toHaveCount(1);
  await expect(page.getByTestId('coins').first()).toHaveText('600');
  // 新玩家启动时就写一次，让新局成为主存档
  expect((await savedGame(page))!.coins).toBe(600);
  expect(errors).toEqual([]);
});

test('正常读到主存档：启动时不写存档（写过就会留下备份）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid');
  await page.evaluate(() => window.__mzApp!.queue.idle());
  expect(await page.evaluate(() => Object.keys(window.__mzDev!.kv.data!))).toEqual(['mengzhua.save.main']);
  expect(await page.locator('.mz-toast').count()).toBe(0);
  expect(errors).toEqual([]);
});

test('新玩家启动时存档写不进去：提示「保存失败」', async ({ page }) => {
  const errors = watchErrors(page, [/存档写入失败/]);
  await openApp(page, 'save=new&kv=failing');
  await expect(page.locator('.mz-toast.error')).toHaveText('保存失败');
  expect(errors).toEqual([]);
});

test('导航：点哪个入口就到哪页，当前入口高亮', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid');
  for (const tab of ['dex', 'wall', 'home', 'tasks', 'open']) {
    await page.locator(`.mz-nav [data-tab="${tab}"]`).click();
    await expect(page.locator(`[data-screen="${tab}"]`)).toBeVisible();
    await expect(page.locator('.mz-nav [aria-current="page"]')).toHaveAttribute('data-tab', tab);
  }
  // 开盒页一直挂着：切走时藏起来，不是卸掉
  await page.locator('.mz-nav [data-tab="home"]').click();
  await expect(page.locator('[data-screen="open"]')).toBeHidden();
  await expect(page.locator('[data-screen="open"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('设置：顶栏齿轮进入，开关写进存档，返回打开它的那一页', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=home');
  await page.getByRole('button', { name: '设置' }).click();
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
  await expect(page.locator('.mz-nav [aria-current="page"]')).toHaveAttribute('data-tab', 'home');
  const haptics = page.getByRole('switch', { name: '震动反馈' });
  await expect(haptics).toHaveAttribute('aria-checked', 'true');
  await haptics.click();
  await expect(haptics).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('switch', { name: '跳过开盒动画' }).click();
  expect((await savedGame(page))!.settings).toEqual({ haptics: false, skipAnimation: true });
  await page.getByRole('button', { name: '返回' }).click();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('设置页截图', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=settings');
  await expect(page).toHaveScreenshot('app-settings.png');
  expect(errors).toEqual([]);
});

test('家：还没宠物时列出日常版进度前三的系列，点一行去图鉴并选中那个系列', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=home');
  await expect(page.getByText('集齐任意系列 9 款日常版，就能领养一只宠物')).toBeVisible();
  await expect(page.locator('.mz-progress-row')).toHaveText(['橘猫7/9', '布偶猫1/9', '英短蓝猫0/9']);
  await expect(page).toHaveScreenshot('app-home.png');
  await page.locator('.mz-progress-row').nth(1).click();
  await expect(page.locator('[data-screen="dex"]')).toBeVisible();
  expect(await page.evaluate(() => window.__mzApp!.store.snapshot.seriesId)).toBe('cat-ragdoll');
  expect(errors).toEqual([]);
});

test('两份存档都坏了：提示新开一局；新局马上写成主存档', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=corrupt&route=home');
  const dialog = page.getByTestId('dialog');
  await expect(dialog.getByRole('heading')).toHaveText('存档无法读取');
  await expect(page).toHaveScreenshot('app-dialog-corrupt.png');
  await dialog.getByRole('button', { name: '知道了' }).click();
  await expect(dialog).toHaveCount(0);
  expect((await savedGame(page))!.coins).toBe(600);
  expect(errors).toEqual([]);
});

test('主存档坏了：提示从备份恢复，用的是备份里的进度', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=backup');
  await expect(page.getByTestId('dialog').getByRole('heading')).toHaveText('存档已从备份恢复');
  await expect(page.getByTestId('coins').first()).toHaveText('12,860');
  expect((await savedGame(page))!.coins).toBe(12860);
  expect(errors).toEqual([]);
});

test('存档来自更新版本：说明读不了、新开了一局', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=future');
  const dialog = page.getByTestId('dialog');
  await expect(dialog.getByRole('heading')).toHaveText('存档版本太新');
  await expect(dialog).toContainText('来自更新版本的萌爪卡盒');
  expect(errors).toEqual([]);
});

test('WebView 太旧：提示更新 Android System WebView，可以关掉接着玩', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&webview=old');
  const dialog = page.getByTestId('dialog');
  await expect(dialog.getByRole('heading')).toHaveText('请更新 Android System WebView');
  await dialog.getByRole('button', { name: '知道了' }).click();
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('庆祝弹窗：集齐日常版，奖励爪爪币和限定卡背', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=home&celebrate=daily:cat-orange');
  const modal = page.getByTestId('celebration');
  await expect(modal.getByRole('heading')).toHaveText('集齐橘猫系列日常版！');
  await expect(modal.locator('li')).toHaveText(['+500 爪爪币', '解锁限定卡背：橘猫系列']);
  await cardsReady(page);
  await expect(page).toHaveScreenshot('app-celebrate-daily.png');
  await modal.getByRole('button', { name: '好的' }).click();
  await expect(modal).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('庆祝弹窗：全版本集齐，金色徽章', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=home&celebrate=full:cat-orange');
  await expect(page.getByTestId('celebration').getByRole('heading')).toHaveText('橘猫系列全版本集齐！');
  await expect(page).toHaveScreenshot('app-celebrate-full.png');
  expect(errors).toEqual([]);
});

test('存档写不进去：提示「保存失败」，界面照样更新', async ({ page }) => {
  const errors = watchErrors(page, [/存档写入失败/]);
  await openApp(page, 'save=mid&kv=failing&route=settings');
  const toggle = page.getByRole('switch', { name: '跳过开盒动画' });
  await toggle.click();
  await expect(page.locator('.mz-toast.error')).toHaveText('保存失败');
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(errors).toEqual([]);
});

test('切到后台：先结算展示墙再存档', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const now = await page.evaluate(() => window.__mzApp!.store.now());
  await expect.poll(async () => (await savedGame(page))?.wall.lastTick).toBe(now);
  expect((await savedGame(page))!.wall.bank).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
