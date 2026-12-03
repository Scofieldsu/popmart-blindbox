import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SERIES } from '../src/content';
import { parseWebpSize } from '../scripts/lib/webp.ts';

/**
 * 待生成清单清空（[]）时，下面的测试要求 70 张全部在磁盘上，尺寸也要对。
 * 第 7b 阶段每导入一张，`content:import` 会从 content-src/pending.json 删掉对应路径。
 * 清单里不许有已经存在的文件，清单外的应有图也不许缺。
 */
const PENDING_FILE = 'content-src/pending.json';
/** 源图上限。12 张约 3.4 MB，70 张按同样密度约 20 MB，40 MB 用来挡住误提交的大 PNG。 */
const SOURCE_BUDGET = 40 * 1024 * 1024;
/**
 * public/assets 上限（图片 + 字体子集）。12 张 WebP 约 0.7 MB，满编 70 张按单张 200 KB 约 14 MB，字体子集不到 1 MB。
 * 24 MB 留给这些文件。APK 目标是 60 MB，还要放 JS、壳和余量。
 */
const PUBLIC_ASSET_BUDGET = 24 * 1024 * 1024;

function expected(): { path: string; width: number; height: number }[] {
  const items: { path: string; width: number; height: number }[] = [];
  for (const s of SERIES) {
    items.push({ path: s.furImage, width: 768, height: 768 });
    for (const st of s.styles) items.push({ path: st.image, width: 768, height: 1024 });
  }
  return items;
}

function dirSize(dir: string): number {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    n += st.isDirectory() ? dirSize(p) : st.size;
  }
  return n;
}

describe('内容图完整性', () => {
  it('缺图必须写在待生成清单里；清单清空就等于 70 张齐了', () => {
    const pending = JSON.parse(readFileSync(PENDING_FILE, 'utf8')) as string[];
    expect(pending).toEqual([...pending].sort());
    expect(new Set(pending).size).toBe(pending.length);
    const pendingSet = new Set(pending);
    const items = expected();
    expect(items).toHaveLength(70);
    const expectedPaths = new Set(items.map(i => i.path));
    for (const p of pending) expect(expectedPaths.has(p), p).toBe(true);
    for (const item of items) {
      const file = `public/${item.path}`;
      const exists = existsSync(file);
      if (pendingSet.has(item.path)) {
        expect(exists, `${item.path} 还在待生成清单里，文件却已经有了`).toBe(false);
      } else {
        expect(exists, `${item.path} 不在待生成清单里`).toBe(true);
        const size = parseWebpSize(readFileSync(file));
        expect(size.width, item.path).toBe(item.width);
        expect(size.height, item.path).toBe(item.height);
      }
    }
  });

  it('已入库的源图是 JPEG，体积留在 APK 预算里', () => {
    expect(dirSize('content-src')).toBeLessThanOrEqual(SOURCE_BUDGET);
    expect(dirSize('public/assets')).toBeLessThanOrEqual(PUBLIC_ASSET_BUDGET);
    const pending = new Set(JSON.parse(readFileSync(PENDING_FILE, 'utf8')) as string[]);
    for (const item of expected()) {
      if (pending.has(item.path)) continue;
      const jpg = item.path.replace(/^assets\/content\//, 'content-src/').replace(/\.webp$/, '.jpg');
      const buf = readFileSync(jpg);
      expect(buf[0], jpg).toBe(0xff);
      expect(buf[1], jpg).toBe(0xd8);
    }
  });
});
