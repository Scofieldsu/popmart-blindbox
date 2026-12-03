# 萌爪卡盒 第 7a 阶段：内容生产 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把内容图和卡面字体接上。本阶段（7a）只做管线、把设计稿里已有的 12 张收成正式 WebP，并子集化霞鹜文楷和马善政。剩下 58 张不在本阶段画，清单在文末 Part B，给第 7b 阶段用。

**Architecture:**
1. 源图在 `content-src/<animal>/<series>/<slot>.jpg`。`scripts/content-images.ts` 用本机 Chrome（Playwright `channel: 'chrome'`）居中裁切并 `canvas.toBlob` 出 WebP，写到 `public/assets/content/...`。不新增 npm 依赖。
2. `content-src/pending.json` 是还没画的内容路径。`src/content` 是应有路径的来源。缺的必须在清单里，清单里的不能已经有文件。清单变成 `[]` 就是 70 张齐了。
3. 字体脚本把钉死 SHA256 的 TTF 下到不提交的 `.font-cache/`，用本机 `python -m fontTools.subset` 出 woff2。fontTools 不进 `package.json`。
4. 开发页、正式入口、测试都读 `public/assets`。`dev/devAssets.ts` 在最后一任务删掉。`setAssetResolver` 留给测试。

**Tech Stack:** Node 26、npm 11、TypeScript 7、Vite 8、Vitest 5、Preact 11、three 0.187、Playwright 1.65（本机 Chrome）。Python 3.14，本机 `python -m pip install --user fonttools brotli`。本阶段不加 npm 依赖。

本计划是 8 个阶段中的第 7 个的前半。第 1～6 阶段已完成，当前（`2281072`）658 个单测、148 个截图测试全绿，入口包约 148.5 KB 且不含 three，共享 three 按需包约 571.5 KB，开盒按需包约 37.8 KB，展示墙按需包约 9.0 KB。`public/assets` 还不存在，正式包里的卡面是系列色占位；开发页靠 `dev/devAssets.ts` 把 12 条内容路径指到设计稿 JPG。

后续不在本计划的任务里：
- 7b：按文末清单出剩下的 58 张。本阶段不调用出图工具。
- 8：Android 打包。入口包会从 148.5 KB 变成大约 149.0 KB（字体登记表和超时写在入口里）。APK 目标仍是 60 MB。

**参考文档：**
- 主设计 `docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`：§3.5 图片规格，§4.6 字体，约第 301 行的 `scripts/`（子集化和 WebP），约第 394 行 APK < 60 MB。
- 宠物设计 `docs/superpowers/specs/2026-12-01-mengzhua-pets-design.md`：§3.2 三套 Q 版，§3.3 先出定调图、花色固定。
- 第 6 阶段计划 `docs/superpowers/plans/2026-12-03-mengzhua-phase6-pets.md`：约束和提交写法。
- 第 6 阶段报告里的第 7 阶段遗留：`FONT_FILES` 仍是空的，`waitForCardFonts` 没有超时。本阶段补上。

## Global Constraints

**界面和文案：**
- 游戏名「萌爪卡盒」。代码注释和用户可见的文案用中文，标识符用英文，测试名用中文。
- 不改游戏规则和数字。

**模块边界：**
- 第 1～6 阶段的边界测试保持原样，不放宽。`scripts/check-bundle.mjs` 不改：入口包不含 three，three 只有一个共享按需包，动态 import 仍然只有 `src/ui/screens/open/stage.ts` 和 `src/ui/screens/wall/stage.ts`。
- 内容图和字体是 `public/` 里的文件，不是 JS import，不要为它们加动态 import。
- 不新增 npm 依赖。fontTools 用 pip 装在本机，不写进 `package.json`。

**命令和端口：**
- 测试命令：
  - `npm test`（Vitest）
  - `npm run typecheck`
  - `npm run build`
  - `npm run test:visual`（Playwright，本机 Chrome）
  - `npm run test:visual:update`（更新基准图）
  - `npm run test:visual:preview`（生产包上再跑一遍）
  - `npm run content:build`、`npm run content:import`、`npm run fonts:subset`
- 端口：执行本计划时起的服务器都不用 5173 和 5199。
  - 截图测试前先 `$env:MZ_VISUAL_PORT = '5287'`。
  - 手动看页面用 5288。
  - Vite 可能只听 `[::1]`。探活用 `localhost`，不用 `127.0.0.1`。
  - 最后用 `netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '` 确认没有残留，没有输出才对。
- Vite 8 同一个项目同时只能开一个开发服务器。跑 `npm run test:visual` 前先关掉自己在 5288 开着的服务器，不然 Playwright 起的服务器会直接退出。

**进程：**
- 只停自己起的进程，并且按它自己的 PID 停（`taskkill /PID <pid> /T /F`）。
- 绝对不要按名字杀进程（不用 `Stop-Process -Name node`，也不杀所有 `vite` / `node` 进程），用户别处的开发服务器会被一起停掉。
- 手动起服务器的写法：

```powershell
$server = Start-Process node -ArgumentList 'node_modules/vite/bin/vite.js','--port','5288','--strictPort' -PassThru -WindowStyle Hidden
# … 用完
taskkill /PID $server.Id /T /F
```

**Playwright 写法：**
- `playwright.config.ts` 使用本机 Chrome（`channel: 'chrome'`）。无头壳没装，不要改成默认 Chromium。
- 全局 `reducedMotion: 'reduce'`。截图要等 `data-ready`。
- 测试之外的截图：在仓库里写临时 `.mjs`（这样 `playwright` 能解析），`chromium.launch({ channel: 'chrome' })`，页面图 390×844、DPR 1，特写可以更大。这个临时文件不要提交。

**环境和提交：**
- Windows + PowerShell，Node 26、npm 11。每条 `npm` 命令都会打印 `npm warn Unknown env config "devdir"`，忽略。
- PowerShell 会拒绝含 `\"` 的 `node -e`。要跑的脚本写成文件。
- 直接在 `main` 分支上提交（用户已同意），每个任务提交一次。
- 只按明确的路径 `git add`，不用 `git add -A` 或 `git add .`。
- 提交说明用 `feat: …`、`chore: …`。
- 不要碰 `graphify-out/` 或 `.superpowers/`。本计划文件不要提交。
- 不要改 `git config`。

## 本阶段的决定

排练按下面的建议写。备选没有另一套代码。

**用户确认（2026-12-03）：** 1～10 全部采用下面的建议；卡面字体用霞鹜文楷（700 为 Medium）和马善政。第 7b 阶段布偶 01、英短 01 就是这两个系列的定调图，直接整批出完再给用户看；暹罗和三套 Q 版先出定调图，用户点头后再出其余。

1. **四个任务。** 脚本、12 张图、字体文件、接线加截图。前三个任务不动 `FONT_FILES`、不删 `dev/devAssets.ts`，所以截图测试保持 148。接线放在最后一个任务，和基准图一起提交。
2. **删掉 `dev/devAssets.ts`。** 开发页、正式入口、测试都读 `public/assets`。`setAssetResolver` 保留给测试。边界测试里的反例改成 `dev/fixtures` 的 `FIXTURE_SAVES`。
3. **已有的 12 张按字节复制，不重编码。** 新图才走 import：JPEG 质量 0.92，长边不超过 1536，不放大。设计稿目录里的原件留着，HTML 原型还在引用。
4. **待生成清单是例外名单，不是第二份目录。** 应有的 70 条从 `SERIES` 推出来。清单清空时同一条测试要求文件齐全、尺寸正确。import 如果路径在清单里就删掉它。
5. **WebP 用本机 Chrome 的 canvas，质量 0.8。** 同一台 Chrome 上连跑两次字节相同。先铺白底，透明 PNG 不带 alpha。源图和目标同比例时不裁，只缩放（设计稿 864×1152 对 768×1024 就是这样）。
6. **楷体 700 用霞鹜文楷 Medium，登记成字重 700。** 文楷没有 Bold。合成粗体会糊。拍立得名字和珍藏版台词是 400，用 Regular。马善政只有一个字重，同一份 woff2 同时登记为 400 和 700，签名不会被合成加粗。
7. **`waitForCardFonts` 最多等 4 秒。** 到点用字体栈里的后备字体继续画，promise 不 reject。没有 `document` 时立刻完成，并且不把这个结果缓存下来。
8. **体积预算写进测试。** `content-src` 不超过 40 MB，`public/assets` 不超过 24 MB。12 张 WebP 约 0.67 MB，字体子集约 0.32 MB，合计 1,033,178 字节。满编 70 张按单张约 200 KB 估算约 14 MB，24 MB 留给 APK 60 MB 的目标。7b 不提前放宽；真的超了再改这个数并写明原因。
9. **字符表是精确匹配。** 可打印 ASCII（空格到 `~`）、省略号 `…`（`fitText` 会追加）、各款式的名字 / 台词 / 签名，再加上 `src/` 里用 `kai` / `brush` 画出来的字符串字面量。`public/assets/fonts/charset.txt` 必须和算出来的完全一致，末尾只允许多一个换行。无衬线是系统字体，不打包。
10. **脚本是 TypeScript，由 Node 26 直接跑。** `tsconfig` 加 `"allowImportingTsExtensions": true`（旁边已经是 `noEmit`）。不要加 `tsx`。不要把 `scripts` 加进 `include`：测试 import 的是 `scripts/lib`，CLI 入口由 Node 跑。

## 文件

| 文件 | 职责 |
|---|---|
| `scripts/lib/webp.ts` | 目标尺寸、cover 裁切、源图缩小、WebP 头解析 |
| `scripts/lib/series.ts` | 从 `src/content` 读出系列、槽位和路径 |
| `scripts/lib/raster.ts` | 用本机 Chrome 把一张图画成 JPEG 或 WebP |
| `scripts/lib/charset.ts` | 卡面楷体 / 毛笔要覆盖的字符 |
| `scripts/content-images.ts` | `build` 和 `import` |
| `scripts/subset-fonts.ts` | 下载、校验、子集化、核对 cmap |
| `content-src/` | 源 JPEG 和 `pending.json` |
| `public/assets/content/` | 导出的 WebP |
| `public/assets/fonts/` | woff2、OFL、`charset.txt` |
| `tests/content-images.test.ts` | 尺寸、裁切、WebP 头、系列解析、Chrome 往返 |
| `tests/content-assets.test.ts` | 清单和文件互斥、尺寸、体积 |
| `tests/font-charset.test.ts` | 字符表和 woff2 / OFL |
| `src/cards/fonts.ts` | `FONT_FILES` 和 4 秒超时 |
| `dev/devAssets.ts` | 删除 |

## 任务和预期

| 任务 | 提交说明 | Vitest | Playwright |
|---|---|---|---|
| 基线 `2281072` |  | 658 | 148 |
| 1 | `feat: 内容图转 WebP 的脚本` | 665 | 148 |
| 2 | `feat: 接入已有的 12 张内容图` | 667 | 148 |
| 3 | `feat: 子集化霞鹜文楷和马善政毛笔` | 669 | 148 |
| 4 | `feat: 卡面使用子集字体和正式内容图` | 672 | 148 |

Playwright 的个数不变。Task 4 改的是基准图的像素，不是测试条数。Task 1～3 不要跑全量截图更新；开发页还在用设计稿 JPG，字体还没登记，画面不该变。Task 3 结束时全量 `npm run test:visual` 仍是 148。

---

### Task 1：内容图转 WebP 的脚本

**Files:**
- Create: `scripts/lib/webp.ts`
- Create: `scripts/lib/series.ts`
- Create: `scripts/lib/raster.ts`
- Create: `scripts/content-images.ts`
- Create: `tests/content-images.test.ts`
- Modify: `package.json`（三条 script）
- Modify: `tsconfig.json`（`allowImportingTsExtensions`）

**Interfaces:**
- Consumes: `src/content` 里 `defineSeries` 写出的 `id`、`name`、`dir`、`art` 和款式元组 `[序号, 名字, 台词, 稀有度, 签名]`。
- Produces:
  - `targetSize(slot) -> { width, height }`，`coverCrop`，`sourceSize`，`parseWebpSize`，`isSlot`
  - `readSeries(root) -> Map<string, SeriesRow>`，`sourceDir`，`publicFile`，`contentPath`
  - `withChrome`，`rasterize`，`decodeSize`，`mimeOf`
  - CLI：`node scripts/content-images.ts build` 和 `import --file --series --slot`

