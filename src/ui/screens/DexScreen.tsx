import { CardView } from '../../cards/CardView';
import { cardFace, type CardFace } from '../../cards/face';
import { getSeries } from '../../content';
import type { Series } from '../../content/types';
import { boxesUntilPity } from '../../engine/gacha';
import { AnimalSwitch } from '../components/AnimalSwitch';
import { SeriesTabs } from '../components/SeriesTabs';
import { seriesBadge } from '../model/format';
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { dexBanner, dexCells, type DexBanner, type DexCell, type Progress } from '../model/dex';
import { adoptablePets } from '../model/pets';
import './dex.css';

function ProgressRow({ label, p, alt = false }: { label: string; p: Progress; alt?: boolean }) {
  return (
    <div class="mz-dex-prog">
      <label>{label}</label>
      <div class={`mz-dex-bar${alt ? ' alt' : ''}`}>
        <i style={{ width: `${(p.have / p.total) * 100}%` }} />
      </div>
      <span>
        {p.have}/{p.total}
      </span>
    </div>
  );
}

function Banner({ b }: { b: DexBanner }) {
  return (
    <div class="mz-dex-banner" data-testid="dex-banner">
      <div class="bt">
        <b>{b.name}</b>
        <span>{b.summary}</span>
        {b.chibi && <i class="mz-dex-badge q">Q版</i>}
        {b.badge && <i class="mz-dex-badge">全版本</i>}
      </div>
      <ProgressRow label="日常版" p={b.daily} />
      <ProgressRow label="全版本" p={b.full} alt />
      <p class="reward">
        {b.reward ? (
          <>
            {b.reward.label}
            <b>{b.reward.value}</b>
          </>
        ) : (
          '集齐奖励已全部领取'
        )}
      </p>
    </div>
  );
}

function thumbFace(c: DexCell, series: Series): CardFace {
  if (c.mystery) return { kind: 'locked', seriesId: series.id };
  return c.best ? cardFace(c.best) : { kind: 'card', styleId: c.style.id, variant: 'daily' };
}

function Cell({ c, series, onOpen }: { c: DexCell; series: Series; onOpen(): void }) {
  const state = c.mystery ? 'hid' : c.owned ? 'own' : 'none';
  return (
    <button class={`mz-dex-cell ${state}`} data-style={c.style.id} disabled={c.mystery} onClick={onOpen}>
      <div class="mz-dex-thumb">
        {/* 缩略图不叠动态效果；只有神秘问号保留跳动（设计文档 §6.1） */}
        <CardView face={thumbFace(c, series)} effects={c.mystery} />
        {c.style.rarity === 'r' && <span class="mz-dex-tag rare">稀有</span>}
        {c.dup > 0 && <span class="mz-dex-tag dup">×{c.dup}</span>}
        {c.complete && <span class="mz-dex-tag full">全版本</span>}
        {state === 'none' && <span class="mz-dex-none">未拥有</span>}
      </div>
      <span class="mz-dex-name">{c.label}</span>
      <span class="mz-pips">
        <i class={`d${c.editions.daily ? ' on' : ''}`}>日</i>
        <i class={`s${c.editions.shine ? ' on' : ''}${c.gold ? ' gold' : ''}`}>闪</i>
        <i class={`t${c.editions.treasure ? ' on' : ''}`}>珍</i>
      </span>
    </button>
  );
}

/** 图鉴（设计文档 §6.1） */
export function DexScreen() {
  const { store } = useServices();
  const { game, seriesId } = useSnapshot();
  const series = getSeries(seriesId)!;
  const waiting = adoptablePets(game).find(p => p.seriesId === series.id);
  return (
    <section class="mz-screen" data-screen="dex">
      <TopBar title="图鉴" sub={<AnimalSwitch />} />
      <div class="mz-dex-tabs">
        <SeriesTabs badgeOf={seriesBadge} />
      </div>
      <div class="mz-scroll">
        <Banner b={dexBanner(game, series)} />
        {waiting && (
          <button class="mz-btn pri" data-testid="dex-adopt" onClick={() => store.go({ name: 'adopt', seriesId: waiting.seriesId })}>
            可领养 {waiting.defaultName}
          </button>
        )}
        <div class="mz-dex-grid">
          {dexCells(game, series).map(c => (
            <Cell key={c.style.id} c={c} series={series} onOpen={() => store.go({ name: 'style', styleId: c.style.id, back: 'dex' })} />
          ))}
        </div>
        <p class="mz-dex-pity">
          隐藏款保底：{series.name}再开 <b>{boxesUntilPity(game, series.id)}</b> 盒必出
        </p>
      </div>
    </section>
  );
}
