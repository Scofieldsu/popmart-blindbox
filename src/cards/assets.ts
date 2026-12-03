import type { Series, Style } from '../content/types';

/** 解码好的图片 */
export interface CardImage {
  source: CanvasImageSource;
  width: number;
  height: number;
}

/** 加载一张图；失败返回 null（缺图是正常情况，不抛错） */
export type ImageLoader = (url: string) => Promise<CardImage | null>;

/** 内容路径（如 assets/content/cat/orange/01.webp）→ 可以加载的 URL */
export type AssetResolver = (path: string) => string;

export const defaultResolve: AssetResolver = path => `${import.meta.env.BASE_URL}${path}`;

let resolver: AssetResolver = defaultResolve;

/**
 * 换资源解析方式（测试里把内容路径指到别的地址）；传 null 恢复默认。
 * 只能在启动时、第一次 getCardFace 之前配置一次：它不会让已缓存的卡面和已加载的图片失效
 */
export function setAssetResolver(r: AssetResolver | null): void {
  resolver = r ?? defaultResolve;
}

export function resolveAsset(path: string): string {
  return resolver(path);
}

/** 加载完先在后台解码（img.decode），画卡面时 drawImage 不用在主线程上解码；解码失败照样用这张图 */
export const loadImageElement: ImageLoader = url => new Promise(resolve => {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const done = () => resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight });
    if (typeof img.decode === 'function') img.decode().then(done, done);
    else done();
  };
  img.onerror = () => resolve(null);
  img.src = url;
});

/** 同一 URL 只加载一次（成功和失败都记住）；加载函数抛错当作失败 */
export function memoLoader(load: ImageLoader): ImageLoader {
  const cache = new Map<string, Promise<CardImage | null>>();
  return url => {
    let p = cache.get(url);
    if (!p) {
      p = load(url).catch(() => null);
      cache.set(url, p);
    }
    return p;
  };
}

export interface CardAssets {
  photo: CardImage | null;
  fur: CardImage | null;
  /** 毛发图加载成功时的 URL（DOM 毛发视差层用），否则 null */
  furUrl: string | null;
}

/** 加载一张卡要用的照片和（需要时）毛发图，两张并行 */
export async function loadCardAssets(series: Series, style: Style, needFur: boolean, load: ImageLoader): Promise<CardAssets> {
  const photoUrl = resolveAsset(style.image);
  const furUrl = needFur ? resolveAsset(series.furImage) : null;
  const [photo, fur] = await Promise.all([load(photoUrl), furUrl ? load(furUrl) : Promise.resolve(null)]);
  return { photo, fur, furUrl: fur ? furUrl : null };
}
