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

const srcFiles = import.meta.glob<string>('../src/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
/** 动态 import('x') 和 import.meta.glob('x')（只认字符串字面量的第一个参数，单双引号和反引号都行） */
const DYNAMIC_SPEC = /(?<![\w$.])import\s*\(\s*(['"`])([^'"`\r\n]+)\1|import\.meta\.glob(?:Eager)?\s*(?:<[^>]*>)?\s*\(\s*(['"`])([^'"`\r\n]+)\3/g;

/** 一段源码里所有静态和动态的模块说明符（按出现位置：先静态后动态） */
function allSpecifiers(source: string): string[] {
  const dynamic = [...source.matchAll(DYNAMIC_SPEC)].map(m => m[2] ?? m[4]!);
  return [...specifiers(source).map(([, spec]) => spec), ...dynamic];
}

const intoDev = (target: string, spec: string): boolean =>
  target === '../dev' || target.startsWith('../dev/') || spec === '/dev' || spec.startsWith('/dev/');

describe('src 不依赖 dev', () => {
  it('src/**/*.{ts,tsx} 的所有 import 都不指向 dev/（main.ts 里的 /dev/gallery.html 只是 href 字符串，不算）', () => {
    const bad: string[] = [];
    let total = 0;
    for (const [file, source] of Object.entries(srcFiles)) {
      for (const spec of allSpecifiers(source)) {
        total++;
        if (intoDev(resolve(file, spec), spec)) bad.push(`${file} → ${spec}`);
      }
    }
    expect(bad).toEqual([]);
    // 防空转：扫描必须看到足够多的文件和 import，并且真的读到了 main.ts 里那个 href
    expect(Object.keys(srcFiles).length).toBeGreaterThanOrEqual(30);
    expect(total).toBeGreaterThanOrEqual(60);
    expect(srcFiles['../src/main.ts']).toContain('/dev/gallery.html');
  });
});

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

  it('扫描规则本身（src → dev）：静态、动态 import 和 import.meta.glob 的单双引号都能识别，普通字符串不算', () => {
    const sample = [
      `import a from '../dev/one';`,
      `import b from "../../dev/two";`,
      `export { c } from '../dev/three';`,
      `const d = await import('../dev/four');`,
      `const e = import ( "../dev/five" );`,
      `const f = import.meta.glob('../dev/*.jpg', { eager: true });`,
      `const g = import.meta.glob<string>("../dev/six/*.ts");`,
      `link.href = '/dev/gallery.html';`,
    ].join('\n');
    expect(allSpecifiers(sample)).toEqual([
      '../dev/one', '../../dev/two', '../dev/three', '../dev/four', '../dev/five', '../dev/*.jpg', '../dev/six/*.ts',
    ]);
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
