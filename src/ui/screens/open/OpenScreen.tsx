import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { backFace, cardFace } from '../../../cards/face';
import { getCardFace } from '../../../cards/render';
import { getSeries } from '../../../content';
import type { BoxTier } from '../../../content/types';
import { boxesUntilPity } from '../../../engine/gacha';
import { watchAppVisibility } from '../../../native/lifecycle';
import { AnimalSwitch } from '../../components/AnimalSwitch';
import { SeriesTabs } from '../../components/SeriesTabs';
import { seriesBadge } from '../../model/format';
import { TopBar } from '../../components/TopBar';
import { useReducedMotion, useServices, useSnapshot } from '../../hooks';
import { newPlayerHint, openButton, stepTier, swipeStep } from '../../model/open';
import { firstEmptySlot } from '../../model/result';
import { OpeningFlow, toOpeningSeries } from './flow';
import { ResultView } from './ResultView';
import { TierTabs } from './TierTabs';
import { useStage } from './useStage';
import './open.css';
import './result.css';

/** 开盒页（设计文档 §5.3、§5.4）。一直挂着：切到别的页时藏起来、舞台暂停，回来不用重建 3D */
export function OpenScreen({ active }: { active: boolean }) {
  const { store, haptics, forceFallback } = useServices();
  const { game, seriesId, immersive } = useSnapshot();
  const reduced = useReducedMotion();
  const [tier, setTier] = useState<BoxTier>('basic');
  const wrap = useRef<HTMLDivElement>(null);
  const ctl = useStage(wrap, forceFallback);
  const { stage } = ctl;
  const latest = useRef({ stage, reduced });
  latest.current = { stage, reduced };
  const [, rerender] = useState(0);
  const flow = useMemo(
    () =>
      new OpeningFlow({
        store,
        haptics,
        stage: () => latest.current.stage,
        faces: async (card, backs) => {
          const [front, back] = await Promise.all([getCardFace(cardFace(card)), getCardFace(backFace(card, backs))]);
          return { front, back };
        },
        skipAnimation: () => store.snapshot.game.settings.skipAnimation || latest.current.reduced,
        later: (fn, ms) => {
          const id = setTimeout(fn, ms);
          return () => clearTimeout(id);
        },
        onVisibility: cb => watchAppVisibility(cb),
        onChange: () => rerender(n => n + 1),
      }),
    [],
  );
  useEffect(() => () => flow.dispose(), [flow]);
  const { phase, result } = flow;
  const idle = phase === 'idle';
  const series = getSeries(seriesId)!;

  // 放上展示墙的连点锁：派发在路上时按钮置灰（placing 给结果页），换一张结果卡时复位
  const [placing, setPlacing] = useState(false);
  const placingRef = useRef(false);
  useEffect(() => {
    placingRef.current = false;
    setPlacing(false);
  }, [result]);

  // 待机的盒子（开完一盒回到待机时也重摆）；系统开了「减少动态效果」时只画一帧静止的盒子
  useEffect(() => {
    if (!stage || !idle) return;
    try {
      if (reduced) stage.renderFrame({ tier, series: toOpeningSeries(series) });
      else stage.setBox(tier, toOpeningSeries(series));
    } catch (err) {
      console.error('盒子建不出来', err);
    }
  }, [stage, tier, seriesId, reduced, idle]);

  // 结果页期间由 flow 在亮度恢复后暂停
  useEffect(() => {
    if (stage && phase !== 'result') stage.setPaused(!active);
  }, [stage, active, phase]);

  // GPU 上下文丢过（舞台自己退到了 2D）：待机时回到开盒页、App 回到前台、或刚收到丢失事件（lostAt 变了），
  // 都重建一次试着回到 3D；正在开盒时丢了不动，等回到待机再重建
  const [shownAt, setShownAt] = useState(0);
  useEffect(() => watchAppVisibility(visible => visible && setShownAt(n => n + 1)), []);
  useEffect(() => {
    if (active && idle && ctl.lost()) ctl.rebuild();
  }, [active, shownAt, idle, ctl.lostAt]);

  const press = useRef<{ x: number; y: number } | null>(null);
  const button = openButton(game, tier);
  const hint = newPlayerHint(game, tier);
  const open = () => {
    if (button.kind !== 'short') void flow.open(seriesId, tier, button.useTicket);
  };
  const again = () => {
    const b = openButton(store.snapshot.game, tier);
    if (b.kind === 'short') return;
    flow.close();
    void flow.open(seriesId, tier, b.useTicket);
  };
  const place = async () => {
    if (!result || placingRef.current) return;
    const slot = firstEmptySlot(store.snapshot.game);
    if (slot === null) {
      flow.close();
      store.go({ name: 'wall' });
      store.toast('展示墙没有空格了，先取下一张或解锁新格子');
      return;
    }
    // 派发在路上时先锁住（第二次点击直接忽略）：不然第二下会撞上「这张卡在展示墙上」
    placingRef.current = true;
    setPlacing(true);
    const r = await store.dispatch({ type: 'placeOnWall', slot, cardId: result.card.id });
    if (r.ok) store.toast(`已放上展示墙第 ${slot + 1} 格`);
    else {
      placingRef.current = false;
      setPlacing(false);
    }
  };
  const toDex = () => {
    if (!result) return;
    flow.close();
    store.selectSeries(result.seriesId);
    store.go({ name: 'dex' });
  };
  const size = wrap.current ? { width: wrap.current.clientWidth, height: wrap.current.clientHeight } : { width: 390, height: 844 };
  return (
    <section class="mz-screen mz-open" data-screen="open" data-tier={tier} data-phase={phase} hidden={!active}>
      <div class="mz-stage-wrap" ref={wrap} data-stage={ctl.status} data-mode={stage?.mode} />
      {/* 沉浸（开盒动画、结果页）时开盒页的控件已经收走，键盘和读屏也进不来 */}
      <div class="mz-open-ui" inert={immersive || undefined}>
        <TopBar title="开盒" sub={<AnimalSwitch inactive={!active || immersive} />} />
        <div class="mz-open-tabs">
          <SeriesTabs badgeOf={seriesBadge} />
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
          <button class="mz-btn pri mz-open-btn" data-kind={button.kind} disabled={button.kind === 'short' || !idle} onClick={open}>
            {button.label}
          </button>
        </div>
      </div>
      {phase === 'playing' && <div class="mz-skip" data-testid="skip" onClick={() => flow.skip()} />}
      {phase === 'result' && result && (
        <ResultView
          key={result.card.id}
          result={result}
          settled={flow.settled}
          stageSize={size}
          reduced={reduced}
          canAgain={openButton(game, result.tier).kind !== 'short'}
          placing={placing}
          onAgain={again}
          onPlace={() => void place()}
          onDex={toDex}
          onClose={() => flow.close()}
        />
      )}
    </section>
  );
}
