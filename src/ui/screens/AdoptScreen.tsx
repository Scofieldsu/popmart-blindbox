import { useEffect, useState } from 'preact/hooks';
import { getPet } from '../../content/pets';
import { getSeries } from '../../content';
import { PetView } from '../../pets/PetView';
import { TopBar } from '../components/TopBar';
import { useReducedMotion, useServices, useSnapshot } from '../hooks';
import './home.css';

/** 领养：礼物盒打开，宠物跳出来，确认名字（宠物设计文档 §6.6） */
export function AdoptScreen({ seriesId }: { seriesId: string }) {
  const { store, haptics } = useServices();
  const { game } = useSnapshot();
  const reduced = useReducedMotion();
  const def = getPet(seriesId);
  const series = getSeries(seriesId);
  const [open, setOpen] = useState(reduced);
  const [name, setName] = useState(def?.defaultName ?? '');
  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => setOpen(true), 1500);
    return () => window.clearTimeout(id);
  }, [reduced]);
  if (!def || !series) {
    return (
      <section class="mz-screen" data-screen="adopt">
        <TopBar title="领养" onBack={() => store.go({ name: 'home' })} />
        <p class="mz-page">没有这只宠物</p>
      </section>
    );
  }
  return (
    <section class="mz-screen" data-screen="adopt" data-ready={open ? 'true' : 'false'}>
      <TopBar title={`领养${def.defaultName}`} onBack={() => store.go({ name: 'home' })} />
      <div class="mz-adopt">
        {open ? <PetView breed={def.breed} pose="special" title={def.defaultName} /> : <div class="mz-gift" aria-hidden="true">🎁</div>}
        <p>{series.name}的宠物</p>
        <input aria-label="宠物名字" value={name} onInput={e => setName((e.target as HTMLInputElement).value)} />
        <button
          class="mz-btn pri"
          onClick={async () => {
            const r = await store.dispatch({ type: 'adoptPet', seriesId, name });
            if (!r.ok) return;
            if (game.settings.haptics) haptics.impact('medium');
            store.go({ name: 'home' });
          }}
        >领养</button>
      </div>
    </section>
  );
}
