import { getSeries } from '../content';
import { editionOf, type BoxTier } from '../content/types';
import { ECONOMY } from '../config/economy';
import { breakdownValue, canBreakDown, grantSetRewards, ownedEditions } from './collection';
import { ALL_BONUS_ID, canCheckin, dailyTasks, rollDaily } from './daily';
import { rollCard } from './gacha';
import type { Rng } from './rng';
import type { CardInstance, SaveState } from './state';
import { localDateKey } from './time';
import { tickWall } from './wall';

export interface Ctx {
  now: number;
  rng: Rng;
}

export type GameError =
  | 'unknown_series' | 'insufficient_coins' | 'no_ticket'
  | 'card_not_found' | 'card_on_wall' | 'last_copy'
  | 'slot_locked' | 'max_slots'
  | 'already_checked_in' | 'unknown_task' | 'task_not_done' | 'already_claimed';

export type GameEvent =
  | { type: 'cardObtained'; card: CardInstance; isNew: boolean; pityTriggered: boolean }
  | { type: 'setCompleted'; seriesId: string; kind: 'daily' | 'full'; coins: number }
  | { type: 'coinsGained'; amount: number; source: 'collect' | 'breakdown' | 'checkin' | 'task' }
  | { type: 'ticketGained'; tier: BoxTier; source: 'checkin' };

export type ActionResult =
  | { ok: true; state: SaveState; events: GameEvent[] }
  | { ok: false; error: GameError };

const fail = (error: GameError): ActionResult => ({ ok: false, error });
const done = (state: SaveState, events: GameEvent[] = []): ActionResult => ({ ok: true, state, events });

function begin(state: SaveState, now: number): SaveState {
  const s = structuredClone(state);
  rollDaily(s, now);
  return s;
}

export function openBox(state: SaveState, p: { seriesId: string; tier: BoxTier; useTicket: boolean }, ctx: Ctx): ActionResult {
  if (!getSeries(p.seriesId)) return fail('unknown_series');
  const s = begin(state, ctx.now);
  if (p.useTicket) {
    if (s.tickets[p.tier] < 1) return fail('no_ticket');
    s.tickets[p.tier] -= 1;
  } else {
    const price = ECONOMY.boxPrice[p.tier];
    if (s.coins < price) return fail('insufficient_coins');
    s.coins -= price;
  }
  const roll = rollCard(s, p.seriesId, p.tier, ctx.rng);
  const isNew = !ownedEditions(s, roll.styleId).has(editionOf(roll.variant));
  const card: CardInstance = { id: `c${s.nextCardId}`, styleId: roll.styleId, variant: roll.variant, obtainedAt: ctx.now };
  if (roll.serial !== undefined) card.serial = roll.serial;
  s.nextCardId += 1;
  s.cards.push(card);
  s.pity[p.seriesId] = roll.rarity === 'sp' ? 0 : (s.pity[p.seriesId] ?? 0) + 1;
  s.daily.opened += 1;
  const events: GameEvent[] = [{ type: 'cardObtained', card, isNew, pityTriggered: roll.pityTriggered }];
  for (const c of grantSetRewards(s, p.seriesId)) events.push({ type: 'setCompleted', ...c });
  return done(s, events);
}

export function placeOnWall(state: SaveState, p: { slot: number; cardId: string }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (p.slot < 0 || p.slot >= s.wall.unlocked) return fail('slot_locked');
  if (!s.cards.some(c => c.id === p.cardId)) return fail('card_not_found');
  if (s.wall.slots.includes(p.cardId)) return fail('card_on_wall');
  tickWall(s, ctx.now);
  s.wall.slots[p.slot] = p.cardId;
  return done(s);
}

export function removeFromWall(state: SaveState, p: { slot: number }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (p.slot < 0 || p.slot >= s.wall.unlocked) return fail('slot_locked');
  tickWall(s, ctx.now);
  s.wall.slots[p.slot] = null;
  return done(s);
}

export function unlockWallSlot(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  const { initialSlots, maxSlots, unlockCost } = ECONOMY.wall;
  if (s.wall.unlocked >= maxSlots) return fail('max_slots');
  const cost = unlockCost[s.wall.unlocked - initialSlots]!;
  if (s.coins < cost) return fail('insufficient_coins');
  tickWall(s, ctx.now);
  s.coins -= cost;
  s.wall.unlocked += 1;
  return done(s);
}

export function collectWall(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  tickWall(s, ctx.now);
  const amount = Math.floor(s.wall.bank);
  if (amount < 1) return done(s);
  s.wall.bank -= amount;
  s.coins += amount;
  s.daily.collected += 1;
  return done(s, [{ type: 'coinsGained', amount, source: 'collect' }]);
}

/**
 * 把展示墙结算到 now，无事件。App 进入后台时调用，然后存档。
 * 界面平时用 wallView(state, now) 每秒渲染，不要每秒派发动作（每个动作后都会存档）。
 */
export function settleWall(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  tickWall(s, ctx.now);
  return done(s);
}

export function breakDown(state: SaveState, p: { cardId: string }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  const card = s.cards.find(c => c.id === p.cardId);
  if (!card) return fail('card_not_found');
  if (s.wall.slots.includes(card.id)) return fail('card_on_wall');
  if (!canBreakDown(s, card)) return fail('last_copy');
  const amount = breakdownValue(card);
  s.cards = s.cards.filter(c => c.id !== card.id);
  s.coins += amount;
  s.daily.brokeDown += 1;
  return done(s, [{ type: 'coinsGained', amount, source: 'breakdown' }]);
}

export function checkin(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (!canCheckin(s, ctx.now)) return fail('already_checked_in');
  // 下标先对循环长度取模：以后改循环天数时，旧存档里超出范围的下标不会让存档失效或崩溃
  const len = ECONOMY.checkin.length;
  const idx = s.checkin.dayIndex % len;
  const reward = ECONOMY.checkin[idx]!;
  s.checkin.lastDate = localDateKey(ctx.now);
  s.checkin.dayIndex = (idx + 1) % len;
  if ('coins' in reward) {
    s.coins += reward.coins;
    return done(s, [{ type: 'coinsGained', amount: reward.coins, source: 'checkin' }]);
  }
  s.tickets[reward.ticket] += 1;
  return done(s, [{ type: 'ticketGained', tier: reward.ticket, source: 'checkin' }]);
}

export function claimDailyTask(state: SaveState, p: { taskId: string }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  const task = dailyTasks(s, ctx.now).find(t => t.id === p.taskId);
  if (!task) return fail('unknown_task');
  if (task.claimed) return fail('already_claimed');
  if (!task.done) return fail('task_not_done');
  s.daily.claimed.push(task.id);
  s.coins += task.reward;
  return done(s, [{ type: 'coinsGained', amount: task.reward, source: 'task' }]);
}

export function claimDailyAllBonus(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (s.daily.claimed.includes(ALL_BONUS_ID)) return fail('already_claimed');
  if (!dailyTasks(s, ctx.now).every(t => t.done)) return fail('task_not_done');
  s.daily.claimed.push(ALL_BONUS_ID);
  s.coins += ECONOMY.dailyAllBonus;
  return done(s, [{ type: 'coinsGained', amount: ECONOMY.dailyAllBonus, source: 'task' }]);
}

/** 与其他动作一样返回 ActionResult（无事件）；设置不依赖时间，所以不需要 ctx，也不做每日重置 */
export function updateSettings(state: SaveState, patch: Partial<SaveState['settings']>): ActionResult {
  const s = structuredClone(state);
  s.settings = { ...s.settings, ...patch };
  return done(s);
}
