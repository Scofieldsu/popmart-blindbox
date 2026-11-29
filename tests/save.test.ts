import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../src/config/economy';
import type { SaveState } from '../src/engine/state';
import { migrate } from '../src/save/migrate';
import { validateSave } from '../src/save/schema';
import { BACKUP_KEY, MAIN_KEY, loadSave, memoryKV, writeSave, type KV } from '../src/save/storage';
import { T0, card, freshState } from './helpers';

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

describe('版本迁移', () => {
  it('当前版本直接通过', () => {
    expect(migrate(freshState())).toEqual(freshState());
  });

  it('更高版本、缺版本号、非对象返回 null', () => {
    expect(migrate({ ...freshState(), version: 2 })).toBeNull();
    const { version: _v, ...noVersion } = freshState();
    expect(migrate(noVersion)).toBeNull();
    expect(migrate('save')).toBeNull();
  });

  it('按迁移表逐级升级', () => {
    const { settings: _s, ...v0 } = { ...freshState(), version: 0 };
    const migrations = { 0: (old: Record<string, unknown>) => ({ ...old, version: 1, settings: { haptics: true, skipAnimation: false } }) };
    expect(migrate(v0, migrations)).toEqual(freshState());
    expect(migrate(v0, {})).toBeNull();
  });
});

describe('存档读写', () => {
  it('没有存档时新开一局', async () => {
    const r = await loadSave(memoryKV(), T0);
    expect(r).toMatchObject({ source: 'new', corrupted: false });
    expect(r.state.coins).toBe(600);
    expect(r.state.tickets.basic).toBe(3);
  });

  it('写入后读回主存档；第二次写入把上一份转为备份', async () => {
    const kv = memoryKV();
    const a = freshState({ coins: 111 }), b = freshState({ coins: 222 });
    await writeSave(kv, a);
    await writeSave(kv, b);
    expect(JSON.parse(kv.data[BACKUP_KEY]!).coins).toBe(111);
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'main', corrupted: false });
    expect(r.state.coins).toBe(222);
  });

  it('主存档损坏时读备份', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify(freshState({ coins: 333 })) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'backup', corrupted: true });
    expect(r.state.coins).toBe(333);
  });

  it('主存档和备份都坏时新开一局并标记损坏', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify({ version: 1 }) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true });
  });

  it('主存档损坏时写入不覆盖好的备份', async () => {
    const good = JSON.stringify(freshState({ coins: 444 }));
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: good });
    await writeSave(kv, freshState({ coins: 555 }));
    expect(kv.data[BACKUP_KEY]).toBe(good);
    expect(JSON.parse(kv.data[MAIN_KEY]!).coins).toBe(555);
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
    expect(r).toMatchObject({ source: 'backup', corrupted: true });
    expect(r.state.coins).toBe(666);
  });

  it('读取始终抛错时新开一局并标记损坏，且不 reject', async () => {
    const kv: KV = { get: boom, set: async () => {} };
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true });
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
