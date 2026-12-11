import { expect, test, type Page } from '@playwright/test';

const SHOTS = [
  { name: 'breeds', query: 'shot=breeds' },
  { name: 'v2-breeds', query: 'shot=v2-breeds' },
  { name: 'actions', query: 'shot=actions' },
  { name: 'clothes', query: 'shot=clothes' },
  { name: 'icons', query: 'shot=icons' },
  { name: 'closeup', query: 'shot=closeup' },
  { name: 'room', query: 'shot=room' },
];

test.use({ viewport: { width: 390, height: 844 } });

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    errors.push(m.text());
  });
  return errors;
}

test('宠物画廊的截图列表和 PET_SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/pets.html?shot=breeds');
  await expect.poll(() => page.evaluate(() => window.__PET_SHOTS__)).toEqual(SHOTS.map(s => s.query));
});

for (const shot of SHOTS) {
  test(`宠物画廊 ${shot.name}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/dev/pets.html?${shot.query}`);
    await expect(page.locator('#shot')).toHaveAttribute('data-ready', 'true');
    await expect(page).toHaveScreenshot(`pets-lab-${shot.name}.png`);
    expect(errors).toEqual([]);
  });
}
