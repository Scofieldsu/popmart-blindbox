/**
 * 从 content-src/app/icon.jpg 生成安卓自适应图标、旧版方标和启动图。
 * 源图自带薄荷底。前景把源图画到边长的 73/108 居中，外圈用源图自己的边缘外延：
 * 离边 4px 的那一行 / 列拉伸到画布边，四角用离角 4px 那一点，整张不透明。
 * 任何遮罩的可见区都不超过 72/108，看不到外圈和源图的交界；猫和礼盒在源图内切圆半径的 0.9 以内，
 * 缩到 73/108 仍在 66dp 的安全圆里。自适应图标的底只是兜底的纯色（源图四角离角 4px 那几点的平均色）。
 * 旧版方标和圆标是同一张整画面中间的 72/108，两张字节相同；源图边框落进裁剪框就报错退出。
 * 启动图是 drawable/splash.xml：米白底（#FFF8F0，和 --mz-bg 一样）上居中 160dp 的圆角图标，
 * 图标是 drawable-nodpi/splash_icon.webp（有损带透明；同名 PNG 会让 aapt2 报重复资源）。
 * 每张前景生成后在 Chrome 里沿源图边框内外各取一像素比对，任一通道差超过 6 就报错退出。
 * content-src/app/res 整个目录归本脚本管，每次整体换新，不要往里手放文件。
 *
 *   node scripts/app-icons.ts
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withChrome } from './lib/raster.ts';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const source = join(root, 'content-src', 'app', 'icon.jpg');
const res = join(root, 'content-src', 'app', 'res');

/** 自适应前景：mdpi 108px，每档 ×1.5 */
const FOREGROUND: [string, number][] = [
  ['mipmap-mdpi', 108],
  ['mipmap-hdpi', 162],
  ['mipmap-xhdpi', 216],
  ['mipmap-xxhdpi', 324],
  ['mipmap-xxxhdpi', 432],
];

/** 旧版启动器图标 */
const LEGACY: [string, number][] = [
  ['mipmap-mdpi', 48],
  ['mipmap-hdpi', 72],
  ['mipmap-xhdpi', 96],
  ['mipmap-xxhdpi', 144],
  ['mipmap-xxxhdpi', 192],
];

const LAYER = 108;
const ART = 73;
const VISIBLE = 72;
const EDGE_INSET = 4;
const SEAM_TOLERANCE = 6;
const SPLASH_ICON = 480;
const SPLASH_RADIUS = 0.22;
/** 不能用 1：Chromium 在 1.0 时改走无损 VP8L，体积回到上百 KB */
const SPLASH_WEBP_QUALITY = 0.9;

const ADAPTIVE_XML = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;

