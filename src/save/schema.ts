import { ECONOMY } from '../config/economy';
import { getStyle } from '../content';
import { BOX_TIERS, VARIANTS } from '../content/types';
import { SAVE_VERSION, type SaveState } from '../engine/state';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isStr = (x: unknown): x is string => typeof x === 'string';
const isBool = (x: unknown): x is boolean => typeof x === 'boolean';
const isStrArr = (x: unknown): boolean => Array.isArray(x) && x.every(isStr);

function isCard(c: unknown): boolean {
  return isObj(c) && isStr(c.id) && isStr(c.styleId) && getStyle(c.styleId) !== undefined && (VARIANTS as readonly unknown[]).includes(c.variant)
    && isNum(c.obtainedAt) && (c.serial === undefined || isNum(c.serial));
}

export function validateSave(x: unknown): x is SaveState {
  if (!isObj(x) || x.version !== SAVE_VERSION) return false;
  const { tickets, pity, wall, checkin, daily, rewards, cosmetics, settings } = x;
  return isNum(x.createdAt) && isNum(x.coins) && isNum(x.nextCardId)
    && isObj(tickets) && BOX_TIERS.every(t => isNum(tickets[t]))
    && Array.isArray(x.cards) && x.cards.every(isCard)
    && isObj(pity) && Object.values(pity).every(isNum)
    && isObj(wall) && isNum(wall.unlocked) && isNum(wall.bank) && isNum(wall.lastTick)
    && Number.isInteger(wall.unlocked)
    && wall.unlocked >= ECONOMY.wall.initialSlots && wall.unlocked <= ECONOMY.wall.maxSlots
    && Array.isArray(wall.slots) && wall.slots.length === ECONOMY.wall.maxSlots && wall.slots.every(v => v === null || isStr(v))
    && isObj(checkin) && (checkin.lastDate === null || isStr(checkin.lastDate)) && isNum(checkin.dayIndex)
    && isObj(daily) && isStr(daily.date) && isNum(daily.opened) && isNum(daily.collected) && isNum(daily.brokeDown)
    && isStrArr(daily.claimed)
    && isObj(rewards) && isStrArr(rewards.dailySet) && isStrArr(rewards.fullSet)
    && isObj(cosmetics) && isStrArr(cosmetics.cardBacks)
    && isObj(settings) && isBool(settings.haptics) && isBool(settings.skipAnimation);
}
