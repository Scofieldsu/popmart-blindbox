import { describe, expect, it } from 'vitest';

const files = import.meta.glob<string>('../src/three/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
/** 静态 import / export … from：单双引号都认（\3 回引开头的引号），支持多行、import type、CRLF、裸 import 'x'；第 2 组是导入的名字 */
const IMPORT = /^(?:import|export)\s+(type\s+)?(?:([^'";]*?)\s+from\s+)?(['"])([^'"\r\n]+)\3/gm;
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

interface Spec {
  typeOnly: boolean;
  /** 导入的名字（如 `{ mulberry32 }`），裸 import 为空串 */
  names: string;
  spec: string;
}

function specifiers(source: string): Spec[] {
  return [...source.matchAll(IMPORT)].map(m => ({ typeOnly: Boolean(m[1]), names: (m[2] ?? '').replace(/\s+/g, ' ').trim(), spec: m[4]! }));
}

/**
 * src/three 只能 import：three（含 addons / examples/jsm）、src/three 自己、内容数据、
 * engine/rng 的 mulberry32、卡面的纯工具 fonts 和 color，以及卡面模块的类型（必须 import type）
 */
function allowed(target: string, s: Spec): boolean {
  return target === 'three' || target.startsWith('three/addons/') || target.startsWith('three/examples/jsm/')
    || target.startsWith('../src/three/')
    || target === '../src/content' || target.startsWith('../src/content/')
    || (target === '../src/engine/rng' && !s.typeOnly && s.names === '{ mulberry32 }')
    || target === '../src/cards/fonts' || target === '../src/cards/color'
    || (s.typeOnly && target.startsWith('../src/cards/'));
}

describe('3D 模块边界', () => {
  it('src/three 只依赖 three、自己、内容数据、mulberry32、卡面的 fonts / color 和卡面类型', () => {
    const bad: string[] = [];
    let total = 0;
    for (const [file, source] of Object.entries(files)) {
      for (const s of specifiers(source)) {
        total++;
        const target = resolve(file, s.spec);
        if (!allowed(target, s)) bad.push(`${file} → ${s.spec} (${s.typeOnly ? 'type ' : ''}${s.names})`);
      }
    }
    expect(bad).toEqual([]);
    // 防空转：扫描必须真的看到了文件和 import，否则正则坏了也会"通过"
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(4);
    expect(total).toBeGreaterThanOrEqual(6);
  });

  it('src/three 不用动态 import( 和 require(', () => {
    const bad = Object.entries(files)
      .filter(([, source]) => DYNAMIC.test(source))
      .map(([file]) => file);
    expect(bad).toEqual([]);
  });

  it('扫描规则本身：单双引号、多行、import type、导入的名字都能识别', () => {
    const sample = [
      `import * as THREE from 'three';`,
      `import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";`,
      `import {\r\n  mulberry32,\r\n} from '../../engine/rng';`,
      `import type { FaceArt } from "../../cards/render";`,
      `export { cardPose } from './timeline';`,
      `import './opening.css';`,
      `const h = 1; // import x from 'not-at-line-start'`,
    ].join('\n');
    expect(specifiers(sample)).toEqual([
      { typeOnly: false, names: '* as THREE', spec: 'three' },
      { typeOnly: false, names: '{ RoomEnvironment }', spec: 'three/addons/environments/RoomEnvironment.js' },
      { typeOnly: false, names: '{ mulberry32, }', spec: '../../engine/rng' },
      { typeOnly: true, names: '{ FaceArt }', spec: '../../cards/render' },
      { typeOnly: false, names: '{ cardPose }', spec: './timeline' },
      { typeOnly: false, names: '', spec: './opening.css' },
    ]);
  });

  it('规则本身：允许的和不允许的 import', () => {
    const file = '../src/three/opening/stage.ts';
    const check = (line: string) => specifiers(line).map(s => allowed(resolve(file, s.spec), s))[0];
    for (const ok of [
      `import * as THREE from 'three';`,
      `import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';`,
      `import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';`,
      `import { cardPose } from './timeline';`,
      `import { paintBasicFront } from '../textures';`,
      `import type { BoxTier } from '../../content/types';`,
      `import { SERIES } from '../../content';`,
      `import { mulberry32 } from '../../engine/rng';`,
      `import { canvasFont } from '../../cards/fonts';`,
      `import { mix } from '../../cards/color';`,
      `import type { FaceArt } from '../../cards/render';`,
      `import './opening.css';`,
    ]) expect(check(ok), ok).toBe(true);
    for (const bad of [
      `import { readSave } from '../../save/storage';`,
      `import { openBox } from '../../engine/actions';`,
      `import type { SaveState } from '../../engine/state';`,
      `import { cryptoRng } from '../../engine/rng';`,
      `import { mulberry32, cryptoRng } from '../../engine/rng';`,
      `import { getCardFace } from '../../cards/render';`,
      `import { drawText } from '../../cards/paint/common';`,
      `import { render } from 'preact';`,
      `import { useState } from 'preact/hooks';`,
      `import { App } from '../../ui/app';`,
      `import { devResolve } from '../../../dev/devAssets';`,
      `import { Pass } from 'postprocessing';`,
    ]) expect(check(bad), bad).toBe(false);
    for (const s of [`import('three')`, `await import ( "./x" )`, `require('three')`]) expect(DYNAMIC.test(s), s).toBe(true);
    for (const s of [`import a from 'b'`, `foo.import('x')`, `reimport(1)`]) expect(DYNAMIC.test(s), s).toBe(false);
  });
});
