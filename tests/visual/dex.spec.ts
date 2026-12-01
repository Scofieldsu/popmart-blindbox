import { expect, test } from '@playwright/test';
import { PHONE, cardsReady, openApp, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const cell = (id: string) => `.mz-dex-cell[data-style="${id}"]`;

test('图鉴截图（中期存档的橘猫系列）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=dex');
  await expect(page.locator('.mz-dex-cell')).toHaveCount(9);
  await cardsReady(page);
  await expect(page).toHaveScreenshot('app-dex.png');
  expect(errors).toEqual([]);
});

test('横幅、角标、版本小方块和保底', async ({ page }) => {
  await openApp(page, 'save=mid&route=dex');
  const banner = page.getByTestId('dex-banner');
  await expect(banner.locator('.mz-dex-prog span')).toHaveText(['7/9', '11/27']);
  await expect(banner.locator('.reward')).toHaveText('集齐日常版奖励：500 爪爪币 + 橘猫限定卡背');
  await expect(page.locator(`${cell('cat-orange-01')} .mz-dex-tag`)).toHaveText(['全版本']);
  await expect(page.locator(`${cell('cat-orange-02')} .mz-dex-tag`)).toHaveText(['×2']);
  await expect(page.locator(`${cell('cat-orange-03')} .mz-dex-tag`)).toHaveText(['稀有']);
  await expect(page.locator(`${cell('cat-orange-02')} .mz-pips i`)).toHaveClass(['d on', 's on gold', 't']);
  await expect(page.locator(`${cell('cat-orange-08')} .mz-dex-none`)).toHaveText('未拥有');
  await expect(page.locator(cell('cat-orange-sp'))).toBeDisabled();
  await expect(page.locator(`${cell('cat-orange-sp')} .mz-dex-name`)).toHaveText('隐藏款 ？？？');
  await expect(page.locator('.mz-dex-pity')).toHaveText('隐藏款保底：橘猫系列再开 3 盒必出');
});

test('换系列；点一格进款式详情，返回回到图鉴', async ({ page }) => {
  await openApp(page, 'save=mid&route=dex');
  await page.locator('[data-screen="dex"] .mz-series [data-series="cat-ragdoll"]').click();
  await expect(page.getByTestId('dex-banner').locator('.bt b')).toHaveText('布偶猫系列');
  await expect(page.locator('.mz-dex-cell.own')).toHaveCount(1);
  await page.locator(cell('cat-ragdoll-01')).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'style');
  expect(await page.evaluate(() => window.__mzApp!.store.snapshot.route)).toEqual({ name: 'style', styleId: 'cat-ragdoll-01', back: 'dex' });
  await page.getByRole('button', { name: '返回' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'dex');
  await expect(page.locator('[data-screen="dex"] .mz-series [aria-selected="true"]')).toHaveText('布偶猫');
});
