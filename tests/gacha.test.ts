import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import type { Variant } from '../src/content/types';
import { boxesUntilPity, rollCard, variantOddsFor } from '../src/engine/gacha';
import { mulberry32 } from '../src/engine/rng';
import { createNewSave } from '../src/engine/state';
import { T0, card, constRng, freshState } from './helpers';

const N = 100_000;
const TOL = 0.005;

function freq<T extends string>(values: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const v of values) out[v] = (out[v] ?? 0) + 1 / values.length;
  return out;
}

describe('抽卡概率', () => {
  it('保底剩余盒数：新存档 40，计数 39 时剩 1', () => {
    expect(boxesUntilPity(createNewSave(T0), 'cat-orange')).toBe(40);
    expect(boxesUntilPity(freshState({ pity: { 'cat-orange': 39 } }), 'cat-orange')).toBe(1);
  });

  it('保底剩余盒数最小为 1（计数超过阈值时不为 0 或负数）', () => {
    expect(boxesUntilPity(freshState({ pity: { 'cat-orange': 40 } }), 'cat-orange')).toBe(1);
    expect(boxesUntilPity(freshState({ pity: { 'cat-orange': 99 } }), 'cat-orange')).toBe(1);
  });

  it('款式稀有度 80 / 17 / 3，普通盒全是日常版', () => {
    const s = freshState(), rng = mulberry32(1);
    const rolls = Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'basic', rng));
    const f = freq(rolls.map(r => r.rarity));
    expect(Math.abs(f.n! - 0.8)).toBeLessThan(TOL);
    expect(Math.abs(f.r! - 0.17)).toBeLessThan(TOL);
    expect(Math.abs(f.sp! - 0.03)).toBeLessThan(TOL);
    expect(rolls.every(r => r.variant === 'daily' && r.serial === undefined)).toBe(true);
    expect(rolls.every(r => !r.pityTriggered)).toBe(true);
  });

  it('同稀有度内各款等概率', () => {
    const s = freshState(), rng = mulberry32(2);
    const f = freq(Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'basic', rng).styleId));
    const series = getSeries('cat-orange')!;
    for (const style of series.styles.filter(x => x.rarity === 'n')) expect(Math.abs(f[style.id]! - 0.16)).toBeLessThan(TOL);
    for (const style of series.styles.filter(x => x.rarity === 'r')) expect(Math.abs(f[style.id]! - 0.17 / 3)).toBeLessThan(TOL);
  });

  it('精品盒：银 90% / 金 10%，金色编号 1–50', () => {
    const s = freshState(), rng = mulberry32(3);
    const rolls = Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'premium', rng));
    const f = freq(rolls.map(r => r.variant));
    expect(Math.abs(f.shine_silver! - 0.9)).toBeLessThan(TOL);
    expect(Math.abs(f.shine_gold! - 0.1)).toBeLessThan(TOL);
    const golds = rolls.filter(r => r.variant === 'shine_gold');
    expect(golds.every(r => r.serial! >= 1 && r.serial! <= 50)).toBe(true);
    expect(new Set(golds.map(r => r.serial)).size).toBe(50);
    expect(rolls.filter(r => r.variant === 'shine_silver').every(r => r.serial === undefined)).toBe(true);
  });

  it('豪华盒：烫金 75 / 毛毛 12 / 签名 12 / 1/1 1', () => {
    const s = freshState(), rng = mulberry32(4);
    const rolls = Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'deluxe', rng));
    const f = freq(rolls.map(r => r.variant));
    expect(Math.abs(f.tr_base! - 0.75)).toBeLessThan(TOL);
    expect(Math.abs(f.tr_fur! - 0.12)).toBeLessThan(TOL);
    expect(Math.abs(f.tr_auto! - 0.12)).toBeLessThan(TOL);
    expect(Math.abs(f.tr_one! - 0.01)).toBeLessThan(TOL);
    for (const r of rolls) {
      if (r.variant === 'tr_fur' || r.variant === 'tr_auto') expect(r.serial! >= 1 && r.serial! <= 25).toBe(true);
      if (r.variant === 'tr_one') expect(r.serial).toBe(1);
      if (r.variant === 'tr_base') expect(r.serial).toBeUndefined();
    }
  });

  it('已拥有 1/1 的款不再出 1/1，概率平分给毛毛卡和签名卡', () => {
    const owned = getSeries('cat-orange')!.styles.map(x => card(x.id, 'tr_one', { serial: 1 }));
    const s = freshState({ cards: owned }), rng = mulberry32(5);
    const f = freq(Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'deluxe', rng).variant));
    expect(f.tr_one).toBeUndefined();
    expect(Math.abs(f.tr_fur! - 0.125)).toBeLessThan(TOL);
    expect(Math.abs(f.tr_auto! - 0.125)).toBeLessThan(TOL);
    const odds = variantOddsFor(s, 'cat-orange-01', 'deluxe');
    expect(odds.map(([v]) => v)).toEqual<Variant[]>(['tr_base', 'tr_fur', 'tr_auto']);
    expect(variantOddsFor(freshState(), 'cat-orange-01', 'deluxe')).toHaveLength(4);
  });

  it('保底：计数到 39 时下一盒必出隐藏款', () => {
    const s = freshState({ pity: { 'cat-orange': 39 } });
    const r = rollCard(s, 'cat-orange', 'basic', constRng(0));
    expect(r.rarity).toBe('sp');
    expect(r.styleId).toBe('cat-orange-sp');
    expect(r.pityTriggered).toBe(true);
    const normal = rollCard(freshState({ pity: { 'cat-orange': 38 } }), 'cat-orange', 'basic', constRng(0));
    expect(normal.rarity).toBe('n');
    expect(normal.pityTriggered).toBe(false);
  });

  it('保底计数按系列独立', () => {
    const s = freshState({ pity: { 'cat-ragdoll': 39 } });
    expect(rollCard(s, 'cat-orange', 'basic', constRng(0)).rarity).toBe('n');
    expect(rollCard(s, 'cat-ragdoll', 'basic', constRng(0)).rarity).toBe('sp');
  });

  it('未知系列抛错', () => {
    expect(() => rollCard(freshState(), 'cat-nope', 'basic', constRng(0))).toThrow('unknown series');
  });
});