- [ ] **Step 1：允许 `.ts` 扩展名，并加上 npm script**

`package.json` 的 `scripts` 在 `test:visual:preview` 后面加：

```json
"content:build": "node scripts/content-images.ts build",
"content:import": "node scripts/content-images.ts import",
"fonts:subset": "node scripts/subset-fonts.ts"
```

`fonts:subset` 这个名字 Task 3 才有文件。先写上没有害处：没人会在 Task 1 跑它。

`tsconfig.json` 的 `compilerOptions` 里，`noEmit` 下一行加 `"allowImportingTsExtensions": true`。

- [ ] **Step 2：写尺寸和裁切**

`scripts/lib/webp.ts`：

```ts
/**
 * WebP 尺寸（只读文件头）和裁切计算。不依赖第三方库。
 * 款式图 768×1024，毛发 / 花纹 768×768，和设计文档 §3.5 一致。
 */

export const STYLE_SIZE = { width: 768, height: 1024 };
export const FUR_SIZE = { width: 768, height: 768 };
/** 导出 WebP 的质量，对应设计文档的 q80 */
export const WEBP_QUALITY = 0.8;
/** 源图收成 JPEG 的质量。长边再大就缩小，避免仓库里躺着巨大的 PNG */
export const SOURCE_JPEG_QUALITY = 0.92;
export const SOURCE_MAX_SIDE = 1536;

const SLOTS = new Set(['01', '02', '03', '04', '05', '06', '07', '08', 'sp', 'fur']);

export function isSlot(slot: string): boolean {
  return SLOTS.has(slot);
}

/** fur 是正方形，其余槽位是 3:4 款式图 */
export function targetSize(slot: string): { width: number; height: number } {
  if (!isSlot(slot)) throw new Error(`槽位不对：${slot}（要用 01–08、sp 或 fur）`);
  return slot === 'fur' ? FUR_SIZE : STYLE_SIZE;
}

/**
 * object-fit: cover 的源矩形。源图和目标同比例时不裁，只缩放。
 * 返回值可以是小数，画布按这个矩形取样。
 */
export function coverCrop(srcW: number, srcH: number, dstW: number, dstH: number): { sx: number; sy: number; sw: number; sh: number } {
  if (!(srcW > 0) || !(srcH > 0) || !(dstW > 0) || !(dstH > 0)) throw new Error('尺寸必须是正数');
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const sw = dstW / scale;
  const sh = dstH / scale;
  return { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh };
}

/** 源图长边超过上限时等比缩小，不放大 */
export function sourceSize(srcW: number, srcH: number, maxSide = SOURCE_MAX_SIDE): { width: number; height: number } {
  if (!(srcW > 0) || !(srcH > 0)) throw new Error('尺寸必须是正数');
  const longer = Math.max(srcW, srcH);
  if (longer <= maxSide) return { width: srcW, height: srcH };
  const scale = maxSide / longer;
  return { width: Math.max(1, Math.round(srcW * scale)), height: Math.max(1, Math.round(srcH * scale)) };
}

function ascii(buf: Uint8Array, start: number, end: number): string {
  let s = '';
  for (let i = start; i < end; i++) s += String.fromCharCode(buf[i]);
  return s;
}

/**
 * 读 VP8 / VP8L / VP8X 的画布尺寸。
 * Chrome 的 canvas.toBlob('image/webp') 一般是 VP8，带扩展块时是 VP8X。
 */
export function parseWebpSize(buf: Uint8Array): { width: number; height: number; chunk: 'VP8' | 'VP8L' | 'VP8X' } {
  if (buf.length < 16 || ascii(buf, 0, 4) !== 'RIFF' || ascii(buf, 8, 12) !== 'WEBP') {
    throw new Error('不是 WebP');
  }
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const type = ascii(buf, offset, offset + 4);
    const size = readU32(buf, offset + 4);
    const data = offset + 8;
    if (data + size > buf.length) break;
    if (type === 'VP8X' && size >= 10) {
      return { width: 1 + readU24(buf, data + 4), height: 1 + readU24(buf, data + 7), chunk: 'VP8X' };
    }
    if (type === 'VP8L' && size >= 5) {
      if (buf[data] !== 0x2f) throw new Error('VP8L 签名不对');
      const bits = readU32(buf, data + 1);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, chunk: 'VP8L' };
    }
    if (type === 'VP8 ' && size >= 10) {
      if ((buf[data] & 1) !== 0) throw new Error('VP8 不是关键帧');
      if (buf[data + 3] !== 0x9d || buf[data + 4] !== 0x01 || buf[data + 5] !== 0x2a) throw new Error('VP8 起始码不对');
      return { width: readU16(buf, data + 6) & 0x3fff, height: readU16(buf, data + 8) & 0x3fff, chunk: 'VP8' };
    }
    offset = data + size + (size & 1);
  }
  throw new Error('WebP 里没有尺寸');
}

function readU16(buf: Uint8Array, offset: number): number {
  return buf[offset] | (buf[offset + 1] << 8);
}

function readU24(buf: Uint8Array, offset: number): number {
  return buf[offset] | (buf[offset + 1] << 8) | (buf[offset + 2] << 16);
}

function readU32(buf: Uint8Array, offset: number): number {
  return (buf[offset] | (buf[offset + 1] << 8) | (buf[offset + 2] << 16) | (buf[offset + 3] << 24)) >>> 0;
}
```

- [ ] **Step 3：写系列解析**

`scripts/lib/series.ts`：

```ts
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STYLE_RE = /\[\s*(\d+|'sp')\s*,\s*'((?:\\'|[^'])*)'\s*,\s*'((?:\\'|[^'])*)'\s*,\s*'(n|r|sp)'\s*,\s*'((?:\\'|[^'])*)'\s*\]/g;

export interface SeriesStyle {
  slot: string;
  name: string;
  quote: string;
  rarity: string;
  signName: string;
}

export interface SeriesRow {
  id: string;
  name: string;
  dir: string;
  art: string;
  styles: SeriesStyle[];
  slots: string[];
}

function unescapeQuotes(s: string): string {
  return s.replace(/\\'/g, "'");
}

function group(m: { [i: number]: string | undefined }, i: number): string {
  const v = m[i];
  if (v === undefined) throw new Error('款式行解析失败');
  return v;
}

/** 从一份系列源码抽出 id、目录和每个槽位的名字、台词、签名、稀有度 */
export function parseSeriesSource(text: string, file: string): SeriesRow | null {
  const id = text.match(/\bid:\s*'([^']+)'/);
  const dir = text.match(/\bdir:\s*'([^']+)'/);
  const art = text.match(/\bart:\s*'([^']+)'/);
  const name = text.match(/\bname:\s*'([^']+)'/);
  if (!id || !dir) return null;
  const styles: SeriesStyle[] = [];
  STYLE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = STYLE_RE.exec(text))) {
    const rawNo = group(m, 1);
    const no = rawNo === "'sp'" ? 'sp' : rawNo.padStart(2, '0');
    styles.push({
      slot: no,
      name: unescapeQuotes(group(m, 2)),
      quote: unescapeQuotes(group(m, 3)),
      rarity: group(m, 4),
      signName: unescapeQuotes(group(m, 5)),
    });
  }
  if (styles.length === 0) throw new Error(`${file} 有 dir 但没有款式`);
  return {
    id: group(id, 1),
    name: name ? group(name, 1) : group(id, 1),
    dir: group(dir, 1),
    art: art ? group(art, 1) : 'photo',
    styles,
    slots: [...styles.map(s => s.slot), 'fur'],
  };
}

/** 读 src/content 下所有系列。宠物和商店文件没有 dir，会跳过 */
export function readSeries(root: string): Map<string, SeriesRow> {
  const dir = join(root, 'src', 'content');
  const files: string[] = [];
  const walk = (d: string): void => {
    for (const ent of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.name.endsWith('.ts')) files.push(p);
    }
  };
  walk(dir);
  const table = new Map<string, SeriesRow>();
  for (const file of files.sort()) {
    const series = parseSeriesSource(readFileSync(file, 'utf8'), file);
    if (!series) continue;
    if (table.has(series.id)) throw new Error(`系列 id 重复：${series.id}`);
    table.set(series.id, series);
  }
  return table;
}

/** assets/content/cat/orange → content-src/cat/orange */
export function sourceDir(series: SeriesRow): string {
  const prefix = 'assets/content/';
  if (!series.dir.startsWith(prefix)) throw new Error(`目录不是内容图：${series.dir}`);
  return `content-src/${series.dir.slice(prefix.length)}`;
}

export function publicFile(series: SeriesRow, slot: string): string {
  return `public/${series.dir}/${slot}.webp`;
}

export function contentPath(series: SeriesRow, slot: string): string {
  return `${series.dir}/${slot}.webp`;
}
```

- [ ] **Step 4：写 Chrome 栅格化**

`scripts/lib/raster.ts`：

```ts
/**
 * 用本机 Chrome 把一张图裁成指定尺寸。
 * WebP / JPEG 都走 canvas.toBlob，同一台 Chrome 上输出是稳定的。
 */
import type { Page } from '@playwright/test';

export interface RasterJob {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dstW: number;
  dstH: number;
  mime: string;
  quality: number;
}

export async function withChrome<T>(fn: (page: Page) => Promise<T>): Promise<T> {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><meta charset="utf-8"><title>raster</title>');
    return await fn(page);
  } finally {
    await browser.close();
  }
}

export function mimeOf(file: string): string {
  const lower = file.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  throw new Error(`只接受 PNG、JPEG、WebP：${file}`);
}

export async function decodeSize(page: Page, dataUrl: string): Promise<{ width: number; height: number }> {
  const size = await page.evaluate(async (url: string) => {
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      throw new Error('图片解码失败');
    }
    return { width: img.naturalWidth, height: img.naturalHeight };
  }, dataUrl);
  if (!(size.width > 0) || !(size.height > 0)) throw new Error('图片尺寸是 0');
  return size;
}

/** 把源图的一个矩形画进目标画布。先铺白底，透明 PNG 不会带上 alpha。 */
export async function rasterize(page: Page, dataUrl: string, job: RasterJob): Promise<Buffer> {
  const binary = await page.evaluate(async (arg: { url: string } & RasterJob) => {
    const img = new Image();
    img.src = arg.url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = arg.dstW;
    canvas.height = arg.dstH;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('没有 2d 上下文');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, arg.dstW, arg.dstH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, arg.sx, arg.sy, arg.sw, arg.sh, 0, 0, arg.dstW, arg.dstH);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob 失败'))), arg.mime, arg.quality);
    });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode(...Array.from(bytes.subarray(i, i + 0x8000)));
    }
    return s;
  }, { url: dataUrl, ...job });
  return Buffer.from(binary, 'latin1');
}
```

大图不要对整个 `Uint8Array` 做 `String.fromCharCode(...bytes)`。按 0x8000 切片，否则参数个数会爆。

- [ ] **Step 5：写 CLI**

`scripts/content-images.ts`：

