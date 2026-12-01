import { useState } from 'preact/hooks';
import { CardView } from '../../cards/CardView';
import { cardFace } from '../../cards/face';
import { getStyle } from '../../content';
import { wallView } from '../../engine/wall';
import { Coin } from '../components/CoinPill';
import { Lock } from '../components/icons';
import { TopBar } from '../components/TopBar';
import { useNow, useServices, useSnapshot } from '../hooks';
import { fmt, formatHours } from '../model/format';
import { BONUS_HINT, bonusTags, pickableCards, rateText, wallSlots, type SlotView } from '../model/wall';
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
        <h2>{current ? `第 ${index + 1} 格 · ${name}` : `放一张卡到第 ${index + 1} 格`}</h2>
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

function Slot({ s, onOpen, onCollect, onUnlock }: { s: SlotView; onOpen(): void; onCollect(): void; onUnlock(): void }) {
  switch (s.kind) {
    case 'card':
      return (
        <div class="mz-slot" data-slot={s.index}>
          <div class="lamp" />
          <button class="mz-slot-card" aria-label={`第 ${s.index + 1} 格`} onClick={onOpen}>
            <CardView face={cardFace(s.card)} effects={false} />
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
        <button class="mz-slot empty" data-slot={s.index} onClick={onOpen}>
          <span>
            <b>+</b>放一张卡
          </span>
        </button>
      );
    case 'locked':
      return (
        <button class={`mz-slot lock${s.next ? ' next' : ''}`} data-slot={s.index} disabled={!s.next} onClick={onUnlock}>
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

/** 展示墙（设计文档 §7.1）。第 5 阶段换成 3D 墙面之前是 CSS 网格；每秒按 wallView 重画，不派发动作 */
export function WallScreen() {
  const { store } = useServices();
  const { game } = useSnapshot();
  const now = useNow(1000);
  const view = wallView(game, now);
  const [sheet, setSheet] = useState<number | null>(null);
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
  return (
    <section class="mz-screen" data-screen="wall">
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
        <div class="mz-wall">
          <div class="mz-wall-grid">
            {wallSlots(game, view).map(s => (
              <Slot key={s.index} s={s} onOpen={() => setSheet(s.index)} onCollect={collect} onUnlock={() => s.kind === 'locked' && void unlock(s.cost)} />
            ))}
          </div>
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
