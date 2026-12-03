import { getSeries } from '../content';
import { getPet } from '../content/pets';
import { getItem, type Slot } from '../content/shop';
import { editionOf, type BoxTier } from '../content/types';
import { ECONOMY } from '../config/economy';
import { breakdownValue, canBreakDown, grantSetRewards, ownedEditions } from './collection';
import { ALL_BONUS_ID, canCheckin, dailyTasks, nextCheckinIndex, rollDaily } from './daily';
import { rollCard } from './gacha';
import { findPet, grantAffinity, normalizePetName, petDay, petLevel, rollPetDay, type LevelUp } from './pets';
import type { Rng } from './rng';
import { purchase } from './shop';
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
  | 'already_checked_in' | 'unknown_task' | 'task_not_done' | 'already_claimed'
  | 'not_adoptable' | 'already_adopted' | 'bad_name' | 'unknown_pet'
  | 'daily_limit' | 'no_snack' | 'unknown_item' | 'not_owned'
  | 'wrong_slot' | 'item_locked' | 'already_owned' | 'bad_quantity';

export type GameEvent =
  | { type: 'cardObtained'; card: CardInstance; isNew: boolean; pityTriggered: boolean }
  | { type: 'setCompleted'; seriesId: string; kind: 'daily' | 'full'; coins: number }
  | { type: 'coinsGained'; amount: number; source: 'collect' | 'breakdown' | 'checkin' | 'task' }
  | { type: 'ticketGained'; tier: BoxTier; source: 'checkin' }
  | { type: 'petAdopted'; seriesId: string }
  | { type: 'affinityGained'; seriesId: string; amount: number; source: 'pat' | 'snack' | 'toy' | 'first_wear' }
  | { type: 'petLevelUp'; seriesId: string; level: number; coins?: number; ticket?: BoxTier }
  | { type: 'itemBought'; itemId: string; quantity: number; cost: number };

export type ActionResult =
  | { ok: true; state: SaveState; events: GameEvent[] }
  | { ok: false; error: GameError };

const fail = (error: GameError): ActionResult => ({ ok: false, error });
const done = (state: SaveState, events: GameEvent[] = []): ActionResult => ({ ok: true, state, events });

function begin(state: SaveState, now: number): SaveState {
  const s = structuredClone(state);
  rollDaily(s, now);
  rollPetDay(s, now);
  return s;
}

function levelEvent(seriesId: string, up: LevelUp): GameEvent {
  const ev: Extract<GameEvent, { type: 'petLevelUp' }> = { type: 'petLevelUp', seriesId, level: up.level };
  if (up.coins !== undefined) ev.coins = up.coins;
  if (up.ticket !== undefined) ev.ticket = up.ticket;
  return ev;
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
  s.cards = s.cards.filter(c => c.id !== p.cardId);
  s.coins += amount;
  s.daily.brokeDown += 1;
  return done(s, [{ type: 'coinsGained', amount, source: 'breakdown' }]);
}

