import { expect, test, type Page } from '@playwright/test';
import { PHONE, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const task = (page: Page, id: string) => page.locator(`.mz-task[data-task="${id}"]`);
const dot = (page: Page) => page.locator('.mz-nav [data-tab="tasks"] .mz-dot');

test('任务页截图（中期存档：今天还没签到，开了 2 盒、收取过 1 次）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=tasks');
  await expect(page.locator('.mz-day')).toHaveCount(7);
  await expect(page).toHaveScreenshot('app-tasks.png');
  expect(errors).toEqual([]);
});

test('签到：得币、按钮置灰，导航上的红点消失', async ({ page }) => {
  await openApp(page, 'save=mid&route=tasks');
  await expect(dot(page)).toHaveCount(1);
  await page.getByRole('button', { name: '签到领 +250 爪爪币' }).click();
  await expect(page.locator('.mz-toast')).toHaveText('签到 +250 爪爪币');
  await expect(page.locator('[data-screen="tasks"]').getByTestId('coins')).toHaveText('13,110');
  await expect(page.getByRole('button', { name: '今天已签到' })).toBeDisabled();
  await expect(page.locator('.mz-day[data-day="4"]')).toHaveClass(/done/);
  await expect(page.locator('.mz-day[data-day="5"]')).toHaveClass(/tomorrow/);
  await expect(dot(page)).toHaveCount(0);
  expect((await savedGame(page))!.checkin.dayIndex).toBe(4);
});

test('做完任务领奖励，三项都完成再领全勤', async ({ page }) => {
  await openApp(page, 'save=mid&route=tasks');
  await page.evaluate(async () => {
    const store = window.__mzApp!.store;
    await store.dispatch({ type: 'checkin' });
    await store.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'premium', useTicket: true });
  });
  await expect(task(page, 'all').getByRole('button')).toBeDisabled();
  await page.evaluate(() => window.__mzApp!.store.dispatch({ type: 'breakDown', cardIds: ['c3'] }));
  await expect(page.locator('.mz-task-btn')).toHaveText(['领取', '已领', '领取', '领取']);
  await expect(dot(page)).toHaveCount(1);
  await task(page, 'open3').getByRole('button', { name: '领取' }).click();
  await expect(page.locator('.mz-toast').last()).toHaveText('领取 +100 爪爪币');
  await task(page, 'breakdown1').getByRole('button', { name: '领取' }).click();
  await task(page, 'all').getByRole('button', { name: '领取' }).click();
  await expect(page.locator('.mz-toast').last()).toHaveText('领取 +150 爪爪币');
  await expect(page.locator('.mz-task-btn')).toHaveText(['已领', '已领', '已领', '已领']);
  await expect(dot(page)).toHaveCount(0);
  expect((await savedGame(page))!.daily.claimed).toEqual(['collect1', 'open3', 'breakdown1', 'all']);
});

test('没做完的任务：去开盒、去分解', async ({ page }) => {
  await openApp(page, 'save=mid&route=tasks');
  await task(page, 'open3').getByRole('button', { name: '去开盒' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'open');
  await page.locator('.mz-nav [data-tab="tasks"]').click();
  await task(page, 'breakdown1').getByRole('button', { name: '去分解' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'dex');
});
