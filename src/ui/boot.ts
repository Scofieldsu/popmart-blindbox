import { h, render } from 'preact';
import { clearCardFaces, resumeCardFaces } from '../cards/render';
import type { Rng } from '../engine/rng';
import type { Haptics } from '../native/haptics';
import { watchAppVisibility, type VisibilitySource } from '../native/lifecycle';
import { loadSave, writeSave, type KV } from '../save/storage';
import { installBackButton } from './back';
import { App } from './app';
import { bootNotices } from './model/notices';
import { missingFeatures, type WebViewProbe } from './model/webview';
import { SaveQueue } from './saveQueue';
import { Store } from './store';

export interface BootDeps {
  kv: KV;
  now(): number;
  rng: Rng;
  haptics: Haptics;
  probe: WebViewProbe;
  /** 开盒舞台不试 WebGL（开发页 ?gl=0） */
  forceFallback?: boolean;
  /** App 切到后台的事件来源；默认 document */
  visibility?: VisibilitySource;
}

/** 启动渲染或读档抛错时，白屏换成这一句，方便玩家知道不是卡死 */
export const BOOT_FAIL_TEXT = '启动失败，请重新打开';

export function showBootFailure(root: { textContent: string | null }, err: unknown): void {
  console.error('启动失败', err);
  root.textContent = BOOT_FAIL_TEXT;
}

export interface AppHandle {
  store: Store;
  queue: SaveQueue;
  dispose(): void;
}

/**
 * 启动（设计文档 §9）：读存档 → 建 store → 新开了局或换用了备份就马上写一次主存档 →
 * 排好启动说明（存档恢复、WebView 太旧）→ 渲染。App 切到后台时先结算展示墙再存档（§8.5）
 */
export async function startApp(root: HTMLElement, deps: BootDeps): Promise<AppHandle> {
  const loaded = await loadSave(deps.kv, deps.now());
  const queue = new SaveQueue(state => writeSave(deps.kv, state), err => console.error('存档写入失败', err));
  const store = new Store(loaded.state, { now: deps.now, rng: deps.rng, save: state => queue.save(state) });
  if (loaded.source !== 'main') void store.persist();
  for (const notice of bootNotices(loaded, missingFeatures(deps.probe))) void store.ask(notice);
  render(h(App, { services: { store, haptics: deps.haptics, forceFallback: deps.forceFallback ?? false } }), root);
  const offBack = installBackButton(store, deps.now);
  const unwatch = watchAppVisibility(visible => {
    if (visible) {
      resumeCardFaces();
      return;
    }
    clearCardFaces();
    void store.dispatch({ type: 'settleWall' });
  }, deps.visibility);
  return {
    store,
    queue,
    dispose() {
      offBack();
      unwatch();
      render(null, root);
    },
  };
}
