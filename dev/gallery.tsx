import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { defaultResolve, setAssetResolver } from '../src/cards/assets';
import { CardView } from '../src/cards/CardView';
import { backFace, type CardFace } from '../src/cards/face';
import { EDITION_NAME, RARITY_BADGE, VARIANT_NAME } from '../src/cards/text';
import { SERIES } from '../src/content';
import { EDITIONS, VARIANTS, type Variant } from '../src/content/types';
import './gallery.css';
import { BROKEN_FACE, README_SHOTS, SHOT_POINT, SHOTS, VARIANT_SHOTS } from './shots';

declare global {
  interface Window {
    /** 截图测试核对用的卡面 id 列表 */
    __SHOT_IDS__?: string[];
    __VARIANT_SHOT_IDS__?: string[];
  }
}

window.__SHOT_IDS__ = SHOTS.map(s => s.id);
window.__VARIANT_SHOT_IDS__ = VARIANT_SHOTS.map(v => v.id);

/** 限量变体在画廊里用的示例编号 */
const DEMO_SERIAL: Partial<Record<Variant, number>> = { shine_gold: 23, tr_fur: 12, tr_auto: 8, tr_one: 1 };

/**
 * 这一页把暹罗猫的款式图和毛发图都当成加载失败，用来演示缺图占位。
 * 两张占位截图基准图和 README 画廊图都靠它，去掉之前先换一种造缺图的办法
 */
const MISSING_PREFIX = 'assets/content/cat/siamese/';
setAssetResolver(path => (path.startsWith(MISSING_PREFIX) ? 'data:,' : defaultResolve(path)));

/** 缺图占位：都用暹罗猫（见上面的 MISSING_PREFIX） */
const PLACEHOLDERS: readonly { caption: string; face: CardFace }[] = [
  { caption: '暹罗 · 日常版普通', face: { kind: 'card', styleId: 'cat-siamese-01', variant: 'daily' } },
  { caption: '暹罗 · 日常版稀有', face: { kind: 'card', styleId: 'cat-siamese-03', variant: 'daily' } },
  { caption: '暹罗 · 日常版隐藏', face: { kind: 'card', styleId: 'cat-siamese-sp', variant: 'daily' } },
  { caption: '暹罗 · 闪耀版银色', face: { kind: 'card', styleId: 'cat-siamese-02', variant: 'shine_silver' } },
  { caption: '暹罗 · 毛毛卡（毛发图也缺）', face: { kind: 'card', styleId: 'cat-siamese-03', variant: 'tr_fur', serial: 5 } },
  { caption: '暹罗 · 至尊 1/1', face: { kind: 'card', styleId: 'cat-siamese-sp', variant: 'tr_one', serial: 1 } },
];

interface TileProps {
  caption: string;
  face: CardFace;
  back?: CardFace;
  width?: number;
  effects: boolean;
  idle: boolean;
}

