import { useEffect, useRef, useState } from 'preact/hooks';
import { getPet } from '../../content/pets';
import type { PoseId } from '../../pets/poses';
import { PetView } from '../../pets/PetView';
import { TOY_ANCHORS, herdBehavior, stillMoments } from '../../pets/behavior';
import { ItemIcon } from '../../pets/outfits';
import { RoomBackdrop } from '../../pets/room';
import { TopBar } from '../components/TopBar';
import { useReducedMotion, useServices, useSnapshot } from '../hooks';
import { seriesShortName } from '../model/format';
import { topDailyProgress } from '../model/home';
import { adoptablePets, petPanel } from '../model/pets';
import './home.css';

const FLOOR_TOYS = ['tower', 'box', 'yarn', 'wand'];

function useHomeClock(reduced: boolean): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (reduced) return;
    let last = performance.now();
    let acc = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      if (document.visibilityState !== 'hidden') acc += now - last;
      last = now;
      setElapsed(acc);
    }, 200);
    return () => window.clearInterval(id);
  }, [reduced]);
  return reduced ? 0 : elapsed;
}

/** 互动之后摆 1.6 秒的姿势：返回 [各宠物现在摆的姿势, 摆一个姿势] */
export function usePoseHold(): [Record<string, PoseId>, (seriesId: string, pose: PoseId) => void] {
  const [poseOf, setPoseOf] = useState<Record<string, PoseId>>({});
  const timers = useRef<Record<string, number>>({});
  /** 派发在卸载之后才回来时，清理已经跑过，再挂的定时器没人清 */
  const mounted = useRef(true);
  useEffect(() => () => {
    mounted.current = false;
    for (const id of Object.values(timers.current)) window.clearTimeout(id);
  }, []);
  const hold = (seriesId: string, pose: PoseId) => {
    if (!mounted.current) return;
    setPoseOf(prev => ({ ...prev, [seriesId]: pose }));
    const prevTimer = timers.current[seriesId];
    if (prevTimer !== undefined) window.clearTimeout(prevTimer);
    timers.current[seriesId] = window.setTimeout(() => {
      delete timers.current[seriesId];
      setPoseOf(prev => {
        if (!(seriesId in prev)) return prev;
        const next = { ...prev };
        delete next[seriesId];
        return next;
      });
    }, 1600);
  };
  return [poseOf, hold];
}

