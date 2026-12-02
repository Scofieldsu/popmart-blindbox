import { defineConfig } from '@playwright/test';

/**
 * 截图测试用的 Vite 端口。reuseExistingServer 会直接复用已经占着这个端口的服务器（可能是另一份检出），
 * 所以同时开着别的开发服务器时用 MZ_VISUAL_PORT 换一个端口
 */
const port = Number(process.env.MZ_VISUAL_PORT ?? 5199);
/** MZ_VISUAL_PREVIEW=1：对 dist-dev/ 里的生产包跑（npm run test:visual:preview 先打包再设它）；不复用已有的服务器，免得测到开发服务器 */
const preview = process.env.MZ_VISUAL_PREVIEW === '1';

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
    baseURL: `http://localhost:${port}`,
    channel: 'chrome',
    viewport: { width: 420, height: 560 },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    locale: 'zh-CN',
    // 无限循环的 CSS 动画（边框旋转、锁定卡脉动）不能让截图时有时无
    reducedMotion: 'reduce',
  },
  webServer: {
    command: preview ? `npx vite preview --outDir dist-dev --port ${port} --strictPort` : `npx vite --port ${port} --strictPort`,
    url: `http://localhost:${port}/dev/gallery.html`,
    reuseExistingServer: !preview,
    timeout: 60_000,
  },
});
