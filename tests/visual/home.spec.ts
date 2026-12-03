import { expect, test } from '@playwright/test';
import { PHONE, openApp, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

test('空房间：没有宠物，提示去集齐', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new&route=home');
  await expect(page.locator('[data-screen="home"]')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByText('集齐任意系列 9 款日常版，就能领养一只宠物')).toBeVisible();
  await expect(page.locator('[data-pet]')).toHaveCount(0);
  await expect(page).toHaveScreenshot('app-home-empty.png');
  expect(errors).toEqual([]);
});

test('三只宠物和玩具', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=pets&route=home');
  await expect(page.locator('[data-screen="home"]')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('[data-pet]')).toHaveCount(3);
  await expect(page.locator('[data-toy]')).toHaveCount(4);
  await expect(page).toHaveScreenshot('app-home-pets.png');
  expect(errors).toEqual([]);
});

test('点宠物打开面板', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=pets&route=home');
  await page.locator('[data-pet="cat-orange"]').click();
  await expect(page.getByTestId('pet-panel')).toBeVisible();
  await expect(page.getByTestId('pet-panel')).toContainText('橘子');
  await expect(page.getByTestId('pet-panel')).toContainText('摸摸 2/3');
  await expect(page).toHaveScreenshot('app-home-panel.png');
  expect(errors).toEqual([]);
});

test('换装页', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=pets&route=dress:cat-orange');
  await expect(page.locator('[data-screen="dress"]')).toHaveAttribute('data-ready', 'true');
  await page.getByRole('button', { name: '颈饰' }).click();
  await expect(page.getByText('条纹围巾')).toBeVisible();
  await expect(page).toHaveScreenshot('app-dress.png');
  expect(errors).toEqual([]);
});

for (const tab of ['wear', 'toy', 'snack'] as const) {
  test(`商店 ${tab}`, async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, `save=pets&route=shop:${tab}`);
    await expect(page.locator('[data-screen="shop"]')).toHaveAttribute('data-tab', tab);
    await expect(page).toHaveScreenshot(`app-shop-${tab}.png`);
    expect(errors).toEqual([]);
  });
}

test('领养页直接看到打开后的宠物', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=adopt&route=adopt:cat-sweets');
  await expect(page.locator('[data-screen="adopt"]')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByLabel('宠物名字')).toHaveValue('团子');
  await expect(page).toHaveScreenshot('app-adopt.png');
  expect(errors).toEqual([]);
});