```ts
/**
 * 内容图：源图放 content-src/<animal>/<series>/<slot>.jpg，
 * 导出到 public/assets/content/<animal>/<series>/<slot>.webp。
 *
 *   node scripts/content-images.ts build
 *   node scripts/content-images.ts import --file <图片> --series <系列 id> --slot <01–08|sp|fur>
 *
 * build 把已有源图全部重做成 WebP。
 * import 把任意 PNG / JPEG / WebP 收成 JPEG（质量 0.92，长边不超过 1536）写进源图目录，再导出这一张，
 * 并从 content-src/pending.json 里去掉对应路径。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { contentPath, publicFile, readSeries, sourceDir, type SeriesRow } from './lib/series.ts';
import { decodeSize, mimeOf, rasterize, withChrome } from './lib/raster.ts';
import { SOURCE_JPEG_QUALITY, SOURCE_MAX_SIDE, WEBP_QUALITY, coverCrop, isSlot, sourceSize, targetSize } from './lib/webp.ts';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PENDING = join(root, 'content-src', 'pending.json');

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function dataUrl(bytes: Uint8Array, mime: string): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
}

function readPending(): string[] | null {
  if (!existsSync(PENDING)) return null;
  const list: unknown = JSON.parse(readFileSync(PENDING, 'utf8'));
  if (!Array.isArray(list) || list.some(x => typeof x !== 'string')) throw new Error('content-src/pending.json 必须是字符串数组');
  return list as string[];
}

function writePending(list: readonly string[]): void {
  mkdirSync(dirname(PENDING), { recursive: true });
  writeFileSync(PENDING, `${JSON.stringify([...list].sort(), null, 2)}\n`);
}

async function exportWebp(page: Page, series: SeriesRow, slot: string, jpegBytes: Uint8Array): Promise<string> {
  const url = dataUrl(jpegBytes, 'image/jpeg');
  const size = await decodeSize(page, url);
  const dst = targetSize(slot);
  const crop = coverCrop(size.width, size.height, dst.width, dst.height);
  const webp = await rasterize(page, url, {
    ...crop, dstW: dst.width, dstH: dst.height, mime: 'image/webp', quality: WEBP_QUALITY,
  });
  const out = join(root, publicFile(series, slot));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, webp);
  return out;
}

async function buildAll() {
  const table = readSeries(root);
  const jobs: { series: SeriesRow; slot: string; src: string }[] = [];
  for (const series of table.values()) {
    for (const slot of series.slots) {
      const src = join(root, sourceDir(series), `${slot}.jpg`);
      if (existsSync(src)) jobs.push({ series, slot, src });
    }
  }
  if (jobs.length === 0) {
    console.log('没有源图，跳过');
    return;
  }
  await withChrome(async page => {
    for (const job of jobs) {
      const out = await exportWebp(page, job.series, job.slot, readFileSync(job.src));
      console.log(`${job.src.slice(root.length + 1)} → ${out.slice(root.length + 1)}`);
    }
  });
  console.log(`✓ ${jobs.length} 张 WebP`);
}

async function importOne() {
  const file = arg('--file');
  const seriesId = arg('--series');
  const slot = arg('--slot');
  if (!file || !seriesId || !slot) {
    throw new Error('用法：node scripts/content-images.ts import --file <图片> --series <系列 id> --slot <01–08|sp|fur>');
  }
  if (!isSlot(slot)) throw new Error(`槽位不对：${slot}（要用 01–08、sp 或 fur）`);
  const abs = resolve(file);
  if (!existsSync(abs)) throw new Error(`找不到文件：${abs}`);
  const series = readSeries(root).get(seriesId);
  if (!series) throw new Error(`没有这个系列：${seriesId}`);
  if (!series.slots.includes(slot)) throw new Error(`${seriesId} 没有槽位 ${slot}`);
  const mime = mimeOf(abs);
  const bytes = readFileSync(abs);
  await withChrome(async page => {
    const url = dataUrl(bytes, mime);
    const size = await decodeSize(page, url);
    const fitted = sourceSize(size.width, size.height, SOURCE_MAX_SIDE);
    const jpeg = await rasterize(page, url, {
      sx: 0, sy: 0, sw: size.width, sh: size.height,
      dstW: fitted.width, dstH: fitted.height, mime: 'image/jpeg', quality: SOURCE_JPEG_QUALITY,
    });
    const src = join(root, sourceDir(series), `${slot}.jpg`);
    mkdirSync(dirname(src), { recursive: true });
    writeFileSync(src, jpeg);
    const out = await exportWebp(page, series, slot, jpeg);
    console.log(`${abs} → ${src.slice(root.length + 1)}（${fitted.width}×${fitted.height} JPEG）→ ${out.slice(root.length + 1)}`);
  });
  const path = contentPath(series, slot);
  const pending = readPending();
  if (pending && pending.includes(path)) {
    writePending(pending.filter(p => p !== path));
    console.log(`待生成清单去掉 ${path}`);
  }
}

const cmd = process.argv[2];
try {
  if (cmd === 'build') await buildAll();
  else if (cmd === 'import') await importOne();
  else {
    console.error('用法：node scripts/content-images.ts build | import --file <图片> --series <id> --slot <槽位>');
    process.exit(1);
  }
} catch (e) {
  console.error(`✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
```

- [ ] **Step 6：写测试**

`tests/content-images.test.ts`：

```ts
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { SERIES } from '../src/content';
import { decodeSize, rasterize, withChrome } from '../scripts/lib/raster.ts';
import { readSeries } from '../scripts/lib/series.ts';
import { coverCrop, parseWebpSize, sourceSize, targetSize } from '../scripts/lib/webp.ts';

function chunk(type: string, data: Buffer): Buffer {
  const tag = Buffer.from(type);
  const crc = crc32(Buffer.concat([tag, data]));
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc >>> 0);
  return Buffer.concat([len, tag, data, c]);
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 测试用的无依赖 PNG：左半红、右半蓝，用来确认居中裁切吃掉的是哪一侧 */
function png(width: number, height: number): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      const i = row + 1 + x * 3;
      const left = x < width / 2;
      raw[i] = left ? 220 : 20;
      raw[i + 1] = 30;
      raw[i + 2] = left ? 20 : 200;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const body = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return body;
}

function riff(type: string, payload: Buffer): Buffer {
  const data = Buffer.concat([Buffer.from(type), u32le(payload.length), payload]);
  return Buffer.concat([Buffer.from('RIFF'), u32le(data.length + 4), Buffer.from('WEBP'), data]);
}

function u32le(n: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
}

describe('内容图尺寸', () => {
  it('款式图是 768×1024，毛发图是 768×768', () => {
    expect(targetSize('01')).toEqual({ width: 768, height: 1024 });
    expect(targetSize('sp')).toEqual({ width: 768, height: 1024 });
    expect(targetSize('fur')).toEqual({ width: 768, height: 768 });
    expect(() => targetSize('09')).toThrow(/槽位/);
  });

  it('和目标同比例时不裁，只缩放', () => {
    expect(coverCrop(864, 1152, 768, 1024)).toEqual({ sx: 0, sy: 0, sw: 864, sh: 1152 });
    expect(coverCrop(1024, 1024, 768, 768)).toEqual({ sx: 0, sy: 0, sw: 1024, sh: 1024 });
  });

  it('源图更宽时裁掉左右，更高时裁掉上下', () => {
    const wide = coverCrop(1000, 1000, 768, 1024);
    expect(wide.sy).toBe(0);
    expect(wide.sh).toBe(1000);
    expect(wide.sx).toBeCloseTo(125);
    expect(wide.sw).toBeCloseTo(750);
    const tall = coverCrop(1000, 1000, 1024, 768);
    expect(tall.sx).toBe(0);
    expect(tall.sw).toBe(1000);
    expect(tall.sy).toBeCloseTo(125);
  });

  it('源图长边超过 1536 才缩小，不放大', () => {
    expect(sourceSize(864, 1152)).toEqual({ width: 864, height: 1152 });
    expect(sourceSize(2000, 1000)).toEqual({ width: 1536, height: 768 });
  });

  it('能读出 VP8、VP8L、VP8X 三种头的宽高', () => {
    const vp8 = Buffer.alloc(10);
    vp8[3] = 0x9d;
    vp8[4] = 0x01;
    vp8[5] = 0x2a;
    vp8.writeUInt16LE(768, 6);
    vp8.writeUInt16LE(1024, 8);
    expect(parseWebpSize(riff('VP8 ', vp8))).toEqual({ width: 768, height: 1024, chunk: 'VP8' });

    const vp8l = Buffer.alloc(5);
    vp8l[0] = 0x2f;
    vp8l.writeUInt32LE((768 - 1) | ((768 - 1) << 14), 1);
    expect(parseWebpSize(riff('VP8L', vp8l))).toEqual({ width: 768, height: 768, chunk: 'VP8L' });

    const vp8x = Buffer.alloc(10);
    vp8x.writeUIntLE(1024 - 1, 4, 3);
    vp8x.writeUIntLE(768 - 1, 7, 3);
    expect(parseWebpSize(riff('VP8X', vp8x))).toEqual({ width: 1024, height: 768, chunk: 'VP8X' });
    expect(() => parseWebpSize(Buffer.from('nope'))).toThrow(/不是 WebP/);
  });
});

describe('系列目录', () => {
  it('从源码读出的系列、槽位和内容数据一致', () => {
    const table = readSeries(process.cwd());
    expect([...table.keys()].sort()).toEqual(SERIES.map(s => s.id).sort());
    for (const series of SERIES) {
      const row = table.get(series.id)!;
      expect(row.dir).toBe(series.styles[0]!.image.replace(/\/[^/]+$/, ''));
      expect(row.art).toBe(series.art);
      expect(row.styles.map(s => s.name)).toEqual(series.styles.map(s => s.name));
      expect(row.styles.map(s => s.quote)).toEqual(series.styles.map(s => s.quote));
      expect(row.styles.map(s => s.signName)).toEqual(series.styles.map(s => s.signName));
      expect(row.slots.at(-1)).toBe('fur');
    }
  });
});

