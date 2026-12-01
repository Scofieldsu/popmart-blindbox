/** 页面能不能看见：前台 true、切到后台 / 锁屏 false */
export interface VisibilitySource {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

/**
 * App 切到后台 / 回到前台时回调（不立刻回调当前状态）；返回取消订阅。
 * 网页版用 visibilitychange，第 8 阶段打包时换成 Capacitor App 的 pause / resume
 */
export function watchAppVisibility(onChange: (visible: boolean) => void, source: VisibilitySource = document): () => void {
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
