import type { Variant } from '../src/content/types';
import { createNewSave, type CardInstance, type SaveState } from '../src/engine/state';
import { HOUR_MS, localDateKey } from '../src/engine/time';
import { BACKUP_KEY, MAIN_KEY, memoryKV, type KV } from '../src/save/storage';

/** 开发页 ?save= 的几种存档 */
export const FIXTURE_SAVES = ['new', 'mid', 'corrupt', 'backup', 'future', 'pets', 'adopt'] as const;
export type FixtureSave = (typeof FIXTURE_SAVES)[number];

/** 截图用的固定时间：2026-12-01 10:00（本机时区） */
export function fixtureNow(): number {
  return new Date(2026, 11, 1, 10, 0, 0).getTime();
}

const DAY_MS = 24 * HOUR_MS;

/** [styleId, variant, serial?]；顺序就是卡片 id 的顺序（c1、c2…） */
const MID_CARDS: readonly [string, Variant, number?][] = [
  ['cat-orange-01', 'daily'],
  ['cat-orange-02', 'daily'],
  ['cat-orange-02', 'daily'],
  ['cat-orange-02', 'daily'],
  ['cat-orange-03', 'daily'],
  ['cat-orange-04', 'daily'],
  ['cat-orange-04', 'daily'],
  ['cat-orange-05', 'daily'],
  ['cat-orange-06', 'daily'],
  ['cat-orange-07', 'daily'],
  ['cat-orange-01', 'tr_base'],
  ['cat-orange-01', 'shine_silver'],
  ['cat-orange-02', 'shine_gold', 23],
  ['cat-orange-03', 'tr_auto', 8],
  ['cat-ragdoll-01', 'daily'],
  ['cat-british-01', 'shine_silver'],
];

/**
 * 玩了几天的存档：橘猫日常版 7/9（歪头杀 3 张、伸懒腰 2 张可分解），几张闪耀版和珍藏版；
 * 展示墙解锁 7 格放了 6 张（照 screens-v1.html），2.5 小时前收取过；昨天签到到第 3 天；今天开了 2 盒、收取过 1 次
 */
export function midGame(now: number): SaveState {
  const s = createNewSave(now - 6 * DAY_MS);
  s.coins = 12860;
  s.tickets = { basic: 0, premium: 1, deluxe: 0 };
  s.cards = MID_CARDS.map(([styleId, variant, serial], i): CardInstance => ({
    id: `c${i + 1}`,
    styleId,
    variant,
    ...(serial === undefined ? {} : { serial }),
    obtainedAt: now - (MID_CARDS.length - i) * HOUR_MS,
  }));
  s.nextCardId = MID_CARDS.length + 1;
  s.pity = { 'cat-orange': 37, 'cat-ragdoll': 1, 'cat-british': 1 };
  s.wall.unlocked = 7;
  s.wall.slots = ['c11', 'c13', 'c14', 'c6', 'c15', 'c16', null, null, null, null, null, null];
  s.wall.bank = 0;
  s.wall.lastTick = now - 2.5 * HOUR_MS;
  s.checkin = { lastDate: localDateKey(now - DAY_MS), dayIndex: 3 };
  s.daily = { date: localDateKey(now), opened: 2, collected: 1, brokeDown: 0, claimed: ['collect1'] };
  return s;
}

/** 三只宠物、几件衣服和地板上的玩具。喵喵甜品屋已集齐但还没领养 */
export function petsGame(now: number): SaveState {
  const s = createNewSave(now - 6 * DAY_MS);
  s.coins = 8600;
  s.rewards.dailySet = ['cat-orange', 'cat-ragdoll', 'cat-office'];
  s.pets = {
    adopted: [
      { seriesId: 'cat-orange', name: '橘子', affinity: 160, giftedLevel: 3, outfit: { head: null, neck: 'scarf', body: null }, worn: ['scarf'], adoptedAt: now - 5 * DAY_MS },
      { seriesId: 'cat-ragdoll', name: '雪球', affinity: 80, giftedLevel: 2, outfit: { head: 'beret', neck: null, body: null }, worn: ['beret'], adoptedAt: now - 3 * DAY_MS },
      { seriesId: 'cat-office', name: '奥利奥', affinity: 20, giftedLevel: 1, outfit: { head: null, neck: 'bowtie', body: null }, worn: ['bowtie'], adoptedAt: now - DAY_MS },
    ],
    items: ['scarf', 'beret', 'bowtie', 'yarn', 'wand', 'box', 'tower'],
    snacks: { fish: 4, stick: 2 },
    today: { date: localDateKey(now), perPet: { 'cat-orange': { pats: 2, snacks: 1, toys: ['yarn'] } } },
  };
  return s;
}

/** 甜品屋日常版已集齐，还没领养 */
export function adoptGame(now: number): SaveState {
  const s = createNewSave(now);
  s.rewards.dailySet = ['cat-sweets'];
  return s;
}

/** 开发页的存档内容：新玩家没有存档；corrupt 两份都坏；backup 主存档坏、备份是 midGame；future 是更新版本的存档 */
export function fixtureKV(save: FixtureSave, now: number): KV & { data: Record<string, string> } {
  switch (save) {
    case 'new':
      return memoryKV();
    case 'mid':
      return memoryKV({ [MAIN_KEY]: JSON.stringify(midGame(now)) });
    case 'corrupt':
      return memoryKV({ [MAIN_KEY]: '{"version":1,"coins":', [BACKUP_KEY]: 'not json' });
    case 'backup':
      return memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify(midGame(now)) });
    case 'future':
      return memoryKV({ [MAIN_KEY]: JSON.stringify({ ...midGame(now), version: 99 }) });
    case 'pets':
      return memoryKV({ [MAIN_KEY]: JSON.stringify(petsGame(now)) });
    case 'adopt':
      return memoryKV({ [MAIN_KEY]: JSON.stringify(adoptGame(now)) });
  }
}

/** 写入总是失败的存储（开发页 ?kv=failing），读照常 */
export function failingKV(inner: KV): KV {
  return {
    get: key => inner.get(key),
    set: async () => {
      throw new Error('写入失败（开发页 ?kv=failing）');
    },
  };
}
