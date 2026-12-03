import { useState } from 'preact/hooks';
import { ECONOMY } from '../../config/economy';
import { getPet } from '../../content/pets';
import { getItem, type Slot } from '../../content/shop';
import { petLevel } from '../../engine/pets';
import { PetView } from '../../pets/PetView';
import { ItemIcon } from '../../pets/outfits';
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { fmt } from '../model/format';
import './home.css';

const SLOTS: { id: Slot; label: string }[] = [
  { id: 'head', label: '头饰' },
  { id: 'neck', label: '颈饰' },
  { id: 'body', label: '身体' },
];

/** 换装：点已有的立刻穿上或脱下（宠物设计文档 §6.4） */
export function DressScreen({ seriesId }: { seriesId: string }) {
  const { store, haptics } = useServices();
  const { game } = useSnapshot();
  const [slot, setSlot] = useState<Slot>('head');
  const pet = game.pets.adopted.find(p => p.seriesId === seriesId);
  const def = getPet(seriesId);
  if (!pet || !def) {
    return (
      <section class="mz-screen" data-screen="dress">
        <TopBar title="换装" onBack={() => store.go({ name: 'home' })} />
        <p class="mz-page">还没有这只宠物</p>
      </section>
    );
  }
  const level = petLevel(pet.affinity);
  const items = Object.values(game.pets.items)
    .map(id => getItem(id))
    .filter(item => item && item.kind === 'wear' && item.slot === slot && !item.exclusiveFor);
  const exclusive = getItem(def.exclusiveItem);
  const showExclusive = exclusive?.slot === slot;
  const wearing = pet.outfit[slot];

  const toggle = async (itemId: string) => {
    const r = await store.dispatch({ type: 'setOutfit', seriesId, slot, itemId: wearing === itemId ? null : itemId });
    if (r.ok && game.settings.haptics) haptics.impact('light');
  };

  return (
    <section class="mz-screen" data-screen="dress" data-ready="true">
      <TopBar title={`${pet.name}的衣服`} onBack={() => store.go({ name: 'home' })} />
      <div class="mz-preview"><PetView breed={def.breed} pose="sit" outfit={pet.outfit} title={pet.name} /></div>
      <div class="mz-tabs">
        {SLOTS.map(s => (
          <button key={s.id} class={s.id === slot ? 'on' : ''} onClick={() => setSlot(s.id)}>{s.label}</button>
        ))}
      </div>
      <div class="mz-page mz-grid">
        {items.map(item => item && (
          <button key={item.id} class={`mz-item${wearing === item.id ? ' on' : ''}`} onClick={() => void toggle(item.id)}>
            <ItemIcon itemId={item.id} />
            <b>{item.name}</b>
            <small>{wearing === item.id ? '穿着' : '穿上'}</small>
          </button>
        ))}
        {showExclusive && exclusive && (
          <button
            class={`mz-item${wearing === exclusive.id ? ' on' : ''}`}
            disabled={level < ECONOMY.pets.unlockLevel.exclusive && wearing !== exclusive.id}
            onClick={() => void toggle(exclusive.id)}
          >
            <ItemIcon itemId={exclusive.id} />
            <b>{exclusive.name}</b>
            <small>{level < 10 ? 'Lv.10 解锁' : wearing === exclusive.id ? '穿着' : '专属'}</small>
          </button>
        )}
        {['bow', 'beret', 'strawberry-hat', 'duck-hat', 'wizard-hat', 'bell-collar', 'scarf', 'bowtie', 'pearls', 'sweater', 'raincoat', 'overalls', 'cape']
          .map(id => getItem(id))
          .filter(item => item && item.slot === slot && !game.pets.items.includes(item.id))
          .map(item => item && (
            <button key={item.id} class="mz-item" onClick={() => store.go({ name: 'shop', tab: 'wear', seriesId, focus: item.id })}>
              <ItemIcon itemId={item.id} />
              <b>{item.name}</b>
              <small>{fmt(ECONOMY.shop.price[item.id] ?? 0)} 爪爪币</small>
            </button>
          ))}
      </div>
    </section>
  );
}