export function checkin(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (!canCheckin(s, ctx.now)) return fail('already_checked_in');
  const idx = nextCheckinIndex(s);
  const reward = ECONOMY.checkin[idx]!;
  s.checkin.lastDate = localDateKey(ctx.now);
  s.checkin.dayIndex = (idx + 1) % ECONOMY.checkin.length;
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

export function adoptPet(state: SaveState, p: { seriesId: string; name: string }, ctx: Ctx): ActionResult {
  if (!getPet(p.seriesId) || !state.rewards.dailySet.includes(p.seriesId)) return fail('not_adoptable');
  if (findPet(state, p.seriesId)) return fail('already_adopted');
  const name = normalizePetName(p.name);
  if (!name) return fail('bad_name');
  const s = begin(state, ctx.now);
  s.pets.adopted.push({
    seriesId: p.seriesId,
    name,
    affinity: 0,
    giftedLevel: 1,
    outfit: { head: null, neck: null, body: null },
    worn: [],
    adoptedAt: ctx.now,
  });
  return done(s, [{ type: 'petAdopted', seriesId: p.seriesId }]);
}

export function renamePet(state: SaveState, p: { seriesId: string; name: string }, ctx: Ctx): ActionResult {
  if (!findPet(state, p.seriesId)) return fail('unknown_pet');
  const name = normalizePetName(p.name);
  if (!name) return fail('bad_name');
  const s = begin(state, ctx.now);
  findPet(s, p.seriesId)!.name = name;
  return done(s);
}

export function patPet(state: SaveState, p: { seriesId: string }, ctx: Ctx): ActionResult {
  if (!findPet(state, p.seriesId)) return fail('unknown_pet');
  const s = begin(state, ctx.now);
  const day = petDay(s, p.seriesId);
  if (day.pats >= ECONOMY.pets.patsPerDay) return fail('daily_limit');
  day.pats += 1;
  const amount = ECONOMY.pets.patAffinity;
  const ups = grantAffinity(s, findPet(s, p.seriesId)!, amount);
  return done(s, [{ type: 'affinityGained', seriesId: p.seriesId, amount, source: 'pat' }, ...ups.map(up => levelEvent(p.seriesId, up))]);
}

export function feedPet(state: SaveState, p: { seriesId: string; snackId: string }, ctx: Ctx): ActionResult {
  const item = getItem(p.snackId);
  const amount = ECONOMY.shop.snackAffinity[p.snackId];
  if (!item || item.kind !== 'snack' || amount === undefined) return fail('unknown_item');
  if (!findPet(state, p.seriesId)) return fail('unknown_pet');
  const s = begin(state, ctx.now);
  const day = petDay(s, p.seriesId);
  if (day.snacks >= ECONOMY.pets.snacksPerDay) return fail('daily_limit');
  const stock = s.pets.snacks[p.snackId] ?? 0;
  if (stock < 1) return fail('no_snack');
  day.snacks += 1;
  if (stock === 1) delete s.pets.snacks[p.snackId];
  else s.pets.snacks[p.snackId] = stock - 1;
  const ups = grantAffinity(s, findPet(s, p.seriesId)!, amount);
  return done(s, [{ type: 'affinityGained', seriesId: p.seriesId, amount, source: 'snack' }, ...ups.map(up => levelEvent(p.seriesId, up))]);
}

export function playWithPet(state: SaveState, p: { seriesId: string; toyId: string }, ctx: Ctx): ActionResult {
  const item = getItem(p.toyId);
  const amount = ECONOMY.shop.toyAffinity[p.toyId];
  if (!item || item.kind !== 'toy' || amount === undefined) return fail('unknown_item');
  if (!findPet(state, p.seriesId)) return fail('unknown_pet');
  if (!state.pets.items.includes(p.toyId)) return fail('not_owned');
  const s = begin(state, ctx.now);
  const day = petDay(s, p.seriesId);
  if (day.toys.includes(p.toyId)) return fail('daily_limit');
  day.toys.push(p.toyId);
  const ups = grantAffinity(s, findPet(s, p.seriesId)!, amount);
  return done(s, [{ type: 'affinityGained', seriesId: p.seriesId, amount, source: 'toy' }, ...ups.map(up => levelEvent(p.seriesId, up))]);
}

export function setOutfit(state: SaveState, p: { seriesId: string; slot: Slot; itemId: string | null }, ctx: Ctx): ActionResult {
  const current = findPet(state, p.seriesId);
  if (!current) return fail('unknown_pet');
  if (p.slot !== 'head' && p.slot !== 'neck' && p.slot !== 'body') return fail('wrong_slot');
  if (p.itemId !== null) {
    const item = getItem(p.itemId);
    if (!item) return fail('unknown_item');
    if (item.kind !== 'wear' || item.slot !== p.slot) return fail('wrong_slot');
    if (item.exclusiveFor !== undefined) {
      if (item.exclusiveFor !== p.seriesId || petLevel(current.affinity) < ECONOMY.pets.unlockLevel.exclusive) return fail('item_locked');
    } else if (!state.pets.items.includes(p.itemId)) return fail('not_owned');
  }
  const s = begin(state, ctx.now);
  const pet = findPet(s, p.seriesId)!;
  const events: GameEvent[] = [];
  if (p.itemId !== null && !pet.worn.includes(p.itemId)) {
    pet.worn.push(p.itemId);
    const amount = ECONOMY.pets.firstWearAffinity;
    const ups = grantAffinity(s, pet, amount);
    events.push({ type: 'affinityGained', seriesId: p.seriesId, amount, source: 'first_wear' }, ...ups.map(up => levelEvent(p.seriesId, up)));
  }
  pet.outfit[p.slot] = p.itemId;
  return done(s, events);
}

export function buyItem(state: SaveState, p: { itemId: string; quantity: number }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  const bought = purchase(s, p.itemId, p.quantity);
  if (!bought.ok) return fail(bought.error);
  return done(s, [{ type: 'itemBought', itemId: p.itemId, quantity: p.quantity, cost: bought.cost }]);
}

/** 与其他动作一样返回 ActionResult（无事件）；设置不依赖时间，所以不需要 ctx，也不做每日重置 */
export function updateSettings(state: SaveState, patch: Partial<SaveState['settings']>): ActionResult {
  const s = structuredClone(state);
  s.settings = { ...s.settings, ...patch };
  return done(s);
}
