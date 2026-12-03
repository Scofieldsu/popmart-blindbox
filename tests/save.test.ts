import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../src/config/economy';
import { emptyPets, type PetState, type SaveState } from '../src/engine/state';
import { migrate } from '../src/save/migrate';
import { validateSave } from '../src/save/schema';
import { BACKUP_KEY, MAIN_KEY, RECOVERY_KEY, loadSave, memoryKV, writeSave, type KV } from '../src/save/storage';
import { T0, card, days, freshState } from './helpers';

describe('存档校验', () => {
  it('新存档和带卡的存档合法', () => {
    expect(validateSave(freshState())).toBe(true);
    expect(validateSave(freshState({ cards: [card('cat-orange-01', 'shine_gold', { serial: 7 })] }))).toBe(true);
  });

  it('缺字段、类型错、未知变体都不合法', () => {
    const { coins: _drop, ...noCoins } = freshState();
    expect(validateSave(noCoins)).toBe(false);
    expect(validateSave({ ...freshState(), coins: '600' })).toBe(false);
    expect(validateSave(freshState({ cards: [{ ...card('cat-orange-01'), variant: 'holo' as never }] }))).toBe(false);
    expect(validateSave(null)).toBe(false);
    expect(validateSave([])).toBe(false);
  });
});

describe('存档校验：展示墙形状与款式', () => {
  const withWallPatch = (patch: Partial<SaveState['wall']>) => {
    const s = freshState();
    return freshState({ wall: { ...s.wall, ...patch } });
  };

  it('展示墙格子数组短于上限不合法', () => {
    const s = freshState();
    expect(validateSave(withWallPatch({ slots: s.wall.slots.slice(0, ECONOMY.wall.maxSlots - 1) }))).toBe(false);
  });

  it('已解锁格数低于初始值不合法', () => {
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.initialSlots - 1 }))).toBe(false);
  });

  it('已解锁格数高于上限不合法', () => {
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.maxSlots + 1 }))).toBe(false);
  });

  it('已解锁格数不是整数不合法', () => {
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.initialSlots + 0.5 }))).toBe(false);
  });

  it('已解锁格数在初始值与上限之间（含边界）合法', () => {
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.initialSlots }))).toBe(true);
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.maxSlots }))).toBe(true);
  });

  it('卡片的款式不存在时不合法', () => {
    expect(validateSave(freshState({ cards: [card('cat-orange-99')] }))).toBe(false);
  });
});

describe('存档校验：签到与日期', () => {
  const withCheckin = (patch: Partial<SaveState['checkin']>) => freshState({ checkin: { ...freshState().checkin, ...patch } });
  const withDaily = (patch: Partial<SaveState['daily']>) => freshState({ daily: { ...freshState().daily, ...patch } });

  it('签到下标必须是非负整数，不设上限', () => {
    expect(validateSave(withCheckin({ dayIndex: -1 }))).toBe(false);
    expect(validateSave(withCheckin({ dayIndex: 1.5 }))).toBe(false);
    expect(validateSave(withCheckin({ dayIndex: 7 }))).toBe(true);
    expect(validateSave(withCheckin({ dayIndex: 0 }))).toBe(true);
  });

  it('每日日期必须是 YYYY-MM-DD', () => {
    expect(validateSave(withDaily({ date: 'x' }))).toBe(false);
    expect(validateSave(withDaily({ date: '2026-11-30' }))).toBe(true);
    expect(validateSave(withDaily({ date: '2026/11/30' }))).toBe(false);
  });

  it('上次签到日期为 null 或 YYYY-MM-DD', () => {
    expect(validateSave(withCheckin({ lastDate: null }))).toBe(true);
    expect(validateSave(withCheckin({ lastDate: '2026-11-30' }))).toBe(true);
    expect(validateSave(withCheckin({ lastDate: 'yesterday' }))).toBe(false);
  });
});

