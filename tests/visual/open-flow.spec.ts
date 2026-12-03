import { expect, test, type Page } from '@playwright/test';
import { PHONE, cardsReady, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const screen = (page: Page) => page.locator('[data-screen="open"]');
const result = (page: Page) => page.getByTestId('result');

async function openOnce(page: Page): Promise<void> {
  await expect(page.locator('.mz-stage-wrap')).toHaveAttribute('data-stage', 'ready');
  await page.locator('.mz-open-btn').click();
  await expect(result(page)).toBeVisible({ timeout: 10_000 });
}

test('结果页截图（系统减少动态效果：不播动画，大卡直接出来）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new');
  await openOnce(page);
  await expect(result(page)).toHaveAttribute('data-veiled', 'true');
  await expect(page.locator('.mz-app')).toHaveClass(/immersive/);
  await expect(page.locator('.mz-open-ui')).toHaveCSS('opacity', '0');
  const game = (await savedGame(page))!;
  expect(game.cards).toHaveLength(1);
  expect(game.tickets.basic).toBe(2);
  await expect(page.locator('.mz-result-info b')).toContainText(/\S/);
  await expect(page.locator('.mz-new')).toHaveText('NEW');
  await cardsReady(page);
  await expect(page).toHaveScreenshot('app-open-result.png');
  expect(errors).toEqual([]);
});

