import { describe, expect, it } from 'vitest';

const files = import.meta.glob<string>('../src/cards/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
const IMPORT = /^(?:import|export)\s+(type\s+)?(?:[^'";]*?\s+from\s+)?'([^']+)'/gm;

/** 把相对 import 换成相对本测试文件的路径，如 ../src/content/types */
function resolve(file: string, spec: string): string {
  if (!spec.startsWith('.')) return spec;
  const parts = file.split('/').slice(0, -1);
  for (const seg of spec.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

function allowed(target: string, typeOnly: boolean): boolean {
  return target.startsWith('../src/cards/')
    || target === '../src/content' || target.startsWith('../src/content/')
    || target === '../src/config/economy'
    || (typeOnly && target === '../src/engine/state')
    || target === 'preact' || target === 'preact/hooks';
}

describe('卡面模块边界', () => {
  it('src/cards 只依赖卡面自己、内容数据、经济配置、引擎状态类型和 Preact', () => {
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(16);
    const bad: string[] = [];
    for (const [file, source] of Object.entries(files)) {
      for (const m of source.matchAll(IMPORT)) {
        const target = resolve(file, m[2]!);
        if (!allowed(target, Boolean(m[1]))) bad.push(`${file} → ${m[2]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