describe('存档校验：引用完整性与非负数', () => {
  const slotsWith = (entries: Record<number, string | null>) => {
    const slots = freshState().wall.slots.slice();
    for (const [i, id] of Object.entries(entries)) slots[Number(i)] = id;
    return slots;
  };
  const stateWithSlots = (cards: SaveState['cards'], entries: Record<number, string | null>, extra: Partial<SaveState> = {}) => {
    const base = freshState();
    return freshState({ cards, wall: { ...base.wall, slots: slotsWith(entries) }, ...extra });
  };

  it('卡片 id 重复不合法', () => {
    const a = card('cat-orange-01', 'daily', { id: 'dup' });
    const b = card('cat-orange-02', 'daily', { id: 'dup' });
    expect(validateSave(freshState({ cards: [a, b] }))).toBe(false);
  });

  it('nextCardId 必须是 ≥ 1 的整数', () => {
    expect(validateSave(freshState({ nextCardId: 0 }))).toBe(false);
    expect(validateSave(freshState({ nextCardId: 1.5 }))).toBe(false);
    expect(validateSave(freshState({ nextCardId: 1 }))).toBe(true);
  });

  it('形如 c<n> 的卡片 id 其编号必须小于 nextCardId', () => {
    const c3 = card('cat-orange-01', 'daily', { id: 'c3' });
    expect(validateSave(freshState({ cards: [c3], nextCardId: 3 }))).toBe(false);
    expect(validateSave(freshState({ cards: [c3], nextCardId: 4 }))).toBe(true);
  });

  it('未解锁格里放了卡不合法', () => {
    const a = card('cat-orange-01');
    expect(validateSave(stateWithSlots([a], { [ECONOMY.wall.initialSlots]: a.id }))).toBe(false);
    expect(validateSave(stateWithSlots([a], { [ECONOMY.wall.initialSlots - 1]: a.id }))).toBe(true);
  });

  it('同一张卡占两格不合法', () => {
    const a = card('cat-orange-01');
    expect(validateSave(stateWithSlots([a], { 0: a.id, 1: a.id }))).toBe(false);
  });

  it('展示墙格子指向不存在的卡不合法', () => {
    expect(validateSave(stateWithSlots([], { 0: 'ghost' }))).toBe(false);
  });

  it('金币、券、保底计数、bank、每日计数为负数不合法', () => {
    const s = freshState();
    expect(validateSave(freshState({ coins: -1 }))).toBe(false);
    expect(validateSave(freshState({ tickets: { ...s.tickets, premium: -1 } }))).toBe(false);
    expect(validateSave(freshState({ pity: { 'cat-orange': -1 } }))).toBe(false);
    expect(validateSave(freshState({ wall: { ...s.wall, bank: -0.5 } }))).toBe(false);
    for (const k of ['opened', 'collected', 'brokeDown'] as const) {
      expect(validateSave(freshState({ daily: { ...s.daily, [k]: -1 } }))).toBe(false);
    }
    expect(validateSave(freshState({ coins: 0, pity: { 'cat-orange': 0 } }))).toBe(true);
  });
});

describe('版本迁移', () => {
  it('当前版本直接通过', () => {
    expect(migrate(freshState())).toEqual(freshState());
  });

  it('更高版本、缺版本号、非对象返回 null', () => {
    expect(migrate({ ...freshState(), version: 3 })).toBeNull();
    const { version: _v, ...noVersion } = freshState();
    expect(migrate(noVersion)).toBeNull();
    expect(migrate('save')).toBeNull();
  });

  it('按迁移表逐级升级', () => {
    const { settings: _s, ...v0 } = { ...freshState(), version: 0 };
    const migrations = {
      0: (old: Record<string, unknown>) => ({ ...old, version: 1, settings: { haptics: true, skipAnimation: false } }),
      1: (old: Record<string, unknown>) => ({ ...old, version: 2 }),
    };
    expect(migrate(v0, migrations)).toEqual(freshState());
    expect(migrate(v0, {})).toBeNull();
    expect(migrate(v0, { 0: migrations[0] })).toBeNull();
  });
});

