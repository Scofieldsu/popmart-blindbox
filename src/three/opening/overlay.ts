import type { Rarity } from '../../content/types';
import { FONT_STACK } from '../../cards/fonts';
import { flashOpacity, titlePose } from './timeline';

/** 盖在画面上的 DOM 层这一帧的样子：τ 为 null 是待机（什么都不显示） */
export interface OverlayState {
  tau: number;
  rarity: Rarity;
  title: string;
}

export interface OverlayStyle {
  flash: number;
  title: { visible: boolean; opacity: number; scale: number };
}

/** 闪爆和标题只由 τ 决定（不用 CSS 过渡，截图和跳过都不会卡在半路） */
export function overlayStyle(state: OverlayState | null): OverlayStyle {
  if (!state) return { flash: 0, title: { visible: false, opacity: 0, scale: 0.6 } };
  return { flash: flashOpacity(state.tau, state.rarity), title: titlePose(state.tau) };
}

export interface Overlay {
  update(state: OverlayState | null): void;
  dispose(): void;
}

/** 闪爆（白光 / 隐藏款彩光）和结果标题，两种渲染方式共用 */
export function createOverlay(host: HTMLElement): Overlay {
  const flash = document.createElement('div');
  const title = document.createElement('div');
  title.style.fontFamily = FONT_STACK.sans;
  host.append(flash, title);
  return {
    update(state) {
      const s = overlayStyle(state);
      flash.className = `mzo-flash${state?.rarity === 'sp' ? ' sp' : ''}`;
      flash.style.opacity = s.flash.toFixed(3);
      title.className = `mzo-title ${state?.rarity ?? 'n'}`;
      if (title.textContent !== (state?.title ?? '')) title.textContent = state?.title ?? '';
      title.style.visibility = s.title.visible ? 'visible' : 'hidden';
      title.style.opacity = s.title.opacity.toFixed(3);
      title.style.transform = `scale(${s.title.scale.toFixed(4)})`;
    },
    dispose() {
      flash.remove();
      title.remove();
    },
  };
}