/** 家：房间、宠物、互动面板（宠物设计文档 §6.2–§6.3） */
export function HomeScreen() {
  const { store, haptics } = useServices();
  const { game } = useSnapshot();
  const reduced = useReducedMotion();
  const elapsed = useHomeClock(reduced);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  /** id 每次都不同：连着两次同样的「+1 ♥」也要重新计时 */
  const [float, setFloat] = useState<{ text: string; id: number } | null>(null);
  const floatSeq = useRef(0);
  const [menu, setMenu] = useState<'snack' | 'toy' | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');
  const [poseOf, holdPose] = usePoseHold();
  const now = store.now();
  const pets = game.pets.adopted;
  const toys = game.pets.items.filter(id => FLOOR_TOYS.includes(id));
  const moments = reduced ? stillMoments(pets.length) : herdBehavior(game.createdAt >>> 0, pets.length, elapsed, game.pets.items);
  const waiting = adoptablePets(game);
  const panel = selected ? petPanel(game, selected, now) : null;

  useEffect(() => { setReady(true); }, []);
  useEffect(() => { setFloat(null); }, [selected]);
  useEffect(() => {
    if (!float) return;
    const id = window.setTimeout(() => setFloat(null), 900);
    return () => window.clearTimeout(id);
  }, [float]);

  const buzz = (kind: 'light' | 'medium') => {
    if (game.settings.haptics) haptics.impact(kind);
  };
  /** 派发是异步的：等结果的时候换了宠物，浮动字不能落到新宠物的面板上 */
  const showFloat = (seriesId: string, text: string) => {
    if (selectedRef.current !== seriesId) return;
    setFloat({ text, id: ++floatSeq.current });
  };

  const pat = async () => {
    if (!selected) return;
    const r = await store.dispatch({ type: 'patPet', seriesId: selected });
    if (!r.ok) return;
    buzz('light');
    holdPose(selected, 'sit');
    const gain = r.events.find(e => e.type === 'affinityGained');
    if (gain && gain.type === 'affinityGained') showFloat(selected, `+${gain.amount} ♥`);
    if (r.events.some(e => e.type === 'petLevelUp')) buzz('medium');
  };

  return (
    <section class="mz-screen" data-screen="home" data-ready={ready ? 'true' : 'false'}>
      <TopBar
        title="家"
        sub={<button class="mz-shop-link" onClick={() => store.go({ name: 'shop', tab: 'wear', seriesId: pets.at(-1)?.seriesId ?? null, focus: null })}>商店</button>}
      />
      <div class="mz-home">
        <div class="mz-home-stage">
          <RoomBackdrop />
          {toys.map(id => {
            const at = TOY_ANCHORS[id]!;
            return (
              <div key={id} class="mz-toy" style={{ left: `${at.x}%`, top: `${at.y}%` }} data-toy={id}>
                <ItemIcon itemId={id} />
              </div>
            );
          })}
          {moments.some(m => m.prop === 'laser') && <i class="mz-laser" style={{ left: '48%', top: '78%' }} />}
          {pets.map((pet, index) => {
            const moment = moments[index];
            if (!moment) return null;
            return (
              <button
                key={pet.seriesId}
                class={`mz-pet-hit${index === pets.length - 1 ? ' newest' : ''}`}
                style={{ left: `${moment.x}%`, top: `${moment.y}%`, transform: `translate(-50%, -100%) scale(${moment.scale})` }}
                data-pet={pet.seriesId}
                onClick={() => { setSelected(pet.seriesId); setMenu(null); setRenaming(false); buzz('light'); }}
              >
                <PetView
                  breed={getPet(pet.seriesId)!.breed}
                  pose={poseOf[pet.seriesId] ?? moment.action}
                  facing={moment.facing}
                  outfit={pet.outfit}
                  title={pet.name}
                />
              </button>
            );
          })}
        </div>
        {waiting.length > 0 && (
          <button class="mz-adopt-banner" onClick={() => store.go({ name: 'adopt', seriesId: waiting[0]!.seriesId })}>
            有 {waiting.length} 只宠物等你领养
          </button>
        )}
        {pets.length === 0 && (
          <div class="mz-home-card">
            <h2>领养一只宠物</h2>
            <p>集齐任意系列 9 款日常版，就能领养一只宠物</p>
            {topDailyProgress(game).map(r => (
              <button
                key={r.seriesId}
                class="mz-progress-row"
                style={{ '--c': r.color }}
                onClick={() => { store.selectSeries(r.seriesId); store.go({ name: 'dex' }); }}
              >
                <b>{seriesShortName(r)}</b>
                <div class="mz-bar"><i style={{ width: `${(r.daily / r.total) * 100}%` }} /></div>
                <span>{r.daily}/{r.total}</span>
              </button>
            ))}
          </div>
        )}
        {panel && (
          <div class="mz-pet-panel" data-testid="pet-panel">
            {float && <div class="mz-float">{float.text}</div>}
            <header>
              {renaming ? (
                <form class="mz-rename" onSubmit={e => { e.preventDefault(); void store.dispatch({ type: 'renamePet', seriesId: panel.seriesId, name: draft }); setRenaming(false); }}>
                  <input value={draft} maxLength={16} onInput={e => setDraft((e.target as HTMLInputElement).value)} />
                  <button class="mz-btn pri" type="submit">好</button>
                </form>
              ) : (
                <button onClick={() => { setDraft(panel.name); setRenaming(true); }}>{panel.name}</button>
              )}
              <span class="mz-lv">Lv.{panel.level}</span>
              <small>{panel.seriesName}</small>
            </header>
            <div class="track"><i style={{ width: panel.next === null ? '100%' : `${((panel.affinity - panel.prev) / (panel.next - panel.prev)) * 100}%` }} /></div>
            <p>下一级：{panel.nextGift}</p>
            <div class="mz-counts">
              <span>摸摸 {panel.pats}/{panel.patMax}</span>
              <span>零食 {panel.snacks}/{panel.snackMax}</span>
              <span>玩具 {panel.toyPlays}/{panel.toyMax}</span>
            </div>
            <div class="mz-btns" style={{ marginTop: '8px' }}>
              <button class="mz-btn" disabled={!panel.patEnabled} onClick={() => void pat()}>{panel.patEnabled ? '摸摸' : '明天再来'}</button>
              <button class="mz-btn" onClick={() => {
                if (panel.snacksOwned.length === 0) store.go({ name: 'shop', tab: 'snack', seriesId: panel.seriesId, focus: null });
                else setMenu(menu === 'snack' ? null : 'snack');
              }}>{panel.snacksOwned.length === 0 ? '去商店买零食' : '喂零食'}</button>
              <button class="mz-btn" onClick={() => setMenu(menu === 'toy' ? null : 'toy')}>玩玩具</button>
              <button class="mz-btn" onClick={() => store.go({ name: 'dress', seriesId: panel.seriesId })}>换装</button>
            </div>
            {menu === 'snack' && panel.snacksOwned.length === 0 && (
              <button class="mz-btn pri" onClick={() => store.go({ name: 'shop', tab: 'snack', seriesId: panel.seriesId, focus: null })}>去商店买零食</button>
            )}
            {menu === 'snack' && panel.snacks >= panel.snackMax && <p>吃饱了</p>}
            {menu === 'snack' && panel.snacks < panel.snackMax && (
              <div class="mz-mini">
                {panel.snacksOwned.map(s => (
                  <button key={s.id} onClick={async () => {
                    const r = await store.dispatch({ type: 'feedPet', seriesId: panel.seriesId, snackId: s.id });
                    if (!r.ok) return;
                    buzz('light');
                    holdPose(panel.seriesId, 'eat');
                    const gain = r.events.find(e => e.type === 'affinityGained');
                    if (gain && gain.type === 'affinityGained') showFloat(panel.seriesId, `+${gain.amount} ♥`);
                    setMenu(null);
                  }}>{s.name} ×{s.count}</button>
                ))}
              </div>
            )}
            {menu === 'toy' && (
              <div class="mz-mini">
                {panel.toysLeft.length === 0 && <span>今天的玩具都玩过了</span>}
                {panel.toysLeft.map(t => (
                  <button key={t.id} onClick={async () => {
                    const r = await store.dispatch({ type: 'playWithPet', seriesId: panel.seriesId, toyId: t.id });
                    if (!r.ok) return;
                    buzz('medium');
                    holdPose(panel.seriesId, 'play');
                    const gain = r.events.find(e => e.type === 'affinityGained');
                    if (gain && gain.type === 'affinityGained') showFloat(panel.seriesId, `+${gain.amount} ♥`);
                    setMenu(null);
                  }}>{t.name}</button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
