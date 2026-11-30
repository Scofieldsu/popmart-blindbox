import preact from '@preact/preset-vite';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [preact()],
  optimizeDeps: {
    // 画廊是第二个页面：启动时一起扫描它的依赖，免得第一次打开画廊时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'tests/visual/**'],
    environment: 'node',
    passWithNoTests: true,
  },
});
