import { expect, type Page } from '@playwright/test';
import type { SaveState } from '../../src/engine/state';

/** 手机竖屏（设计文档 §6）；页面截图用 DPR 1，基准图小一些 */
export const PHONE = { width: 390, height: 844 };

/** 打开开发版 App：时间固定在 2026-12-01 10:00、随机数种子固定，等启动完、字体加载完 */
export async function openApp(page: Page, query = ''): Promise<void> {
  await page.goto(`/dev/app.html?now=fixed&seed=1&${query}`);
  await page.waitForFunction(() => window.__mzApp !== undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** 页面上的卡都画好了（包括流光遮罩） */
export async function cardsReady(page: Page): Promise<void> {
  await expect(page.locator('.mz-card:not([data-ready="true"])')).toHaveCount(0);
}

/** 等存档队列写完，读出主存档（?kv=memory） */
export async function savedGame(page: Page): Promise<SaveState | null> {
  return page.evaluate(async () => {
    await window.__mzApp!.queue.idle();
    const raw = window.__mzDev!.kv.data?.['mengzhua.save.main'];
    return raw ? (JSON.parse(raw) as SaveState) : null;
  });
}

/** 收集页面报错；缺图的 404 不算（第 7 阶段之前大部分照片都没有），allow 里是这个用例预期会有的报错 */
export function watchErrors(page: Page, allow: readonly RegExp[] = []): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (text.startsWith('Failed to load resource') || allow.some(r => r.test(text))) return;
    errors.push(text);
  });
  return errors;
}
