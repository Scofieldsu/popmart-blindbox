import { ECONOMY } from '../config/economy';
import { getPet } from '../content/pets';
import type { BoxTier } from '../content/types';
import type { PetDayCount, PetState, SaveState } from './state';
import { localDateKey } from './time';

/** 按字素计数。一个 emoji 算一个字（宠物设计文档 §4.2） */
export function graphemeLength(text: string): number {
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
}

/**
 * 去掉首尾空白后 1–8 个字素才合法，返回去掉空白的名字。
 * 不合法（空、太长、不是字符串）返回 null。
 */
export function normalizePetName(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  const n = graphemeLength(name);
  if (n < 1 || n > ECONOMY.pets.nameMaxLength) return null;
  return name;
}

/** 累计亲密度对应的等级（1–10）。门槛只在这里读，存档不存等级 */
export function petLevel(affinity: number): number {
  let level = 1;
  for (const threshold of ECONOMY.pets.levelThresholds) {
    if (affinity >= threshold) level += 1;
    else break;
  }
  return level;
}

export interface LevelUp {
  level: number;
  coins?: number;
  ticket?: BoxTier;
}

/**
 * 给这只宠物加亲密度，并补发跨过的每一级礼物。直接改传入的 state（调用方已克隆）。
 * 一次跨多级时每级都发；已经发过的等级（giftedLevel）不重发。
 */
export function grantAffinity(state: SaveState, pet: PetState, amount: number): LevelUp[] {
  pet.affinity += amount;
  const ups: LevelUp[] = [];
  const reached = petLevel(pet.affinity);
  while (pet.giftedLevel < reached) {
    pet.giftedLevel += 1;
    const gift = ECONOMY.pets.levelGifts[pet.giftedLevel];
    const up: LevelUp = { level: pet.giftedLevel };
    if (gift && 'coins' in gift) {
      state.coins += gift.coins;
      up.coins = gift.coins;
    } else if (gift && 'ticket' in gift) {
      state.tickets[gift.ticket] += 1;
      up.ticket = gift.ticket;
    }
    ups.push(up);
  }
  return ups;
}

/** 本地日期前进时清掉当日次数。往回调不重置，往后跳很多天也只重置一次 */
export function rollPetDay(state: SaveState, now: number): void {
  const today = localDateKey(now);
  if (today > state.pets.today.date) state.pets.today = { date: today, perPet: {} };
}

export function findPet(state: SaveState, seriesId: string): PetState | undefined {
  return state.pets.adopted.find(p => p.seriesId === seriesId);
}

/** 当日计数。没有就补一条 0（调用方已克隆） */
export function petDay(state: SaveState, seriesId: string): PetDayCount {
  const cur = state.pets.today.perPet[seriesId];
  if (cur) return cur;
  const fresh: PetDayCount = { pats: 0, snacks: 0, toys: [] };
  state.pets.today.perPet[seriesId] = fresh;
  return fresh;
}

/** 日常版已集齐、有宠物定义、还没领养过 */
export function canAdopt(state: SaveState, seriesId: string): boolean {
  return getPet(seriesId) !== undefined && state.rewards.dailySet.includes(seriesId) && findPet(state, seriesId) === undefined;
}
