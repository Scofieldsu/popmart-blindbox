import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const uiFiles = import.meta.glob<string>('../src/ui/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
const nativeFiles = import.meta.glob<string>('../src/native/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
const srcFiles = import.meta.glob<string>('../src/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });

/** 静态 import / export … from（同 three-boundary）：第 1 组 type，第 2 组导入的名字，第 4 组模块说明符 */
const IMPORT = /^(?:import|export)\s+(type\s+)?(?:([^'";]*?)\s+from\s+)?(['"])([^'"\r\n]+)\3/gm;
/** 语句开头：用来核对 IMPORT 没有漏认 */
const STATEMENT = /^[ \t]*(?:import(?=[\s{*'"])|export\s+(?:type\s+)?(?:\*[^;'"]*|\{[^}]*\})\s*from\s*['"])/gm;
/** 任何动态加载：import(、require(、import.meta.glob */
const DYNAMIC_ANY = /(?<![\w$.])(?:import|require)\s*\(|\bimport\.meta\.glob\b/g;
/** 参数是字符串字面量的 import('x') */
const DYNAMIC_LITERAL = /(?<![\w$.])import\s*\(\s*(['"])([^'"\r\n]+)\1\s*\)/g;

/** 允许的动态 import：开盒页和展示墙各按需加载自己的 3D 场景，three 打进共享包 */
const STAGE_LOADERS: Record<string, string> = {
  '../src/ui/screens/open/stage.ts': '../src/three/opening',
  '../src/ui/screens/wall/stage.ts': '../src/three/wall',
};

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
  file: string;
  typeOnly: boolean;
  target: string;
}

function specifiers(files: Record<string, string>): Spec[] {
  return Object.entries(files).flatMap(([file, source]) =>
    [...source.matchAll(IMPORT)].map(m => ({ file, typeOnly: Boolean(m[1]), target: resolve(file, m[4]!) })),
  );
}

const under = (target: string, dir: string) => target === dir || target.startsWith(`${dir}/`);

describe('界面模块边界', () => {
  const ui = specifiers(uiFiles);

  it('src/ui 不静态引入 3D 场景的代码（只能 import type），three 只在开盒页和展示墙按需加载', () => {
    const bad = ui.filter(s => (under(s.target, '../src/three') || s.target === 'three' || s.target.startsWith('three/')) && !s.typeOnly);
    expect(bad.map(s => `${s.file} → ${s.target}`)).toEqual([]);
  });

  it('动态 import 只有开盒页和展示墙的舞台加载器', () => {
    const found: string[] = [];
    for (const [file, source] of Object.entries(uiFiles)) {
      const any = source.match(DYNAMIC_ANY)?.length ?? 0;
      const literal = [...source.matchAll(DYNAMIC_LITERAL)].map(m => resolve(file, m[2]!));
      expect(any, `${file}：动态加载的参数必须是字符串字面量`).toBe(literal.length);
      for (const target of literal) found.push(`${file} → ${target}`);
    }
    expect(found).toHaveLength(Object.keys(STAGE_LOADERS).length);
    for (const item of found) {
      const splitAt = item.indexOf(' → ');
      const file = item.slice(0, splitAt);
      const target = item.slice(splitAt + ' → '.length);
      expect(STAGE_LOADERS[file], item).toBe(target);
    }
  });

  it('只有 store.ts 调用游戏动作（engine/actions）', () => {
    const bad = ui.filter(s => s.target === '../src/engine/actions' && !s.typeOnly && s.file !== '../src/ui/store.ts');
    expect(bad.map(s => s.file)).toEqual([]);
    expect(ui.some(s => s.target === '../src/engine/actions' && s.file === '../src/ui/store.ts')).toBe(true);
  });

  it('存档读写（save/storage）只在启动（boot.ts）和原生存储（native/storage.ts）里', () => {
    const all = [...ui, ...specifiers(nativeFiles)];
    const bad = all.filter(s => s.target === '../src/save/storage' && !s.typeOnly && s.file !== '../src/ui/boot.ts' && s.file !== '../src/native/storage.ts');
    expect(bad.map(s => s.file)).toEqual([]);
  });

  it('src/native 只依赖自己、save/storage 和 @capacitor 插件，不依赖界面、卡面和 3D', () => {
    const bad = specifiers(nativeFiles).filter(s =>
      !under(s.target, '../src/native')
      && s.target !== '../src/save/storage'
      && !s.target.startsWith('@capacitor/'));
    expect(bad.map(s => `${s.file} → ${s.target}`)).toEqual([]);
    const caps = specifiers(nativeFiles).filter(s => s.target.startsWith('@capacitor/'));
    expect(caps.length).toBeGreaterThan(0);
  });

  it('src/ui/model 是纯逻辑：不依赖 Preact、样式、界面其余部分和原生能力', () => {
    const model = ui.filter(s => s.file.startsWith('../src/ui/model/'));
    const bad = model.filter(s =>
      s.target === 'preact' || s.target.startsWith('preact/') || s.target.endsWith('.css')
      || (under(s.target, '../src/ui') && !under(s.target, '../src/ui/model'))
      || under(s.target, '../src/native') || under(s.target, '../src/three'));
    expect(bad.map(s => `${s.file} → ${s.target}`)).toEqual([]);
  });

  it('src 里除了界面，没有别处引入 src/ui', () => {
    const others = Object.fromEntries(Object.entries(srcFiles).filter(([f]) => !f.startsWith('../src/ui/') && !f.startsWith('../src/main.')));
    const bad = specifiers(others).filter(s => under(s.target, '../src/ui'));
    expect(bad.map(s => `${s.file} → ${s.target}`)).toEqual([]);
  });

  it('防空转：扫描看到了文件和 import，每条语句都被认出来', () => {
    expect(Object.keys(uiFiles).length).toBeGreaterThanOrEqual(3);
    expect(Object.keys(nativeFiles).length).toBeGreaterThanOrEqual(3);
    expect(ui.length).toBeGreaterThanOrEqual(8);
    for (const [file, source] of Object.entries({ ...uiFiles, ...nativeFiles })) {
      expect([...source.matchAll(IMPORT)].length, file).toBe(source.match(STATEMENT)?.length ?? 0);
    }
  });

  it('界面标签上的 class 不和卡片组件、开盒舞台样式里的类名重名（重名会被套上卡片的样式，比如 mz-back 会被翻转 180°）', () => {
    // Vitest 不处理 CSS（?raw 也是空串），直接读文件
    const componentCss = ['cards', 'three'].flatMap(dir => {
      const root = new URL(`../src/${dir}/`, import.meta.url);
      return readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.css')).map(f => readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8'));
    });
    const taken = new Set(componentCss.flatMap(css => [...css.matchAll(/\.(mzo?-[\w-]+)/g)].map(m => m[1]!)));
    const used = Object.values(uiFiles).flatMap(source =>
      [...source.matchAll(/\bclass=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap(m => (m[1] ?? m[2]!).replace(/\$\{[^}]*\}/g, ' ').split(/\s+/).filter(Boolean)),
    );
    expect(taken.size).toBeGreaterThanOrEqual(20);
    expect(used.length).toBeGreaterThanOrEqual(20);
    expect(used.filter(c => taken.has(c))).toEqual([]);
  });

  it('规则本身：动态 import 的识别', () => {
    const src = [`const m = await import('../../../three/opening');`, `import('x' + y);`, `require('z');`, `import.meta.glob('./*.ts');`, `import.meta.env.DEV;`].join('\n');
    expect(src.match(DYNAMIC_ANY)?.length).toBe(4);
    expect([...src.matchAll(DYNAMIC_LITERAL)].map(m => m[2])).toEqual(['../../../three/opening']);
    expect(resolve('../src/ui/screens/open/stage.ts', '../../../three/opening')).toBe('../src/three/opening');
    expect(resolve('../src/ui/screens/wall/stage.ts', '../../../three/wall')).toBe('../src/three/wall');
  });
});