describe('Chrome 导出 WebP', () => {
  it('按目标尺寸导出，连跑两次字节相同', async () => {
    const pngBytes = png(40, 20);
    const url = `data:image/png;base64,${pngBytes.toString('base64')}`;
    const once = await withChrome(async page => {
      const size = await decodeSize(page, url);
      expect(size).toEqual({ width: 40, height: 20 });
      const crop = coverCrop(size.width, size.height, 16, 16);
      const job = { ...crop, dstW: 16, dstH: 16, mime: 'image/webp', quality: 0.8 };
      const a = await rasterize(page, url, job);
      const b = await rasterize(page, url, job);
      return { a, b };
    });
    expect(Buffer.compare(once.a, once.b)).toBe(0);
    expect(parseWebpSize(once.a)).toMatchObject({ width: 16, height: 16 });
  }, 60_000);
});
```

- [ ] **Step 7：跑测试**

```powershell
npm test
npm run typecheck
```

预期：Vitest 665 passed（658 + 7）。typecheck 通过。Chrome 那一条有 60 秒超时，第一次启动 Chrome 会慢一些。

这一步还没有源图，不要跑 `content:build`。不要改截图。

- [ ] **Step 8：提交**

```powershell
git add -- package.json tsconfig.json scripts/lib/webp.ts scripts/lib/series.ts scripts/lib/raster.ts scripts/content-images.ts tests/content-images.test.ts
git commit -m "feat: 内容图转 WebP 的脚本"
git status --short
```

预期：工作区干净。不要提交本计划。

---

### Task 2：接入已有的 12 张内容图

**Files:**
- Create: `content-src/cat/orange/01.jpg` … `08.jpg`、`sp.jpg`、`fur.jpg`
- Create: `content-src/cat/ragdoll/01.jpg`
- Create: `content-src/cat/british/01.jpg`
- Create: `content-src/pending.json`
- Create: `public/assets/content/cat/...` 下对应的 12 张 `.webp`
- Create: `tests/content-assets.test.ts`

**Interfaces:**
- Consumes: Task 1 的 `content:build`、`content:import`、`parseWebpSize`。
- Produces: 12 张正式 WebP。`dev/devAssets.ts` 先留着，开发页暂时还走设计稿 JPG，所以截图不变。

- [ ] **Step 1：按字节复制 12 张源图**

设计稿原件留在原地。复制，不要移动。

| 设计稿 | 源图 |
|---|---|
| `card-orange-loaf.jpg` | `content-src/cat/orange/01.jpg` |
| `card-orange-tilt.jpg` | `content-src/cat/orange/02.jpg` |
| `card-orange-paw.jpg` | `content-src/cat/orange/03.jpg` |
| `card-orange-stretch.jpg` | `content-src/cat/orange/04.jpg` |
| `card-orange-fishhug.jpg` | `content-src/cat/orange/05.jpg` |
| `card-orange-yarn.jpg` | `content-src/cat/orange/06.jpg` |
| `card-orange-sunbath.jpg` | `content-src/cat/orange/07.jpg` |
| `card-orange-bellyup.jpg` | `content-src/cat/orange/08.jpg` |
| `card-orange-king-hidden.jpg` | `content-src/cat/orange/sp.jpg` |
| `fur-orange.jpg` | `content-src/cat/orange/fur.jpg` |
| `card-ragdoll-box.jpg` | `content-src/cat/ragdoll/01.jpg` |
| `card-british-lookup.jpg` | `content-src/cat/british/01.jpg` |

目录是 `docs/superpowers/specs/2026-11-30-mengzhua-prototypes/`。`Copy-Item` 之后两边 SHA256 必须相同。不要对这 12 张跑 import，import 会重编码。

- [ ] **Step 2：写待生成清单**

`content-src/pending.json`（58 条，已排序）：

```json
[
  "assets/content/cat/british/02.webp",
  "assets/content/cat/british/03.webp",
  "assets/content/cat/british/04.webp",
  "assets/content/cat/british/05.webp",
  "assets/content/cat/british/06.webp",
  "assets/content/cat/british/07.webp",
  "assets/content/cat/british/08.webp",
  "assets/content/cat/british/fur.webp",
  "assets/content/cat/british/sp.webp",
  "assets/content/cat/office/01.webp",
  "assets/content/cat/office/02.webp",
  "assets/content/cat/office/03.webp",
  "assets/content/cat/office/04.webp",
  "assets/content/cat/office/05.webp",
  "assets/content/cat/office/06.webp",
  "assets/content/cat/office/07.webp",
  "assets/content/cat/office/08.webp",
  "assets/content/cat/office/fur.webp",
  "assets/content/cat/office/sp.webp",
  "assets/content/cat/ragdoll/02.webp",
  "assets/content/cat/ragdoll/03.webp",
  "assets/content/cat/ragdoll/04.webp",
  "assets/content/cat/ragdoll/05.webp",
  "assets/content/cat/ragdoll/06.webp",
  "assets/content/cat/ragdoll/07.webp",
  "assets/content/cat/ragdoll/08.webp",
  "assets/content/cat/ragdoll/fur.webp",
  "assets/content/cat/ragdoll/sp.webp",
  "assets/content/cat/siamese/01.webp",
  "assets/content/cat/siamese/02.webp",
  "assets/content/cat/siamese/03.webp",
  "assets/content/cat/siamese/04.webp",
  "assets/content/cat/siamese/05.webp",
  "assets/content/cat/siamese/06.webp",
  "assets/content/cat/siamese/07.webp",
  "assets/content/cat/siamese/08.webp",
  "assets/content/cat/siamese/fur.webp",
  "assets/content/cat/siamese/sp.webp",
  "assets/content/cat/sweets/01.webp",
  "assets/content/cat/sweets/02.webp",
  "assets/content/cat/sweets/03.webp",
  "assets/content/cat/sweets/04.webp",
  "assets/content/cat/sweets/05.webp",
  "assets/content/cat/sweets/06.webp",
  "assets/content/cat/sweets/07.webp",
  "assets/content/cat/sweets/08.webp",
  "assets/content/cat/sweets/fur.webp",
  "assets/content/cat/sweets/sp.webp",
  "assets/content/cat/wuxia/01.webp",
  "assets/content/cat/wuxia/02.webp",
  "assets/content/cat/wuxia/03.webp",
  "assets/content/cat/wuxia/04.webp",
  "assets/content/cat/wuxia/05.webp",
  "assets/content/cat/wuxia/06.webp",
  "assets/content/cat/wuxia/07.webp",
  "assets/content/cat/wuxia/08.webp",
  "assets/content/cat/wuxia/fur.webp",
  "assets/content/cat/wuxia/sp.webp"
]
```

这 58 条是 70 条应有路径减去上面 12 张。不要把已有文件的路径写进去。

- [ ] **Step 3：导出 WebP**

```powershell
npm run content:build
```

预期：12 行 `content-src\... → public\assets\...`，然后 `✓ 12 张 WebP`。再跑一次，同一张 WebP 的字节不变（可以写个临时脚本比 SHA256，比完删掉）。Chrome 出的是 VP8X。款式图 768×1024，橘猫 fur 768×768。

- [ ] **Step 4：写完整性测试**

`tests/content-assets.test.ts`：

```ts
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SERIES } from '../src/content';
import { parseWebpSize } from '../scripts/lib/webp.ts';

/**
 * 待生成清单清空（[]）时，下面的测试要求 70 张全部在磁盘上，尺寸也要对。
 * 第 7b 阶段每导入一张，`content:import` 会从 content-src/pending.json 删掉对应路径。
 * 清单里不许有已经存在的文件，清单外的应有图也不许缺。
 */
const PENDING_FILE = 'content-src/pending.json';
/** 源图上限。12 张约 3.4 MB，70 张按同样密度约 20 MB，40 MB 用来挡住误提交的大 PNG。 */
const SOURCE_BUDGET = 40 * 1024 * 1024;
/**
 * public/assets 上限（图片 + 字体子集）。12 张 WebP 约 0.7 MB，满编 70 张按单张 200 KB 约 14 MB，字体子集不到 1 MB。
 * 24 MB 留给这些文件。APK 目标是 60 MB，还要放 JS、壳和余量。
 */
const PUBLIC_ASSET_BUDGET = 24 * 1024 * 1024;

function expected(): { path: string; width: number; height: number }[] {
  const items: { path: string; width: number; height: number }[] = [];
  for (const s of SERIES) {
    items.push({ path: s.furImage, width: 768, height: 768 });
    for (const st of s.styles) items.push({ path: st.image, width: 768, height: 1024 });
  }
  return items;
}

function dirSize(dir: string): number {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    n += st.isDirectory() ? dirSize(p) : st.size;
  }
  return n;
}

describe('内容图完整性', () => {
  it('缺图必须写在待生成清单里；清单清空就等于 70 张齐了', () => {
    const pending = JSON.parse(readFileSync(PENDING_FILE, 'utf8')) as string[];
    expect(pending).toEqual([...pending].sort());
    expect(new Set(pending).size).toBe(pending.length);
    const pendingSet = new Set(pending);
    const items = expected();
    expect(items).toHaveLength(70);
    const expectedPaths = new Set(items.map(i => i.path));
    for (const p of pending) expect(expectedPaths.has(p), p).toBe(true);
    for (const item of items) {
      const file = `public/${item.path}`;
      const exists = existsSync(file);
      if (pendingSet.has(item.path)) {
        expect(exists, `${item.path} 还在待生成清单里，文件却已经有了`).toBe(false);
      } else {
        expect(exists, `${item.path} 不在待生成清单里`).toBe(true);
        const size = parseWebpSize(readFileSync(file));
        expect(size.width, item.path).toBe(item.width);
        expect(size.height, item.path).toBe(item.height);
      }
    }
  });

  it('已入库的源图是 JPEG，体积留在 APK 预算里', () => {
    expect(dirSize('content-src')).toBeLessThanOrEqual(SOURCE_BUDGET);
    expect(dirSize('public/assets')).toBeLessThanOrEqual(PUBLIC_ASSET_BUDGET);
    const pending = new Set(JSON.parse(readFileSync(PENDING_FILE, 'utf8')) as string[]);
    for (const item of expected()) {
      if (pending.has(item.path)) continue;
      const jpg = item.path.replace(/^assets\/content\//, 'content-src/').replace(/\.webp$/, '.jpg');
      const buf = readFileSync(jpg);
      expect(buf[0], jpg).toBe(0xff);
      expect(buf[1], jpg).toBe(0xd8);
    }
  });
});
```

- [ ] **Step 5：确认 import 会改清单，然后还原**

用一张已有的设计稿假装新图，导入到一个还空着的槽位，确认源 JPEG、WebP 出现，清单少一条。然后删掉这次写出的 jpg、webp 和空目录，把 `pending.json` 还原。不要把暹罗或别的系列的试导入留在提交里。

```powershell
npm run content:import -- --file docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg --series cat-siamese --slot 01
```

预期：`content-src/cat/siamese/01.jpg` 是 JPEG，`public/assets/content/cat/siamese/01.webp` 是 768×1024，清单从 58 条变成 57 条。还原之后清单回到 Step 2 的 58 条，暹罗目录不存在。

- [ ] **Step 6：跑测试并提交**

```powershell
npm test
git add -- content-src tests/content-assets.test.ts public/assets/content
git commit -m "feat: 接入已有的 12 张内容图"
git status --short
```

预期：Vitest 667 passed。不要 `git add public/assets` 以外的字体（这一步还没有字体）。不要删 `dev/devAssets.ts`。截图测试不用重跑全量；这一步没有改渲染。

---

### Task 3：子集化霞鹜文楷和马善政毛笔

**Files:**
- Create: `scripts/lib/charset.ts`
- Create: `scripts/subset-fonts.ts`
- Create: `public/assets/fonts/charset.txt`
- Create: `public/assets/fonts/lxgw-wenkai-regular.woff2`
- Create: `public/assets/fonts/lxgw-wenkai-medium.woff2`
- Create: `public/assets/fonts/ma-shan-zheng.woff2`
- Create: `public/assets/fonts/OFL-LXGWWenKai.txt`
- Create: `public/assets/fonts/OFL-MaShanZheng.txt`
- Create: `tests/font-charset.test.ts`
- Modify: `.gitignore`（`.font-cache/`）

**Interfaces:**
- Consumes: `readSeries`。`src/cards/text.ts` 的 `fitText` 会在放不下时追加 `…`。
- Produces: `requiredCharacters(root) -> string`。三个 woff2。`FONT_FILES` 仍是空的，所以卡面还用系统字体，截图不变。

- [ ] **Step 1：装 fontTools，忽略缓存目录**

```powershell
python -m pip install --user fonttools brotli
```

脚本不在 PATH 上没关系。调用方式是 `python -m fontTools.subset`，不要写 `pyftsubset`。

`.gitignore` 在 `.superpowers/` 下面加一行 `.font-cache/`。

- [ ] **Step 2：写字符表**

`scripts/lib/charset.ts`：

```ts
/**
 * 卡面楷体 / 毛笔要覆盖的字符。
 * 内容数据里的款式名、台词、签名，加上可打印 ASCII、省略号，
 * 以及画家里直接写死、用 kai / brush 画出来的字符串。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSeries } from './series.ts';

/** fitText 放不下时会在楷体名字或台词末尾加这个 */
export const ELLIPSIS = '…';

const LITERAL_RE = /draw(?:Gold)?Text\(\s*[^,]+,\s*'((?:\\'|[^'])*)'[\s\S]{0,500}?role:\s*'(kai|brush)'/g;
const PROBE_RE = /\b(?:kai|brush):\s*'((?:\\'|[^'])*)'/g;

export function printableAscii(): string {
  return Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
}

export function literalFontStrings(text: string): string[] {
  const out: string[] = [];
  for (const re of [LITERAL_RE, PROBE_RE]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const s = m[1];
      if (s) out.push(s.replace(/\\'/g, "'"));
    }
  }
  return out;
}

function sourceFiles(root: string): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.name.endsWith('.ts') || ent.name.endsWith('.tsx')) files.push(p);
    }
  };
  walk(join(root, 'src'));
  return files;
}

/** 排序后的字符，不含换行。写成文件时另起一行。 */
export function requiredCharacters(root: string): string {
  const chunks: string[] = [printableAscii(), ELLIPSIS];
  for (const series of readSeries(root).values()) {
    for (const style of series.styles) chunks.push(style.name, style.quote, style.signName);
  }
  for (const file of sourceFiles(root)) chunks.push(...literalFontStrings(readFileSync(file, 'utf8')));
  const set = new Set(chunks.join(''));
  return [...set].sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0)).join('');
}
```

楷体 / 毛笔真正画到卡面上的，是款式的 `name`、`quote`、`signName`。系列名和界面句子走无衬线，不进子集。`drawText` / `drawGoldText` 的字面量如果后面 500 个字符里出现 `role: 'kai'` 或 `role: 'brush'`，也算进去。探测串 `kai: '…'` / `brush: '…'` 同样算。

- [ ] **Step 3：写子集化脚本**

`scripts/subset-fonts.ts`：

```ts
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
```

钉死的文件：

| 文件 | URL | SHA256 |
|---|---|---|
| LXGW WenKai Regular v1.530 | `https://github.com/lxgw/LxgwWenKai/releases/download/v1.530/LXGWWenKai-Regular.ttf` | `2d73eea94ad808999d90c0000c239a84a33b09d4bc6ab6c5b8bbf1eda8a7fc8b` |
| LXGW WenKai Medium v1.530 | 同发布里的 `LXGWWenKai-Medium.ttf` | `f4b8a34d1f838fe411540cb7c97b1c384ac9738a876c4104500bc42508b2312a` |
| Ma Shan Zheng | `https://raw.githubusercontent.com/google/fonts/406197b91ff39a93061c2c2eeaee67ddf2ae1f0d/ofl/mashanzheng/MaShanZheng-Regular.ttf` | `6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb` |
| OFL 文楷 | `https://raw.githubusercontent.com/lxgw/LxgwWenKai/v1.530/OFL.txt` | `1a25e35da1031c6c3436fde545bb9cb5aca954e9873afe510c834b8b79bd21a0` |
| OFL 马善政 | 同一 commit 的 `ofl/mashanzheng/OFL.txt` | `d7bdb1cee215b689e23c2f95672a6084c790542170648267a55114103d756a08` |