test('结果页按钮：放上展示墙（之后显示已在展示墙）、看图鉴回到导航', async ({ page }) => {
  await openApp(page, 'save=new');
  await openOnce(page);
  await page.getByRole('button', { name: '放上展示墙' }).click();
  await expect(page.locator('.mz-toast')).toHaveText('已放上展示墙第 1 格');
  await expect(page.getByRole('button', { name: '已在展示墙' })).toBeDisabled();
  const game = (await savedGame(page))!;
  expect(game.wall.slots[0]).toBe(game.cards[0]!.id);
  await page.getByRole('button', { name: '看图鉴' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'dex');
  await expect(page.locator('.mz-app')).not.toHaveClass(/immersive/);
  await page.locator('.mz-nav [data-tab="open"]').click();
  await expect(screen(page)).toHaveAttribute('data-phase', 'idle');
  await expect(page.locator('.mz-open-btn')).toHaveText('用免费券开盒（剩 2）');
});

test('再开一次、关闭：再开一次直接开下一盒，× 回到待机', async ({ page }) => {
  await openApp(page, 'save=new');
  await openOnce(page);
  const first = await page.locator('.mz-result .mz-card').getAttribute('data-face');
  await page.getByRole('button', { name: '再开一次' }).click();
  await expect.poll(async () => (await savedGame(page))!.cards.length).toBe(2);
  await expect(result(page)).toBeVisible();
  expect(await page.locator('.mz-result .mz-card').getAttribute('data-face')).not.toBe(first);
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(result(page)).toHaveCount(0);
  await expect(screen(page)).toHaveAttribute('data-phase', 'idle');
  await expect(page.locator('.mz-app')).not.toHaveClass(/immersive/);
  await expect(page.locator('.mz-open-btn')).toHaveText('用免费券开盒（剩 1）');
});

test('展示墙满了：放上展示墙改成跳到展示墙页，提示先腾格子', async ({ page }) => {
  await openApp(page, 'save=mid');
  // 中期存档解锁了 7 格、放了 6 张，把第 7 格也放上
  await page.evaluate(() => window.__mzApp!.store.dispatch({ type: 'placeOnWall', slot: 6, cardId: 'c1' }));
  await openOnce(page);
  await page.getByRole('button', { name: '放上展示墙' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'wall');
  await expect(page.locator('.mz-toast')).toHaveText('展示墙没有空格了，先取下一张或解锁新格子');
});

test('沉浸时导航和开盒页的控件 inert，结果页的按钮照常能点', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new');
  await openOnce(page);
  await expect(page.locator('.mz-nav')).toHaveAttribute('inert');
  await expect(page.locator('.mz-open-ui')).toHaveAttribute('inert');
  await page.getByRole('button', { name: '放上展示墙' }).click();
  await expect(page.locator('.mz-toast')).toHaveText('已放上展示墙第 1 格');
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(page.locator('.mz-nav')).not.toHaveAttribute('inert');
  await expect(page.locator('.mz-open-ui')).not.toHaveAttribute('inert');
  expect(errors).toEqual([]);
});

test('放上展示墙连点两下：只放一次，只弹一条成功提示', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new');
  await openOnce(page);
  // 两次点击落在同一次渲染里：第二次来的时候存档还没写完
  await page.getByRole('button', { name: '放上展示墙' }).evaluate(el => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });
  await expect(page.locator('.mz-toast')).toHaveText(['已放上展示墙第 1 格']);
  await expect(page.getByRole('button', { name: '已在展示墙' })).toBeDisabled();
  const game = (await savedGame(page))!;
  expect(game.wall.slots.filter(Boolean)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('集齐庆祝等结果页关掉再弹', async ({ page }) => {
  await openApp(page, 'save=new');
  await openOnce(page);
  await page.evaluate(() => window.__mzApp!.store.celebrate({ kind: 'daily', seriesId: 'cat-orange', coins: 500 }));
  await expect(page.getByTestId('celebration')).toBeHidden();
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(page.getByTestId('celebration')).toBeVisible();
});

test.describe('播放开盒动画', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('存档先写好再播；三个时刻震动（普通盒没有开锁）；播完出结果页、舞台随后暂停', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, 'save=new');
    await expect(page.locator('.mz-stage-wrap')).toHaveAttribute('data-stage', 'ready');
    await page.locator('.mz-open-btn').click();
    await expect(screen(page)).toHaveAttribute('data-phase', 'playing');
    expect((await savedGame(page))!.cards).toHaveLength(1);
    await expect(result(page)).toBeVisible({ timeout: 10_000 });
    await expect(result(page)).toHaveAttribute('data-veiled', 'false');
    await expect(result(page)).toHaveAttribute('data-settled', 'true');
    expect(await page.evaluate(() => window.__mzDev!.haptics)).toEqual(['medium', 'heavy']);
    expect(errors).toEqual([]);
  });

  test('豪华盒多一次开锁震动；关了震动反馈就不震', async ({ page }) => {
    await openApp(page, 'save=mid');
    await page.locator('.mz-tiers [data-tier="deluxe"]').click();
    await openOnce(page);
    expect(await page.evaluate(() => window.__mzDev!.haptics)).toEqual(['medium', 'light', 'heavy']);
    await page.getByRole('button', { name: '关闭' }).click();
    await page.evaluate(() => window.__mzApp!.store.dispatch({ type: 'updateSettings', patch: { haptics: false } }));
    await page.locator('.mz-tiers [data-tier="basic"]').click();
    await openOnce(page);
    expect(await page.evaluate(() => window.__mzDev!.haptics)).toHaveLength(3);
  });

  test('播放中点屏幕任意处：直接跳到翻面', async ({ page }) => {
    await openApp(page, 'save=new');
    await expect(page.locator('.mz-stage-wrap')).toHaveAttribute('data-stage', 'ready');
    await page.locator('.mz-open-btn').click();
    await expect(screen(page)).toHaveAttribute('data-phase', 'playing');
    await page.getByTestId('skip').click({ position: { x: 200, y: 300 } });
    await expect(result(page)).toBeVisible({ timeout: 1500 });
    await expect(result(page)).toHaveAttribute('data-veiled', 'false');
  });

  test('设置里跳过开盒动画：直接出结果页，大卡自己翻一次面', async ({ page }) => {
    await openApp(page, 'save=new');
    await page.evaluate(() => window.__mzApp!.store.dispatch({ type: 'updateSettings', patch: { skipAnimation: true } }));
    await page.evaluate(() => {
      const seen: boolean[] = [];
      (window as unknown as { __flips: boolean[] }).__flips = seen;
      new MutationObserver(() => {
        const card = document.querySelector('.mz-result .mz-card');
        if (card && seen.at(-1) !== card.classList.contains('mz-flipped')) seen.push(card.classList.contains('mz-flipped'));
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    });
    await openOnce(page);
    await expect(result(page)).toHaveAttribute('data-veiled', 'true');
    await expect(page.locator('.mz-result .mz-card')).not.toHaveClass(/mz-flipped/);
    expect(await page.evaluate(() => (window as unknown as { __flips: boolean[] }).__flips)).toEqual([true, false]);
    expect(await page.evaluate(() => window.__mzDev!.haptics)).toEqual([]);
  });
});
