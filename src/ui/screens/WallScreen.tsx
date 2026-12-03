import { useEffect, useRef, useState } from 'preact/hooks';
import { CardView } from '../../cards/CardView';
import { cardFace } from '../../cards/face';
import { getCardFace, retainCardFace } from '../../cards/render';
import { getStyle } from '../../content';
import { wallView } from '../../engine/wall';
import type { WallLayoutSnapshot, WallSlotDesc } from '../../three/wall';
import { Coin } from '../components/CoinPill';
import { Lock } from '../components/icons';
import { TopBar } from '../components/TopBar';
import { useNow, useReducedMotion, useServices, useSnapshot } from '../hooks';
import { fmt, formatHours } from '../model/format';
import { BONUS_HINT, bonusTags, pickableCards, rateText, slotHeading, wallSlots, type SlotView } from '../model/wall';
import { useWallStage } from './wall/useWallStage';
import './wall.css';

/** 点一格弹出的底部面板：空格选一张放上；有卡的格子可以取下、看详情或换一张 */
function SlotSheet({ index, onClose }: { index: number; onClose(): void }) {
  const { store } = useServices();
  const { game } = useSnapshot();
  const id = game.wall.slots[index];
  const current = id ? game.cards.find(c => c.id === id) : undefined;
  const name = current ? getStyle(current.styleId)?.style.name : undefined;
  const options = pickableCards(game);
  const place = async (cardId: string) => {
    const r = await store.dispatch({ type: 'placeOnWall', slot: index, cardId });
    if (r.ok) onClose();
  };
  const remove = async () => {
    const r = await store.dispatch({ type: 'removeFromWall', slot: index });
    if (r.ok) onClose();
  };
  return (
    <div class="mz-veil mz-sheet-veil" onClick={onClose}>
      <div class="mz-sheet" role="dialog" aria-label={`第 ${index + 1} 格`} data-testid="slot-sheet" onClick={e => e.stopPropagation()}>
        <h2>{current ? slotHeading(index, name) : `放一张卡到第 ${index + 1} 格`}</h2>
        {current && (
          <div class="mz-btns">
            <button class="mz-btn" onClick={() => void remove()}>
              取下
            </button>
            <button
              class="mz-btn"
              onClick={() => {
                onClose();
                store.go({ name: 'style', styleId: current.styleId, back: 'wall' });
              }}
            >
              看详情
            </button>
          </div>
        )}
        <p class="mz-sheet-sub">{current ? '换成另一张' : '选一张'}（按产量从高到低）</p>
        {options.length === 0 ? (
          <p class="mz-sheet-empty">没有能放的卡了，去开盒吧</p>
        ) : (
          <div class="mz-pick-grid">
            {options.map(o => (
              <button key={o.card.id} class="mz-pick" data-card={o.card.id} onClick={() => void place(o.card.id)}>
                <CardView face={cardFace(o.card)} effects={false} />
                <span>+{fmt(o.rate)} / 时</span>
                {o.count > 1 && <i>×{o.count}</i>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function sceneKind(s: SlotView): WallSlotDesc['kind'] {
  if (s.kind === 'locked') return s.next ? 'next' : 'locked';
  return s.kind;
}

function Slot({ s, plain, style, onOpen, onCollect, onUnlock }: {
  s: SlotView;
  /** 3D 模式下格子是透明点击区，卡面在画布里 */
  plain: boolean;
  style?: Record<string, string>;
  onOpen(): void;
  onCollect(): void;
  onUnlock(): void;
}) {
  switch (s.kind) {
    case 'card':
      return (
        <div class="mz-slot" data-slot={s.index} style={style}>
          {plain ? null : <div class="lamp" />}
          <button class="mz-slot-card" aria-label={`第 ${s.index + 1} 格`} onClick={onOpen}>
            {plain ? null : <CardView face={cardFace(s.card)} effects={false} />}
          </button>
          {s.bubble > 0 && (
            <button class="mz-bubble" aria-label={`收取（这张 +${s.bubble}）`} onClick={onCollect}>
              <Coin />+{fmt(s.bubble)}
            </button>
          )}
        </div>
      );
    case 'empty':
      return (
        <button class="mz-slot empty" data-slot={s.index} style={style} onClick={onOpen}>
          <span>
            <b>+</b>放一张卡
          </span>
        </button>
      );
    case 'locked':
      return (
        <button class={`mz-slot lock${s.next ? ' next' : ''}`} data-slot={s.index} style={style} disabled={!s.next} onClick={onUnlock}>
          <span>
            <Lock />
            解锁
            <br />
            {fmt(s.cost)}
          </span>
        </button>
      );
  }
}

/** 展示墙（设计文档 §7.1）。WebGL 可用时是 3D 墙面，气泡和按钮仍是 DOM；不可用或上下文丢失时用 CSS 网格 */
export function WallScreen() {
  const { store, forceFallback } = useServices();
  const { game } = useSnapshot();
  const now = useNow(1000);
  const reduced = useReducedMotion();
  const view = wallView(game, now);
  const slots = wallSlots(game, view);
  const [sheet, setSheet] = useState<number | null>(null);
  const [layout, setLayout] = useState<WallLayoutSnapshot | null>(null);
  const [ready, setReady] = useState(false);
  const stageWrap = useRef<HTMLDivElement>(null);
  const ctl = useWallStage(stageWrap, forceFallback, reduced);
  const tags = bonusTags(game, view);
  const collect = () => void store.dispatch({ type: 'collectWall' });
  const unlock = async (cost: number) => {
    if (game.coins < cost) {
      store.toast(`还差 ${fmt(cost - game.coins)} 爪爪币`, 'error');
      return;
    }
    const ok = await store.confirm('解锁新格子？', `花 ${fmt(cost)} 爪爪币解锁第 ${game.wall.unlocked + 1} 格。`, '解锁');
    if (ok) await store.dispatch({ type: 'unlockWallSlot' });
  };
  const slotKey = slots.map(s => (s.kind === 'card' ? `c${s.index}:${s.card.id}` : `${s.kind}${s.index}`)).join(',');
  const webgl = ctl.status === 'ready' && ctl.stage?.mode === 'webgl';

  useEffect(() => {
    ctl.stage?.setMotion(!reduced);
  }, [ctl.stage, reduced]);

  useEffect(() => {
    if (ctl.lost()) ctl.rebuild();
  }, [ctl.lostAt]);

  useEffect(() => {
    const stage = ctl.stage;
    if (!stage || stage.mode !== 'webgl') {
      setLayout(null);
      return;
    }
    const pull = () => setLayout(stage.layout());
    stage.setOnLayout(pull);
    stage.setOnReady(() => setReady(true));
    pull();
    return () => {
      stage.setOnLayout(null);
      stage.setOnReady(null);
    };
  }, [ctl.stage]);

  useEffect(() => {
    const stage = ctl.stage;
    if (!stage || stage.mode !== 'webgl') return;
    let alive = true;
    setReady(false);
    const held = slots.flatMap(s => {
      if (s.kind !== 'card') return [];
      const face = cardFace(s.card);
      return [{ index: s.index, face, release: retainCardFace(face) }];
    });
    void (async () => {
      const painted = await Promise.all(held.map(async h => {
        try {
          return { index: h.index, canvas: (await getCardFace(h.face)).canvas };
        } catch (err) {
          console.error('展示墙卡面没画出来', err);
          return { index: h.index, canvas: undefined };
        }
      }));
      if (!alive) return;
      const byIndex = new Map(painted.map(p => [p.index, p.canvas]));
      stage.setSlots(slots.map(s => ({ index: s.index, kind: sceneKind(s), canvas: s.kind === 'card' ? byIndex.get(s.index) : undefined })));
      stage.renderFrame();
    })();
    return () => {
      alive = false;
      for (const h of held) h.release();
    };
    // slotKey 把「哪一格放了哪张卡」收成字符串；slots 用的是这一轮渲染的那份
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctl.stage, slotKey]);

  const onScroll = (e: Event) => {
    const el = e.currentTarget as HTMLElement;
    ctl.stage?.setScroll(el.scrollTop);
  };

  const rectOf = (index: number) => layout?.rects.find(r => r.index === index);
  const placeStyle = (index: number): Record<string, string> | undefined => {
    const r = rectOf(index);
    if (!r) return undefined;
    return { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` };
  };

  return (
    <section class="mz-screen" data-screen="wall" data-wall={webgl ? 'webgl' : 'css'}>
      <TopBar title="展示墙" />
      <div class="mz-scroll">
        <div class="mz-income" data-testid="income">
          <div class="r1">
            <div class="rate">
              每小时产出<b>{rateText(view.rates.total)}</b>
            </div>
            <button class="mz-collect" disabled={view.collectable < 1} onClick={collect}>
              <Coin />
              收取 {fmt(view.collectable)}
            </button>
          </div>
          <div class="offl">
            <span>离线已累计 {formatHours(view.accruedHours)}</span>
            <div class="bar">
              <i style={{ width: `${(view.accruedHours / view.capHours) * 100}%` }} />
            </div>
            <span>上限 {view.capHours} 小时</span>
          </div>
        </div>
        <div class="mz-wall" data-mode={webgl ? 'webgl' : ctl.status === 'loading' ? 'loading' : 'css'} data-ready={webgl && ready ? 'true' : undefined}>
          <div class="mz-wall-view" hidden={webgl ? undefined : true}>
            <div class="mz-wall-stage" ref={stageWrap} />
            <div class="mz-wall-scroll" onScroll={onScroll}>
              <div class="mz-wall-spacer" style={{ height: `${layout?.scrollHeight ?? 0}px` }}>
                {webgl && layout && slots.map(s => (
                  <Slot
                    key={s.index}
                    s={s}
                    plain
                    style={placeStyle(s.index)}
                    onOpen={() => setSheet(s.index)}
                    onCollect={collect}
                    onUnlock={() => s.kind === 'locked' && void unlock(s.cost)}
                  />
                ))}
              </div>
            </div>
          </div>
          {!webgl && (
            <div class="mz-wall-grid">
              {slots.map(s => (
                <Slot key={s.index} s={s} plain={false} onOpen={() => setSheet(s.index)} onCollect={collect} onUnlock={() => s.kind === 'locked' && void unlock(s.cost)} />
              ))}
            </div>
          )}
        </div>
        <div class="mz-bonus">
          {tags.length > 0 ? (
            tags.map(t => (
              <span key={t.label}>
                {t.label} <b>{t.value}</b>
              </span>
            ))
          ) : (
            <span class="hint">{BONUS_HINT}</span>
          )}
        </div>
      </div>
      {sheet !== null && <SlotSheet key={sheet} index={sheet} onClose={() => setSheet(null)} />}
    </section>
  );
}
