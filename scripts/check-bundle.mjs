// 生产包检查（npm run build 的最后一步）：three 只能在开盒页按需加载的包里，入口和它静态引入的包里不能有
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
/** three 打包后一定留着的字符串（WebGLRenderer 的报错前缀） */
const THREE_MARK = 'THREE.WebGLRenderer';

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

const has = file => readFileSync(`dist/${file}`, 'utf8').includes(THREE_MARK);
const kb = file => (readFileSync(`dist/${file}`).length / 1024).toFixed(1);
const lazy = Object.values(manifest).filter(c => !eager.has(c.file) && c.file.endsWith('.js'));

const bad = [...eager].filter(has);
const withThree = lazy.filter(c => has(c.file));
for (const f of eager) console.log(`入口包  ${f}  ${kb(f)} KB`);
for (const c of lazy) console.log(`按需包  ${c.file}  ${kb(c.file)} KB${has(c.file) ? '  （含 three）' : ''}`);
if (bad.length) {
  console.error(`✗ 入口包里有 three：${bad.join('、')}`);
  process.exit(1);
}
if (withThree.length === 0) {
  console.error('✗ 哪个包里都没找到 three（检查标记字符串是不是变了）');
  process.exit(1);
}
console.log('✓ three 只在按需加载的包里');
