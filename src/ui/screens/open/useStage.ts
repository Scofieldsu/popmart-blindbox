import { useEffect, useRef, useState } from 'preact/hooks';
import { waitForCardFonts } from '../../../cards/fonts';
import type { OpeningStage, StageMode } from '../../../three/opening';
import { createStage } from './stage';

export type StageStatus = 'loading' | 'ready' | 'error';

export interface StageControl {
  stage: OpeningStage | null;
  status: StageStatus;
  /** 每收到一次 webglcontextlost 事件 +1；界面把它放进重建时机的依赖里，data-mode 也跟着刷新 */
  lostAt: number;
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
  const [lostAt, setLostAt] = useState(0);
  const created = useRef<StageMode | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let alive = true;
    let made: OpeningStage | null = null;
    const host = document.createElement('div');
    host.className = 'mz-stage-host';
    // webglcontextlost 会从舞台的画布冒泡上来：capture 阶段抓住记一笔，界面才知道该重建。
    // 光靠切页 / App 回前台做时机不够：Android 上 visibilitychange（可见）常比丢失事件先到，
    // 事件再来时没有任何依赖会变，舞台就一直停在 2D
    const onContextLost = () => setLostAt(n => n + 1);
    host.addEventListener('webglcontextlost', onContextLost, true);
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
    lost: () => stage !== null && created.current === 'webgl' && stage.mode === '2d',
  };
}