function backgroundXml(color: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="${color}" />
</shape>
`;
}

const SPLASH_XML = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item>
        <shape android:shape="rectangle">
            <solid android:color="#FFF8F0" />
        </shape>
    </item>
    <item
        android:width="160dp"
        android:height="160dp"
        android:gravity="center"
        android:drawable="@drawable/splash_icon" />
</layer-list>
`;

function fromLatin1(s: string): Buffer {
  return Buffer.from(s, 'latin1');
}

/** 先写进旁边的临时目录，写完再把旧 res 挪开、换上新的；中途失败时旧 res 原样留着 */
function replaceRes(write: (dir: string) => void): void {
  const staging = `${res}.tmp-${process.pid}`;
  const retired = `${res}.old-${process.pid}`;
  rmSync(staging, { recursive: true, force: true });
  try {
    write(staging);
    if (existsSync(res)) renameSync(res, retired);
    try {
      renameSync(staging, res);
    } catch (err) {
      if (existsSync(retired)) renameSync(retired, res);
      throw err;
    }
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  rmSync(retired, { recursive: true, force: true });
}

async function main(): Promise<void> {
  const url = `data:image/jpeg;base64,${readFileSync(source).toString('base64')}`;
  const result = await withChrome(page => page.evaluate(async (arg) => {
    const img = new Image();
    img.src = arg.url;
    await img.decode();
    if (img.naturalWidth !== 1024 || img.naturalHeight !== 1024) {
      throw new Error(`图标必须是 1024×1024，实际 ${img.naturalWidth}×${img.naturalHeight}`);
    }
    const n = img.naturalWidth;
    const near = arg.edgeInset;
    const farEdge = n - 1 - arg.edgeInset;
    const hex = (r: number, g: number, b: number) =>
      `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
    const blobOf = async (canvas: HTMLCanvasElement, mime = 'image/png', quality?: number) => {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob 失败'))), mime, quality);
      });
      if (blob.type !== mime) throw new Error(`Chrome 没有按 ${mime} 编码，实际 ${blob.type}`);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        s += String.fromCharCode(...Array.from(bytes.subarray(i, i + 0x8000)));
      }
      return s;
    };
    const context = (canvas: HTMLCanvasElement, alpha: boolean) => {
      const ctx = canvas.getContext('2d', { alpha, willReadFrequently: true });
      if (!ctx) throw new Error('没有 2d 上下文');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      return ctx;
    };
    const canvasOf = (w: number, h: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      return canvas;
    };

    let worstSeam = 0;
    const checkSeam = (ctx: CanvasRenderingContext2D, size: number, origin: number, end: number) => {
      const { data } = ctx.getImageData(0, 0, size, size);
      const at = (x: number, y: number) => (y * size + x) * 4;
      for (let i = origin; i < end; i++) {
        for (const [ox, oy, ix, iy] of [
          [i, origin - 1, i, origin],
          [i, end, i, end - 1],
          [origin - 1, i, origin, i],
          [end, i, end - 1, i],
        ]) {
          const o = at(ox, oy);
          const p = at(ix, iy);
          for (let c = 0; c < 4; c++) {
            const diff = Math.abs(data[o + c] - data[p + c]);
            worstSeam = Math.max(worstSeam, diff);
            if (diff > arg.seamTolerance) {
              throw new Error(
                `${size}px 图标在源图边框 (${ix}, ${iy}) 有接缝：框外 ${hex(data[o], data[o + 1], data[o + 2])}，`
                + `框内 ${hex(data[p], data[p + 1], data[p + 2])}，差 ${diff}，上限 ${arg.seamTolerance}`,
              );
            }
          }
        }
      }
    };
    /** 整画面：源图居中，外圈用源图离边那一行 / 列和离角那一点铺满 */
    const compose = (size: number) => {
      const canvas = canvasOf(size, size);
      const ctx = context(canvas, false);
      const side = Math.round(size * arg.art / arg.layer);
      const origin = Math.round((size - side) / 2);
      const end = origin + side;
      const rest = size - end;
      ctx.drawImage(img, 0, 0, n, n, origin, origin, side, side);
      ctx.drawImage(img, 0, near, n, 1, origin, 0, side, origin);
      ctx.drawImage(img, 0, farEdge, n, 1, origin, end, side, rest);
      ctx.drawImage(img, near, 0, 1, n, 0, origin, origin, side);
      ctx.drawImage(img, farEdge, 0, 1, n, end, origin, rest, side);
      ctx.drawImage(img, near, near, 1, 1, 0, 0, origin, origin);
      ctx.drawImage(img, farEdge, near, 1, 1, end, 0, rest, origin);
      ctx.drawImage(img, near, farEdge, 1, 1, 0, end, origin, rest);
      ctx.drawImage(img, farEdge, farEdge, 1, 1, end, end, rest, rest);
      return { canvas, ctx, origin, end };
    };

    const out: { path: string; data: string }[] = [];
    for (const [dir, size] of arg.foreground) {
      const art = compose(size);
      checkSeam(art.ctx, size, art.origin, art.end);
      out.push({ path: `${dir}/ic_launcher_foreground.png`, data: await blobOf(art.canvas) });
    }
    for (const [dir, size] of arg.legacy) {
      const full = size * arg.layer / arg.visible;
      const inset = (full - size) / 2;
      const art = compose(full);
      if (art.origin > inset || art.end < inset + size) {
        throw new Error(
          `${size}px 旧版图的裁剪框 [${inset}, ${inset + size}) 超出了源图 [${art.origin}, ${art.end})，源图边框会露出来`,
        );
      }
      const canvas = canvasOf(size, size);
      context(canvas, false).drawImage(art.canvas, inset, inset, size, size, 0, 0, size, size);
      const data = await blobOf(canvas);
      out.push({ path: `${dir}/ic_launcher.png`, data });
      out.push({ path: `${dir}/ic_launcher_round.png`, data });
    }

    const splash = canvasOf(arg.splashIcon, arg.splashIcon);
    const sctx = context(splash, true);
    sctx.beginPath();
    sctx.roundRect(0, 0, arg.splashIcon, arg.splashIcon, arg.splashIcon * arg.splashRadius);
    sctx.clip();
    sctx.drawImage(img, 0, 0, arg.splashIcon, arg.splashIcon);
    out.push({
      path: 'drawable-nodpi/splash_icon.webp',
      data: await blobOf(splash, 'image/webp', arg.splashQuality),
    });

    const actual = context(canvasOf(n, n), false);
    actual.drawImage(img, 0, 0);
    const corners = [[near, near], [farEdge, near], [near, farEdge], [farEdge, farEdge]]
      .map(([x, y]) => actual.getImageData(x, y, 1, 1).data);
    const mean = (c: number) => Math.round(corners.reduce((sum, px) => sum + px[c], 0) / corners.length);
    return { files: out, background: hex(mean(0), mean(1), mean(2)), worstSeam };
  }, {
    url,
    foreground: FOREGROUND,
    legacy: LEGACY,
    layer: LAYER,
    art: ART,
    visible: VISIBLE,
    edgeInset: EDGE_INSET,
    seamTolerance: SEAM_TOLERANCE,
    splashIcon: SPLASH_ICON,
    splashRadius: SPLASH_RADIUS,
    splashQuality: SPLASH_WEBP_QUALITY,
  }));

  replaceRes(dir => {
    for (const file of result.files) {
      const dest = join(dir, file.path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, fromLatin1(file.data));
    }
    const xmlDir = join(dir, 'mipmap-anydpi-v26');
    mkdirSync(xmlDir, { recursive: true });
    writeFileSync(join(xmlDir, 'ic_launcher.xml'), ADAPTIVE_XML);
    writeFileSync(join(xmlDir, 'ic_launcher_round.xml'), ADAPTIVE_XML);
    const drawable = join(dir, 'drawable');
    mkdirSync(drawable, { recursive: true });
    writeFileSync(join(drawable, 'ic_launcher_background.xml'), backgroundXml(result.background));
    writeFileSync(join(drawable, 'splash.xml'), SPLASH_XML);
  });
  console.log(
    `已写出 ${result.files.length} 张图和 4 个 xml → content-src/app/res`
    + `（兜底底色 ${result.background}，源图边框内外最大色差 ${result.worstSeam}，上限 ${SEAM_TOLERANCE}）`,
  );
}

main().catch(err => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