function Tile({ caption, face, back, width = 200, effects, idle }: TileProps) {
  const [flipped, setFlipped] = useState(false);
  return (
    <figure class="gl-tile" style={{ width: `${width}px` }}>
      <CardView
        face={face}
        back={back}
        flipped={flipped}
        effects={effects}
        idle={idle}
        interactive
        onClick={back ? () => setFlipped(f => !f) : undefined}
      />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function Gallery() {
  const [seriesId, setSeriesId] = useState('cat-orange');
  const [effects, setEffects] = useState(true);
  const [idle, setIdle] = useState(true);
  const series = SERIES.find(s => s.id === seriesId) ?? SERIES[0]!;
  const picks = (['n', 'r', 'sp'] as const).map(r => series.styles.find(s => s.rarity === r)!);
  const showcase: CardFace = { kind: 'card', styleId: 'cat-orange-sp', variant: 'tr_one', serial: 1 };
  return (
    <main class="gl">
      <header class="gl-head">
        <h1>萌爪卡盒 · 卡面画廊</h1>
        <label>
          系列
          <select value={seriesId} onChange={e => setSeriesId(e.currentTarget.value)}>
            {SERIES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={effects} onChange={e => setEffects(e.currentTarget.checked)} />
          动态效果
        </label>
        <label>
          <input type="checkbox" checked={idle} onChange={e => setIdle(e.currentTarget.checked)} />
          自动摆动
        </label>
        <span class="gl-hint">鼠标移到卡上会倾斜，点一下翻到卡背。卡面用正式 WebP；这一页把暹罗猫的图当成加载失败，暹罗猫显示系列色占位。</span>
      </header>
      {VARIANTS.map(v => (
        <section key={v}>
          <h2>{VARIANT_NAME[v]}</h2>
          <div class="gl-row">
            {picks.map(style => (
              <Tile
                key={`${style.id}:${v}`}
                caption={`${style.name} · ${RARITY_BADGE[style.rarity]}`}
                face={{ kind: 'card', styleId: style.id, variant: v, serial: DEMO_SERIAL[v] }}
                back={backFace({ styleId: style.id, variant: v }, [])}
                effects={effects}
                idle={idle}
              />
            ))}
          </div>
        </section>
      ))}
      <section>
        <h2>卡背</h2>
        <div class="gl-row">
          {EDITIONS.map(ed => (
            <Tile key={ed} caption={`通用卡背 · ${EDITION_NAME[ed]}`} face={{ kind: 'back', edition: ed, rarity: 'n' }} effects={effects} idle={idle} />
          ))}
          {SERIES.map(s => (
            <Tile key={s.id} caption={`限定卡背 · ${s.name}`} face={{ kind: 'back', edition: 'daily', rarity: 'n', seriesId: s.id }} effects={effects} idle={idle} />
          ))}
        </div>
      </section>
      <section>
        <h2>图鉴 · 未开出的隐藏款</h2>
        <div class="gl-row">
          {SERIES.map(s => <Tile key={s.id} caption={s.name} face={{ kind: 'locked', seriesId: s.id }} effects={effects} idle={idle} />)}
        </div>
      </section>
      <section>
        <h2>缺图占位</h2>
        <div class="gl-row">
          {PLACEHOLDERS.map(p => <Tile key={p.caption} caption={p.caption} face={p.face} effects={effects} idle={idle} />)}
        </div>
      </section>
      <section>
        <h2>显示尺寸</h2>
        <div class="gl-row">
          <Tile caption="84px 列表（无效果层）" face={showcase} width={84} effects={false} idle={false} />
          <Tile caption="120px 图鉴格子（无效果层）" face={showcase} width={120} effects={false} idle={false} />
          <Tile caption="300px 详情页" face={showcase} width={300} effects={effects} idle={idle} />
        </div>
      </section>
    </main>
  );
}

/** ?shot=<id>：一张 240px 的卡，固定光点，给截图测试用；id 可以是 SHOTS、VARIANT_SHOTS 里的，或者 error */
function ShotView({ id }: { id: string }) {
  if (id === 'error') {
    return (
      <div id="shot">
        <CardView face={BROKEN_FACE} width={240} fixedPoint={SHOT_POINT} />
      </div>
    );
  }
  const variant = VARIANT_SHOTS.find(v => v.id === id);
  const shot = SHOTS.find(s => s.id === (variant?.base ?? id));
  if (!shot) return <p class="gl-missing">没有这张截图：{id}</p>;
  const face = shot.face;
  const back = variant?.flip && face.kind === 'card' ? backFace(face, []) : undefined;
  return (
    <div id="shot">
      <CardView face={face} back={back} flipped={back !== undefined} effects={variant?.effects ?? true} width={240} fixedPoint={SHOT_POINT} />
    </div>
  );
}

/** ?view=readme：README 展示图，两行六张，每张光点稍有不同 */
function ReadmeSheet() {
  const ref = useRef<HTMLDivElement>(null);
  // 所有卡都画好后给容器打上 data-all-ready，截图命令等这个属性，不会只等到第一张（完整命令见 README「本地开发」）
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const cards = el.querySelectorAll('.mz-card');
      const ok = cards.length === README_SHOTS.length && el.querySelector('.mz-card:not([data-ready="true"])') === null;
      if (ok) el.setAttribute('data-all-ready', 'true');
      else el.removeAttribute('data-all-ready');
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-ready'] });
    return () => observer.disconnect();
  }, []);
  return (
    <div class="gl-readme gl-frozen" ref={ref}>
      {README_SHOTS.map((id, i) => {
        const shot = SHOTS.find(s => s.id === id)!;
        return (
          <figure key={id}>
            <CardView face={shot.face} width={180} fixedPoint={{ x: 0.5 + 0.22 * Math.sin(i * 1.7), y: 0.42 + 0.16 * Math.cos(i * 1.7) }} />
            <figcaption>{shot.caption}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}

const params = new URLSearchParams(location.search);
const shotId = params.get('shot');
const readme = params.get('view') === 'readme';
if (shotId !== null || readme) document.body.classList.add('gl-shot-mode');

function App() {
  if (shotId !== null) return <ShotView id={shotId} />;
  if (readme) return <ReadmeSheet />;
  return <Gallery />;
}

render(<App />, document.getElementById('gallery')!);
