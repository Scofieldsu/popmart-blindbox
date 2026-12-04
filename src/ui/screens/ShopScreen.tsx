import { useState } from 'preact/hooks';
import { ECONOMY } from '../../config/economy';
import { getPet } from '../../content/pets';
import { getItem, type Slot } from '../../content/shop';
import { PetView } from '../../pets/PetView';
import { ItemIcon } from '../../pets/outfits';
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { fmt } from '../model/format';
import { coinShortfall, shopRows } from '../model/pets';
import type { Route } from '../store';
import './home.css';

type ShopRoute = Extract<Route, { name: 'shop' }>;

/** 宠物商店：服装、玩具、零食（宠物设计文档 §6.5） */
export function ShopScreen({ route }: { route: ShopRoute }) {
  const { store, haptics } = useServices();
  const { game } = useSnapshot();
  const [tab, setTab] = useState(route.tab);
  const [qty, setQty] = useState(1);
  const [tryOn, setTryOn] = useState<Partial<Record<Slot, string | null>>>({});
  const rows = shopRows(game, tab);
  const previewId = route.seriesId ?? game.pets.adopted.at(-1)?.seriesId ?? 'cat-orange';
  const def = getPet(previewId)!;
  const pet = game.pets.adopted.find(p => p.seriesId === previewId);
  const outfit = { head: null, neck: null, body: null, ...pet?.outfit, ...tryOn };
  const boughtFocus = route.focus && game.pets.items.includes(route.focus) ? route.focus : null;

  const buy = async (itemId: string, quantity: number) => {
    const r = await store.dispatch({ type: 'buyItem', itemId, quantity });
    if (r.ok && game.settings.haptics) haptics.impact('light');
  };

  return (
    <section class="mz-screen" data-screen="shop" data-tab={tab} data-ready="true">
      <TopBar title="商店" onBack={() => store.go({ name: 'home' })} />
      <div class="mz-tabs">
        {([['wear', '服装'], ['toy', '玩具'], ['snack', '零食']] as const).map(([id, label]) => (
          <button key={id} class={id === tab ? 'on' : ''} onClick={() => { setTab(id); setQty(1); }}>{label}</button>
        ))}
      </div>
      {tab === 'wear' && (
        <div class="mz-preview">
          <PetView breed={def.breed} pose="sit" outfit={outfit} title={pet?.name ?? def.defaultName} />
        </div>
      )}
      {boughtFocus && pet && (
        <div class="mz-page">
          <button class="mz-btn pri" onClick={() => {
            const item = getItem(boughtFocus);
            const slot = item?.slot;
            if (!slot) return;
            void (async () => {
              const r = await store.dispatch({ type: 'setOutfit', seriesId: pet.seriesId, slot, itemId: boughtFocus });
              if (r.ok && game.settings.haptics) haptics.impact('light');
            })();
          }}>给 {pet.name} 穿上</button>
        </div>
      )}
      <div class="mz-page mz-grid">
        {rows.map(row => {
          const item = getItem(row.id);
          const need = coinShortfall(game.coins, row.price, tab === 'snack' ? qty : 1);
          const stockRoom = ECONOMY.shop.maxSnackStock - (game.pets.snacks[row.id] ?? 0);
          const cant = row.owned || need > 0 || (tab === 'snack' && qty > stockRoom);
          return (
            <div key={row.id} class={`mz-item${route.focus === row.id || tryOn[item?.slot ?? 'head'] === row.id ? ' on' : ''}`} data-item={row.id}>
              <button class="mz-iconbtn" onClick={() => { if (tab === 'wear' && item?.slot) setTryOn(prev => ({ ...prev, [item.slot!]: row.id })); }}>
                <ItemIcon itemId={row.id} />
              </button>
              <b>{row.name}</b>
              <small>{row.effect}</small>
              <small>{row.owned ? '已拥有' : tab === 'snack' ? `有 ${row.stock} 个` : `${fmt(row.price)} 爪爪币`}</small>
              {!row.owned && (
                <button class="mz-btn" disabled={cant} onClick={() => void buy(row.id, tab === 'snack' ? qty : 1)}>
                  {need > 0 ? `还差 ${fmt(need)} 爪爪币` : '购买'}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {tab === 'snack' && (
        <div class="mz-qty mz-page">
          <span>数量</span>
          <input type="number" min={1} max={99} value={qty} onInput={e => setQty(Math.max(1, Math.min(99, Math.floor(Number((e.target as HTMLInputElement).value) || 1))))} />
        </div>
      )}
    </section>
  );
}
