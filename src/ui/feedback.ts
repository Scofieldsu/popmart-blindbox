import type { HapticKind, Haptics } from '../native/haptics';
import type { OpeningCue } from '../three/opening';

/** 开盒的三个触感时刻对应的震动强度 */
export const CUE_HAPTIC: Record<OpeningCue, HapticKind> = { shake: 'medium', unlock: 'light', flash: 'heavy' };

/** 开盒舞台的 onCue：设置里关了震动反馈就什么都不做 */
export function cueFeedback(haptics: Haptics, enabled: boolean): (cue: OpeningCue) => void {
  return cue => {
    if (enabled) haptics.impact(CUE_HAPTIC[cue]);
  };
}
