import { useEffect, useRef, useState } from 'preact/hooks';
import { waitForCardFonts } from '../../../cards/fonts';
import type { OpeningStage, StageMode } from '../../../three/opening';
import { createStage } from './stage';

export type StageStatus = 'loading' | 'ready' | 'error';

export interface StageControl {
  stage: OpeningStage | null;
  status: StageStatus;
  /** 丢掉当前舞台重建（加载失败后重试、GPU 上下文丢失后回到 3D） */
  rebuild(): void;
  /** 建的时候是 WebGL、现在变成了 2D：GPU 上下文丢过（Android 切后台常见） */
  lost(): boolean;
}

/**
 * 开盒页唯一的舞台，跟开盒页一起长期存在（切页只暂停，不重建）。
 * 舞台建在自己的子宿主里：懒加载的 opening.css 在层叠里更靠后，.mzo-stage 的 position 会压过页面规则，所以页面只定位外层 wrap
 */
export function useStage(wrap: { current: HTMLDivElement | null }, forceFallback: boolean): StageControl {
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState<OpeningStage | null>(null);
  const [status, setStatus] = useState<StageStatus>('loading');
  const created = useRef<StageMode | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let alive = true;
    let made: OpeningStage | null = null;
    const host = document.createElement('div');
    host.className = 'mz-stage-host';
    el.append(host);
    setStatus('loading');
    void (async () => {
      try {
        // 盒面上的系列名画在贴图上：第一次 setBox 之前字体要到位
        await waitForCardFonts();
        const s = await createStage(host, { forceFallback });
        if (!alive) {
          s.dispose();
          return;
        }
        made = s;
        created.current = s.mode;
        setStage(s);
        setStatus('ready');
      } catch (err) {
        console.error('开盒舞台加载失败', err);
        if (alive) setStatus('error');
      }
    })();
    return () => {
      alive = false;
      made?.dispose();
      host.remove();
      setStage(null);
    };
  }, [attempt, forceFallback]);
  return {
    stage,
    status,
    rebuild: () => setAttempt(n => n + 1),
    lost: () => stage !== null && created.current === 'webgl' && stage.mode === '2d',
  };
}
