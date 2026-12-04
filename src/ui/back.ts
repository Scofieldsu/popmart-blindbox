import { createBackPress, exitApp, watchHardwareBack, type BackHost } from '../native/back';
import type { Route, Store } from './store';

export interface BackWiring {
  /** 默认是真机返回键（网页上不监听） */
  watch?: (onBack: () => void) => () => void;
  exit?: () => void;
}

/** 把 store 接上返回键。测试注入 watch 拿到回调，直接调用它就是按一下 */
export function installBackButton(store: Store, now: () => number, { watch = watchHardwareBack, exit = exitApp }: BackWiring = {}): () => void {
  const press = createBackPress();
  let alive = true;
  const off = watch(() => {
    if (!alive) return;
    const snap = store.snapshot;
    const host: BackHost = {
      dialogs: snap.dialogs,
      celebrations: snap.celebrations,
      immersive: snap.immersive,
      route: snap.route,
      answer: (id, value) => store.answer(id, value),
      dismissCelebration: id => store.dismissCelebration(id),
      leaveImmersive: () => store.setImmersive(false),
      go: route => store.go(route as Route),
      toast: text => store.toast(text),
      exit,
      now,
    };
    press(host);
  });
  return () => {
    alive = false;
    off();
  };
}
