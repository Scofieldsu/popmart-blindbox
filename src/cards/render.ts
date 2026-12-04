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
  /**
   * 金箔遮罩画布（金箔元素的白色剪影），只有带金箔流光的卡有。
   * 和 canvas 一样只能复制或当贴图用；DOM 流光层要的 URL 用 goldMaskUrl(art) 按需生成
   */
  readonly goldMask: HTMLCanvasElement | null;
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
  const art: FaceArt = {
    key: faceKey(face),
    canvas,
    frame,
    layout,
    effects,
    goldMask: goldCanvas,
    furUrl: assets.furUrl,
    placeholder: r.kind === 'card' && assets.photo === null,
  };
  if (goldCanvas) encoders.set(art, deps.toUrl);
  return art;
}

/** 每张带遮罩的卡面用哪个 toUrl 编码（画它的那套依赖） */
const encoders = new WeakMap<FaceArt, RenderDeps['toUrl']>();
/** 已经开始生成的遮罩 URL：每张卡面只编码一次 */
const maskUrls = new WeakMap<FaceArt, Promise<string | null>>();
/** 已被缓存淘汰的卡面：URL 已释放，不再生成新的（否则没人释放） */
const evicted = new WeakSet<FaceArt>();

/**
 * 金箔遮罩的 blob URL（给 CSS mask-image 用），第一次调用时才编码，之后返回同一个 Promise。
 * 没有遮罩、编码失败、或卡面已被缓存淘汰时得到 null；不会 reject，也不打日志（只是没有流光层）
 */
export function goldMaskUrl(art: FaceArt): Promise<string | null> {
  const known = maskUrls.get(art);
  if (known) return known;
  const encode = encoders.get(art);
  if (!art.goldMask || !encode || evicted.has(art)) return Promise.resolve(null);
  const p = encode(art.goldMask).catch(() => null);
  maskUrls.set(art, p);
  return p;
}

/** 淘汰时释放已经生成（或正在生成）的 URL；没请求过 URL 的卡面什么都不用做 */
function releaseMask(art: FaceArt): void {
  evicted.add(art);
  const p = maskUrls.get(art);
  if (!p) return;
  maskUrls.delete(art);
  void p.then(url => {
    if (url) URL.revokeObjectURL(url);
  });
}

/** 卡面缓存容量；每张约 1.9 MiB 画布。被占住的卡面不算在淘汰里，真机内存预算在第 8 阶段测后定 */
export const FACE_CACHE_CAPACITY = 64;

const cache = new FaceCache<FaceArt>(FACE_CACHE_CAPACITY, releaseMask);

/**
 * 取一面（带缓存）：同一张卡并发请求只画一次，最多缓存 FACE_CACHE_CAPACITY 张（被占住的除外）。
 * 缓存只按卡面 key，所以 `deps` 只在缓存未命中时才用到
 */
export function getCardFace(face: CardFace, deps: RenderDeps = browserDeps): Promise<FaceArt> {
  return cache.get(faceKey(face), () => renderCardFace(face, deps));
}

/** 已经画好的这一面（同步取，不排队）；还没画好、画失败或已被淘汰时为 null。CardView 命中缓存时用它，免掉一帧骨架 */
export function peekCardFace(face: CardFace): FaceArt | null {
  return cache.peek(faceKey(face)) ?? null;
}

/**
 * 占住这一面：占住期间不会被缓存淘汰，金箔遮罩 URL 也不会被释放（CardView 挂载期间占住自己的正反面）。
 * 可以在 getCardFace 之前调用；返回放开的函数，多次调用只放开一次
 */
export function retainCardFace(face: CardFace): () => void {
  const key = faceKey(face);
  cache.retain(key);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    cache.release(key);
  };
}

const clearedListeners = new Set<() => void>();
const resumedListeners = new Set<() => void>();
let suspended = false;

/** 进后台清过缓存、还没回到前台。CardView 挂载时和卡面画好时都要看它，不能只靠各自收到的通知 */
export function cardFacesSuspended(): boolean {
  return suspended;
}

/** 缓存被清空（进后台）。返回取消订阅 */
export function onCardFacesCleared(cb: () => void): () => void {
  clearedListeners.add(cb);
  return () => clearedListeners.delete(cb);
}

/** 回到前台，挂着的卡面可以重新要图。返回取消订阅 */
export function onCardFacesResumed(cb: () => void): () => void {
  resumedListeners.add(cb);
  return () => resumedListeners.delete(cb);
}

/** 清空卡面缓存并释放已生成的金箔遮罩 URL。挂着的卡会收到通知，先丢掉画布 */
export function clearCardFaces(): void {
  suspended = true;
  cache.clear();
  for (const cb of [...clearedListeners]) cb();
}

/** 回到前台：通知挂着的卡重新绘制（后台清掉的那批要重画） */
export function resumeCardFaces(): void {
  suspended = false;
  for (const cb of [...resumedListeners]) cb();
}
