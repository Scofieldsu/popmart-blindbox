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
