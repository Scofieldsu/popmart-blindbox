import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

/** 页面能不能看见：前台 true、切到后台 / 锁屏 false */
export interface VisibilitySource {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

export interface AppVisibility {
  addListener(event: 'pause' | 'resume', listener: () => void): Promise<{ remove(): Promise<void> | void }>;
}

/**
 * App 切到后台 / 回到前台时回调（不立刻回调当前状态）；返回取消订阅。
 * 真机用 Capacitor App 的 pause / resume。网页和测试用 visibilitychange。
 */
export function watchAppVisibility(onChange: (visible: boolean) => void, source: VisibilitySource = document): () => void {
  if (Capacitor.isNativePlatform()) return watchNativeVisibility(onChange, App);
  return watchWebVisibility(onChange, source);
}

/**
 * 真机：pause 是后台，resume 是前台。取消订阅会卸掉两个监听。
 * 和网页版不同，这里不去重：安卓在多窗口、系统对话框盖住时也会发 pause（页面其实还看得见），事件来几次就回调几次
 */
export function watchNativeVisibility(onChange: (visible: boolean) => void, app: AppVisibility): () => void {
  let alive = true;
  const handles: { remove(): Promise<void> | void }[] = [];
  const listen = (event: 'pause' | 'resume', visible: boolean) => {
    void app.addListener(event, () => {
      if (alive) onChange(visible);
    }).then(handle => {
      if (!alive) void handle.remove();
      else handles.push(handle);
    }).catch(err => console.error('前后台监听注册失败', err));
  };
  listen('pause', false);
  listen('resume', true);
  return () => {
    alive = false;
    for (const handle of handles) void handle.remove();
    handles.length = 0;
  };
}

export function watchWebVisibility(onChange: (visible: boolean) => void, source: VisibilitySource): () => void {
  let last = source.visibilityState === 'visible';
  const handle = () => {
    const visible = source.visibilityState === 'visible';
    if (visible === last) return;
    last = visible;
    onChange(visible);
  };
  source.addEventListener('visibilitychange', handle);
  return () => source.removeEventListener('visibilitychange', handle);
}
