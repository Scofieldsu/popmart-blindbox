import { describe, expect, it } from 'vitest';
import {
  breakDown, checkin, claimDailyAllBonus, claimDailyTask, collectWall, openBox, placeOnWall, removeFromWall,
  settleWall, unlockWallSlot, updateSettings, type ActionResult, type Ctx,
} from '../src/engine/actions';
import { mulberry32 } from '../src/engine/rng';
import type { SaveState } from '../src/engine/state';
import { validateSave } from '../src/save/schema';
import { BACKUP_KEY, MAIN_KEY, RECOVERY_KEY, loadSave, memoryKV, writeSave } from '../src/save/storage';
import { T0, days, freshState, hours } from './helpers';

describe('端到端会话', () => {
  it('每个动作产出的状态都通过校验，并能写入后从主存档读回', async () => {
    const rng = mulberry32(2026);
    const kv = memoryKV();
    let s: SaveState = freshState({ coins: 60_000 });
    let steps = 0;

    /** 执行一个动作：必须成功，产出的状态必须通过 validateSave，并照常存档 */
    const run = async (r: ActionResult): Promise<SaveState> => {
      if (!r.ok) throw new Error(`第 ${steps} 步失败：${r.error}`);
      expect(validateSave(r.state), `第 ${steps} 步后的状态应通过校验`).toBe(true);
      s = r.state;
      steps += 1;
      await writeSave(kv, s);
      return s;
    };
    const ctx = (now: number): Ctx => ({ now, rng });

    // 三档盒子都开一批：豪华盒、精品盒带编号
    for (let i = 0; i < 3; i++) await run(openBox(s, { seriesId: 'cat-orange', tier: 'basic', useTicket: true }, ctx(T0)));
    for (let i = 0; i < 30; i++) await run(openBox(s, { seriesId: 'cat-orange', tier: 'premium', useTicket: false }, ctx(T0)));
    for (let i = 0; i < 30; i++) await run(openBox(s, { seriesId: 'cat-ragdoll', tier: 'deluxe', useTicket: false }, ctx(T0)));
    expect(s.cards.some(c => c.serial !== undefined)).toBe(true);

    // 上墙、解锁、收取、换卡
    for (let i = 0; i < 6; i++) await run(placeOnWall(s, { slot: i, cardId: s.cards[i]!.id }, ctx(T0 + hours(1))));
    await run(unlockWallSlot(s, ctx(T0 + hours(1))));
    await run(placeOnWall(s, { slot: 6, cardId: s.cards[6]!.id }, ctx(T0 + hours(1))));
    await run(removeFromWall(s, { slot: 6 }, ctx(T0 + hours(2))));
    await run(collectWall(s, ctx(T0 + hours(5))));

    // 签到、领任务
    await run(checkin(s, ctx(T0 + hours(5))));
    await run(claimDailyTask(s, { taskId: 'open3' }, ctx(T0 + hours(5))));
    await run(claimDailyTask(s, { taskId: 'collect1' }, ctx(T0 + hours(5))));

    // 分解一张重复卡（墙上的和最后一张的会被拒绝，找第一张能分解的）
    const dup = s.cards.find(c => breakDown(s, { cardId: c.id }, ctx(T0 + hours(5))).ok);
    expect(dup).toBeDefined();
    await run(breakDown(s, { cardId: dup!.id }, ctx(T0 + hours(5))));
    await run(claimDailyTask(s, { taskId: 'breakdown1' }, ctx(T0 + hours(5))));
    await run(claimDailyAllBonus(s, ctx(T0 + hours(5))));

    // 设置、进后台结算、跨日后继续玩
    await run(updateSettings(s, { haptics: false }));
    await run(settleWall(s, ctx(T0 + hours(6))));
    await run(settleWall(s, ctx(T0 + days(1))));
    expect(s.daily.date).toBe('2026-12-01');
    await run(checkin(s, ctx(T0 + days(1))));
    await run(openBox(s, { seriesId: 'cat-siamese', tier: 'basic', useTicket: false }, ctx(T0 + days(1))));
    await run(collectWall(s, ctx(T0 + days(1) + hours(3))));

    // 同一局的连续写入只轮转备份，不会动恢复位
    expect(kv.data[RECOVERY_KEY]).toBeUndefined();
    expect(kv.data[BACKUP_KEY]).toBeDefined();
    const r = await loadSave(kv, T0 + days(2));
    expect(r).toMatchObject({ source: 'main', corrupted: false, mainProblem: null });
    expect(r.state).toEqual(s);
    expect(JSON.parse(kv.data[MAIN_KEY]!)).toEqual(s);
  });
});
