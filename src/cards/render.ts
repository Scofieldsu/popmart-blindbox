import { loadCardAssets, loadImageElement, memoLoader, type ImageLoader } from './assets';
import { FaceCache } from './cache';
import { faceKey, resolveFace, type CardFace } from './face';
import { waitForCardFonts } from './fonts';
import {
  CARD_H, CARD_W, FULL, LOCKED_EFFECTS, backEffects, backLayout, effectsOf, layoutOf,
  type CardLayout, type EffectSpec, type FrameKind,
} from './layout';
import { paintBack, paintCard, paintLocked, type PaintTarget } from './paint';
import { roundRectPath } from './paint/common';

/** 画好的一面：静态卡面画布 + DOM 效果层要用的信息 */
export interface FaceArt {
  readonly key: string;
  /**
   * 600×840 卡面；第 3、5 阶段直接当 three.js 贴图。
   * 它是缓存里共享的同一张画布：只能复制或当贴图用，不能往上画
   */
  readonly canvas: HTMLCanvasElement;
  /** 正面的卡框；锁定卡和卡背为 null */
  readonly frame: FrameKind | null;
  /** 和效果表一样是全局共享的表项，只读 */
  readonly layout: Readonly<CardLayout>;
  readonly effects: Readonly<EffectSpec>;
  /** 金箔遮罩的 blob URL，只有带金箔流光的卡有 */
  readonly goldMaskUrl: string | null;
  /** 毛发图 URL（毛发视差层用），缺图时为 null */
  readonly furUrl: string | null;
  /** 照片缺失，照片窗画的是占位 */
  readonly placeholder: boolean;
}

/** 浏览器相关的依赖，测试时换成假的 */
export interface RenderDeps {
  createCanvas: (width: number, height: number) => HTMLCanvasElement;
  loadImage: ImageLoader;
  waitFonts: () => Promise<void>;
  /** 金箔遮罩画布 → 可以给 CSS mask-image 用的 URL */
  toUrl: (canvas: HTMLCanvasElement) => Promise<string>;
}

export const browserDeps: RenderDeps = {
  createCanvas: (width, height) => Object.assign(document.createElement('canvas'), { width, height }),
  loadImage: memoLoader(loadImageElement),
  waitFonts: waitForCardFonts,
  toUrl: canvas => new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('gold mask toBlob failed'))));
  }),
};

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d unavailable');
  return ctx;
}

/** 画一面，不缓存。照片缺失时画占位，不会因为缺图失败 */
export async function renderCardFace(face: CardFace, deps: RenderDeps): Promise<FaceArt> {
  const r = resolveFace(face);
  const frame = r.kind === 'card' ? r.frame : null;
  const layout = r.kind === 'card' ? layoutOf(r.frame) : r.kind === 'locked' ? layoutOf('hidden') : backLayout(r.edition, r.rarity);
  const effects = r.kind === 'card' ? effectsOf(r.frame) : r.kind === 'locked' ? LOCKED_EFFECTS : backEffects(r.edition);
  const assets = r.kind === 'card'
    ? await loadCardAssets(r.series, r.style, layout.fur !== null, deps.loadImage)
    : { photo: null, fur: null, furUrl: null };
  await deps.waitFonts();
  const canvas = deps.createCanvas(CARD_W, CARD_H);
  const goldCanvas = effects.shimmer ? deps.createCanvas(CARD_W, CARD_H) : null;
  const target: PaintTarget = { ctx: context2d(canvas), gold: goldCanvas ? context2d(goldCanvas) : null };
  for (const ctx of [target.ctx, target.gold]) {
    if (!ctx) continue;
    roundRectPath(ctx, FULL, layout.radius);
    ctx.clip();
  }
  if (r.kind === 'card') {
    paintCard(target, { series: r.series, style: r.style, variant: r.variant, serial: r.serial, frame: r.frame, layout, photo: assets.photo, fur: assets.fur });
  } else if (r.kind === 'locked') {
    paintLocked(target, { series: r.series, layout });
  } else {
    paintBack(target, { edition: r.edition, series: r.series, layout });
  }
  return {
    key: faceKey(face),
    canvas,
    frame,
    layout,
    effects,
    // 遮罩编码失败只丢流光层，卡面本身照常可用
    goldMaskUrl: goldCanvas ? await deps.toUrl(goldCanvas).catch(() => null) : null,
    furUrl: assets.furUrl,
    placeholder: r.kind === 'card' && assets.photo === null,
  };
}

/** 卡面缓存容量；每张约 1.9 MiB 画布，预算在第 4 阶段定 */
export const FACE_CACHE_CAPACITY = 64;

const cache = new FaceCache<FaceArt>(FACE_CACHE_CAPACITY, art => {
  if (art.goldMaskUrl) URL.revokeObjectURL(art.goldMaskUrl);
});

/**
 * 取一面（带缓存）：同一张卡并发请求只画一次，最多缓存 FACE_CACHE_CAPACITY 张。
 * 缓存只按卡面 key，所以 `deps` 只在缓存未命中时才用到
 */
export function getCardFace(face: CardFace, deps: RenderDeps = browserDeps): Promise<FaceArt> {
  return cache.get(faceKey(face), () => renderCardFace(face, deps));
}

/** 清空卡面缓存并释放金箔遮罩 URL */
export function clearCardFaces(): void {
  cache.clear();
}
