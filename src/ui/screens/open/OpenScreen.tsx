import { useEffect, useRef, useState } from 'preact/hooks';
import { getSeries } from '../../../content';
import type { BoxTier, Series } from '../../../content/types';
import { boxesUntilPity } from '../../../engine/gacha';
import { watchAppVisibility } from '../../../native/lifecycle';
import type { OpeningSeries } from '../../../three/opening';
import { AnimalSwitch } from '../../components/AnimalSwitch';
import { SeriesTabs } from '../../components/SeriesTabs';
import { TopBar } from '../../components/TopBar';
import { useReducedMotion, useServices, useSnapshot } from '../../hooks';
import { newPlayerHint, openButton, stepTier, swipeStep } from '../../model/open';
import { TierTabs } from './TierTabs';
import { useStage } from './useStage';
import './open.css';

export const toOpeningSeries = (s: Series): OpeningSeries => ({ name: s.name, color: s.color, colorDark: s.colorDark });

/** 开盒页（设计文档 §5.3）。一直挂着：切到别的页时藏起来、舞台暂停，回来不用重建 3D */
export function OpenScreen({ active }: { active: boolean }) {
  const { forceFallback } = useServices();
  const { game, seriesId } = useSnapshot();
  const reduced = useReducedMotion();
  const [tier, setTier] = useState<BoxTier>('basic');
  const wrap = useRef<HTMLDivElement>(null);
  const ctl = useStage(wrap, forceFallback);
  const { stage } = ctl;
  const series = getSeries(seriesId)!;

  // 待机的盒子；系统开了「减少动态效果」时只画一帧静止的盒子
  useEffect(() => {
    if (!stage) return;
    try {
      if (reduced) stage.renderFrame({ tier, series: toOpeningSeries(series) });
      else stage.setBox(tier, toOpeningSeries(series));
    } catch (err) {
      console.error('盒子建不出来', err);
    }
  }, [stage, tier, seriesId, reduced]);

  useEffect(() => stage?.setPaused(!active), [stage, active]);

  // GPU 上下文丢过（舞台自己退到了 2D）：回到开盒页、App 回到前台时重建一次，试着回到 3D
  const [shownAt, setShownAt] = useState(0);
  useEffect(() => watchAppVisibility(visible => visible && setShownAt(n => n + 1)), []);
  useEffect(() => {
    if (active && ctl.lost()) ctl.rebuild();
  }, [active, shownAt]);

  const press = useRef<{ x: number; y: number } | null>(null);
  const button = openButton(game, tier);
  const hint = newPlayerHint(game, tier);
  return (
    <section class="mz-screen mz-open" data-screen="open" data-tier={tier} hidden={!active}>
      <div class="mz-stage-wrap" ref={wrap} data-stage={ctl.status} data-mode={stage?.mode} />
      <div class="mz-open-ui">
        <TopBar title="开盒" sub={<AnimalSwitch />} />
        <div class="mz-open-tabs">
          <SeriesTabs />
        </div>
        <TierTabs tier={tier} tickets={game.tickets} onChange={setTier} />
        <div
          class="mz-swipe"
          data-testid="swipe"
          onPointerDown={e => (press.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={e => {
            const start = press.current;
            press.current = null;
            const step = start ? swipeStep(e.clientX - start.x, e.clientY - start.y) : 0;
            if (step !== 0) setTier(t => stepTier(t, step));
          }}
          onPointerCancel={() => (press.current = null)}
        >
          {ctl.status === 'error' && (
            <button class="mz-stage-error" onClick={ctl.rebuild}>
              开盒舞台没加载出来，点这里重试
            </button>
          )}
        </div>
        <div class="mz-open-foot">
          <p class="mz-pity">
            隐藏款保底：再开 <b>{boxesUntilPity(game, seriesId)}</b> 盒必出
          </p>
          {hint && <div class="mz-hint">{hint}</div>}
          <button class="mz-btn pri mz-open-btn" data-kind={button.kind} disabled={button.kind === 'short'}>
            {button.label}
          </button>
        </div>
      </div>
    </section>
  );
}
