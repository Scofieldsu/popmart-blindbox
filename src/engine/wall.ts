import { getStyle } from '../content';
import type { Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import type { CardInstance, SaveState } from './state';
import { HOUR_MS } from './time';

/** 单卡每小时基础产量（不含系列和集满加成） */
export function cardBaseRate(styleId: string, variant: Variant): number {
  const found = getStyle(styleId);
  if (!found) throw new Error(`unknown style ${styleId}`);
  return ECONOMY.baseRate[found.style.rarity] * ECONOMY.variantMultiplier[variant];
}

export interface WallRates {
  perCard: Record<string, number>;
  total: number;
  seriesBonus: Record<string, number>;
  fullBonus: number;
}

function placedCards(state: SaveState): CardInstance[] {
  const out: CardInstance[] = [];
  for (const id of state.wall.slots.slice(0, state.wall.unlocked)) {
    if (id === null) continue;
    const c = state.cards.find(x => x.id === id);
    if (c) out.push(c);
  }
  return out;
}

const seriesIdOf = (c: CardInstance) => getStyle(c.styleId)!.series.id;

export function wallRates(state: SaveState): WallRates {
  const placed = placedCards(state);
  const count: Record<string, number> = {};
  for (const c of placed) count[seriesIdOf(c)] = (count[seriesIdOf(c)] ?? 0) + 1;
  const seriesBonus: Record<string, number> = {};
  for (const [sid, n] of Object.entries(count)) seriesBonus[sid] = ECONOMY.seriesBonus.find(b => n >= b.minCards)?.bonus ?? 0;
  const fullBonus = placed.length === state.wall.unlocked ? ECONOMY.fullWallBonus : 0;
  const perCard: Record<string, number> = {};
  let total = 0;
  for (const c of placed) {
    const rate = cardBaseRate(c.styleId, c.variant) * (1 + seriesBonus[seriesIdOf(c)]!) * (1 + fullBonus);
    perCard[c.id] = rate;
    total += rate;
  }
  return { perCard, total, seriesBonus, fullBonus };
}

/** 结算到 now 后的 bank（规则见设计文档 7.3），不修改 state；total 是当前每小时总产量 */
function settledBank(state: SaveState, total: number, now: number): number {
  const w = state.wall;
  const dt = Math.min(Math.max(0, now - w.lastTick), ECONOMY.offlineCapHours * HOUR_MS);
  const cap = total * ECONOMY.offlineCapHours;
  return Math.max(w.bank, Math.min(w.bank + total * (dt / HOUR_MS), cap));
}

/** 按当前产量结算到 now。直接修改传入的 state，调用方应传入克隆 */
export function tickWall(state: SaveState, now: number): void {
  state.wall.bank = settledBank(state, wallRates(state).total, now);
  state.wall.lastTick = now;
}

/** 把 bank 按单卡产量占比分配到每张卡头顶，取整，为 0 的不显示 */
function splitBank(perCard: Record<string, number>, total: number, bank: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (total <= 0 || bank < 1) return out;
  for (const [id, rate] of Object.entries(perCard)) {
    const amount = Math.floor((bank * rate) / total);
    if (amount > 0) out[id] = amount;
  }
  return out;
}

/** 每张墙上卡头顶显示的金额：按存档里已结算的 bank 分配 */
export function bubbleAmounts(state: SaveState): Record<string, number> {
  const { perCard, total } = wallRates(state);
  return splitBank(perCard, total, state.wall.bank);
}

export interface WallView {
  rates: WallRates;
  /** 结算到 now 后的 bank */
  bank: number;
  /** 收取按钮金额 = Math.floor(bank) */
  collectable: number;
  /** 每张墙上卡头顶的金额，按结算到 now 的 bank 分配 */
  bubbles: Record<string, number>;
  /** 已累计时长（小时）= min(bank / rates.total, offlineCapHours)；total 为 0 时为 0 */
  accruedHours: number;
  capHours: number;
}

/**
 * 展示墙的只读投影，供界面每秒渲染用：不修改 state，也不是动作，不触发存档。
 * 界面用法：每秒用 wallView(state, now) 渲染；App 进入后台时才派发 settleWall 并存档。
 */
export function wallView(state: SaveState, now: number): WallView {
  const rates = wallRates(state);
  const bank = settledBank(state, rates.total, now);
  const accruedHours = rates.total > 0 ? Math.min(bank / rates.total, ECONOMY.offlineCapHours) : 0;
  return {
    rates,
    bank,
    collectable: Math.floor(bank),
    bubbles: splitBank(rates.perCard, rates.total, bank),
    accruedHours,
    capHours: ECONOMY.offlineCapHours,
  };
}