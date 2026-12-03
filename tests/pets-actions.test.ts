import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../src/config/economy';
import {
  adoptPet, buyItem, feedPet, patPet, playWithPet, renamePet, setOutfit, type ActionResult, type GameEvent,
} from '../src/engine/actions';
import { grantAffinity, petLevel } from '../src/engine/pets';
import { emptyPets, type SaveState } from '../src/engine/state';
import { migrate } from '../src/save/migrate';
import { localDateKey } from '../src/engine/time';
import { T0, days, freshState } from './helpers';

function ok(r: ActionResult): { state: SaveState; events: GameEvent[] } {
  if (!r.ok) throw new Error(`期望成功，实际失败：${r.error}`);
  return r;
}
const ctx = (now = T0) => ({ now, rng: () => 0 });

function ready(seriesId = 'cat-orange', coins = 100_000): SaveState {
  return freshState({ coins, rewards: { dailySet: [seriesId], fullSet: [] } });
}

function adopted(seriesId = 'cat-orange', name = '橘子'): SaveState {
  return ok(adoptPet(ready(seriesId), { seriesId, name }, ctx())).state;
}

describe('领养', () => {
  it('只有日常版集齐后能领养，只能一次，名字去掉空白', () => {
    const bare = freshState();
    expect(adoptPet(bare, { seriesId: 'cat-orange', name: '橘子' }, ctx())).toEqual({ ok: false, error: 'not_adoptable' });
    expect(adoptPet(ready(), { seriesId: 'cat-nope', name: '橘子' }, ctx())).toEqual({ ok: false, error: 'not_adoptable' });
    const before = structuredClone(ready());
    const { state, events } = ok(adoptPet(before, { seriesId: 'cat-orange', name: '  小橘  ' }, ctx()));
    expect(before.pets.adopted).toEqual([]);
    expect(state.pets.adopted).toEqual([{
      seriesId: 'cat-orange', name: '小橘', affinity: 0, giftedLevel: 1,
      outfit: { head: null, neck: null, body: null }, worn: [], adoptedAt: T0,
    }]);
    expect(events).toEqual([{ type: 'petAdopted', seriesId: 'cat-orange' }]);
    expect(adoptPet(state, { seriesId: 'cat-orange', name: '另一个' }, ctx())).toEqual({ ok: false, error: 'already_adopted' });
    expect(adoptPet(ready(), { seriesId: 'cat-orange', name: '' }, ctx())).toEqual({ ok: false, error: 'bad_name' });
    expect(adoptPet(ready(), { seriesId: 'cat-orange', name: '一二三四五六七八九' }, ctx())).toEqual({ ok: false, error: 'bad_name' });
    expect(ok(adoptPet(ready(), { seriesId: 'cat-orange', name: '🐱' }, ctx())).state.pets.adopted[0]!.name).toBe('🐱');
  });

  it('第 1 版迁移来的已集齐存档能直接领养', () => {
    const current = freshState({ rewards: { dailySet: ['cat-sweets'], fullSet: [] }, createdAt: T0 - 50 });
    const { pets: _drop, ...rest } = current;
    const migrated = migrate({ ...rest, version: 1 });
    expect(migrated).not.toBeNull();
    const { state } = ok(adoptPet(migrated!, { seriesId: 'cat-sweets', name: '团子' }, ctx()));
    expect(state.pets.adopted.map(p => p.seriesId)).toEqual(['cat-sweets']);
    expect(state.createdAt).toBe(T0 - 50);
  });

  it('改名免费，不合法的名字不改状态', () => {
    const s = adopted();
    const before = structuredClone(s);
    expect(renamePet(s, { seriesId: 'cat-nope', name: '喵' }, ctx())).toEqual({ ok: false, error: 'unknown_pet' });
    expect(renamePet(s, { seriesId: 'cat-orange', name: '   ' }, ctx())).toEqual({ ok: false, error: 'bad_name' });
    expect(s).toEqual(before);
    expect(ok(renamePet(s, { seriesId: 'cat-orange', name: '大橘' }, ctx())).state.pets.adopted[0]!.name).toBe('大橘');
  });
});

