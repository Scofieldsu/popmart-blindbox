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