文楷的 OFL 允许为网页分发子集 woff2，不要把完整 TTF 当桌面字体再分发。完整 TTF 只留在 `.font-cache/`。

- [ ] **Step 4：跑子集化**

```powershell
npm run fonts:subset
```

预期：`字符 421 个`。三个 woff2 都打印 `cmap`，没有「子集丢了源字体里有的字」。体积大约是 regular 95144 字节、medium 95164 字节、毛笔 145652 字节。OFL 两个文本在 `public/assets/fonts/`。

- [ ] **Step 5：写测试**

`tests/font-charset.test.ts`：

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { requiredCharacters } from '../scripts/lib/charset.ts';

describe('字体子集字符', () => {
  it('字符表和卡面会画的字一致，内容里新加的字必须重新子集化', () => {
    const required = requiredCharacters(process.cwd());
    const charset = readFileSync('public/assets/fonts/charset.txt', 'utf8').replace(/\n$/, '');
    expect(charset).toBe(required);
  });

  it('子集是 woff2，旁边带着 SIL OFL 许可', () => {
    for (const file of [
      'public/assets/fonts/lxgw-wenkai-regular.woff2',
      'public/assets/fonts/lxgw-wenkai-medium.woff2',
      'public/assets/fonts/ma-shan-zheng.woff2',
    ]) {
      expect(readFileSync(file).subarray(0, 4).toString('ascii'), file).toBe('wOF2');
    }
    for (const file of ['public/assets/fonts/OFL-LXGWWenKai.txt', 'public/assets/fonts/OFL-MaShanZheng.txt']) {
      expect(readFileSync(file, 'utf8'), file).toContain('SIL Open Font License');
    }
  });
});
```

- [ ] **Step 6：跑测试并提交**

```powershell
npm test
git add -- .gitignore scripts/lib/charset.ts scripts/subset-fonts.ts tests/font-charset.test.ts public/assets/fonts
git commit -m "feat: 子集化霞鹜文楷和马善政毛笔"
git status --short
```

预期：Vitest 669 passed。`git status` 不要出现 `.font-cache/`。

这一步仍然不要改 `src/cards/fonts.ts`。先确认截图还是 148：

```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```

预期：148 passed。

---

### Task 4：卡面改用子集字体和正式内容图

**Files:**
- Modify: `src/cards/fonts.ts`
- Modify: `tests/cards-fonts.test.ts`
- Delete: `dev/devAssets.ts`
- Modify: `dev/app.ts`、`dev/gallery.tsx`、`dev/opening.tsx`、`dev/wall.tsx`
- Modify: `src/cards/assets.ts`、`src/content/cat/sweets.ts`、`wuxia.ts`、`office.ts`
- Modify: `tests/three-boundary.test.ts`、`tests/content.test.ts`、`tests/visual/app-helpers.ts`、`tests/visual/opening.spec.ts`
- Modify: 基准图、`docs/images/gallery.jpg`、`docs/images/opening.jpg`
- Modify: `README.md` 和两份设计文档

**Interfaces:**
- Consumes: Task 2 的 WebP、Task 3 的 woff2 和字符表。
- Produces: `FONT_FILES` 四条，`CARD_FONT_TIMEOUT_MS = 4000`。开发页不再调用 `setAssetResolver`。

- [ ] **Step 1：填字体表，加上超时**

`src/cards/fonts.ts` 整文件换成：

```ts
/**
 * 卡面字体。楷体 400 用霞鹜文楷 Regular，楷体 700 用 Medium（文楷没有 Bold，合成粗体会糊）。
 * 马善政只有一个字重，同一份文件登记成 400 和 700，签名不会被合成加粗。
 * 字体栈已经把它们排在最前，文件加载失败时用系统字体。
 */
export type FontRole = 'sans' | 'kai' | 'brush';

export const FONT_STACK: Record<FontRole, string> = {
  sans: 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  kai: '"LXGW WenKai", KaiTi, STKaiti, "Kaiti SC", serif',
  brush: '"Ma Shan Zheng", "LXGW WenKai", KaiTi, STKaiti, "Kaiti SC", serif',
};

/** canvas 的 ctx.font 字符串；字号保留一位小数 */
export function canvasFont(role: FontRole, size: number, weight = 400, italic = false): string {
  return `${italic ? 'italic ' : ''}${weight} ${+size.toFixed(1)}px ${FONT_STACK[role]}`;
}

export interface FontFile {
  family: string;
  /** 相对 BASE_URL 的路径，如 assets/fonts/lxgw-wenkai-subset.woff2 */
  url: string;
  weight?: string;
}

/** 子集字体。路径相对 BASE_URL */
export const FONT_FILES: readonly FontFile[] = [
  { family: 'LXGW WenKai', url: 'assets/fonts/lxgw-wenkai-regular.woff2', weight: '400' },
  { family: 'LXGW WenKai', url: 'assets/fonts/lxgw-wenkai-medium.woff2', weight: '700' },
  { family: 'Ma Shan Zheng', url: 'assets/fonts/ma-shan-zheng.woff2', weight: '400' },
  { family: 'Ma Shan Zheng', url: 'assets/fonts/ma-shan-zheng.woff2', weight: '700' },
];

/** 等字体的最长时间。文件下不来或浏览器一直不回调时，用字体栈里的后备字体继续画 */
export const CARD_FONT_TIMEOUT_MS = 4000;

const PROBE: Record<FontRole, string> = { sans: '萌爪卡盒 No.01 ★', kai: '揣手面包', brush: '小国王' };

let ready: Promise<void> | null = null;

