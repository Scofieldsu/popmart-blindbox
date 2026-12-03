import { ECONOMY } from '../../config/economy';
import { getSeries } from '../../content';
import { getPet, type BreedId } from '../../content/pets';
import { getItem, type ItemKind } from '../../content/shop';
import { findPet, petLevel } from '../../engine/pets';
import type { SaveState } from '../../engine/state';
import { localDateKey } from '../../engine/time';
import { TIER_NAME } from './format';

export function levelEnds(level: number): { prev: number; next: number | null } {
  const t = ECONOMY.pets.levelThresholds;
  if (level <= 1) return { prev: 0, next: t[0]! };
  if (level >= 10) return { prev: t[t.length - 1]!, next: null };
  return { prev: t[level - 2]!, next: t[level - 1]! };
}

/** 到达这一级时拿到的礼物说明。1 级没有 */
export function giftLabel(level: number): string {
  if (level === 5) return '精品盒免费券，解锁翻肚皮';
  if (level === 7) return '精品盒免费券，解锁打滚';
  if (level === 10) return '专属装扮和专属动作';
  const gift = ECONOMY.pets.levelGifts[level];
  if (!gift) return '';
  if ('coins' in gift) return `${gift.coins} 爪爪币`;
  return `${TIER_NAME[gift.ticket]}免费券`;
}

export interface PetPanel {
  seriesId: string;
  name: string;
  breed: BreedId;
  seriesName: string;
  level: number;
  affinity: number;
  prev: number;
  next: number | null;
  nextGift: string;
  pats: number;
  patMax: number;
  snacks: number;
  snackMax: number;
  toyPlays: number;
  toyMax: number;
  patEnabled: boolean;
  snacksOwned: { id: string; name: string; count: number }[];
  toysLeft: { id: string; name: string }[];
}

function countsFor(state: SaveState, seriesId: string, now: number) {
  if (localDateKey(now) > state.pets.today.date) return { pats: 0, snacks: 0, toys: [] as string[] };
  return state.pets.today.perPet[seriesId] ?? { pats: 0, snacks: 0, toys: [] };
}

export function petPanel(state: SaveState, seriesId: string, now: number): PetPanel | null {
  const pet = findPet(state, seriesId);
  const def = getPet(seriesId);
  const series = getSeries(seriesId);
  if (!pet || !def || !series) return null;
  const level = petLevel(pet.affinity);
  const ends = levelEnds(level);
  const day = countsFor(state, seriesId, now);
  const played = new Set(day.toys);
  const toyItems = state.pets.items.filter(id => getItem(id)?.kind === 'toy');
  const snacksOwned = Object.entries(state.pets.snacks)
    .filter(([, n]) => n > 0)
    .map(([id, count]) => ({ id, name: getItem(id)?.name ?? id, count }));
  return {
    seriesId,
    name: pet.name,
    breed: def.breed,
    seriesName: series.name,
    level,
    affinity: pet.affinity,
    prev: ends.prev,
    next: ends.next,
    nextGift: level >= 10 ? '已经满级' : giftLabel(level + 1),
    pats: day.pats,
    patMax: ECONOMY.pets.patsPerDay,
    snacks: day.snacks,
    snackMax: ECONOMY.pets.snacksPerDay,
    toyPlays: toyItems.filter(id => played.has(id)).length,
    toyMax: toyItems.length,
    patEnabled: day.pats < ECONOMY.pets.patsPerDay,
    snacksOwned,
    toysLeft: toyItems.filter(id => !played.has(id)).map(id => ({ id, name: getItem(id)?.name ?? id })),
  };
}

export interface ShopRow {
  id: string;
  name: string;
  kind: ItemKind;
  price: number;
  owned: boolean;
  stock: number;
  effect: string;
  shortfall: number;
}

export function shopRows(state: SaveState, kind: ItemKind): ShopRow[] {
  return Object.entries(ECONOMY.shop.price).flatMap(([id, price]) => {
    const item = getItem(id);
    if (!item || item.kind !== kind) return [];
    const owned = item.kind !== 'snack' && state.pets.items.includes(id);
    const stock = state.pets.snacks[id] ?? 0;
    const effect = item.kind === 'toy'
      ? `每天 +${ECONOMY.shop.toyAffinity[id]} 亲密度`
      : item.kind === 'snack'
        ? `+${ECONOMY.shop.snackAffinity[id]} 亲密度`
        : item.slot === 'head' ? '头饰' : item.slot === 'neck' ? '颈饰' : '身体';
    return [{
      id,
      name: item.name,
      kind,
      price,
      owned,
      stock,
      effect,
      shortfall: Math.max(0, price - state.coins),
    }];
  });
}

export function adoptablePets(state: SaveState): { seriesId: string; defaultName: string; breed: BreedId; seriesName: string }[] {
  const out = [];
  for (const seriesId of state.rewards.dailySet) {
    const def = getPet(seriesId);
    const series = getSeries(seriesId);
    if (!def || !series || findPet(state, seriesId)) continue;
    out.push({ seriesId, defaultName: def.defaultName, breed: def.breed, seriesName: series.name });
  }
  return out;
}

/** 买 qty 个还差多少。买得起是 0 */
export function coinShortfall(coins: number, price: number, qty: number): number {
  return Math.max(0, price * qty - coins);
}
