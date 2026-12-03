import { useEffect, useRef, useState } from 'preact/hooks';
import type { WallScene } from '../../../three/wall';
import { createWallStage } from './stage';

export type StageStatus = 'loading' | 'ready' | 'error';

export interface WallStageControl {
  stage: WallScene | null;
  status: StageStatus;
  /** 每收到一次 webglcontextlost +1。界面把它放进重建的依赖里 */
  lostAt: number;
  rebuild(): void;
  /** 建的时候是 WebGL、现在变成了 css：GPU 上下文丢过 */
  lost(): boolean;
}

/**
 * 展示墙的 3D 场景。跟展示墙页一起生灭：离开这一页就释放（开盒舞台仍然留着）。
 * 场景建在自己的子宿主里，页面只定位外层
 */
export function useWallStage(wrap: { current: HTMLElement | null }, forceFallback: boolean, reducedMotion: boolean): WallStageControl {
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState<WallScene | null>(null);
  const [status, setStatus] = useState<StageStatus>('loading');
  const [lostAt, setLostAt] = useState(0);
  const created = useRef<'webgl' | 'css' | null>(null);
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let alive = true;
    let made: WallScene | null = null;
    const host = document.createElement('div');
    host.className = 'mz-wall-host';
    const onContextLost = () => setLostAt(n => n + 1);
    host.addEventListener('webglcontextlost', onContextLost, true);
    el.append(host);
    setStatus('loading');
    setStage(null);
    void (async () => {
      try {
        const s = await createWallStage(host, { forceFallback, reducedMotion: reducedRef.current });
        if (!alive) {
          s.dispose();
          return;
        }
        made = s;
        created.current = s.mode;
        setStage(s);
        setStatus('ready');
      } catch (err) {
        console.error('展示墙加载失败', err);
        if (alive) setStatus('error');
      }
    })();
    return () => {
      alive = false;
      host.removeEventListener('webglcontextlost', onContextLost, true);
      made?.dispose();
      host.remove();
      setStage(null);
    };
  }, [attempt, forceFallback]);
  return {
    stage,
    status,
    lostAt,
    rebuild: () => setAttempt(n => n + 1),
    lost: () => stage !== null && created.current === 'webgl' && stage.mode === 'css',
  };
}