describe('存档读写', () => {
  it('没有存档时新开一局', async () => {
    const r = await loadSave(memoryKV(), T0);
    expect(r).toMatchObject({ source: 'new', corrupted: false, mainProblem: null });
    expect(r.state.coins).toBe(600);
    expect(r.state.tickets.basic).toBe(3);
  });

  it('写入后读回主存档；第二次写入把上一份转为备份', async () => {
    const kv = memoryKV();
    const a = freshState({ coins: 111 }), b = freshState({ coins: 222 });
    await writeSave(kv, a);
    await writeSave(kv, b);
    expect(JSON.parse(kv.data[BACKUP_KEY]!).coins).toBe(111);
    expect(kv.data[RECOVERY_KEY]).toBeUndefined();
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'main', corrupted: false, mainProblem: null });
    expect(r.state.coins).toBe(222);
  });

  it('主存档损坏时读备份', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify(freshState({ coins: 333 })) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'backup', corrupted: true, mainProblem: 'invalid' });
    expect(r.state.coins).toBe(333);
  });

  it('主存档和备份都坏时新开一局并标记损坏', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify({ version: 1 }) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'invalid' });
  });

  it('主存档损坏时写入不覆盖好的备份', async () => {
    const good = JSON.stringify(freshState({ coins: 444 }));
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: good });
    await writeSave(kv, freshState({ coins: 555 }));
    expect(kv.data[BACKUP_KEY]).toBe(good);
    expect(JSON.parse(kv.data[MAIN_KEY]!).coins).toBe(555);
  });
});

describe('恢复位：保存无法采用的存档', () => {
  /** 包一层 KV：listed 里每个 key 的第一次 get 抛错，之后交给内层 */
  function firstGetThrows(inner: KV, keys: string[]): KV {
    const pending = new Set(keys);
    return {
      get: key => {
        if (pending.delete(key)) return Promise.reject(new Error('存储暂时不可用'));
        return inner.get(key);
      },
      set: (key, value) => inner.set(key, value),
    };
  }
  const futureBlob = (coins: number) => JSON.stringify({ ...freshState({ coins }), version: 3 });

  it('读取出错后新开一局，真实存档在两次写入后仍保存在恢复位', async () => {
    const realMain = JSON.stringify(freshState({ coins: 4321 }));
    const inner = memoryKV({ [MAIN_KEY]: realMain, [BACKUP_KEY]: JSON.stringify(freshState({ coins: 1234 })) });
    const kv = firstGetThrows(inner, [MAIN_KEY, BACKUP_KEY]);
    const r = await loadSave(kv, T0 + days(1));
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'read_error' });
    await writeSave(kv, r.state);
    expect(inner.data[RECOVERY_KEY]).toBe(realMain);
    expect(JSON.parse(inner.data[BACKUP_KEY]!).coins).toBe(1234);
    await writeSave(kv, r.state);
    expect(inner.data[RECOVERY_KEY]).toBe(realMain);
    expect(JSON.parse(inner.data[BACKUP_KEY]!).createdAt).toBe(T0 + days(1));
    expect(JSON.parse(inner.data[MAIN_KEY]!).createdAt).toBe(T0 + days(1));
  });

  it('更高版本的主存档：mainProblem 为 future_version，写入前保存到恢复位', async () => {
    const kv = memoryKV({ [MAIN_KEY]: futureBlob(999), [BACKUP_KEY]: futureBlob(999) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'future_version' });
    await writeSave(kv, r.state);
    await writeSave(kv, r.state);
    const saved = JSON.parse(kv.data[RECOVERY_KEY]!);
    expect(saved.version).toBe(3);
    expect(saved.coins).toBe(999);
  });

  it('结构完整但校验不通过的主存档进恢复位', async () => {
    const s = freshState();
    const broken = JSON.stringify({ ...s, wall: { ...s.wall, slots: s.wall.slots.slice(0, ECONOMY.wall.maxSlots - 1) } });
    const kv = memoryKV({ [MAIN_KEY]: broken });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'invalid' });
    await writeSave(kv, r.state);
    expect(kv.data[RECOVERY_KEY]).toBe(broken);
    expect(kv.data[BACKUP_KEY]).toBeUndefined();
  });

  it('无法解析的垃圾不进恢复位', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops' });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'invalid' });
    await writeSave(kv, r.state);
    expect(kv.data[RECOVERY_KEY]).toBeUndefined();
  });

  it('恢复位只写一次', async () => {
    const kv = memoryKV({ [RECOVERY_KEY]: 'X', [MAIN_KEY]: futureBlob(5) });
    await writeSave(kv, freshState({ coins: 42 }));
    expect(kv.data[RECOVERY_KEY]).toBe('X');
    expect(JSON.parse(kv.data[MAIN_KEY]!).coins).toBe(42);
  });

  it('另一局的有效主存档进恢复位且不轮转', async () => {
    const old = JSON.stringify(freshState({ createdAt: T0 - days(10), coins: 5 }));
    const kv = memoryKV({ [MAIN_KEY]: old });
    await writeSave(kv, freshState());
    expect(kv.data[RECOVERY_KEY]).toBe(old);
    expect(kv.data[BACKUP_KEY]).toBeUndefined();
    expect(JSON.parse(kv.data[MAIN_KEY]!).coins).toBe(600);
  });

  it('写恢复位失败时 writeSave reject 且不覆盖主存档', async () => {
    const blob = futureBlob(7);
    const inner = memoryKV({ [MAIN_KEY]: blob });
    const kv: KV = {
      get: key => inner.get(key),
      set: (key, value) => (key === RECOVERY_KEY ? Promise.reject(new Error('写恢复位失败')) : inner.set(key, value)),
    };
    await expect(writeSave(kv, freshState())).rejects.toThrow('写恢复位失败');
    expect(inner.data[MAIN_KEY]).toBe(blob);
  });

  it('读恢复位失败时 writeSave reject 且不覆盖主存档', async () => {
    const blob = futureBlob(7);
    const inner = memoryKV({ [MAIN_KEY]: blob });
    const kv: KV = {
      get: key => (key === RECOVERY_KEY ? Promise.reject(new Error('读恢复位失败')) : inner.get(key)),
      set: (key, value) => inner.set(key, value),
    };
    await expect(writeSave(kv, freshState())).rejects.toThrow('读恢复位失败');
    expect(inner.data[MAIN_KEY]).toBe(blob);
  });
});