function withTimeout(p: Promise<void>, ms: number): Promise<void> {
  return new Promise(resolve => {
    const timer = setTimeout(resolve, ms);
    p.then(() => {
      clearTimeout(timer);
      resolve();
    }, () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function loadCardFonts(): Promise<void> {
  for (const f of FONT_FILES) {
    try {
      const face = new FontFace(f.family, `url(${import.meta.env.BASE_URL}${f.url})`, { weight: f.weight ?? '400', display: 'swap' });
      document.fonts.add(await face.load());
    } catch {
      // 字体文件加载失败就用字体栈里的后备字体
    }
  }
  const roles = Object.keys(FONT_STACK) as FontRole[];
  await Promise.all(roles.map(role => document.fonts.load(canvasFont(role, 40, role === 'sans' ? 400 : 700), PROBE[role]).catch(() => [])));
}

/** canvas 不会自己等字体：画字前等卡面字体可用。只执行一次，不会 reject；没有 document 时直接完成。最多等 CARD_FONT_TIMEOUT_MS */
export function waitForCardFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  ready ??= loadCardFonts();
  return withTimeout(ready, CARD_FONT_TIMEOUT_MS);
}
```

`waitForCardFonts` 在没有 `document` 时直接 `return Promise.resolve()`，不要写成 `ready ??= ...` 之后再返回。Node 测试会先走到这条早退；如果把早退的结果缓存了，后面的浏览器测试会拿到一个已经完成的空 promise。

- [ ] **Step 2：补字体测试**

`tests/cards-fonts.test.ts` 整文件换成：

```ts
import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CARD_FONT_TIMEOUT_MS, FONT_FILES, FONT_STACK, canvasFont, waitForCardFonts } from '../src/cards/fonts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('卡面字体', () => {
  it('canvasFont 拼出 canvas 字体串，楷体和毛笔字把第 7 阶段的子集字体排在最前', () => {
    expect(canvasFont('kai', 57.5, 700)).toBe(`700 57.5px ${FONT_STACK.kai}`);
    expect(canvasFont('sans', 30)).toBe(`400 30px ${FONT_STACK.sans}`);
    expect(canvasFont('sans', 66, 900, true)).toBe(`italic 900 66px ${FONT_STACK.sans}`);
    expect(canvasFont('brush', 51.04)).toBe(`400 51px ${FONT_STACK.brush}`);
    expect(FONT_STACK.kai.startsWith('"LXGW WenKai"')).toBe(true);
    expect(FONT_STACK.brush.startsWith('"Ma Shan Zheng"')).toBe(true);
    for (const stack of Object.values(FONT_STACK)) expect(stack).toMatch(/(sans-serif|serif)$/);
  });

  it('没有 document（Vitest 的 node 环境）时 waitForCardFonts 直接完成', async () => {
    await expect(waitForCardFonts()).resolves.toBeUndefined();
  });

  it('登记楷体 Regular / Medium 和毛笔，文件都在', () => {
    expect(FONT_FILES).toEqual([
      { family: 'LXGW WenKai', url: 'assets/fonts/lxgw-wenkai-regular.woff2', weight: '400' },
      { family: 'LXGW WenKai', url: 'assets/fonts/lxgw-wenkai-medium.woff2', weight: '700' },
      { family: 'Ma Shan Zheng', url: 'assets/fonts/ma-shan-zheng.woff2', weight: '400' },
      { family: 'Ma Shan Zheng', url: 'assets/fonts/ma-shan-zheng.woff2', weight: '700' },
    ]);
    for (const f of FONT_FILES) expect(existsSync(`public/${f.url}`), f.url).toBe(true);
  });

  it('字体一直加载不完时，到点就继续，不挂起', async () => {
    vi.resetModules();
    vi.useFakeTimers();
    class FontFace {
      load(): Promise<FontFace> {
        return new Promise(() => {});
      }
    }
    vi.stubGlobal('FontFace', FontFace);
    vi.stubGlobal('document', { fonts: { add() {}, load: () => new Promise(() => {}) } });
    const fonts = await import('../src/cards/fonts');
    let settled = false;
    const pending = fonts.waitForCardFonts().then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(fonts.CARD_FONT_TIMEOUT_MS - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(settled).toBe(true);
  });

  it('字体很快就绪时不用等满超时', async () => {
    vi.resetModules();
    class FontFace {
      load(): Promise<FontFace> {
        return Promise.resolve(this);
      }
    }
    vi.stubGlobal('FontFace', FontFace);
    vi.stubGlobal('document', { fonts: { add() {}, load: () => Promise.resolve([]) } });
    const { waitForCardFonts: wait } = await import('../src/cards/fonts');
    await expect(wait()).resolves.toBeUndefined();
    expect(CARD_FONT_TIMEOUT_MS).toBe(4000);
  });
});
```

- [ ] **Step 3：删掉设计稿路径映射**

删除 `dev/devAssets.ts`。

`dev/app.ts`、`dev/gallery.tsx`、`dev/opening.tsx`、`dev/wall.tsx`：去掉 `setAssetResolver` 和 `devResolve` 的 import，去掉 `setAssetResolver(devResolve)` 那一行。

`dev/app.ts` 的注释改成：「照片用 public/assets 里的正式图，还没有的款显示系列色占位。」

`dev/gallery.tsx` 的提示改成：「鼠标移到卡上会倾斜，点一下翻到卡背。已有的 12 张是正式 WebP，没有照片的款式显示系列色占位。」

`src/cards/assets.ts` 的 `setAssetResolver` 注释改成：「换资源解析方式（测试里把内容路径指到别的地址）；传 null 恢复默认。」

`tests/three-boundary.test.ts` 的反例 `import { devResolve } from '../../../dev/devAssets'` 改成 `import { FIXTURE_SAVES } from '../../../dev/fixtures'`。`dev/fixtures` 仍然是开发目录，这条 import 必须继续被边界测试拒绝。

`tests/content.test.ts` 那条用例改名为：「Q 版系列的图片路径按目录规则生成（还没画的记在 content-src/pending.json）」。断言不变。

三套 Q 版文件头注释里的「图片第 7 阶段才有」改成「插画还在待生成清单里，缺图时走系列色占位」。

`tests/visual/app-helpers.ts` 和 `tests/visual/opening.spec.ts` 里「第 7 阶段之前大部分照片都没有」改成「还没画的内容图 404 不算」。404 仍然是正常路径，暹罗和 Q 版还没有图。

- [ ] **Step 4：跑单测**

```powershell
npm test
npm run typecheck
```

预期：Vitest 672 passed。typecheck 通过。

- [ ] **Step 5：重拍用到卡面的基准图**

字体和 WebP 的像素差有一部分小于 `maxDiffPixelRatio: 0.01`，只跑 `npm run test:visual:update` 不会重写它们。对会画出卡面或开盒揭晓的规格使用 `--update-snapshots=all`，让基准图跟上现在的字体和正式图：

```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/cards.spec.ts tests/visual/dex.spec.ts tests/visual/style.spec.ts tests/visual/wall.spec.ts tests/visual/wall-lab.spec.ts tests/visual/opening.spec.ts tests/visual/open-flow.spec.ts tests/visual/open.spec.ts --update-snapshots=all
```

然后全量连跑两遍，再跑生产包：

```powershell
npm run test:visual
npm run test:visual
npm run test:visual:preview
```

预期：每一次都是 148 passed。控制台里 `?kv=failing` 的「存档写入失败」和 `unknown style cat-orange-99` 是原有的，不算失败。

首页、任务、设置、宠物页的基准图不在上面这条更新命令里。如果全量测试失败并指出它们变了，再单独看，不要预先重写。

- [ ] **Step 6：重拍 README 的两张展示图**

按 README「本地开发」里的命令，端口用 5288，起服务器、截图、按那个 PID 停掉。`docs/images/gallery.jpg` 是 1240×660，`docs/images/opening.jpg` 是 1040×430。

- [ ] **Step 7：改 README 和设计文档**

README 开头、正式入口、卡面画廊那一节、进度表第 7 行（状态改成「进行中」）、npm script 列表、目录结构，加上新的「内容图和字体」一节。文字用现在仓库里的 README，不要把端口改成 5173 以外的值：README 给日常开发看，仍然写 5173。本计划执行时自己起的服务器才避开 5173。

主设计 §3.5 末尾加一段「实现（第 7a 阶段）」：源图目录、12 张按字节复制、import 的 JPEG 质量、Chrome 导出、`pending.json`、`public/assets` 24 MB。

主设计 §4.6 末尾加一段：文楷没有 Bold，700 用 Medium，马善政同一文件登记 400 和 700，字符表，4 秒超时，SHA256，fontTools 不进 package.json。

宠物设计 §3.3 那条 30 张图的句子末尾加上：第 7a 阶段先写进 `pending.json`，出图后用 `npm run content:import`，和写实照片同一条管线。

旧的阶段计划不要改。它们记录的是当时的做法。

- [ ] **Step 8：看体积，然后提交**

```powershell
npm run build
```

预期：`scripts/check-bundle.mjs` 通过。入口大约 149.0 KB（148.5 KB 加上字体登记和超时），three 仍然 571.5 KB 且只有一个共享包，开盒 37.8 KB，展示墙 9.0 KB。`public/assets` 大约 1.0 MB，低于 24 MB。

提交前删掉自己写的临时截图脚本。`git add` 用明确路径：改过的源码、两份设计文档、README、`docs/images/gallery.jpg`、`docs/images/opening.jpg`、`tests/visual/__screenshots__/win32` 里 git 显示改过的那些 PNG。不要加本计划、`.superpowers/`、`.font-cache/`、`dist/`。

```powershell
git add -- README.md dev/app.ts dev/devAssets.ts dev/gallery.tsx dev/opening.tsx dev/wall.tsx docs/images/gallery.jpg docs/images/opening.jpg docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md docs/superpowers/specs/2026-12-01-mengzhua-pets-design.md src/cards/assets.ts src/cards/fonts.ts src/content/cat/office.ts src/content/cat/sweets.ts src/content/cat/wuxia.ts tests/cards-fonts.test.ts tests/content.test.ts tests/three-boundary.test.ts tests/visual/__screenshots__/win32 tests/visual/app-helpers.ts tests/visual/opening.spec.ts
git commit -m "feat: 卡面使用子集字体和正式内容图"
git status --short
netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '
```

预期：提交成功。工作区里只剩下未跟踪的本计划。端口那条没有输出。

---

## Part B：第 7b 阶段的出图清单（本计划不执行）

第 7b 阶段由主代理用 Cursor 的出图工具逐系列画。每个系列先出定调图，用户点头后再画该系列剩下的。不要一次把 58 张都出完。橘猫 10 张（01–08、sp、fur）已经在第 7a 阶段入库，不在这张清单里。

写实系列共用的画面规则：

- Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing.
- 隐藏款额外加上：This is the hidden special of the series: a clearly staged costume scene, still a photograph with the same lens and light, not an illustration and not a cartoon.
- 毛发特写：Extreme macro photograph, square 1:1, of the coat only. No face, no eyes, no ears, no paws, no text, no watermark.
- 参考图传现有橘猫照片，锁住同一套摄影风格：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg` 和 `docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`。毛发特写再加 `docs/superpowers/specs/2026-11-30-mengzhua-prototypes/fur-orange.jpg`。系列自己的定调图一旦在仓库里，也要作为参考传进去。
- 比例：款式图 3:4，毛发图 1:1。出图工具给的是任意尺寸的 PNG / JPEG / WebP 都可以，import 会收成规格。

Q 版共用的画面规则：

- 不要传橘猫照片。照片会把插画拉成写实。定调图不带参考；用户点头之后，该系列其余每一张都把定调图的文件路径作为参考。
- 同一系列的花色不能变：甜品屋三花、喵侠传狸花、上班族奶牛。
- 画面里不要文字、水印、logo、边框。隐藏款仍然是同一只吉祥物，只是装扮更特别。
- 花纹特写是 1:1，只画毛色，不画脸。

每一张的导入命令都是：

```powershell
npm run content:import -- --file <刚生成的文件> --series <系列 id> --slot <槽位>
```

一个系列全部导入之后：

1. `npm test`。待生成清单少了这一批的路径，`内容图完整性` 仍通过。
2. 只有下面写了「会改截图」的系列才重拍。先 `$env:MZ_VISUAL_PORT='5287'`，再 `npx playwright test tests/visual/cards.spec.ts --update-snapshots`。失败的只有点名的那几张时才 `--update-snapshots` 它们。不要用 `--update-snapshots=all` 把没变的图也重写。
3. README 的 `docs/images/gallery.jpg` 只在暹罗 01 改了缺图占位、而且展示图里看得到那张卡时重拍（命令在 README「本地开发」）。
4. 提交时只加这一批的 `content-src/...jpg`、`public/assets/content/...webp`、`content-src/pending.json`，以及真的变了的基准图。不要 `git add -A`。

### 布偶猫（`cat-ragdoll`，写实）

01 纸箱探头 已经在仓库里，是这个系列的定调，不要重画。

截图：现有基准图只用到布偶 01。这一批不改截图。

本批提交说明：`feat: 补上布偶猫的内容图`

#### 1. 02 蓝眼凝视（n）

- 路径：`assets/content/cat/ragdoll/02.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/ragdoll/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a long-haired ragdoll cat: cream body, darker seal points on the ears and tail, bright blue eyes, very fluffy. Pose for “蓝眼凝视”: sitting and staring into the lens with wide blue eyes.
- 命令：`npm run content:import -- --file <生成文件> --series cat-ragdoll --slot 02`

#### 2. 03 毛毛围脖（r）

- 路径：`assets/content/cat/ragdoll/03.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/ragdoll/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a long-haired ragdoll cat: cream body, darker seal points on the ears and tail, bright blue eyes, very fluffy. Pose for “毛毛围脖”: the natural neck ruff fluffed up like a scarf, sitting proudly.
- 命令：`npm run content:import -- --file <生成文件> --series cat-ragdoll --slot 03`

#### 3. 04 抱抱玩偶（n）

- 路径：`assets/content/cat/ragdoll/04.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/ragdoll/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a long-haired ragdoll cat: cream body, darker seal points on the ears and tail, bright blue eyes, very fluffy. Pose for “抱抱玩偶”: hugging a small plain plush toy, no logos.
- 命令：`npm run content:import -- --file <生成文件> --series cat-ragdoll --slot 04`

#### 4. 05 窗边发呆（n）

- 路径：`assets/content/cat/ragdoll/05.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/ragdoll/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a long-haired ragdoll cat: cream body, darker seal points on the ears and tail, bright blue eyes, very fluffy. Pose for “窗边发呆”: sitting by a bright window, daydreaming, soft bokeh outside.
- 命令：`npm run content:import -- --file <生成文件> --series cat-ragdoll --slot 05`

#### 5. 06 蝴蝶结公主（r）

- 路径：`assets/content/cat/ragdoll/06.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/ragdoll/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a long-haired ragdoll cat: cream body, darker seal points on the ears and tail, bright blue eyes, very fluffy. Pose for “蝴蝶结公主”: wearing a soft pink fabric bow, sitting like a little princess.
- 命令：`npm run content:import -- --file <生成文件> --series cat-ragdoll --slot 06`

#### 6. 07 洗脸脸（n）

- 路径：`assets/content/cat/ragdoll/07.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/ragdoll/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a long-haired ragdoll cat: cream body, darker seal points on the ears and tail, bright blue eyes, very fluffy. Pose for “洗脸脸”: washing its face with one paw.
- 命令：`npm run content:import -- --file <生成文件> --series cat-ragdoll --slot 07`

#### 7. 08 云朵床（r）

- 路径：`assets/content/cat/ragdoll/08.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/ragdoll/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a long-haired ragdoll cat: cream body, darker seal points on the ears and tail, bright blue eyes, very fluffy. Pose for “云朵床”: lying on a cloud-like white bed, relaxed.
- 命令：`npm run content:import -- --file <生成文件> --series cat-ragdoll --slot 08`

#### 8. sp 布偶小天使（sp）

- 路径：`assets/content/cat/ragdoll/sp.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/ragdoll/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a long-haired ragdoll cat: cream body, darker seal points on the ears and tail, bright blue eyes, very fluffy. Pose for “布偶小天使”: a tiny soft white halo of yarn and a hint of downy wings, still clearly a real cat photo. This is the hidden special of the series: a clearly staged costume scene, still a photograph with the same lens and light, not an illustration and not a cartoon.
- 命令：`npm run content:import -- --file <生成文件> --series cat-ragdoll --slot sp`

#### 9. fur 花纹 / 毛发特写

- 路径：`assets/content/cat/ragdoll/fur.webp`
- 比例：1:1
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/fur-orange.jpg`、`content-src/cat/ragdoll/01.jpg`
- 提示词：Extreme macro photograph, square 1:1, of the coat only. No face, no eyes, no ears, no paws, no text, no watermark. Coat: long cream ragdoll fur with a few darker seal-point guard hairs. Match the color of the reference photos.
- 命令：`npm run content:import -- --file <生成文件> --series cat-ragdoll --slot fur`

### 英短蓝猫（`cat-british`，写实）

01 抬头等零食 已经在仓库里，是这个系列的定调，不要重画。

截图：现有基准图只用到英短 01。这一批不改截图。

本批提交说明：`feat: 补上英短蓝猫的内容图`

#### 10. 02 圆脸包子（n）

- 路径：`assets/content/cat/british/02.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/british/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a british shorthair: round blue-gray face, dense short fur, golden eyes, chubby cheeks. Pose for “圆脸包子”: sitting front-on so the round face fills the frame, like a steamed bun.
- 命令：`npm run content:import -- --file <生成文件> --series cat-british --slot 02`

#### 11. 03 戴围巾（r）

- 路径：`assets/content/cat/british/03.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/british/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a british shorthair: round blue-gray face, dense short fur, golden eyes, chubby cheeks. Pose for “戴围巾”: wearing a plain knitted scarf, no letters.
- 命令：`npm run content:import -- --file <生成文件> --series cat-british --slot 03`

#### 12. 04 打哈欠（n）

- 路径：`assets/content/cat/british/04.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/british/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a british shorthair: round blue-gray face, dense short fur, golden eyes, chubby cheeks. Pose for “打哈欠”: mid-yawn, eyes squeezed shut.
- 命令：`npm run content:import -- --file <生成文件> --series cat-british --slot 04`

#### 13. 05 趴桌看书（n）

- 路径：`assets/content/cat/british/05.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/british/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a british shorthair: round blue-gray face, dense short fur, golden eyes, chubby cheeks. Pose for “趴桌看书”: lying on a wooden desk beside an open picture book with no readable text.
- 命令：`npm run content:import -- --file <生成文件> --series cat-british --slot 05`

#### 14. 06 舔爪子（r）

- 路径：`assets/content/cat/british/06.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/british/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a british shorthair: round blue-gray face, dense short fur, golden eyes, chubby cheeks. Pose for “舔爪子”: carefully licking one paw.
- 命令：`npm run content:import -- --file <生成文件> --series cat-british --slot 06`

#### 15. 07 罐头守卫（n）

- 路径：`assets/content/cat/british/07.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/british/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a british shorthair: round blue-gray face, dense short fur, golden eyes, chubby cheeks. Pose for “罐头守卫”: sitting guard in front of one plain cat-food can, no label text.
- 命令：`npm run content:import -- --file <生成文件> --series cat-british --slot 07`

#### 16. 08 胖胖坐（r）

- 路径：`assets/content/cat/british/08.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/british/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a british shorthair: round blue-gray face, dense short fur, golden eyes, chubby cheeks. Pose for “胖胖坐”: a very stable chubby sit, paws together.
- 命令：`npm run content:import -- --file <生成文件> --series cat-british --slot 08`

#### 17. sp 蓝猫宇航员（sp）

- 路径：`assets/content/cat/british/sp.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/british/01.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a british shorthair: round blue-gray face, dense short fur, golden eyes, chubby cheeks. Pose for “蓝猫宇航员”: wearing a soft fabric astronaut helmet with a clear visor, still a real cat photo. This is the hidden special of the series: a clearly staged costume scene, still a photograph with the same lens and light, not an illustration and not a cartoon.
- 命令：`npm run content:import -- --file <生成文件> --series cat-british --slot sp`

#### 18. fur 花纹 / 毛发特写

- 路径：`assets/content/cat/british/fur.webp`
- 比例：1:1
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/fur-orange.jpg`、`content-src/cat/british/01.jpg`
- 提示词：Extreme macro photograph, square 1:1, of the coat only. No face, no eyes, no ears, no paws, no text, no watermark. Coat: dense blue-gray british shorthair fur, short and even. Match the color of the reference photos.
- 命令：`npm run content:import -- --file <生成文件> --series cat-british --slot fur`

### 暹罗猫（`cat-siamese`，写实）

这个系列还没有定调。先只生成 01，给用户看过再画剩下的。

截图：01 会改 `placeholder-daily.png`，也可能改 README 的 `docs/images/gallery.jpg`（画廊展示图里有缺图占位）。03 和 fur 会改 `placeholder-fur.png`。别的基准图不要重拍。

本批提交说明：`feat: 补上暹罗猫的内容图`

#### 19. 01 小煤球脸（n）

- 路径：`assets/content/cat/siamese/01.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a siamese cat: cream body, dark brown points on the face, ears, paws and tail, blue eyes. Pose for “小煤球脸”: the dark face mask reads as a little coal ball, cream body, blue eyes, sitting calmly.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot 01`

#### 20. 02 蓝宝石眼（n）

- 路径：`assets/content/cat/siamese/02.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/siamese/01.jpg（01 通过之后）`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a siamese cat: cream body, dark brown points on the face, ears, paws and tail, blue eyes. Pose for “蓝宝石眼”: a close portrait where the sapphire-blue eyes are the subject.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot 02`

#### 21. 03 傲娇回头（r）

- 路径：`assets/content/cat/siamese/03.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/siamese/01.jpg（01 通过之后）`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a siamese cat: cream body, dark brown points on the face, ears, paws and tail, blue eyes. Pose for “傲娇回头”: looking back over one shoulder, pretending not to care.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot 03`

#### 22. 04 钻被窝（n）

- 路径：`assets/content/cat/siamese/04.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/siamese/01.jpg（01 通过之后）`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a siamese cat: cream body, dark brown points on the face, ears, paws and tail, blue eyes. Pose for “钻被窝”: tucked into a soft blanket, only the dark face showing.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot 04`

#### 23. 05 踩奶（n）

- 路径：`assets/content/cat/siamese/05.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/siamese/01.jpg（01 通过之后）`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a siamese cat: cream body, dark brown points on the face, ears, paws and tail, blue eyes. Pose for “踩奶”: kneading a blanket with both front paws.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot 05`

#### 24. 06 毛衣小绅士（r）

- 路径：`assets/content/cat/siamese/06.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/siamese/01.jpg（01 通过之后）`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a siamese cat: cream body, dark brown points on the face, ears, paws and tail, blue eyes. Pose for “毛衣小绅士”: wearing a plain little sweater, sitting upright.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot 06`

#### 25. 07 好奇伸爪（n）

- 路径：`assets/content/cat/siamese/07.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/siamese/01.jpg（01 通过之后）`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a siamese cat: cream body, dark brown points on the face, ears, paws and tail, blue eyes. Pose for “好奇伸爪”: one paw reaching toward the camera, curious.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot 07`

#### 26. 08 优雅蹲坐（r）

- 路径：`assets/content/cat/siamese/08.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/siamese/01.jpg（01 通过之后）`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a siamese cat: cream body, dark brown points on the face, ears, paws and tail, blue eyes. Pose for “优雅蹲坐”: an elegant upright sit, tail wrapped.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot 08`

#### 27. sp 暹罗小魔术师（sp）

- 路径：`assets/content/cat/siamese/sp.webp`
- 比例：3:4
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-loaf.jpg`、`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/card-orange-king-hidden.jpg`、`content-src/cat/siamese/01.jpg（01 通过之后）`
- 提示词：Photorealistic portrait, 3:4, 50mm lens at f/2.8, shallow depth of field, warm soft window light, pastel seamless background. Cute and fluffy. No text, no watermark, no logo, no border, no frame, no human hands, no collar tags with writing. Subject: a siamese cat: cream body, dark brown points on the face, ears, paws and tail, blue eyes. Pose for “暹罗小魔术师”: a tiny fabric top hat and a small plain toy fish beside the paw, still a real cat photo. This is the hidden special of the series: a clearly staged costume scene, still a photograph with the same lens and light, not an illustration and not a cartoon.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot sp`

#### 28. fur 花纹 / 毛发特写

- 路径：`assets/content/cat/siamese/fur.webp`
- 比例：1:1
- 参考：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/fur-orange.jpg`、`content-src/cat/siamese/01.jpg（01 通过之后）`
- 提示词：Extreme macro photograph, square 1:1, of the coat only. No face, no eyes, no ears, no paws, no text, no watermark. Coat: short cream siamese fur with a few dark point hairs at the edge. Match the color of the reference photos.
- 命令：`npm run content:import -- --file <生成文件> --series cat-siamese --slot fur`

### 喵喵甜品屋（`cat-sweets`，Q 版）

先只生成 01 草莓蛋糕帽，用户点头后再画本系列其余图，并且把这张定调图作为参考。

截图：现有基准图不画这个系列的照片。这一批不改截图。

本批提交说明：`feat: 补上喵喵甜品屋的内容图`

#### 29. 01 草莓蛋糕帽（n）

- 路径：`assets/content/cat/sweets/01.webp`
- 比例：3:4
- 参考：`（定调图，不传参考）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Japanese soft thick-paint chibi calico cat: round body, big head, blush, cream palette, white coat with orange and black patches, green eyes. The same cat in every image. Pose for “草莓蛋糕帽”: wearing a strawberry shortcake as a hat.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot 01`

#### 30. 02 偷吃奶油（n）

- 路径：`assets/content/cat/sweets/02.webp`
- 比例：3:4
- 参考：`content-src/cat/sweets/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Japanese soft thick-paint chibi calico cat: round body, big head, blush, cream palette, white coat with orange and black patches, green eyes. The same cat in every image. Pose for “偷吃奶油”: sneaking one lick of whipped cream.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot 02`

#### 31. 03 马卡龙塔（r）

- 路径：`assets/content/cat/sweets/03.webp`
- 比例：3:4
- 参考：`content-src/cat/sweets/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Japanese soft thick-paint chibi calico cat: round body, big head, blush, cream palette, white coat with orange and black patches, green eyes. The same cat in every image. Pose for “马卡龙塔”: stacking pastel macarons into a tower.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot 03`

#### 32. 04 甜甜圈泳圈（n）

- 路径：`assets/content/cat/sweets/04.webp`
- 比例：3:4
- 参考：`content-src/cat/sweets/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Japanese soft thick-paint chibi calico cat: round body, big head, blush, cream palette, white coat with orange and black patches, green eyes. The same cat in every image. Pose for “甜甜圈泳圈”: floating in a donut-shaped swim ring.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot 04`

#### 33. 05 布丁弹弹（n）

- 路径：`assets/content/cat/sweets/05.webp`
- 比例：3:4
- 参考：`content-src/cat/sweets/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Japanese soft thick-paint chibi calico cat: round body, big head, blush, cream palette, white coat with orange and black patches, green eyes. The same cat in every image. Pose for “布丁弹弹”: poking a caramel pudding that jiggles.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot 05`

#### 34. 06 裱花师（r）

- 路径：`assets/content/cat/sweets/06.webp`
- 比例：3:4
- 参考：`content-src/cat/sweets/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Japanese soft thick-paint chibi calico cat: round body, big head, blush, cream palette, white coat with orange and black patches, green eyes. The same cat in every image. Pose for “裱花师”: piping one frosting flower, wearing a tiny chef look with no text.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot 06`

#### 35. 07 舔勺子（n）

- 路径：`assets/content/cat/sweets/07.webp`
- 比例：3:4
- 参考：`content-src/cat/sweets/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Japanese soft thick-paint chibi calico cat: round body, big head, blush, cream palette, white coat with orange and black patches, green eyes. The same cat in every image. Pose for “舔勺子”: licking a spoon.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot 07`

#### 36. 08 蛋糕上睡着（r）

- 路径：`assets/content/cat/sweets/08.webp`
- 比例：3:4
- 参考：`content-src/cat/sweets/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Japanese soft thick-paint chibi calico cat: round body, big head, blush, cream palette, white coat with orange and black patches, green eyes. The same cat in every image. Pose for “蛋糕上睡着”: asleep on top of a soft cake.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot 08`

#### 37. sp 三花店长（sp）

- 路径：`assets/content/cat/sweets/sp.webp`
- 比例：3:4
- 参考：`content-src/cat/sweets/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Japanese soft thick-paint chibi calico cat: round body, big head, blush, cream palette, white coat with orange and black patches, green eyes. The same cat in every image. Pose for “三花店长”: the shop-manager version of the same calico, tiny apron, clearly the special of the set, still the same thick-paint style. Same character, same coat, clearly the special of the set.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot sp`

#### 38. fur 花纹 / 毛发特写

- 路径：`assets/content/cat/sweets/fur.webp`
- 比例：1:1
- 参考：`content-src/cat/sweets/01.jpg（定调通过之后）`
- 提示词：Square 1:1 pattern close-up of the calico coat only: white with orange and black patches, thick-paint texture, no face. No face, no eyes, no text, no watermark. Same rendering style as the approved anchor.
- 命令：`npm run content:import -- --file <生成文件> --series cat-sweets --slot fur`

### 喵侠传（`cat-wuxia`，Q 版）

先只生成 01 竹林打坐，用户点头后再画本系列其余图。

截图：现有基准图不画这个系列。这一批不改截图。

本批提交说明：`feat: 补上喵侠传的内容图`

#### 39. 01 竹林打坐（n）

- 路径：`assets/content/cat/wuxia/01.webp`
- 比例：3:4
- 参考：`（定调图，不传参考）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Chinese ink-wash chibi tabby cat: brush lines, light color wash, brown-gray coat with black fishbone stripes, white chin, green eyes. The same cat in every image. Pose for “竹林打坐”: meditating in a bamboo grove.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot 01`

#### 40. 02 抱剑小侠（n）

- 路径：`assets/content/cat/wuxia/02.webp`
- 比例：3:4
- 参考：`content-src/cat/wuxia/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Chinese ink-wash chibi tabby cat: brush lines, light color wash, brown-gray coat with black fishbone stripes, white chin, green eyes. The same cat in every image. Pose for “抱剑小侠”: hugging a sword that is taller than the cat.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot 02`

#### 41. 03 轻功踏荷（r）

- 路径：`assets/content/cat/wuxia/03.webp`
- 比例：3:4
- 参考：`content-src/cat/wuxia/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Chinese ink-wash chibi tabby cat: brush lines, light color wash, brown-gray coat with black fishbone stripes, white chin, green eyes. The same cat in every image. Pose for “轻功踏荷”: stepping lightly on a lotus leaf.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot 03`

#### 42. 04 啃包子（n）

- 路径：`assets/content/cat/wuxia/04.webp`
- 比例：3:4
- 参考：`content-src/cat/wuxia/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Chinese ink-wash chibi tabby cat: brush lines, light color wash, brown-gray coat with black fishbone stripes, white chin, green eyes. The same cat in every image. Pose for “啃包子”: eating a plain steamed bun.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot 04`

#### 43. 05 斗笠少侠（n）

- 路径：`assets/content/cat/wuxia/05.webp`
- 比例：3:4
- 参考：`content-src/cat/wuxia/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Chinese ink-wash chibi tabby cat: brush lines, light color wash, brown-gray coat with black fishbone stripes, white chin, green eyes. The same cat in every image. Pose for “斗笠少侠”: wearing a straw hat.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot 05`

#### 44. 06 醉拳（r）

- 路径：`assets/content/cat/wuxia/06.webp`
- 比例：3:4
- 参考：`content-src/cat/wuxia/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Chinese ink-wash chibi tabby cat: brush lines, light color wash, brown-gray coat with black fishbone stripes, white chin, green eyes. The same cat in every image. Pose for “醉拳”: a playful drunken-fist pose, not actually drunk and not holding a bottle label.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot 06`

#### 45. 07 偷鱼大盗（n）

- 路径：`assets/content/cat/wuxia/07.webp`
- 比例：3:4
- 参考：`content-src/cat/wuxia/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Chinese ink-wash chibi tabby cat: brush lines, light color wash, brown-gray coat with black fishbone stripes, white chin, green eyes. The same cat in every image. Pose for “偷鱼大盗”: caught with one small fish, looking innocent.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot 07`

#### 46. 08 月下舞剑（r）

- 路径：`assets/content/cat/wuxia/08.webp`
- 比例：3:4
- 参考：`content-src/cat/wuxia/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Chinese ink-wash chibi tabby cat: brush lines, light color wash, brown-gray coat with black fishbone stripes, white chin, green eyes. The same cat in every image. Pose for “月下舞剑”: dancing with a sword under a moon.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot 08`

#### 47. sp 狸花掌门（sp）

- 路径：`assets/content/cat/wuxia/sp.webp`
- 比例：3:4
- 参考：`content-src/cat/wuxia/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: a Chinese ink-wash chibi tabby cat: brush lines, light color wash, brown-gray coat with black fishbone stripes, white chin, green eyes. The same cat in every image. Pose for “狸花掌门”: the sect-leader version of the same tabby, a small cloak, clearly the special of the set, still ink-wash chibi. Same character, same coat, clearly the special of the set.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot sp`

#### 48. fur 花纹 / 毛发特写

- 路径：`assets/content/cat/wuxia/fur.webp`
- 比例：1:1
- 参考：`content-src/cat/wuxia/01.jpg（定调通过之后）`
- 提示词：Square 1:1 pattern close-up of the tabby coat only: brown-gray with black fishbone stripes, ink-wash texture, no face. No face, no eyes, no text, no watermark. Same rendering style as the approved anchor.
- 命令：`npm run content:import -- --file <生成文件> --series cat-wuxia --slot fur`

### 喵喵上班族（`cat-office`，Q 版）

先只生成 01 挤地铁，用户点头后再画本系列其余图。

截图：现有基准图不画这个系列。这一批不改截图。

本批提交说明：`feat: 补上喵喵上班族的内容图`

#### 49. 01 挤地铁（n）

- 路径：`assets/content/cat/office/01.webp`
- 比例：3:4
- 参考：`（定调图，不传参考）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: an American bold-outline cartoon tuxedo cat: flat color, high contrast, thick outlines, white coat with a black head (white blaze down the nose) and black patches, gold eyes. The same cat in every image. Pose for “挤地铁”: squeezed politely among blank subway seats, no signs and no letters.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot 01`

#### 50. 02 咖啡续命（n）

- 路径：`assets/content/cat/office/02.webp`
- 比例：3:4
- 参考：`content-src/cat/office/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: an American bold-outline cartoon tuxedo cat: flat color, high contrast, thick outlines, white coat with a black head (white blaze down the nose) and black patches, gold eyes. The same cat in every image. Pose for “咖啡续命”: clutching a plain coffee cup, no logo.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot 02`

#### 51. 03 PPT 汇报（r）

- 路径：`assets/content/cat/office/03.webp`
- 比例：3:4
- 参考：`content-src/cat/office/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: an American bold-outline cartoon tuxedo cat: flat color, high contrast, thick outlines, white coat with a black head (white blaze down the nose) and black patches, gold eyes. The same cat in every image. Pose for “PPT 汇报”: pointing at a slide that shows only a cat silhouette, no words.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot 03`

#### 52. 04 摸鱼（n）

- 路径：`assets/content/cat/office/04.webp`
- 比例：3:4
- 参考：`content-src/cat/office/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: an American bold-outline cartoon tuxedo cat: flat color, high contrast, thick outlines, white coat with a black head (white blaze down the nose) and black patches, gold eyes. The same cat in every image. Pose for “摸鱼”: pretending to work, a tiny fish thought, no readable screen.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot 04`

#### 53. 05 键盘上睡觉（n）

- 路径：`assets/content/cat/office/05.webp`
- 比例：3:4
- 参考：`content-src/cat/office/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: an American bold-outline cartoon tuxedo cat: flat color, high contrast, thick outlines, white coat with a black head (white blaze down the nose) and black patches, gold eyes. The same cat in every image. Pose for “键盘上睡觉”: asleep on a keyboard.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot 05`

#### 54. 06 加班超人（r）

- 路径：`assets/content/cat/office/06.webp`
- 比例：3:4
- 参考：`content-src/cat/office/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: an American bold-outline cartoon tuxedo cat: flat color, high contrast, thick outlines, white coat with a black head (white blaze down the nose) and black patches, gold eyes. The same cat in every image. Pose for “加班超人”: a tiny cape made from a blank badge lanyard.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot 06`

#### 55. 07 午饭时间（n）

- 路径：`assets/content/cat/office/07.webp`
- 比例：3:4
- 参考：`content-src/cat/office/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: an American bold-outline cartoon tuxedo cat: flat color, high contrast, thick outlines, white coat with a black head (white blaze down the nose) and black patches, gold eyes. The same cat in every image. Pose for “午饭时间”: opening a plain lunchbox.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot 07`

#### 56. 08 周五下班（r）

- 路径：`assets/content/cat/office/08.webp`
- 比例：3:4
- 参考：`content-src/cat/office/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: an American bold-outline cartoon tuxedo cat: flat color, high contrast, thick outlines, white coat with a black head (white blaze down the nose) and black patches, gold eyes. The same cat in every image. Pose for “周五下班”: hurrying toward an elevator, happy.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot 08`

#### 57. sp 奶牛总裁（sp）

- 路径：`assets/content/cat/office/sp.webp`
- 比例：3:4
- 参考：`content-src/cat/office/01.jpg（定调通过之后）`
- 提示词：Illustration, 3:4. No text, no watermark, no logo, no border. Subject: an American bold-outline cartoon tuxedo cat: flat color, high contrast, thick outlines, white coat with a black head (white blaze down the nose) and black patches, gold eyes. The same cat in every image. Pose for “奶牛总裁”: the boss version of the same tuxedo cat, a tiny necktie, clearly the special of the set, still bold-outline cartoon. Same character, same coat, clearly the special of the set.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot sp`

#### 58. fur 花纹 / 毛发特写

- 路径：`assets/content/cat/office/fur.webp`
- 比例：1:1
- 参考：`content-src/cat/office/01.jpg（定调通过之后）`
- 提示词：Square 1:1 pattern close-up of the tuxedo coat only: white with black patches, flat color and thick outline, no face. No face, no eyes, no text, no watermark. Same rendering style as the approved anchor.
- 命令：`npm run content:import -- --file <生成文件> --series cat-office --slot fur`

共 58 张。清单清空之后 `content-src/pending.json` 是 `[]`，同一条完整性测试要求 70 张都在，尺寸分别是 768×1024 和 768×768。

## 和设计文档不一致的地方

1. **WebP 不靠独立的 cwebp 或 sharp。** 设计文档说 `scripts/` 做转换。实现是 Playwright 加本机 Chrome 的 canvas。质量仍是 0.8，尺寸仍是 768×1024 和 768×768。
2. **源图多了一层 `content-src/`。** 设计文档只写了 `public/assets/content/`。设计稿 JPG 继续留在原型目录，因为 HTML 原型还在引用。
3. **楷体 700 是 Medium，不是 Bold。** 霞鹜文楷 v1.530 没有 Bold。合成粗体不用。
4. **马善政登记两次。** 设计文档没有写字重。签名如果只登记 400，canvas 要 700 时浏览器会合成加粗，笔画发糊。
5. **等字体有 4 秒上限。** 设计文档没写超时。画不出来的卡不能一直挂着。
6. **字符表含全部可打印 ASCII 和省略号。** 比「界面上现有的那几个字」宽。无衬线不打包，和设计文档一致。
7. **`public/assets` 24 MB、`content-src` 40 MB。** 设计文档只有 APK < 60 MB，没有单独的图片预算。这个上限是为了不把大 PNG 交进去。
8. **开发页不再用设计稿路径。** 有正式 WebP 的款，开发和生产看的是同一张图。还没画的款两边都是系列色占位。

## 自检

**设计文档覆盖：**

| 设计 | 内容 | Task |
|---|---|---|
| §3.5 | 768×1024 / 768×768、q80、`public/assets/content` | 1、2 |
| §3.2–§3.3（宠物） | Q 版路径、定调图、花色；图本身在 Part B | 2 的清单，7b |
| §4.6 | 霞鹜文楷、马善政、OFL、按用字子集化 | 3、4 |
| 约第 301 行 | `scripts/` 做子集和 WebP | 1、3 |
| APK < 60 MB | `public/assets` 24 MB 预算 | 2 |
| 第 6 阶段遗留 | `FONT_FILES`、字体超时 | 4 |

**不在本阶段：** 58 张新图（Part B）。`scripts/check-bundle.mjs` 不改。游戏数字不改。旧阶段计划不改。

**排练时改过、计划里已经是改后的写法：**

- 脚本一开始写成 `.mjs`，测试用的环境声明文件盖不住相对路径。改成 `.ts`，并打开 `allowImportingTsExtensions`。计划里直接是 `.ts`。
- 只跑 `test:visual:update` 时，字体和 WebP 的差异有一部分小于 1% 像素比，基准图不会重写。计划在 Task 4 写明对卡面相关规格使用 `--update-snapshots=all`。
- `String.fromCharCode` 不能展开整张图。栅格化按 0x8000 字节切片。
- fontTools 的 `pyftsubset.exe` 不在 PATH 上。脚本调用 `python -m fontTools.subset`。

**占位：** 代码步骤都是整文件，或给出「找到 / 换成」。没有把实现留成「参照某一任务」。

**名称一致性：**

- `content:build`、`content:import`、`fonts:subset`。
- `content-src/pending.json` 的元素是 `assets/content/...` 这种内容路径，不是磁盘路径。
- `targetSize`、`coverCrop`、`parseWebpSize`、`readSeries`、`requiredCharacters`、`FONT_FILES`、`CARD_FONT_TIMEOUT_MS`。
- 槽位 `01`–`08`、`sp`、`fur`。fur 的文件名是 `fur.webp`，和 `defineSeries` 的 `furImage` 一致。

**测试数：**

- Vitest：658 → 665 → 667 → 669 → 672。新增 14。
- Playwright：148 → 148 → 148 → 148 → 148。
