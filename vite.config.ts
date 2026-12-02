import preact from '@preact/preset-vite';
import { configDefaults, defineConfig } from 'vitest/config';

/** MZ_BUILD_DEV_PAGES=1：连开发页一起打包到 dist-dev/，给生产包截图测试用（npm run test:visual:preview） */
const devPages = process.env.MZ_BUILD_DEV_PAGES === '1';

export default defineConfig({
  plugins: [preact()],
  build: {
    // scripts/check-bundle.mjs 读它，确认 three 不在入口包里
    manifest: true,
    // 开盒舞台的按需包里是整个 three（压缩后约 610 KB），只在开盒页加载
    chunkSizeWarningLimit: 700,
    ...(devPages && {
      outDir: 'dist-dev',
      rollupOptions: { input: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html'] },
    }),
  },
  optimizeDeps: {
    // 开发页也是入口：启动时一起扫描它们的依赖，免得第一次打开时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'tests/visual/**'],
    environment: 'node',
    passWithNoTests: true,
  },
});