describe('存储异常', () => {
  const boom = () => Promise.reject(new Error('存储不可用'));

  it('读主存档抛错时读备份并标记损坏', async () => {
    const inner = memoryKV({ [BACKUP_KEY]: JSON.stringify(freshState({ coins: 666 })) });
    const kv: KV = {
      get: key => (key === MAIN_KEY ? boom() : inner.get(key)),
      set: (key, value) => inner.set(key, value),
    };
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'backup', corrupted: true, mainProblem: 'read_error' });
    expect(r.state.coins).toBe(666);
  });

  it('读取始终抛错时新开一局并标记损坏，且不 reject', async () => {
    const kv: KV = { get: boom, set: async () => {} };
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'read_error' });
    expect(r.state.coins).toBe(600);
  });

  it('写入抛错时 writeSave reject', async () => {
    const inner = memoryKV();
    const kv: KV = { get: key => inner.get(key), set: boom };
    await expect(writeSave(kv, freshState())).rejects.toThrow('存储不可用');
  });

  it('读当前主存档抛错时跳过备份轮转，仍写入主存档', async () => {
    const inner = memoryKV({ [MAIN_KEY]: JSON.stringify(freshState({ coins: 1 })) });
    const kv: KV = { get: boom, set: (key, value) => inner.set(key, value) };
    await writeSave(kv, freshState({ coins: 777 }));
    expect(JSON.parse(inner.data[MAIN_KEY]!).coins).toBe(777);
    expect(inner.data[BACKUP_KEY]).toBeUndefined();
  });
});

function pet(extra: Partial<PetState> = {}): PetState {
  return {
    seriesId: 'cat-orange',
    name: '橘子',
    affinity: 0,
    giftedLevel: 1,
    outfit: { head: null, neck: null, body: null },
    worn: [],
    adoptedAt: T0,
    ...extra,
  };
}

/** 在一份合法新存档上换掉 pets */
function withPets(pets: SaveState['pets']): SaveState {
  return freshState({ pets });
}

