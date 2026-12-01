import { useState } from 'preact/hooks';
import { CardView } from '../../cards/CardView';
import { cardFace, type CardFace } from '../../cards/face';
import { EDITION_NAME, styleNoLabel } from '../../cards/text';
import { getStyle } from '../../content';
import type { Edition } from '../../content/types';
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { fmt } from '../model/format';
import { RARITY_TITLE, firstEmptySlot } from '../model/result';
import { SHOWCASE_VARIANT, breakableCards, breakdownTotal, defaultEdition, duplicateLine, editionTabs, rateLine } from '../model/style';
import type { Tab } from '../store';
import './style.css';

/** 款式详情（设计文档 §6.2） */
export function StyleScreen({ styleId, back }: { styleId: string; back: Tab }) {
  const { store } = useServices();
  const { game } = useSnapshot();
  const found = getStyle(styleId);
  const tabs = editionTabs(game, styleId);
  const [edition, setEdition] = useState<Edition>(() => defaultEdition(tabs));
  const [index, setIndex] = useState(0);
  const goBack = () => store.go({ name: back });
  if (!found) {
    return (
      <section class="mz-screen" data-screen="style">
        <TopBar title="款式详情" onBack={goBack} />
        <p class="mz-soon">找不到这个款式</p>
      </section>
    );
  }
  const { style, series } = found;
  const tab = tabs.find(t => t.edition === edition)!;
  const at = Math.min(index, Math.max(0, tab.cards.length - 1));
  const card = tab.cards[at] ?? null;
  const mystery = style.rarity === 'sp' && tabs.every(t => t.cards.length === 0);
  const face: CardFace = mystery
    ? { kind: 'locked', seriesId: series.id }
    : card
      ? cardFace(card)
      : { kind: 'card', styleId, variant: SHOWCASE_VARIANT[edition] };
  const dups = breakableCards(game, styleId);
  const slot = card ? game.wall.slots.indexOf(card.id) : -1;

  const choose = (e: Edition) => {
    setEdition(e);
    setIndex(0);
  };
  const breakDown = async () => {
    const body = `${style.name}的重复卡换成 ${fmt(breakdownTotal(dups))} 爪爪币。每个版本至少留一张，墙上的卡不会被分解。`;
    const ok = await store.confirm(`分解 ${dups.length} 张重复卡？`, body, '分解');
    if (ok) await store.dispatch({ type: 'breakDown', cardIds: dups.map(c => c.id) });
  };
  const toggleWall = async () => {
    if (!card) return;
    if (slot >= 0) {
      const r = await store.dispatch({ type: 'removeFromWall', slot });
      if (r.ok) store.toast('已从展示墙取下');
      return;
    }
    const empty = firstEmptySlot(game);
    if (empty === null) {
      store.go({ name: 'wall' });
      store.toast('展示墙没有空格了，先取下一张或解锁新格子');
      return;
    }
    const r = await store.dispatch({ type: 'placeOnWall', slot: empty, cardId: card.id });
    if (r.ok) store.toast(`已放上展示墙第 ${empty + 1} 格`);
  };

  return (
    <section class="mz-screen" data-screen="style" data-style={styleId}>
      <TopBar title={mystery ? '隐藏款 ？？？' : `${styleNoLabel(style)} ${style.name}`} onBack={goBack} />
      <div class="mz-scroll">
        <div class={`mz-style-stage${card || mystery ? '' : ' none'}`}>
          <div class="mz-style-card">
            <CardView key={styleId} face={face} interactive idle gyro />
            {!card && !mystery && <span class="mz-style-none">未拥有</span>}
          </div>
          {tab.cards.length > 1 && (
            <div class="mz-style-pager">
              <button aria-label="上一张" disabled={at === 0} onClick={() => setIndex(at - 1)}>
                ‹
              </button>
              <span>
                {at + 1} / {tab.cards.length}
              </span>
              <button aria-label="下一张" disabled={at === tab.cards.length - 1} onClick={() => setIndex(at + 1)}>
                ›
              </button>
            </div>
          )}
        </div>
        <div class="mz-eds" role="tablist" aria-label="版本">
          {tabs.map(t => (
            <button
              key={t.edition}
              role="tab"
              aria-selected={t.edition === edition}
              class={`mz-ed${t.edition === edition ? ' on' : ''}${t.cards.length === 0 ? ' lock' : ''}`}
              data-edition={t.edition}
              onClick={() => choose(t.edition)}
            >
              <b>{EDITION_NAME[t.edition]}</b>
              {t.cards.length > 0 ? (
                <>
                  <span class="ok">✓</span>
                  {t.note.slice(1)}
                </>
              ) : (
                t.note
              )}
            </button>
          ))}
        </div>
        <div class="mz-info">
          <div>
            <span>稀有度</span>
            <b>{RARITY_TITLE[style.rarity]}</b>
          </div>
          <div>
            <span>放上展示墙</span>
            <b>{rateLine(styleId, card?.variant ?? SHOWCASE_VARIANT[edition])}</b>
          </div>
          <div>
            <span>重复</span>
            <b>{duplicateLine(dups)}</b>
          </div>
        </div>
        <div class="mz-btns">
          <button class="mz-btn" disabled={dups.length === 0} onClick={() => void breakDown()}>
            分解重复
          </button>
          <button class="mz-btn pri" disabled={!card} onClick={() => void toggleWall()}>
            {slot >= 0 ? '从展示墙取下' : '放上展示墙'}
          </button>
        </div>
      </div>
    </section>
  );
}