describe('亲密度', () => {
  it('摸摸 +5，每天 3 次；第四次不改状态', () => {
    let s = adopted();
    for (let i = 1; i <= 3; i++) {
      const r = ok(patPet(s, { seriesId: 'cat-orange' }, ctx()));
      s = r.state;
      expect(s.pets.adopted[0]!.affinity).toBe(5 * i);
      expect(s.pets.today.perPet['cat-orange']!.pats).toBe(i);
    }
    const before = structuredClone(s);
    expect(patPet(s, { seriesId: 'cat-orange' }, ctx())).toEqual({ ok: false, error: 'daily_limit' });
    expect(s).toEqual(before);
  });

  it('喂零食按种类加，每天 3 个，吃完删除库存；没库存是 no_snack', () => {
    let s = adopted();
    s.pets.snacks = { fish: 1, can: 2 };
    const fish = ok(feedPet(s, { seriesId: 'cat-orange', snackId: 'fish' }, ctx()));
    expect(fish.state.pets.snacks.fish).toBeUndefined();
    expect(fish.state.pets.adopted[0]!.affinity).toBe(ECONOMY.shop.snackAffinity.fish);
    expect(fish.events[0]).toEqual({ type: 'affinityGained', seriesId: 'cat-orange', amount: 5, source: 'snack' });
    s = fish.state;
    s = ok(feedPet(s, { seriesId: 'cat-orange', snackId: 'can' }, ctx())).state;
    s = ok(feedPet(s, { seriesId: 'cat-orange', snackId: 'can' }, ctx())).state;
    expect(s.pets.snacks.can).toBeUndefined();
    expect(s.pets.today.perPet['cat-orange']!.snacks).toBe(3);
    expect(feedPet(s, { seriesId: 'cat-orange', snackId: 'can' }, ctx())).toEqual({ ok: false, error: 'daily_limit' });
    const hungry = adopted();
    expect(feedPet(hungry, { seriesId: 'cat-orange', snackId: 'fish' }, ctx())).toEqual({ ok: false, error: 'no_snack' });
    expect(feedPet(hungry, { seriesId: 'cat-orange', snackId: 'bow' }, ctx())).toEqual({ ok: false, error: 'unknown_item' });
  });

  it('每个玩具每天每只宠物玩一次', () => {
    let s = adopted();
    s.pets.items = ['yarn', 'wand'];
    const once = ok(playWithPet(s, { seriesId: 'cat-orange', toyId: 'yarn' }, ctx()));
    expect(once.state.pets.adopted[0]!.affinity).toBe(8);
    expect(playWithPet(once.state, { seriesId: 'cat-orange', toyId: 'yarn' }, ctx())).toEqual({ ok: false, error: 'daily_limit' });
    expect(ok(playWithPet(once.state, { seriesId: 'cat-orange', toyId: 'wand' }, ctx())).state.pets.adopted[0]!.affinity).toBe(18);
    expect(playWithPet(once.state, { seriesId: 'cat-orange', toyId: 'box' }, ctx())).toEqual({ ok: false, error: 'not_owned' });
    expect(playWithPet(once.state, { seriesId: 'cat-orange', toyId: 'fish' }, ctx())).toEqual({ ok: false, error: 'unknown_item' });
  });

  it('跨零点重置；时间往回调不重置；往后调很多只重置一次', () => {
    let s = adopted();
    s = ok(patPet(s, { seriesId: 'cat-orange' }, ctx(T0))).state;
    s = ok(patPet(s, { seriesId: 'cat-orange' }, ctx(T0 + days(1)))).state;
    expect(s.pets.today.date).toBe(localDateKey(T0 + days(1)));
    expect(s.pets.today.perPet['cat-orange']!.pats).toBe(1);
    s = ok(patPet(s, { seriesId: 'cat-orange' }, ctx(T0))).state;
    expect(s.pets.today.date).toBe(localDateKey(T0 + days(1)));
    expect(s.pets.today.perPet['cat-orange']!.pats).toBe(2);
    s = ok(patPet(s, { seriesId: 'cat-orange' }, ctx(T0 + days(30)))).state;
    expect(s.pets.today.perPet['cat-orange']!.pats).toBe(1);
    expect(s.pets.adopted[0]!.affinity).toBe(20);
  });
});

