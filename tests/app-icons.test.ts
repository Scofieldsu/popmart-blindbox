import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseWebpSize } from '../scripts/lib/webp.ts';

const res = join(import.meta.dirname, '..', 'content-src', 'app', 'res');

function pngSize(path: string): { w: number; h: number } {
  const buf = readFileSync(path);
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(buf.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function resFiles(): string[] {
  return readdirSync(res, { recursive: true, encoding: 'utf8' }).filter(f => statSync(join(res, f)).isFile());
}

function riffChunks(buf: Buffer): string[] {
  const chunks: string[] = [];
  for (let offset = 12; offset + 8 <= buf.length;) {
    const size = buf.readUInt32LE(offset + 4);
    chunks.push(buf.toString('ascii', offset, offset + 4));
    offset += 8 + size + (size & 1);
  }
  return chunks;
}

describe('安卓图标', () => {
  it('自适应前景每档是 108dp 的整张画面', () => {
    for (const [dir, size] of [
      ['mipmap-mdpi', 108],
      ['mipmap-hdpi', 162],
      ['mipmap-xhdpi', 216],
      ['mipmap-xxhdpi', 324],
      ['mipmap-xxxhdpi', 432],
    ] as const) {
      expect(pngSize(join(res, dir, 'ic_launcher_foreground.png'))).toEqual({ w: size, h: size });
    }
  });

  it('旧版方标和圆标尺寸固定，两张字节相同', () => {
    for (const [dir, size] of [
      ['mipmap-mdpi', 48],
      ['mipmap-hdpi', 72],
      ['mipmap-xhdpi', 96],
      ['mipmap-xxhdpi', 144],
      ['mipmap-xxxhdpi', 192],
    ] as const) {
      expect(pngSize(join(res, dir, 'ic_launcher.png'))).toEqual({ w: size, h: size });
      expect(pngSize(join(res, dir, 'ic_launcher_round.png'))).toEqual({ w: size, h: size });
      expect(readFileSync(join(res, dir, 'ic_launcher_round.png')).equals(readFileSync(join(res, dir, 'ic_launcher.png')))).toBe(true);
    }
  });

  it('自适应图标的底是纯色兜底，不是渐变，前景指向 mipmap', () => {
    const bg = readFileSync(join(res, 'drawable', 'ic_launcher_background.xml'), 'utf8');
    expect(bg).not.toContain('<gradient');
    expect(bg).toMatch(/<solid android:color="#[0-9A-F]{6}" \/>/);
    const icon = readFileSync(join(res, 'mipmap-anydpi-v26', 'ic_launcher.xml'), 'utf8');
    expect(icon).toContain('@drawable/ic_launcher_background');
    expect(icon).toContain('@mipmap/ic_launcher_foreground');
    expect(readFileSync(join(res, 'mipmap-anydpi-v26', 'ic_launcher_round.xml'), 'utf8')).toBe(icon);
  });

  it('启动图是米白底上居中 160dp 的圆角图标，不再有整屏位图', () => {
    const splash = readFileSync(join(res, 'drawable', 'splash.xml'), 'utf8');
    expect(splash).toContain('<layer-list');
    expect(splash).toContain('<solid android:color="#FFF8F0" />');
    expect(splash).toMatch(
      /<item\s+android:width="160dp"\s+android:height="160dp"\s+android:gravity="center"\s+android:drawable="@drawable\/splash_icon" \/>/,
    );
    expect(resFiles().filter(f => basename(f) === 'splash.png')).toEqual([]);
  });

  it('启动图图标是带透明圆角的有损 WebP，没有同名 PNG', () => {
    const buf = readFileSync(join(res, 'drawable-nodpi', 'splash_icon.webp'));
    expect(parseWebpSize(buf)).toEqual({ width: 480, height: 480, chunk: 'VP8X' });
    const chunks = riffChunks(buf);
    expect(chunks).toContain('ALPH');
    expect(chunks).toContain('VP8 ');
    expect(chunks).not.toContain('VP8L');
    expect(resFiles().filter(f => basename(f) === 'splash_icon.png')).toEqual([]);
  });

  it('res 下每个文件都小于 256 KB', () => {
    const files = resFiles();
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(statSync(join(res, f)).size, f).toBeLessThan(256 * 1024);
  });
});
