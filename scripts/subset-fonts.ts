/**
 * 下载霞鹜文楷（Regular、Medium）和马善政毛笔，按卡面用字子集化成 woff2。
 * 字体工具是本机的 fontTools（python -m pip install --user fonttools brotli），不进 package.json。
 * 完整 TTF 放在 .font-cache/，不提交。校验写死的 SHA256。
 *
 *   node scripts/subset-fonts.ts
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requiredCharacters } from './lib/charset.ts';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const cache = join(root, '.font-cache');

interface Pinned {
  file: string;
  url: string;
  sha256: string;
}

const FONTS: readonly (Pinned & { out: string })[] = [
  {
    file: 'LXGWWenKai-Regular.ttf',
    url: 'https://github.com/lxgw/LxgwWenKai/releases/download/v1.530/LXGWWenKai-Regular.ttf',
    sha256: '2d73eea94ad808999d90c0000c239a84a33b09d4bc6ab6c5b8bbf1eda8a7fc8b',
    out: 'public/assets/fonts/lxgw-wenkai-regular.woff2',
  },
  {
    file: 'LXGWWenKai-Medium.ttf',
    url: 'https://github.com/lxgw/LxgwWenKai/releases/download/v1.530/LXGWWenKai-Medium.ttf',
    sha256: 'f4b8a34d1f838fe411540cb7c97b1c384ac9738a876c4104500bc42508b2312a',
    out: 'public/assets/fonts/lxgw-wenkai-medium.woff2',
  },
  {
    file: 'MaShanZheng-Regular.ttf',
    url: 'https://raw.githubusercontent.com/google/fonts/406197b91ff39a93061c2c2eeaee67ddf2ae1f0d/ofl/mashanzheng/MaShanZheng-Regular.ttf',
    sha256: '6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb',
    out: 'public/assets/fonts/ma-shan-zheng.woff2',
  },
];

const LICENSES: readonly (Pinned & { out: string })[] = [
  {
    file: 'OFL-LXGWWenKai.txt',
    url: 'https://raw.githubusercontent.com/lxgw/LxgwWenKai/v1.530/OFL.txt',
    sha256: '1a25e35da1031c6c3436fde545bb9cb5aca954e9873afe510c834b8b79bd21a0',
    out: 'public/assets/fonts/OFL-LXGWWenKai.txt',
  },
  {
    file: 'OFL-MaShanZheng.txt',
    url: 'https://raw.githubusercontent.com/google/fonts/406197b91ff39a93061c2c2eeaee67ddf2ae1f0d/ofl/mashanzheng/OFL.txt',
    sha256: 'd7bdb1cee215b689e23c2f95672a6084c790542170648267a55114103d756a08',
    out: 'public/assets/fonts/OFL-MaShanZheng.txt',
  },
];

function sha256(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

async function pinnedFile(item: Pinned): Promise<string> {
  const dest = join(cache, item.file);
  if (existsSync(dest) && sha256(readFileSync(dest)) === item.sha256) return dest;
  mkdirSync(cache, { recursive: true });
  const res = await fetch(item.url);
  if (!res.ok) throw new Error(`下载失败 ${res.status}：${item.url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const hash = sha256(buf);
  if (hash !== item.sha256) throw new Error(`${item.file} 的 SHA256 不符：${hash}`);
  writeFileSync(dest, buf);
  return dest;
}

function run(cmd: string, args: string[]): void {
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`${cmd} 退出 ${r.status}`);
}

const CHECK_PY = `
from fontTools.ttLib import TTFont
import sys
src = TTFont(sys.argv[1]).getBestCmap() or {}
out = TTFont(sys.argv[2]).getBestCmap() or {}
missing = []
for line in open(sys.argv[3], encoding="utf-8"):
    cp = int(line.strip(), 16)
    if cp in src and cp not in out:
        missing.append(hex(cp))
if missing:
    print("子集丢了源字体里有的字:", " ".join(missing[:40]))
    sys.exit(1)
print("cmap", len(out))
`;

async function main(): Promise<void> {
  const chars = requiredCharacters(root);
  const charsetPath = join(root, 'public/assets/fonts/charset.txt');
  mkdirSync(dirname(charsetPath), { recursive: true });
  writeFileSync(charsetPath, `${chars}\n`);
  const unicodes = join(cache, 'unicodes.txt');
  mkdirSync(cache, { recursive: true });
  writeFileSync(unicodes, `${[...chars].map(ch => (ch.codePointAt(0) ?? 0).toString(16)).join('\n')}\n`);
  writeFileSync(join(cache, 'check_cmap.py'), CHECK_PY);
  console.log(`字符 ${[...chars].length} 个`);

  for (const lic of LICENSES) {
    const src = await pinnedFile(lic);
    const out = join(root, lic.out);
    writeFileSync(out, readFileSync(src));
    console.log(lic.out);
  }

  for (const font of FONTS) {
    const src = await pinnedFile(font);
    const out = join(root, font.out);
    mkdirSync(dirname(out), { recursive: true });
    run('python', [
      '-m', 'fontTools.subset', src,
      `--unicodes-file=${unicodes}`,
      '--flavor=woff2',
      `--output-file=${out}`,
      '--layout-features=*',
    ]);
    run('python', [join(cache, 'check_cmap.py'), src, out, unicodes]);
    console.log(`${font.out}  ${readFileSync(out).length} 字节`);
  }
}

try {
  await main();
} catch (e) {
  console.error(`✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