describe('等级', () => {
  it('门槛、一次跨多级每级都发、礼物只发一次', () => {
    expect(ECONOMY.pets.levelThresholds.map((t, i) => petLevel(t))).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(petLevel(0)).toBe(1);
    expect(petLevel(39)).toBe(1);
    expect(petLevel(1999)).toBe(9);
    const s = adopted();
    const pet = s.pets.adopted[0]!;
    const ups = grantAffinity(s, pet, 2000);
    expect(ups.map(u => u.level)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(s.coins).toBe(100_000 + 100 + 300 + 600 + 1000);
    expect(s.tickets).toEqual({ basic: 4, premium: 2, deluxe: 1 });
    expect(grantAffinity(s, pet, 5)).toEqual([]);
    expect(pet.giftedLevel).toBe(10);
  });

  it('摸摸跨过 2 级时发 100 爪爪币，并且只发一次', () => {
    const s = adopted();
    s.pets.adopted[0]!.affinity = 35;
    const r = ok(patPet(s, { seriesId: 'cat-orange' }, ctx()));
    expect(r.state.pets.adopted[0]).toMatchObject({ affinity: 40, giftedLevel: 2 });
    expect(r.state.coins).toBe(100_100);
    expect(r.events).toContainEqual({ type: 'petLevelUp', seriesId: 'cat-orange', level: 2, coins: 100 });
    const again = adopted();
    again.pets.adopted[0]!.affinity = 40;
    again.pets.adopted[0]!.giftedLevel = 2;
    const r2 = ok(patPet(again, { seriesId: 'cat-orange' }, ctx()));
    expect(r2.events.some(e => e.type === 'petLevelUp')).toBe(false);
    expect(r2.state.coins).toBe(100_000);
  });

  it('专属装扮 10 级才能穿，而且只有主人能穿', () => {
    const low = adopted();
    low.pets.adopted[0]!.affinity = 1500;
    low.pets.adopted[0]!.giftedLevel = 9;
    expect(setOutfit(low, { seriesId: 'cat-orange', slot: 'head', itemId: 'crown' }, ctx())).toEqual({ ok: false, error: 'item_locked' });
    const top = adopted();
    top.pets.adopted[0]!.affinity = 2000;
    top.pets.adopted[0]!.giftedLevel = 10;
    const wore = ok(setOutfit(top, { seriesId: 'cat-orange', slot: 'head', itemId: 'crown' }, ctx()));
    expect(wore.state.pets.adopted[0]!.outfit.head).toBe('crown');
    const other = adopted('cat-sweets', '团子');
    other.pets.adopted[0]!.affinity = 2000;
    other.pets.adopted[0]!.giftedLevel = 10;
    expect(setOutfit(other, { seriesId: 'cat-sweets', slot: 'head', itemId: 'crown' }, ctx())).toEqual({ ok: false, error: 'item_locked' });
  });
});

describe('首次穿戴', () => {
  it('每只宠物每件衣服只加一次，脱下再穿不加', () => {
    let s = adopted();
    s.pets.items = ['bow', 'scarf'];
    const first = ok(setOutfit(s, { seriesId: 'cat-orange', slot: 'head', itemId: 'bow' }, ctx()));
    expect(first.state.pets.adopted[0]!.affinity).toBe(10);
    expect(first.events[0]).toEqual({ type: 'affinityGained', seriesId: 'cat-orange', amount: 10, source: 'first_wear' });
    const off = ok(setOutfit(first.state, { seriesId: 'cat-orange', slot: 'head', itemId: null }, ctx()));
    expect(off.state.pets.adopted[0]!.outfit.head).toBeNull();
    expect(off.state.pets.adopted[0]!.affinity).toBe(10);
    expect(off.events).toEqual([]);
    const again = ok(setOutfit(off.state, { seriesId: 'cat-orange', slot: 'head', itemId: 'bow' }, ctx()));
    expect(again.state.pets.adopted[0]!.affinity).toBe(10);
    const scarf = ok(setOutfit(again.state, { seriesId: 'cat-orange', slot: 'neck', itemId: 'scarf' }, ctx()));
    expect(scarf.state.pets.adopted[0]!.affinity).toBe(20);
    expect(setOutfit(s, { seriesId: 'cat-orange', slot: 'head', itemId: 'yarn' }, ctx())).toEqual({ ok: false, error: 'wrong_slot' });
    expect(setOutfit(s, { seriesId: 'cat-orange', slot: 'neck', itemId: 'bow' }, ctx())).toEqual({ ok: false, error: 'wrong_slot' });
    expect(setOutfit(adopted(), { seriesId: 'cat-orange', slot: 'head', itemId: 'bow' }, ctx())).toEqual({ ok: false, error: 'not_owned' });
  });
});

describe('购买', () => {
  it('扣币；币不够、重复买、数量和库存上限、专属装扮都不能买', () => {
    const s = freshState({ coins: 300 });
    const before = structuredClone(s);
    const bought = ok(buyItem(s, { itemId: 'bow', quantity: 1 }, ctx()));
    expect(s).toEqual(before);
    expect(bought.state.coins).toBe(0);
    expect(bought.state.pets.items).toEqual(['bow']);
    expect(bought.events).toEqual([{ type: 'itemBought', itemId: 'bow', quantity: 1, cost: 300 }]);
    expect(buyItem(bought.state, { itemId: 'bow', quantity: 1 }, ctx())).toEqual({ ok: false, error: 'already_owned' });
    expect(buyItem(freshState({ coins: 299 }), { itemId: 'bow', quantity: 1 }, ctx())).toEqual({ ok: false, error: 'insufficient_coins' });
    expect(buyItem(freshState({ coins: 10_000 }), { itemId: 'bow', quantity: 2 }, ctx())).toEqual({ ok: false, error: 'bad_quantity' });
    expect(buyItem(freshState({ coins: 10_000 }), { itemId: 'crown', quantity: 1 }, ctx())).toEqual({ ok: false, error: 'unknown_item' });
    expect(buyItem(freshState({ coins: 10_000 }), { itemId: 'nope', quantity: 1 }, ctx())).toEqual({ ok: false, error: 'unknown_item' });
    const snacks = freshState({ coins: 10_000 });
    const got = ok(buyItem(snacks, { itemId: 'fish', quantity: 99 }, ctx()));
    expect(got.state.pets.snacks.fish).toBe(99);
    expect(got.state.coins).toBe(10_000 - 20 * 99);
    const full = got.state;
    full.pets.snacks.fish = 950;
    expect(buyItem(full, { itemId: 'fish', quantity: 50 }, ctx())).toEqual({ ok: false, error: 'bad_quantity' });
    expect(ok(buyItem(full, { itemId: 'fish', quantity: 49 }, ctx())).state.pets.snacks.fish).toBe(999);
    expect(buyItem(full, { itemId: 'fish', quantity: 0 }, ctx())).toEqual({ ok: false, error: 'bad_quantity' });
    expect(buyItem(full, { itemId: 'fish', quantity: 1.5 }, ctx())).toEqual({ ok: false, error: 'bad_quantity' });
  });
});

describe('空 pets 形状', () => {
  it('emptyPets 和迁移用的是同一份空结构', () => {
    expect(emptyPets('2026-11-30')).toEqual({ adopted: [], items: [], snacks: {}, today: { date: '2026-11-30', perPet: {} } });
  });
});
