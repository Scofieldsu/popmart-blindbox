import { expect, test, type Page } from '@playwright/test';

const TIERS = ['basic', 'premium', 'deluxe'];
const RARITIES = ['n', 'r', 'sp'];
const TAUS = [0.6, 1.2, 1.9, 3.6];
/** 和 dev/openingShots.ts 的 OPENING_SHOTS 一一对应，第一个测试会核对 */
const SHOTS = [
  ...TIERS.map(t => ({ name: `idle-${t}`, query: `shot=idle-${t}` })),
  ...TIERS.flatMap(t => RARITIES.flatMap(r => TAUS.map(tau => ({ name: `${t}-${r}-${tau}`, query: `shot=${t}-${r}&tau=${tau}` })))),
  ...([['n', 0.6], ['r', 1.2], ['sp', 1.9], ['sp', 3.6]] as const).map(([r, tau]) => ({ name: `fallback-${r}-${tau}`, query: `shot=fallback-${r}&tau=${tau}` })),
];

/** 小视口（竖屏手机比例）：43 张基准图加起来不大 */
test.use({ viewport: { width: 270, height: 400 } });

/** 收集报错；只有还没画的内容图（assets/content 下的 404）是正常路径 */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (m.text().startsWith('Failed to load resource') && /\/assets\/content\/[^?]+\.webp$/.test(m.location().url)) return;
    errors.push(`${m.text()} (${m.location().url})`);
  });
  return errors;
}

test('截图列表和实验室里的 OPENING_SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/opening.html?shot=idle-basic');
  await expect.poll(() => page.evaluate(() => window.__OPENING_SHOTS__)).toEqual(SHOTS.map(s => s.query));
  expect(SHOTS.length).toBe(43);
});

for (const shot of SHOTS) {
  test(`开盒截图 ${shot.name}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/dev/opening.html?${shot.query}`);
    // 实验室画失败时会打上 data-error：看到就带着原因立刻失败，不干等超时
    await page.locator('#shot[data-ready="true"], #shot[data-error]').waitFor({ timeout: 15_000 });
    const error = await page.locator('#shot').getAttribute('data-error');
    if (error !== null) throw new Error(`开盒实验室画不出这一帧：${error}`);
    expect(await page.evaluate(() => window.__openingLab!.stage.mode)).toBe(shot.name.startsWith('fallback-') ? '2d' : 'webgl');
    await expect(page).toHaveScreenshot(`opening-${shot.name}.png`);
    expect(errors).toEqual([]);
  });
}

test.describe('开盒实验室', () => {
  test.use({ viewport: { width: 900, height: 760 } });

  test('WebGL 上下文丢失：换成 2D 接着播完，触感时刻各发一次', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/dev/opening.html');
    await expect(page.locator('.lab-stage[data-mode="webgl"]')).toHaveCount(1);
    await page.getByRole('button', { name: '开盒', exact: true }).click();
    await expect(page.locator('.lab-log')).toContainText('unlock');
    await page.getByRole('button', { name: '模拟 WebGL 上下文丢失' }).click();
    await expect(page.locator('.lab-stage[data-mode="2d"]')).toHaveCount(1);
    await expect(page.locator('.lab-log')).toContainText('done', { timeout: 15_000 });
    const cues = (await page.locator('.lab-log li').allTextContents()).map(l => l.trim().split(/\s+/)[1]);
    expect(cues).toEqual(['shake', 'unlock', 'flash', 'done']);
    expect(errors).toEqual([]);
  });

  test('暂停时点舞台跳过：只补发 flash，取消暂停后播完', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/dev/opening.html');
    await expect(page.locator('.lab-stage[data-mode="webgl"]')).toHaveCount(1);
    await page.getByLabel('暂停').check();
    await page.getByRole('button', { name: '开盒', exact: true }).click();
    await expect(page.locator('.lab-log')).toContainText('shake');
    await page.locator('.lab-stage').click();
    await expect(page.locator('.lab-log')).toContainText('flash');
    await page.getByLabel('暂停').uncheck();
    await expect(page.locator('.lab-log')).toContainText('done', { timeout: 15_000 });
    const cues = (await page.locator('.lab-log li').allTextContents()).map(l => l.trim().split(/\s+/)[1]);
    expect(cues).toEqual(['shake', 'flash', 'done']);
    expect(errors).toEqual([]);
  });
});
