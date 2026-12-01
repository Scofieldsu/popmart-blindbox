import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { Haptics } from '../native/haptics';
import type { Snapshot, Store } from './store';

export interface AppServices {
  store: Store;
  haptics: Haptics;
  /** 开盒舞台不试 WebGL，直接用 2D（开发页 ?gl=0） */
  forceFallback: boolean;
}

export const Services = createContext<AppServices | null>(null);

export function useServices(): AppServices {
  const services = useContext(Services);
  if (!services) throw new Error('界面组件要放在 Services.Provider 里');
  return services;
}

/** 强制重画一次的函数 */
function useRerender(): () => void {
  const [, setTick] = useState(0);
  return () => setTick(n => n + 1);
}

/** 当前界面状态；store 有变化就重画 */
export function useSnapshot(): Snapshot {
  const { store } = useServices();
  const bump = useRerender();
  const seen = store.snapshot;
  useEffect(() => {
    const off = store.subscribe(bump);
    // 订阅之前（渲染到 effect 之间）已经变了，补画一次
    if (store.snapshot !== seen) bump();
    return off;
  }, [store]);
  return store.snapshot;
}

/** 每隔 intervalMs 重画一次，返回 store 的当前时间（开发页可以把时间固定住） */
export function useNow(intervalMs = 1000): number {
  const { store } = useServices();
  const bump = useRerender();
  useEffect(() => {
    const id = setInterval(bump, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return store.now();
}

const reducedQuery = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null);

/** 系统是不是开了「减少动态效果」 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => reducedQuery()?.matches ?? false);
  useEffect(() => {
    const q = reducedQuery();
    if (!q) return;
    const update = () => setReduced(q.matches);
    q.addEventListener('change', update);
    update();
    return () => q.removeEventListener('change', update);
  }, []);
  return reduced;
}
