import type { FaceArt } from './render';

export type ArtState = FaceArt | 'loading' | 'error';

/** 结果连同它所属的卡面键一起存，换卡后旧结果就不会被误认成新卡面 */
export interface StoredArt {
  key: string;
  value: FaceArt | 'error';
}

/** 渲染时派生：没有卡面 → null；键对得上 → 存的结果；否则一律视为加载中 */
export function artFor(stored: StoredArt | null, key: string | null): ArtState | null {
  if (key === null) return null;
  return stored !== null && stored.key === key ? stored.value : 'loading';
}

/** 换键（effect 清理）时丢掉失败结果，换回该卡面会重新从 loading 开始重试；成功的卡面对原键仍然正确，保留复用 */
export function forgetError(stored: StoredArt | null): StoredArt | null {
  return stored !== null && stored.value === 'error' ? null : stored;
}
