import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** 返回键只看得到的那一点。不从这里引用界面模块 */
export interface BackRoute {
  name: string;
  back?: BackRoute | string;
}

/** 根页再按一次就退出。两下之间超过这个时间就重新计 */
export const EXIT_WINDOW_MS = 2000;
export const EXIT_HINT = '再按一次退出';

export interface BackHost {
  dialogs: { id: number; actions: { value: string; primary?: boolean }[] }[];
  celebrations: { id: number }[];
  immersive: boolean;
  route: BackRoute;
  answer(id: number, value: string): void;
  dismissCelebration(id: number): void;
  leaveImmersive(): void;
  go(route: BackRoute): void;
  toast(text: string): void;
  exit(): void;
  now(): number;
}

/** 设置回到进来的那一页；款式回到图鉴或展示墙；换装、商店、领养回到家。五个主入口没有上一页 */
export function parentRoute(route: BackRoute): BackRoute | null {
  if (route.name === 'settings' && route.back && typeof route.back !== 'string') return route.back;
  if (route.name === 'style' && typeof route.back === 'string') return { name: route.back };
  if (route.name === 'dress' || route.name === 'shop' || route.name === 'adopt') return { name: 'home' };
  return null;
}

function dismissValue(actions: { value: string; primary?: boolean }[]): string {
  return actions.find(a => a.value === 'cancel')?.value
    ?? actions.find(a => !a.primary)?.value
    ?? actions[0]?.value
    ?? 'cancel';
}

/**
 * 一次返回：关对话框、关庆祝、退出沉浸、回到上一页；根页两秒内再按一次才退出。
 * 对话框和庆祝都排队、一次只显示排在最前面的那个，关的就是它
 */
export function createBackPress(): (host: BackHost) => void {
  let armedAt: number | null = null;
  return host => {
    const dialog = host.dialogs[0];
    if (dialog) {
      armedAt = null;
      host.answer(dialog.id, dismissValue(dialog.actions));
      return;
    }
    const celebration = host.celebrations[0];
    if (celebration) {
      armedAt = null;
      host.dismissCelebration(celebration.id);
      return;
    }
    if (host.immersive) {
      armedAt = null;
      host.leaveImmersive();
      return;
    }
    const back = parentRoute(host.route);
    if (back) {
      armedAt = null;
      host.go(back);
      return;
    }
    const now = host.now();
    if (armedAt !== null && now - armedAt < EXIT_WINDOW_MS) {
      host.exit();
      return;
    }
    armedAt = now;
    host.toast(EXIT_HINT);
  };
}

/** 真机的返回键。网页和测试不监听，调用方直接用 createBackPress */
export function watchHardwareBack(onBack: () => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  let alive = true;
  let remove = (): void => {};
  void App.addListener('backButton', () => {
    if (alive) onBack();
  }).then(handle => {
    if (!alive) void handle.remove();
    else remove = () => { void handle.remove(); };
  }).catch(err => console.error('返回键监听注册失败', err));
  return () => {
    alive = false;
    remove();
  };
}

export function exitApp(): void {
  void App.exitApp();
}
