// 生产包检查（npm run build 的最后一步）：three 只能在一个共享的按需包里（开盒和展示墙一起用），入口和它静态引入的包里不能有
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
/**
 * three 打包后一定留着的字符串：three 挂在 window 上的 __THREE__ 版本戳，和 WebGLRenderer 的报错前缀。
 * 多放几个标记，入口里混进任何形式的 three 代码（哪怕没带 WebGLRenderer）都能查出来
 */
const THREE_MARKS = ['__THREE__', 'THREE.WebGLRenderer'];

const entry = Object.values(manifest).find(c => c.isEntry && c.src === 'index.html');
if (!entry) throw new Error('manifest 里没有 index.html 入口');

const eager = new Set();
const visit = key => {
  const chunk = manifest[key];
  if (!chunk || eager.has(chunk.file)) return;
  eager.add(chunk.file);
  for (const k of chunk.imports ?? []) visit(k);
};
visit(Object.keys(manifest).find(k => manifest[k] === entry));

const contents = new Map();
const text = file => {
  if (!contents.has(file)) contents.set(file, readFileSync(`dist/${file}`, 'utf8'));
  return contents.get(file);
};
/** 包里出现任一标记就算有 three */
const has = file => THREE_MARKS.some(mark => text(file).includes(mark));
const kb = file => (Buffer.byteLength(text(file)) / 1024).toFixed(1);
const lazy = Object.values(manifest).filter(c => !eager.has(c.file) && c.file.endsWith('.js'));

const bad = [...eager].filter(has);
const withThree = lazy.filter(c => has(c.file));
for (const f of eager) console.log(`入口包  ${f}  ${kb(f)} KB`);
for (const c of lazy) console.log(`按需包  ${c.file}  ${kb(c.file)} KB${has(c.file) ? '  （含 three）' : ''}`);
if (bad.length) {
  console.error(`✗ 入口包里有 three：${bad.join('、')}`);
  process.exit(1);
}
if (withThree.length !== 1) {
  const detail = withThree.length === 0
    ? `哪个包里都没找到（检查标记字符串是不是变了：${THREE_MARKS.join('、')}）`
    : `有 ${withThree.length} 个：${withThree.map(c => c.file).join('、')}。three 应该只打进一个共享包，开盒和展示墙不要各带一份`;
  console.error(`✗ three 的按需包不对：${detail}`);
  process.exit(1);
}
console.log(`✓ three 只在一个共享的按需包里（${withThree[0].file}）`);
