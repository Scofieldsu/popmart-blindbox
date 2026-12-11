import { expect, test, type Page } from '@playwright/test';
import { PHONE, openApp, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

/** 舞台建好了（three 的按需包加载完、字体就绪、盒子画上） */
async function stageReady(page: Page, mode: 'webgl' | '2d' = 'webgl'): Promise<void> {
  const wrap = page.locator('.mz-stage-wrap');
  await expect(wrap).toHaveAttribute('data-stage', 'ready');
  await expect(wrap).toHaveAttribute('data-mode', mode);
  // 等两帧，让 renderFrame 画的那一帧上屏
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const button = (page: Page) => page.locator('.mz-open-btn');

test('新玩家：普通盒、用免费券开盒（剩 3），提示免费开 3 盒', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new');
  await stageReady(page);
  await expect(page.locator('.mz-tiers [aria-selected="true"]')).toHaveAttribute('data-tier', 'basic');
  await expect(page.locator('.mz-tiers [data-tier="basic"] .ticket')).toHaveText('券 ×3');
  await expect(button(page)).toHaveText('用免费券开盒（剩 3）');
  await expect(page.locator('.mz-hint')).toHaveText('免费开 3 盒');
  await expect(page.locator('.mz-pity')).toHaveText('隐藏款保底：再开 40 盒必出');
  await expect(page).toHaveScreenshot('app-open-new.png');
  expect(errors).toEqual([]);
});

test('档位标签：换档后按钮跟着变；币不够时置灰显示还差多少', async ({ page }) => {
  await openApp(page, 'save=new');
  await page.locator('.mz-tiers [data-tier="premium"]').click();
  await expect(button(page)).toHaveText('开盒 · 300 爪爪币');
  await expect(page.locator('.mz-hint')).toHaveCount(0);
  await page.locator('.mz-tiers [data-tier="deluxe"]').click();
  await expect(button(page)).toHaveText('还差 200 爪爪币');
  await expect(button(page)).toBeDisabled();
});

test('在舞台上左右滑动换档', async ({ page }) => {
  await openApp(page, 'save=mid');
  const box = (await page.getByTestId('swipe').boundingBox())!;
  const y = box.y + box.height / 2;
  const drag = async (from: number, to: number) => {
    await page.mouse.move(from, y);
    await page.mouse.down();
    await page.mouse.move(to, y, { steps: 5 });
    await page.mouse.up();
  };
  await drag(300, 100);
  await expect(page.locator('[data-screen="open"]')).toHaveAttribute('data-tier', 'premium');
  await expect(button(page)).toHaveText('用免费券开盒（剩 1）');
  await drag(300, 100);
  await expect(page.locator('[data-screen="open"]')).toHaveAttribute('data-tier', 'deluxe');
  await drag(100, 300);
  await expect(page.locator('[data-screen="open"]')).toHaveAttribute('data-tier', 'premium');
});

test('系列标签：保底进度跟着系列走；图鉴和开盒页共用选中的系列', async ({ page }) => {
  await openApp(page, 'save=mid');
  await expect(page.locator('.mz-series button')).toHaveText(['橘猫', '布偶猫', '英短蓝猫', '暹罗猫', '喵喵甜品屋Q版', '喵侠传Q版', '喵喵上班族Q版', '缅因猫', '阿比西尼亚猫', '德文猫']);
  await expect(page.locator('.mz-pity')).toHaveText('隐藏款保底：再开 3 盒必出');
  await page.locator('.mz-series [data-series="cat-ragdoll"]').click();
  await expect(page.locator('.mz-pity')).toHaveText('隐藏款保底：再开 39 盒必出');
  expect(await page.evaluate(() => window.__mzApp!.store.snapshot.seriesId)).toBe('cat-ragdoll');
});

test('动物切换：猫、狗和其他宠物各显示自己的系列', async ({ page }) => {
  await openApp(page, 'save=mid');
  await page.getByRole('button', { name: '猫 ▾' }).click();
  const menu = page.getByRole('menu', { name: '动物' });
  await expect(menu.getByRole('menuitem')).toHaveText(['猫✓', '狗', '其他宠物']);
  await menu.getByRole('menuitem', { name: '狗' }).click();
  await expect(page.getByRole('button', { name: '狗 ▾' })).toBeVisible();
  await expect(page.locator('.mz-series button')).toHaveCount(7);
  await page.getByRole('button', { name: '狗 ▾' }).click();
  await page.getByRole('menuitem', { name: '其他宠物' }).click();
  await expect(page.locator('.mz-series button')).toHaveCount(4);
  await expect(page.getByRole('button', { name: '其他宠物 ▾' })).toBeVisible();
});

test('动物菜单盖住导航：点导航那块也只是关菜单；Esc、切页都会关掉', async ({ page }) => {
  await openApp(page, 'save=mid');
  const menu = page.getByRole('menu', { name: '动物' });
  await page.getByRole('button', { name: '猫 ▾' }).click();
  await expect(menu).toBeVisible();
  // 纱罩在导航（z 20）之上：点导航区域只会关菜单，不会切页
  expect(await page.evaluate(() => String(document.elementFromPoint(200, 800)?.classList))).toContain('mz-menu-veil');
  await page.locator('.mz-menu-veil').click({ position: { x: 200, y: 800 } });
  await expect(menu).toHaveCount(0);
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'open');
  // Esc 关掉
  await page.getByRole('button', { name: '猫 ▾' }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  // 菜单开着时切页（开盒页只是藏起来不卸载）：回来菜单不再开着
  await page.getByRole('button', { name: '猫 ▾' }).click();
  await expect(menu).toBeVisible();
  await page.evaluate(() => window.__mzApp!.store.go({ name: 'dex' }));
  await expect(menu).toHaveCount(0);
  await page.locator('.mz-nav [data-tab="open"]').click();
  await expect(page.locator('[data-screen="open"]')).toBeVisible();
  await expect(menu).toHaveCount(0);
});

test('豪华盒截图（有券的精品盒标签上有角标）', async ({ page }) => {
  await openApp(page, 'save=mid');
  await page.locator('.mz-tiers [data-tier="deluxe"]').click();
  await stageReady(page);
  await expect(page).toHaveScreenshot('app-open-deluxe.png');
});

test('?gl=0：舞台用 2D', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&gl=0');
  await stageReady(page, '2d');
  await expect(page.locator('.mz-stage-wrap .mzo-2d')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('GPU 上下文丢了：待机停在开盒页也会自己重建回 3D（不用切页）', async ({ page }) => {
  await openApp(page, 'save=mid');
  await stageReady(page);
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.mz-stage-wrap canvas.mzo-gl')!;
    canvas.dataset.old = '1';
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  // 重建后是一块新画布：旧画布的标记不在了，也没有留着 2D
  await expect(page.locator('.mz-stage-wrap canvas.mzo-gl:not([data-old])')).toHaveCount(1);
  await expect(page.locator('.mz-stage-wrap canvas[data-old]')).toHaveCount(0);
  await expect(page.locator('.mz-stage-wrap .mzo-2d')).toHaveCount(0);
  await stageReady(page);
});
