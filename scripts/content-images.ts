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
