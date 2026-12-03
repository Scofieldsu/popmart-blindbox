import { expect, test, type Page } from '@playwright/test';

/** 和 dev/shots.ts 的 SHOTS 一一对应，第一个测试会核对 */
const SHOT_IDS = [
  'daily-n', 'daily-r', 'daily-sp', 'shine-silver', 'shine-gold', 'tr-base', 'tr-fur', 'tr-auto', 'tr-one',
  'locked', 'back-daily', 'back-shine', 'back-treasure', 'back-limited', 'placeholder-daily', 'placeholder-fur',
];

/** 和 dev/shots.ts 的 VARIANT_SHOTS 一一对应：翻面、关掉效果层 */
const VARIANT_SHOT_IDS = ['flip-daily-n', 'flip-shine-gold', 'nofx-shine-gold', 'nofx-tr-one'];

async function shoot(page: Page, id: string, name = `${id}.png`): Promise<void> {
  await page.goto(`/dev/gallery.html?shot=${id}`);
  await expect(page.locator('#shot .mz-card')).toHaveCount(1);
  await expect(page.locator('#shot .mz-card:not([data-ready="true"])')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#shot')).toHaveScreenshot(name);
}

test('截图列表和画廊里的 SHOTS、VARIANT_SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/gallery.html?shot=daily-n');
  await expect.poll(() => page.evaluate(() => window.__SHOT_IDS__)).toEqual(SHOT_IDS);
  await expect.poll(() => page.evaluate(() => window.__VARIANT_SHOT_IDS__)).toEqual(VARIANT_SHOT_IDS);
});

for (const id of [...SHOT_IDS, ...VARIANT_SHOT_IDS]) {
  test(`卡面截图 ${id}`, async ({ page }) => {
    await shoot(page, id);
  });
}

test('卡面截图 error：画不出来的卡显示「卡面加载失败」，data-state 是 error', async ({ page }) => {
  await page.goto('/dev/gallery.html?shot=error');
  const card = page.locator('#shot .mz-card');
  await expect(card).toHaveAttribute('data-state', 'error');
  await expect(card).toHaveAttribute('aria-label', '卡片');
  await expect(card.locator('.mz-error')).toHaveText('卡面加载失败');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#shot')).toHaveScreenshot('error.png');
});

test.describe('高像素比（DPR 3）', () => {
  test.use({ deviceScaleFactor: 3 });

  test('卡面截图 dpr3-tr-one', async ({ page }) => {
    await shoot(page, 'tr-one', 'dpr3-tr-one.png');
  });
});

test('完整画廊：47 张卡都画好，没有报错', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    // 缺图（404）是正常路径，浏览器会打印 Failed to load resource
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/dev/gallery.html');
  await expect(page.locator('.mz-card')).toHaveCount(47);
  // 等到没有一张卡还没画好（而不是只等第一张）。47 = 原来 41 张，加上 3 个 Q 版系列各一张限定卡背和一张未开出的隐藏款
  await expect(page.locator('.mz-card:not([data-ready="true"])')).toHaveCount(0);
  await expect(page.locator('.mz-card[data-state="ready"]')).toHaveCount(47);
  expect(errors).toEqual([]);
});
