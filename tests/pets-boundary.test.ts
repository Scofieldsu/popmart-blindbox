import { describe, expect, it } from 'vitest';

const files = import.meta.glob<string>('../src/pets/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
/** 静态 import / export … from：单双引号都认，支持多行、import type、CRLF、裸 import */
const IMPORT = /^(?:import|export)\s+(type\s+)?(?:[^'";]*?\s+from\s+)?(['"])([^'"\r\n]+)\2/gm;
/** 语句开头：用来核对 IMPORT 没有漏认 */
const STATEMENT = /^[ \t]*(?:import(?=[\s{*'"])|export\s+(?:type\s+)?(?:\*[^;'"]*|\{[^}]*\})\s*from\s*['"])/gm;
const DYNAMIC = /(?<![\w$.])(?:import|require)\s*\(/;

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
  return target.startsWith('../src/pets/')
    || target === '../src/content' || target.startsWith('../src/content/')
    || (typeOnly && target === '../src/engine/state')
    || target === 'preact' || target === 'preact/hooks';
}

describe('宠物绘制模块边界', () => {
  it('src/pets 只依赖内容数据、引擎状态类型和 Preact', () => {
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(6);
    const bad: string[] = [];
    let total = 0;
    for (const [file, source] of Object.entries(files)) {
      const found = [...source.matchAll(IMPORT)];
      expect(found.length, file).toBe(source.match(STATEMENT)?.length ?? 0);
      for (const match of found) {
        total++;
        const target = resolve(file, match[3]!);
        if (!allowed(target, Boolean(match[1]))) bad.push(`${file} → ${match[3]}`);
      }
      if (DYNAMIC.test(source)) bad.push(`${file} 使用了动态 import`);
    }
    expect(bad).toEqual([]);
    expect(total).toBeGreaterThanOrEqual(8);
  });
});
