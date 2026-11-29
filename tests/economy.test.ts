import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../src/config/economy';
import { BOX_TIERS, TIER_EDITION, VARIANTS, editionOf } from '../src/content/types';
import { ALL_BONUS_ID } from '../src/engine/daily';

const sum = (odds: readonly (readonly [unknown, number])[]) => odds.reduce((a, [, w]) => a + w, 0);

describe('经济配置不变量', () => {
  it('系列加成按 minCards 从高到低严格排列（wallRates 依赖这个顺序）', () => {
    const mins = ECONOMY.seriesBonus.map(b => b.minCards);
    for (let i = 1; i < mins.length; i++) expect(mins[i]!).toBeLessThan(mins[i - 1]!);
  });

  it('解锁价格数量等于可解锁格数，且逐格递增', () => {
    const { initialSlots, maxSlots, unlockCost } = ECONOMY.wall;
    expect(unlockCost).toHaveLength(maxSlots - initialSlots);
    for (let i = 1; i < unlockCost.length; i++) expect(unlockCost[i]!).toBeGreaterThan(unlockCost[i - 1]!);
  });

  it('稀有度概率和每档盒子的变体概率之和为 1', () => {
    expect(Math.abs(sum(ECONOMY.rarityOdds) - 1)).toBeLessThan(1e-9);
    for (const t of BOX_TIERS) expect(Math.abs(sum(ECONOMY.variantOdds[t]) - 1)).toBeLessThan(1e-9);
  });

  it('每档盒子的变体都属于该档对应的版本', () => {
    for (const t of BOX_TIERS) {
      for (const [v] of ECONOMY.variantOdds[t]) expect(editionOf(v)).toBe(TIER_EDITION[t]);
    }
  });

  it('编号上限的键都是合法变体', () => {
    for (const k of Object.keys(ECONOMY.serialMax)) expect(VARIANTS as readonly string[]).toContain(k);
  });

  it('签到循环至少 1 天', () => {
    expect(ECONOMY.checkin.length).toBeGreaterThanOrEqual(1);
  });

  it('每日任务 id 不重复，且不与额外奖励 id 冲突', () => {
    const ids = ECONOMY.dailyTasks.map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(ALL_BONUS_ID);
  });
});
