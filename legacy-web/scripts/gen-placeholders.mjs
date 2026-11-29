/* 按系列 JSON 生成占位 SVG：封面 + 每款式一张（纯色底 + 系列名/款号）。 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const seriesDir = join(root, 'data', 'series');
const imgRoot = join(root, 'assets', 'img');

const PALETTE = [
  '#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#9b5de5', '#00bbf9',
  '#f15bb5', '#00f5d4', '#ffb703', '#8ecae6', '#fb8500', '#7209b7', '#ffd166',
];

function svg({ w, h, bg, label, sub }) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" rx="16" fill="${bg}"/>
  <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="12" fill="none" stroke="#ffffff" stroke-opacity=".6" stroke-width="2"/>
  <text x="50%" y="46%" text-anchor="middle" fill="#ffffff" font-size="${Math.round(h / 5)}" font-family="sans-serif">${esc(label)}</text>
  <text x="50%" y="56%" text-anchor="middle" fill="#ffffff" fill-opacity=".85" font-size="14" font-family="sans-serif">${esc(sub)}</text>
</svg>
`;
}

const files = readdirSync(seriesDir).filter((f) => f.endsWith('.json') && f !== 'index.json');
let count = 0;
for (const f of files) {
  const series = JSON.parse(readFileSync(join(seriesDir, f), 'utf8'));
  const outDir = join(imgRoot, series.id);
  mkdirSync(outDir, { recursive: true });
  const bg = PALETTE[count % PALETTE.length];
  count++;
  writeFileSync(join(outDir, 'cover.svg'), svg({ w: 300, h: 300, bg, label: series.name, sub: '系列封面' }));
  series.styles.forEach((st, i) => {
    const file = st.image.split('/').pop().replace(/\.jpg$/i, '.svg');
    writeFileSync(join(outDir, file), svg({
      w: 300, h: 300,
      bg: st.rarity === 'hidden' ? '#212121' : PALETTE[(i + 1) % PALETTE.length],
      label: st.id,
      sub: st.rarity === 'hidden' ? '隐藏款' : series.name,
    }));
  });
}
console.log('generated placeholders for', count, 'series');