describe('存档第 2 版', () => {
  const empty = () => freshState().pets;

  it('第 1 版迁移补上空的 pets，保留 createdAt 和全部旧字段', () => {
    const current = freshState({ coins: 42, createdAt: T0 - 1000, cards: [card('cat-orange-01')], rewards: { dailySet: ['cat-orange'], fullSet: [] } });
    const { pets: _drop, ...rest } = current;
    const v1 = { ...rest, version: 1 };
    expect(migrate(v1)).toEqual({ ...current, pets: emptyPets(current.daily.date) });
    expect(migrate(v1)!.createdAt).toBe(T0 - 1000);
  });

  it('新存档的 pets 是空的，日期跟 daily 一样', () => {
    const s = freshState();
    expect(s.version).toBe(2);
    expect(s.pets).toEqual({ adopted: [], items: [], snacks: {}, today: { date: s.daily.date, perPet: {} } });
  });

  it('合法的宠物、已买物品、零食和当日次数能通过', () => {
    const ok = withPets({
      ...empty(),
      adopted: [pet({ outfit: { head: 'bow', neck: null, body: null }, worn: ['bow'] }), pet({ seriesId: 'cat-sweets', name: '团子', outfit: { head: 'chef-hat', neck: null, body: null } })],
      items: ['bow', 'yarn'],
      snacks: { fish: 1, can: 999 },
      today: { date: freshState().daily.date, perPet: { 'cat-orange': { pats: 3, snacks: 0, toys: ['yarn'] } } },
    });
    expect(validateSave(ok)).toBe(true);
    expect(validateSave(freshState({ pets: undefined as never }))).toBe(false);
  });

  it('拦住坏宠物：未知 id、重复、名字、亲密度、等级', () => {
    const base = empty();
    expect(validateSave(withPets({ ...base, adopted: [pet({ seriesId: 'cat-nope' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet(), pet()] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '   ' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '一二三四五六七八九' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '橘子 ' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '🐱' })] }))).toBe(true);
    expect(validateSave(withPets({ ...base, adopted: [pet({ affinity: -1 })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ affinity: 1.5 })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ giftedLevel: 0 })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ giftedLevel: 11 })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ giftedLevel: 1.2 })] }))).toBe(false);
    // 等级和亲密度对不上仍然合法
    expect(validateSave(withPets({ ...base, adopted: [pet({ affinity: 0, giftedLevel: 10 })] }))).toBe(true);
  });

  it('拦住坏穿戴：未知衣服、部位不对、没买、别人的专属', () => {
    const base = empty();
    const dress = (outfit: PetState['outfit'], items: string[] = [], seriesId = 'cat-orange') =>
      withPets({ ...base, items, adopted: [pet({ seriesId, outfit })] });
    expect(validateSave(dress({ head: 'nope', neck: null, body: null }))).toBe(false);
    expect(validateSave(dress({ head: null, neck: 'bow', body: null }, ['bow']))).toBe(false);
    expect(validateSave(dress({ head: 'bow', neck: null, body: null }))).toBe(false);
    expect(validateSave(dress({ head: 'bow', neck: null, body: null }, ['bow']))).toBe(true);
    expect(validateSave(dress({ head: 'crown', neck: null, body: null }))).toBe(true);
    expect(validateSave(dress({ head: 'halo', neck: null, body: null }))).toBe(false);
    expect(validateSave(dress({ head: 'chef-hat', neck: null, body: null }, [], 'cat-sweets'))).toBe(true);
    expect(validateSave(withPets({ ...base, adopted: [pet({ worn: ['nope'] })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ worn: ['bow', 'bow'] })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ worn: ['yarn'] })] }))).toBe(false);
  });

  it('拦住坏背包、零食和当日次数', () => {
    const base = empty();
    const one = [pet()];
    expect(validateSave(withPets({ ...base, adopted: one, items: ['nope'] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, items: ['bow', 'bow'] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, items: ['crown'] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, items: ['fish'] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { nope: 1 } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { fish: 0 } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { fish: 1000 } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { fish: 1.5 } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { bow: 1 } }))).toBe(false);
    const today = base.today.date;
    expect(validateSave(withPets({ ...base, adopted: one, today: { date: today, perPet: { 'cat-ragdoll': { pats: 0, snacks: 0, toys: [] } } } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, today: { date: today, perPet: { 'cat-orange': { pats: -1, snacks: 0, toys: [] } } } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, today: { date: 'yesterday', perPet: {} } }))).toBe(false);
  });
});
