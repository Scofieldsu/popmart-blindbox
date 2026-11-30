import { expect, test } from '@playwright/test';

/** 和 dev/shots.ts 的 SHOTS 一一对应，第一个测试会核对 */
const SHOT_IDS = [
  'daily-n', 'daily-r', 'daily-sp', 'shine-silver', 'shine-gold', 'tr-base', 'tr-fur', 'tr-auto', 'tr-one',
  'locked', 'back-daily', 'back-shine', 'back-treasure', 'back-limited', 'placeholder-daily', 'placeholder-fur',
];

test('截图列表和画廊里的 SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/gallery.html?shot=daily-n');
  await expect.poll(() => page.evaluate(() => window.__SHOT_IDS__)).toEqual(SHOT_IDS);
});

for (const id of SHOT_IDS) {
  test(`卡面截图 ${id}`, async ({ page }) => {
    await page.goto(`/dev/gallery.html?shot=${id}`);
    await expect(page.locator('#shot .mz-card')).toHaveCount(1);
    await expect(page.locator('#shot .mz-card:not([data-ready="true"])')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(page.locator('#shot')).toHaveScreenshot(`${id}.png`);
  });
}

test('完整画廊：41 张卡都画好，没有报错', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    // 缺图（404）是正常路径，浏览器会打印 Failed to load resource
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/dev/gallery.html');
  await expect(page.locator('.mz-card')).toHaveCount(41);
  // 等到没有一张卡还没画好（而不是只等第一张）
  await expect(page.locator('.mz-card:not([data-ready="true"])')).toHaveCount(0);
  expect(errors).toEqual([]);
});
