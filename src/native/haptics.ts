/** 震动强度：开盒摇晃 medium、豪华盒开锁 light、翻面闪爆 heavy */
export type HapticKind = 'light' | 'medium' | 'heavy';

export interface Haptics {
  impact(kind: HapticKind): void;
}

/** 网页版的震动时长（毫秒）；第 8 阶段打包时换成 Capacitor Haptics 的 impact 强度 */
export const VIBRATE_MS: Record<HapticKind, number> = { light: 12, medium: 24, heavy: 40 };

/** 网页版要用的 navigator 的那一点 */
export interface Vibrator {
  vibrate?(pattern: number): boolean;
}

/** 网页版：navigator.vibrate；浏览器不支持或拒绝时什么都不做 */
export function webHaptics(nav: Vibrator | undefined = globalThis.navigator): Haptics {
  return {
    impact(kind) {
      try {
        nav?.vibrate?.(VIBRATE_MS[kind]);
      } catch {
        // 有的 WebView 在没有用户手势时直接抛错，震动不是必需的
      }
    },
  };
}
