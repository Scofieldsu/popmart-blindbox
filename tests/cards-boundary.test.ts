import { describe, expect, it } from 'vitest';

const files = import.meta.glob<string>('../src/cards/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
/** 静态 import / export … from：单双引号都认（\2 回引开头的引号），支持多行、import type、CRLF、裸 import 'x' */
const IMPORT = /^(?:import|export)\s+(type\s+)?(?:[^'";]*?\s+from\s+)?(['"])([^'"\r\n]+)\2/gm;
/** 动态 import( 和 require( 一律不允许，它们能绕过上面的静态检查 */
const DYNAMIC = /(?<![\w$.])(?:import|require)\s*\(/;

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

/** 一段源码里所有静态 import / re-export 的 [是否 type-only, 模块说明符] */
function specifiers(source: string): [boolean, string][] {
  return [...source.matchAll(IMPORT)].map(m => [Boolean(m[1]), m[3]!]);
}

describe('卡面模块边界', () => {
  it('src/cards 只依赖卡面自己、内容数据、经济配置、引擎状态类型和 Preact', () => {
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(16);
    const bad: string[] = [];
    let total = 0;
    let fromContent = 0;
    for (const [file, source] of Object.entries(files)) {
      for (const [typeOnly, spec] of specifiers(source)) {
        total++;
        const target = resolve(file, spec);
        if (target.startsWith('../src/content')) fromContent++;
        if (!allowed(target, typeOnly)) bad.push(`${file} → ${spec}`);
      }
    }
    expect(bad).toEqual([]);
    // 防空转：扫描必须真的看到了 import，否则正则坏了也会"通过"
    expect(total).toBeGreaterThanOrEqual(40);
    expect(fromContent).toBeGreaterThanOrEqual(1);
  });

  it('src/cards 不用动态 import( 和 require(', () => {
    const bad = Object.entries(files)
      .filter(([, source]) => DYNAMIC.test(source))
      .map(([file]) => file);
    expect(bad).toEqual([]);
  });

  it('扫描规则本身：单双引号、多行、import type、export from、CRLF、裸 import 都能识别', () => {
    const sample = [
      `import a from 'one';`,
      `import b from "two";`,
      `import {\r\n  c,\r\n  d,\r\n} from "three";`,
      `import type { E } from 'four';`,
      `export { f } from "five";`,
      `export type { G } from 'six';`,
      `import 'seven';`,
      `import "eight";`,
      `const h = 1; // import x from 'not-at-line-start'`,
    ].join('\n');
    expect(specifiers(sample)).toEqual([
      [false, 'one'], [false, 'two'], [false, 'three'], [true, 'four'],
      [false, 'five'], [true, 'six'], [false, 'seven'], [false, 'eight'],
    ]);
    for (const s of [`import('three')`, `await import ( "three" )`, `require('three')`, `const x = require("three")`]) {
      expect(DYNAMIC.test(s), s).toBe(true);
    }
    for (const s of [`import a from 'b'`, `foo.import('x')`, `reimport(1)`, `// 说明`]) {
      expect(DYNAMIC.test(s), s).toBe(false);
    }
  });
});
