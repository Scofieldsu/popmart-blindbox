import { expect, test, type Page } from '@playwright/test';
import { PHONE, cardsReady, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const screen = (page: Page) => page.locator('[data-screen="wall"]');
const slot = (page: Page, i: number) => page.locator(`[data-screen="wall"] [data-slot="${i}"]`);
const sheet = (page: Page) => page.getByTestId('slot-sheet');
const bubbles = (page: Page) => screen(page).locator('.mz-bubble');

/** 3D 墙画好了（贴图上传并且画过一帧）。降级网格没有 data-ready */
async function wallReady(page: Page): Promise<void> {
  const wall = screen(page).locator('.mz-wall');
  await expect(wall).toHaveAttribute('data-mode', 'webgl');
  await expect(wall).toHaveAttribute('data-ready', 'true');
}

test('展示墙截图（中期存档：6 张卡、气泡、空格和锁着的格子）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await expect(bubbles(page)).toHaveCount(6);
  await expect(page).toHaveScreenshot('app-wall.png');
  expect(errors).toEqual([]);
});

test('收益卡和加成标签', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  const income = screen(page).getByTestId('income');
  await expect(income.locator('.rate b')).toHaveText('+342');
  await expect(income.locator('.mz-collect')).toHaveText('收取 855');
  await expect(income.locator('.offl span').first()).toHaveText('离线已累计 2 小时 30 分');
  await expect(bubbles(page)).toHaveText(['+120', '+90', '+540', '+30', '+25', '+50']);
  await expect(screen(page).locator('.mz-bonus span')).toHaveText(['橘猫系列 4 张同墙 产量 +20%']);
});

test('收取：点按钮或任意气泡都一次收完', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await bubbles(page).nth(2).click();
  await expect(page.locator('.mz-toast')).toHaveText('收取 +855 爪爪币');
  await expect(screen(page).getByTestId('coins')).toHaveText('13,715');
  await expect(bubbles(page)).toHaveCount(0);
  await expect(screen(page).locator('.mz-collect')).toBeDisabled();
  const game = (await savedGame(page))!;
  expect(game.coins).toBe(13_715);
  expect(game.daily.collected).toBe(2);
});

test('空格放一张卡：放满后出现集满加成', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await slot(page, 6).click();
  await expect(sheet(page).locator('h2')).toHaveText('放一张卡到第 7 格');
  await expect(sheet(page).locator('.mz-pick')).toHaveCount(8);
  await expect(sheet(page).locator('.mz-pick').first().locator('span')).toHaveText('+30 / 时');
  await sheet(page).locator('[data-card="c5"]').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(screen(page).locator('.mz-bonus span')).toHaveText(['橘猫系列 5 张同墙 产量 +20%', '集满 7 格 +10%']);
  expect((await savedGame(page))!.wall.slots[6]).toBe('c5');
});

test('有卡的格子：取下、换一张、看详情', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await slot(page, 3).locator('.mz-slot-card').click();
  await expect(sheet(page).locator('h2')).toHaveText('第 4 格 · 伸懒腰');
  await sheet(page).locator('[data-card="c12"]').click();
  expect((await savedGame(page))!.wall.slots[3]).toBe('c12');
  await slot(page, 3).locator('.mz-slot-card').click();
  await expect(sheet(page).locator('h2')).toHaveText('第 4 格 · 揣手面包');
  await sheet(page).getByRole('button', { name: '取下' }).click();
  await expect(slot(page, 3)).toHaveClass(/empty/);
  await slot(page, 0).locator('.mz-slot-card').click();
  await sheet(page).getByRole('button', { name: '看详情' }).click();
  expect(await page.evaluate(() => window.__mzApp!.store.snapshot.route)).toEqual({ name: 'style', styleId: 'cat-orange-01', back: 'wall' });
});

test('点面板外面关掉', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await slot(page, 6).click();
  await page.locator('.mz-sheet-veil').click({ position: { x: 200, y: 60 } });
  await expect(sheet(page)).toHaveCount(0);
});

test('解锁格子：确认后扣币、多一格；币不够时提示还差多少', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await expect(slot(page, 8)).toBeDisabled();
  await slot(page, 7).click();
  await expect(page.getByTestId('dialog').locator('p')).toHaveText('花 5,000 爪爪币解锁第 8 格。');
  await page.getByTestId('dialog').getByRole('button', { name: '解锁' }).click();
  await expect(slot(page, 7)).toHaveClass(/empty/);
  await expect(screen(page).getByTestId('coins')).toHaveText('7,860');
  await expect(slot(page, 8)).toHaveText('解锁10,000');

  await openApp(page, 'save=new&route=wall');
  await wallReady(page);
  await slot(page, 6).click();
  await expect(page.locator('.mz-toast')).toHaveText('还差 1,400 爪爪币');
  await expect(page.getByTestId('dialog')).toHaveCount(0);
});

test('新玩家的墙：空格、橘色的下一格、锁着的价格', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new&route=wall');
  await wallReady(page);
  await expect(slot(page, 0)).toHaveClass(/empty/);
  await expect(slot(page, 6)).toHaveClass(/next/);
  await expect(slot(page, 7)).toBeDisabled();
  await expect(page).toHaveScreenshot('app-wall-new.png');
  expect(errors).toEqual([]);
});

test('?gl=0：展示墙用 CSS 网格', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=wall&gl=0');
  const wall = screen(page).locator('.mz-wall');
  await expect(wall).toHaveAttribute('data-mode', 'css');
  await expect(wall.locator('.mz-wall-grid')).toHaveCount(1);
  await cardsReady(page);
  await expect(bubbles(page)).toHaveCount(6);
  await expect(page).toHaveScreenshot('app-wall-fallback.png');
  expect(errors).toEqual([]);
});

test('GPU 上下文丢了：展示墙自己重建回 3D', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-screen="wall"] canvas.mzw-gl')!;
    canvas.dataset.old = '1';
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(page.locator('[data-screen="wall"] canvas.mzw-gl:not([data-old])')).toHaveCount(1);
  await expect(page.locator('[data-screen="wall"] canvas[data-old]')).toHaveCount(0);
  await wallReady(page);
});
