import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { setAssetResolver } from '../src/cards/assets';
import { backFace } from '../src/cards/face';
import { waitForCardFonts } from '../src/cards/fonts';
import { getCardFace, type FaceArt } from '../src/cards/render';
import { SERIES } from '../src/content';
import { BOX_TIERS, type BoxTier, type Rarity, type Series } from '../src/content/types';
import { createOpeningStage, type OpeningRun, type OpeningSeries, type OpeningStage } from '../src/three/opening';
import { devResolve } from './devAssets';
import './opening.css';
import { LAB_RARITIES, OPENING_SHOTS, labFace, labTitle, parseShot, type ShotSpec } from './openingShots';

declare global {
  interface Window {
    /** 截图测试核对用的查询串列表 */
    __OPENING_SHOTS__?: string[];
    /** 截图测试用：当前的舞台 */
    __openingLab?: { stage: OpeningStage };
  }
}

setAssetResolver(devResolve);
window.__OPENING_SHOTS__ = OPENING_SHOTS.map(s => s.query);

const TIER_NAME: Record<BoxTier, string> = { basic: '普通盒', premium: '精品盒', deluxe: '豪华盒' };
const RARITY_NAME: Record<Rarity, string> = { n: '普通款', r: '稀有款', sp: '隐藏款' };
/** 截图用的系列 */
const SHOT_SERIES = 'cat-orange';

const toSeries = (s: Series): OpeningSeries => ({ name: s.name, color: s.color, colorDark: s.colorDark });
const seriesOf = (id: string) => SERIES.find(s => s.id === id) ?? SERIES[0]!;

/** 开出的卡的正反面（没解锁限定卡背） */
async function faces(seriesId: string, tier: BoxTier, rarity: Rarity): Promise<{ cardFront: FaceArt; cardBack: FaceArt }> {
  const face = labFace(seriesId, tier, rarity);
  const [cardFront, cardBack] = await Promise.all([getCardFace(face), getCardFace(backFace(face, []))]);
  return { cardFront, cardBack };
}

