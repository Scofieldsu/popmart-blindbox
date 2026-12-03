import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { setAssetResolver } from '../src/cards/assets';
import { cardFace } from '../src/cards/face';
import { getCardFace, retainCardFace } from '../src/cards/render';
import type { Variant } from '../src/content/types';
import { createWallScene, type WallLayoutSnapshot, type WallScene, type WallSlotDesc, type WallSlotKind } from '../src/three/wall';
import { devResolve } from './devAssets';
import './wall.css';

declare global {
  interface Window {
    __WALL_SHOTS__?: string[];
    __wallLab?: { scene: WallScene };
  }
}

setAssetResolver(devResolve);

/** 截图用的查询串。和 tests/visual/wall-lab.spec.ts 对得上 */
export const WALL_SHOTS = ['shot=scrolled', 'shot=empty', 'shot=closeup'] as const;
export type WallShot = 'scrolled' | 'empty' | 'closeup';

window.__WALL_SHOTS__ = [...WALL_SHOTS];

const FACES: readonly { styleId: string; variant: Variant; serial?: number }[] = [
  { styleId: 'cat-orange-01', variant: 'tr_base' },
  { styleId: 'cat-orange-03', variant: 'shine_gold', serial: 23 },
  { styleId: 'cat-orange-02', variant: 'tr_auto', serial: 8 },
  { styleId: 'cat-orange-04', variant: 'daily' },
  { styleId: 'cat-ragdoll-01', variant: 'daily' },
  { styleId: 'cat-british-01', variant: 'shine_silver' },
  { styleId: 'cat-orange-05', variant: 'daily' },
  { styleId: 'cat-orange-06', variant: 'daily' },
  { styleId: 'cat-orange-07', variant: 'shine_silver' },
  { styleId: 'cat-orange-08', variant: 'daily' },
  { styleId: 'cat-orange-01', variant: 'shine_gold', serial: 7 },
  { styleId: 'cat-orange-sp', variant: 'daily' },
];

function parseShot(value: string | null): WallShot {
  if (value === 'scrolled' || value === 'empty' || value === 'closeup') return value;
  return 'closeup';
}

async function cardSlots(count: number, at: number[]): Promise<WallSlotDesc[]> {
  const painted = await Promise.all(at.map(async index => {
    const face = cardFace(FACES[index % FACES.length]!);
    retainCardFace(face);
    const art = await getCardFace(face);
    return { index, canvas: art.canvas };
  }));
  const byIndex = new Map(painted.map(p => [p.index, p.canvas]));
  return Array.from({ length: count }, (_, index) => ({
    index,
    kind: (byIndex.has(index) ? 'card' : 'empty') as WallSlotKind,
    canvas: byIndex.get(index),
  }));
}

function emptySlots(): WallSlotDesc[] {
  return Array.from({ length: 12 }, (_, index): WallSlotDesc => {
    if (index < 6) return { index, kind: 'empty' };
    if (index === 6) return { index, kind: 'next' };
    return { index, kind: 'locked' };
  });
}

const LOCK_PRICE = [2000, 5000, 10000, 20000, 40000, 80000];

function lockText(index: number): string {
  const cost = LOCK_PRICE[index - 6];
  return `解锁\n${(cost ?? 0).toLocaleString('en-US')}`;
}

function Shot({ name }: { name: WallShot }) {
  const host = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<WallLayoutSnapshot | null>(null);
  const [kinds, setKinds] = useState<WallSlotKind[]>([]);
  useEffect(() => {
    const el = host.current!;
    const scene = createWallScene(el, {
      reducedMotion: true,
      viewWorldW: name === 'closeup' ? 1.15 : undefined,
    });
    window.__wallLab = { scene };
    let alive = true;
    scene.setOnLayout(() => {
      const lay = scene.layout();
      if (!lay || !alive) return;
      if (name === 'scrolled') scene.setScroll(Math.max(0, lay.scrollHeight - el.clientHeight));
      setLayout(lay);
    });
    void (async () => {
      const slots = name === 'empty'
        ? emptySlots()
        : name === 'closeup'
          ? await cardSlots(3, [1])
          : await cardSlots(12, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      if (!alive) return;
      setKinds(slots.map(s => s.kind));
      scene.setSlots(slots);
      scene.renderFrame();
    })();
    return () => {
      alive = false;
      scene.dispose();
      if (window.__wallLab?.scene === scene) window.__wallLab = undefined;
    };
  }, [name]);
  return (
    <>
      {name === 'scrolled' && <p class="lab-note">12 格，滑到最下面</p>}
      <div id="shot" ref={host} data-shot={name} />
      {name === 'empty' && layout && kinds.map((kind, index) => {
        if (kind === 'card') return null;
        const rect = layout.rects[index];
        if (!rect) return null;
        return (
          <div
            key={index}
            class={`lab-label${kind === 'next' ? ' next' : ''}`}
            style={{ left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` }}
          >
            {kind === 'empty' ? <span><b>+</b>放一张卡</span> : <span style={{ whiteSpace: 'pre-line' }}>{lockText(index)}</span>}
          </div>
        );
      })}
    </>
  );
}

const shot = parseShot(new URLSearchParams(location.search).get('shot'));
document.body.dataset.shot = shot;
render(<Shot name={shot} />, document.getElementById('lab')!);
