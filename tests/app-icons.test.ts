import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const res = join(import.meta.dirname, '..', 'content-src', 'app', 'res');

function pngSize(path: string): { w: number; h: number } {
  const buf = readFileSync(path);
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(buf.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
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
    expect(pngSize(join(res, 'drawable-nodpi', 'splash_icon.png'))).toEqual({ w: 480, h: 480 });
    const splash = readFileSync(join(res, 'drawable', 'splash.xml'), 'utf8');
    expect(splash).toContain('<layer-list');
    expect(splash).toContain('<solid android:color="#FFF8F0" />');
    expect(splash).toMatch(
      /<item\s+android:width="160dp"\s+android:height="160dp"\s+android:gravity="center"\s+android:drawable="@drawable\/splash_icon" \/>/,
    );
    const files = readdirSync(res, { recursive: true, encoding: 'utf8' });
    expect(files.filter(f => basename(f) === 'splash.png')).toEqual([]);
  });
});
