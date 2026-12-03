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
