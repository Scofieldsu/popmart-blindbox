import { createBackPress, exitApp, watchHardwareBack, type BackHost } from '../native/back';
import type { Route, Store } from './store';

/** 把 store 接上返回键。网页上监听是空的，测试直接调用 press */
export function installBackButton(store: Store, now: () => number): () => void {
  const press = createBackPress();
  return watchHardwareBack(() => {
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
      exit: exitApp,
      now,
    };
    press(host);
  });
}
