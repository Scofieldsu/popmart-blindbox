import { expect, test, type Page } from '@playwright/test';
import { PHONE, cardsReady, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const screen = (page: Page) => page.locator('[data-screen="style"]');
const edition = (page: Page, e: string) => page.locator(`.mz-ed[data-edition="${e}"]`);

test('款式详情截图（歪头杀：默认选中拥有的闪耀版金色）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await expect(screen(page).locator('.mz-top h1')).toHaveText('No.02 歪头杀');
  await expect(edition(page, 'shine')).toHaveAttribute('aria-selected', 'true');
  await cardsReady(page);
  await expect(page).toHaveScreenshot('app-style.png');
  expect(errors).toEqual([]);
});

test('版本格和同版本的几张：左右切换；没拥有的版本显示灰卡、按钮置灰', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await expect(page.locator('.mz-ed')).toHaveText(['日常版✓ 拥有 ×3', '闪耀版✓ 金色 23/50', '珍藏版豪华盒开出']);
  await expect(page.locator('.mz-info b')).toHaveText(['★ 普通款', '+30 爪爪币 / 小时', '日常版多 2 张 → 分解 +40']);
  await edition(page, 'daily').click();
  await expect(page.locator('.mz-style-pager span')).toHaveText('1 / 3');
  await page.getByRole('button', { name: '下一张' }).click();
  await expect(page.locator('.mz-style-pager span')).toHaveText('2 / 3');
  await expect(page.locator('.mz-info b').nth(1)).toHaveText('+10 爪爪币 / 小时');
  await edition(page, 'treasure').click();
  await expect(page.locator('.mz-style-none')).toHaveText('未拥有');
  await expect(page.locator('.mz-style-pager')).toHaveCount(0);
  await expect(page.locator('.mz-info b').nth(1)).toHaveText('+40 爪爪币 / 小时');
  await expect(page.getByRole('button', { name: '放上展示墙' })).toBeDisabled();
});

test('分解重复：确认后得币、只留一张', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await page.getByRole('button', { name: '分解重复' }).click();
  const dialog = page.getByTestId('dialog');
  await expect(dialog.locator('h2')).toHaveText('分解 2 张重复卡？');
  await expect(dialog.locator('p')).toHaveText('歪头杀的重复卡换成 40 爪爪币。每个版本至少留一张，墙上的卡不会被分解。');
  await dialog.getByRole('button', { name: '分解' }).click();
  await expect(page.locator('.mz-toast')).toHaveText('分解获得 +40 爪爪币');
  await expect(screen(page).getByTestId('coins')).toHaveText('12,900');
  await expect(edition(page, 'daily')).toHaveText('日常版✓ 拥有');
  await expect(page.getByRole('button', { name: '分解重复' })).toBeDisabled();
  const game = (await savedGame(page))!;
  expect(game.cards.filter(c => c.styleId === 'cat-orange-02').map(c => c.id)).toEqual(['c2', 'c13']);
});

test('取消分解什么都不做', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await page.getByRole('button', { name: '分解重复' }).click();
  await page.getByTestId('dialog').getByRole('button', { name: '取消' }).click();
  await expect(page.getByTestId('dialog')).toHaveCount(0);
  await expect(screen(page).getByTestId('coins')).toHaveText('12,860');
});

test('从展示墙取下、再放上（放到第一个空格）', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await page.getByRole('button', { name: '从展示墙取下' }).click();
  await expect(page.locator('.mz-toast')).toHaveText('已从展示墙取下');
  expect((await savedGame(page))!.wall.slots[1]).toBeNull();
  await page.getByRole('button', { name: '放上展示墙' }).click();
  await expect(page.locator('.mz-toast').last()).toHaveText('已放上展示墙第 2 格');
  expect((await savedGame(page))!.wall.slots[1]).toBe('c13');
  await expect(page.getByRole('button', { name: '从展示墙取下' })).toBeVisible();
});

test('从款式页进设置：返回回到同一个款式页，导航高亮还在图鉴', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await page.getByRole('button', { name: '设置' }).click();
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
  await expect(page.locator('.mz-nav [aria-current="page"]')).toHaveAttribute('data-tab', 'dex');
  await page.getByRole('button', { name: '返回' }).click();
  await expect(page.locator('[data-screen="style"]')).toBeVisible();
  await expect(screen(page).locator('.mz-top h1')).toHaveText('No.02 歪头杀');
  expect(await page.evaluate(() => window.__mzApp!.store.snapshot.route)).toEqual({ name: 'style', styleId: 'cat-orange-02', back: 'dex' });
});

test('没拥有的款式、没开出的隐藏款', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-08');
  await expect(page.locator('.mz-ed')).toHaveText(['日常版普通盒开出', '闪耀版精品盒开出', '珍藏版豪华盒开出']);
  await expect(page.locator('.mz-info b').first()).toHaveText('★★ 稀有款');
  await expect(page.getByRole('button', { name: '分解重复' })).toBeDisabled();
  await page.evaluate(() => window.__mzApp!.store.go({ name: 'style', styleId: 'cat-orange-sp', back: 'dex' }));
  await expect(screen(page).locator('.mz-top h1')).toHaveText('隐藏款 ？？？');
  await expect(screen(page).locator('.mz-card')).toHaveAttribute('data-face', 'locked:cat-orange');
});
