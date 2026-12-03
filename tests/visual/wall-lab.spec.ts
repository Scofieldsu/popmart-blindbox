import { expect, test, type Page } from '@playwright/test';

/** 和 dev/wall.tsx 的 WALL_SHOTS 一一对应 */
const SHOTS = [
  { name: 'scrolled', query: 'shot=scrolled' },
  { name: 'empty', query: 'shot=empty' },
  { name: 'closeup', query: 'shot=closeup' },
];

test.use({ viewport: { width: 390, height: 844 } });

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (m.text().startsWith('Failed to load resource') && /\/assets\/content\/[^?]+\.webp$/.test(m.location().url)) return;
    errors.push(m.text());
  });
  return errors;
}

test('展示墙实验室的截图列表和 WALL_SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/wall.html?shot=closeup');
  await expect.poll(() => page.evaluate(() => window.__WALL_SHOTS__)).toEqual(SHOTS.map(s => s.query));
});

for (const shot of SHOTS) {
  test(`展示墙实验室 ${shot.name}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/dev/wall.html?${shot.query}`);
    await expect(page.locator('#shot')).toHaveAttribute('data-ready', 'true');
    // 再画一帧再拍：按需循环的那一帧可能已经合成完，画布上会空
    await page.evaluate(() => window.__wallLab!.scene.renderFrame());
    expect(await page.evaluate(() => window.__wallLab!.scene.mode)).toBe('webgl');
    await expect(page).toHaveScreenshot(`wall-lab-${shot.name}.png`);
    expect(errors).toEqual([]);
  });
}