function Lab() {
  const host = useRef<HTMLDivElement>(null);
  const stageRef = useRef<OpeningStage | null>(null);
  const runRef = useRef<OpeningRun | null>(null);
  /** 每点一次「开盒」加一；等卡面期间又点了一次，前一次就作废 */
  const playRef = useRef(0);
  const startRef = useRef(0);
  const [seriesId, setSeriesId] = useState('cat-orange');
  const [tier, setTier] = useState<BoxTier>('deluxe');
  const [rarity, setRarity] = useState<Rarity>('sp');
  const [force2d, setForce2d] = useState(false);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const series = seriesOf(seriesId);

  const note = (text: string) => setLog(l => [...l, `${((performance.now() - startRef.current) / 1000).toFixed(2)}s  ${text}`]);

  useEffect(() => {
    const stage = createOpeningStage(host.current!, { forceFallback: force2d });
    stageRef.current = stage;
    window.__openingLab = { stage };
    setMode(stage.mode);
    return () => {
      runRef.current = null;
      stage.dispose();
      stageRef.current = null;
      if (window.__openingLab?.stage === stage) window.__openingLab = undefined;
    };
  }, [force2d]);

  useEffect(() => {
    runRef.current = null;
    stageRef.current?.setBox(tier, toSeries(series));
    stageRef.current?.setPaused(paused);
  }, [tier, seriesId, force2d]);

  useEffect(() => stageRef.current?.setPaused(paused), [paused]);

  // 模式会在上下文丢失时变，定时读一下
  useEffect(() => {
    const id = setInterval(() => setMode(stageRef.current?.mode ?? ''), 200);
    return () => clearInterval(id);
  }, []);

  async function play() {
    const stage = stageRef.current;
    if (!stage) return;
    const token = ++playRef.current;
    const art = await faces(seriesId, tier, rarity);
    if (stageRef.current !== stage || playRef.current !== token) return;
    setLog([]);
    startRef.current = performance.now();
    const run = stage.playOpening({ tier, rarity, series: toSeries(series), ...art, resultTitle: labTitle(seriesId, rarity), onCue: c => note(c) });
    runRef.current = run;
    // 被重置、换盒子、下一次开盒打断时 done 以 interrupted 完成，这些不记
    void run.done.then(end => {
      if (end === 'completed') note('done');
    });
  }

  function resetStage() {
    runRef.current = null;
    stageRef.current?.reset();
  }

  function loseContext() {
    const canvas = host.current?.querySelector<HTMLCanvasElement>('canvas.mzo-gl');
    canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return (
    <main class="lab">
      <div class="lab-stage" ref={host} data-mode={mode} onClick={() => runRef.current?.skip()} />
      <section class="lab-panel">
        <h1>萌爪卡盒 · 开盒实验室</h1>
        <label>
          系列
          <select value={seriesId} onChange={e => setSeriesId(e.currentTarget.value)}>
            {SERIES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>
          盒子
          <select value={tier} onChange={e => setTier(e.currentTarget.value as BoxTier)}>
            {BOX_TIERS.map(t => <option key={t} value={t}>{TIER_NAME[t]}</option>)}
          </select>
        </label>
        <label>
          稀有度
          <select value={rarity} onChange={e => setRarity(e.currentTarget.value as Rarity)}>
            {LAB_RARITIES.map(r => <option key={r} value={r}>{RARITY_NAME[r]}</option>)}
          </select>
        </label>
        <span class="lab-hint">开出：{labFace(seriesId, tier, rarity).styleId} · {labFace(seriesId, tier, rarity).variant}</span>
        <div class="lab-buttons">
          <button type="button" onClick={() => void play()}>开盒</button>
          <button type="button" onClick={() => runRef.current?.skip()}>跳过</button>
          <button type="button" onClick={resetStage}>重置</button>
          <button type="button" onClick={loseContext} disabled={mode !== 'webgl'}>模拟 WebGL 上下文丢失</button>
        </div>
        <label>
          <input type="checkbox" checked={force2d} onChange={e => setForce2d(e.currentTarget.checked)} />
          强制 2D 降级
        </label>
        <label>
          <input type="checkbox" checked={paused} onChange={e => setPaused(e.currentTarget.checked)} />
          暂停
        </label>
        <span class="lab-hint">渲染方式：<b class="lab-mode">{mode}</b>。点舞台 = 跳过到翻面。</span>
        <ol class="lab-log">
          {log.map((line, i) => <li key={i}>{line}</li>)}
        </ol>
      </section>
    </main>
  );
}

/** 画一帧固定的画面；画好后打上 data-ready */
function Frame({ spec, id, onReady }: { spec: ShotSpec; id?: string; onReady?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!;
    const stage = createOpeningStage(el, { forceFallback: spec.fallback, random: () => 0.5 });
    window.__openingLab = { stage };
    let alive = true;
    void (async () => {
      try {
        const series = toSeries(seriesOf(SHOT_SERIES));
        // 盒面的字画进贴图后不再重画，待机帧也要先等字体
        await waitForCardFonts();
        if (!alive) return;
        if (spec.rarity === null || spec.tau === null) {
          stage.renderFrame({ tier: spec.tier, series });
        } else {
          const art = await faces(SHOT_SERIES, spec.tier, spec.rarity);
          await document.fonts.ready;
          if (!alive) return;
          stage.renderFrame({ tier: spec.tier, rarity: spec.rarity, series, ...art, resultTitle: labTitle(SHOT_SERIES, spec.rarity), tau: spec.tau });
        }
        // 等这一帧真正显示出来
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!alive) return;
          el.dataset.ready = 'true';
          onReady?.();
        }));
      } catch (e) {
        // 截图测试看到 data-error 就知道失败原因，不用干等超时
        if (alive) el.dataset.error = String(e);
        throw e;
      }
    })();
    return () => {
      alive = false;
      stage.dispose();
      if (window.__openingLab?.stage === stage) window.__openingLab = undefined;
    };
  }, []);
  return <div id={id} class="lab-frame" ref={host} />;
}

/** README 展示图：一次豪华盒开出隐藏款的四个时刻 */
const README_FRAMES: readonly { tau: number; caption: string }[] = [
  { tau: 0.6, caption: '0.6 秒 · 摇晃，开锁一闪' },
  { tau: 1.2, caption: '1.2 秒 · 开锁掀盖，光柱升起' },
  { tau: 1.9, caption: '1.9 秒 · 卡背朝前飞出' },
  { tau: 3.6, caption: '3.6 秒 · 翻面揭晓隐藏款' },
];

/** ?view=readme：四帧都画好后给容器打上 data-all-ready（截图命令见 README「本地开发」） */
function ReadmeStrip() {
  const [ready, setReady] = useState(0);
  return (
    <div class="lab-readme" data-all-ready={ready === README_FRAMES.length ? 'true' : undefined}>
      {README_FRAMES.map(f => (
        <figure key={f.tau}>
          <Frame spec={{ tier: 'deluxe', rarity: 'sp', tau: f.tau, fallback: false }} onReady={() => setReady(n => n + 1)} />
          <figcaption>{f.caption}</figcaption>
        </figure>
      ))}
    </div>
  );
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function App() {
  if (params.get('view') === 'readme') return <ReadmeStrip />;
  if (shot === null) return <Lab />;
  const spec = parseShot(shot, params.get('tau'));
  if (!spec) return <p>没有这张截图：{location.search}</p>;
  document.body.classList.add('lab-shot-mode');
  return <Frame id="shot" spec={spec} />;
}

render(<App />, document.getElementById('lab')!);
