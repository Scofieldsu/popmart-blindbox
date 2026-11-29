import type { Variant } from '../src/content/types';
import type { Rng } from '../src/engine/rng';
import { createNewSave, type CardInstance, type SaveState } from '../src/engine/state';
import { HOUR_MS } from '../src/engine/time';

/** 2026-11-30 09:00 本地时间 */
export const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
export const hours = (h: number) => h * HOUR_MS;
export const days = (d: number) => d * 24 * HOUR_MS;

/** 按顺序返回给定的值，用完再取会抛错 */
export function seq(...values: number[]): Rng {
  let i = 0;
  return () => {
    if (i >= values.length) throw new Error('rng 序列已用完');
    return values[i++]!;
  };
}

export const constRng = (v: number): Rng => () => v;

let autoId = 1000;
export function card(styleId: string, variant: Variant = 'daily', extra: Partial<CardInstance> = {}): CardInstance {
  return { id: `t${autoId++}`, styleId, variant, obtainedAt: T0, ...extra };
}

export function freshState(patch: Partial<SaveState> = {}): SaveState {
  return { ...createNewSave(T0), ...patch };
}

/** 把卡放进库存并依次放上展示墙前几格 */
export function withWall(state: SaveState, cards: CardInstance[]): SaveState {
  const s = structuredClone(state);
  s.cards.push(...cards);
  cards.forEach((c, i) => { s.wall.slots[i] = c.id; });
  return s;
}
