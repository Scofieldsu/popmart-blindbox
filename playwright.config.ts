import { defineConfig } from '@playwright/test';

/** 卡面截图测试：用本机 Chrome 打开开发画廊的单卡模式，和 tests/visual/__screenshots__ 里的基准图比对 */
export default defineConfig({
  testDir: 'tests/visual',
  testMatch: '**/*.spec.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{arg}{ext}',
  fullyParallel: true,
  reporter: 'list',
  timeout: 60_000,
  expect: {
    timeout: 15_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, threshold: 0.2, animations: 'disabled', caret: 'hide' },
  },
  use: {
    baseURL: 'http://localhost:5199',
    channel: 'chrome',
    viewport: { width: 420, height: 560 },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    locale: 'zh-CN',
    // 无限循环的 CSS 动画（边框旋转、锁定卡脉动）不能让截图时有时无
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npx vite --port 5199 --strictPort',
    url: 'http://localhost:5199/dev/gallery.html',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
