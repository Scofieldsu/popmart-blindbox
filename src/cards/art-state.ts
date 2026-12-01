import type { FaceArt } from './render';

export type ArtState = FaceArt | 'loading' | 'error';

/** 结果连同它所属的卡面键一起存，换卡后旧结果就不会被误认成新卡面 */
export interface StoredArt {
  key: string;
  value: FaceArt | 'error';
}

/**
 * 渲染时派生：没有卡面 → null；键对得上 → 存的结果；否则看缓存里有没有已经画好的（cached，同步取到就不显示骨架），
 * 都没有就是加载中
 */
export function artFor(stored: StoredArt | null, key: string | null, cached: FaceArt | null = null): ArtState | null {
  if (key === null) return null;
  if (stored !== null && stored.key === key) return stored.value;
  return cached !== null && cached.key === key ? cached : 'loading';
}

/** 换键（effect 清理）时丢掉失败结果，换回该卡面会重新从 loading 开始重试；成功的卡面对原键仍然正确，保留复用 */
export function forgetError(stored: StoredArt | null): StoredArt | null {
  return stored !== null && stored.value === 'error' ? null : stored;
}

/** 这一面要不要金箔遮罩 URL：画好了、带金箔流光、有遮罩画布，并且挂了效果层 */
export function needsMask(art: ArtState | null, effects: boolean): art is FaceArt {
  return effects && art !== null && typeof art === 'object' && art.effects.shimmer && art.goldMask !== null;
}

/** 遮罩 URL 的结果连同它所属的卡面一起存 */
export interface StoredMask {
  art: FaceArt;
  url: string | null;
}

/** 渲染时派生遮罩状态：不需要遮罩 → 已就绪；结果属于当前卡面 → 已就绪（url 可能是 null，表示编码失败）；否则还在等 */
export function maskFor(stored: StoredMask | null, art: ArtState | null, effects: boolean): { url: string | null; settled: boolean } {
  if (!needsMask(art, effects)) return { url: null, settled: true };
  return stored !== null && stored.art === art ? { url: stored.url, settled: true } : { url: null, settled: false };
}

/** 卡片整体的状态（写在 data-state 上）：任一面画失败 → error；正面（和给了的背面）连同遮罩都好了 → ready；否则 loading */
export type CardViewState = 'loading' | 'ready' | 'error';

export interface SideStatus {
  art: ArtState | null;
  maskSettled: boolean;
}

export function viewState(front: SideStatus, back: SideStatus | null): CardViewState {
  if (front.art === 'error' || back?.art === 'error') return 'error';
  const ok = (s: SideStatus) => s.art !== null && typeof s.art === 'object' && s.maskSettled;
  return ok(front) && (back === null || ok(back)) ? 'ready' : 'loading';
}

/** 根元素的 class：没有背面时不翻（翻过去只会看到一片空白） */
export function cardClass(o: { interactive: boolean; flipped: boolean; hasBack: boolean }): string {
  return `mz-card${o.interactive ? ' mz-interactive' : ''}${o.flipped && o.hasBack ? ' mz-flipped' : ''}`;
}
