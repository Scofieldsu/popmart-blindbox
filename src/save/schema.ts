import { ECONOMY } from '../config/economy';
import { getStyle } from '../content';
import { getPet } from '../content/pets';
import { getItem, type Slot } from '../content/shop';
import { BOX_TIERS, VARIANTS } from '../content/types';
import { normalizePetName } from '../engine/pets';
import { SAVE_VERSION, type SaveState } from '../engine/state';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
/** 非负有限数 */
const isNonNeg = (x: unknown): x is number => isNum(x) && x >= 0;
const isStr = (x: unknown): x is string => typeof x === 'string';
const isBool = (x: unknown): x is boolean => typeof x === 'boolean';
const isStrArr = (x: unknown): boolean => Array.isArray(x) && x.every(isStr);
/** 本地日期键 YYYY-MM-DD；格式不对会让每日重置和签到的字符串比较永远失效 */
const isDateKey = (x: unknown): x is string => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isInt = (x: unknown): x is number => isNum(x) && Number.isInteger(x);
const isNonNegInt = (x: unknown): x is number => isInt(x) && x >= 0;
const SLOTS: readonly Slot[] = ['head', 'neck', 'body'];

/**
 * 宠物存档。不检查等级门槛（giftedLevel 和亲密度是否匹配、专属装扮是否满 10 级），
 * 那些只在动作里查，改门槛不会让旧存档失效。
 */
function petsOk(pets: unknown): boolean {
  if (!isObj(pets) || !Array.isArray(pets.adopted) || !isStrArr(pets.items) || !isObj(pets.snacks) || !isObj(pets.today)) return false;
  const today = pets.today;
  if (!isDateKey(today.date) || !isObj(today.perPet)) return false;
  const owned = new Set<string>();
  for (const id of pets.items as string[]) {
    if (owned.has(id)) return false;
    const item = getItem(id);
    if (!item || item.exclusiveFor || (item.kind !== 'wear' && item.kind !== 'toy')) return false;
    owned.add(id);
  }
  for (const [id, count] of Object.entries(pets.snacks)) {
    const item = getItem(id);
    if (!item || item.kind !== 'snack' || !isInt(count) || count < 1 || count > ECONOMY.shop.maxSnackStock) return false;
  }
  const adopted = new Set<string>();
  for (const pet of pets.adopted) {
    if (!petOk(pet, owned)) return false;
    const id = (pet as Obj).seriesId as string;
    if (adopted.has(id)) return false;
    adopted.add(id);
  }
  for (const [id, count] of Object.entries(today.perPet as Obj)) {
    if (!adopted.has(id) || !dayOk(count)) return false;
  }
  return true;
}

function petOk(pet: unknown, owned: Set<string>): boolean {
  if (!isObj(pet) || !isStr(pet.seriesId) || getPet(pet.seriesId) === undefined) return false;
  if (!isStr(pet.name) || normalizePetName(pet.name) !== pet.name) return false;
  if (!isNonNegInt(pet.affinity) || !isInt(pet.giftedLevel) || pet.giftedLevel < 1 || pet.giftedLevel > 10) return false;
  if (!isNum(pet.adoptedAt) || !isStrArr(pet.worn) || !isObj(pet.outfit)) return false;
  const worn = pet.worn as string[];
  const seenWorn = new Set<string>();
  for (const id of worn) {
    if (seenWorn.has(id)) return false;
    seenWorn.add(id);
    const item = getItem(id);
    if (!item || item.kind !== 'wear') return false;
  }
  for (const slot of SLOTS) {
    const id = pet.outfit[slot];
    if (id === null) continue;
    if (!isStr(id)) return false;
    const item = getItem(id);
    if (!item || item.kind !== 'wear' || item.slot !== slot) return false;
    const exclusive = item.exclusiveFor;
    if (exclusive !== undefined) {
      if (exclusive !== pet.seriesId) return false;
    } else if (!owned.has(id)) return false;
  }
  return true;
}

function dayOk(count: unknown): boolean {
  if (!isObj(count) || !isNonNegInt(count.pats) || !isNonNegInt(count.snacks) || !isStrArr(count.toys)) return false;
  return true;
}

function isCard(c: unknown): boolean {
  return isObj(c) && isStr(c.id) && isStr(c.styleId) && getStyle(c.styleId) !== undefined && (VARIANTS as readonly unknown[]).includes(c.variant)
    && isNum(c.obtainedAt) && (c.serial === undefined || isNum(c.serial));
}

/** 卡片 id 不重复；形如 c<n> 的 id 其编号必须小于 nextCardId，否则下次开盒会生成重复 id */
function cardIdsConsistent(cards: { id: string }[], nextCardId: number): boolean {
  const seen = new Set<string>();
  for (const { id } of cards) {
    if (seen.has(id)) return false;
    seen.add(id);
    const m = /^c(\d+)$/.exec(id);
    if (m && Number(m[1]) >= nextCardId) return false;
  }
  return true;
}

/** 展示墙格子：未解锁格必须为空，格子 id 不重复且都指向存在的卡 */
function slotsConsistent(slots: (string | null)[], unlocked: number, cards: { id: string }[]): boolean {
  const ids = new Set(cards.map(c => c.id));
  const placed = new Set<string>();
  for (let i = 0; i < slots.length; i++) {
    const id = slots[i];
    if (id === null) continue;
    if (i >= unlocked || !ids.has(id!) || placed.has(id!)) return false;
    placed.add(id!);
  }
  return true;
}

export function validateSave(x: unknown): x is SaveState {
  if (!isObj(x) || x.version !== SAVE_VERSION) return false;
  const { tickets, pity, wall, checkin, daily, rewards, cosmetics, settings } = x;
  const basic = isNum(x.createdAt) && isNonNeg(x.coins) && isNum(x.nextCardId)
    && Number.isInteger(x.nextCardId) && x.nextCardId >= 1
    && isObj(tickets) && BOX_TIERS.every(t => isNonNeg(tickets[t]))
    && Array.isArray(x.cards) && x.cards.every(isCard)
    && isObj(pity) && Object.values(pity).every(isNonNeg)
    && isObj(wall) && isNum(wall.unlocked) && isNonNeg(wall.bank) && isNum(wall.lastTick)
    && Number.isInteger(wall.unlocked)
    && wall.unlocked >= ECONOMY.wall.initialSlots && wall.unlocked <= ECONOMY.wall.maxSlots
    && Array.isArray(wall.slots) && wall.slots.length === ECONOMY.wall.maxSlots && wall.slots.every(v => v === null || isStr(v))
    && isObj(checkin) && (checkin.lastDate === null || isDateKey(checkin.lastDate))
    && Number.isInteger(checkin.dayIndex) && (checkin.dayIndex as number) >= 0
    && isObj(daily) && isDateKey(daily.date) && isNonNeg(daily.opened) && isNonNeg(daily.collected) && isNonNeg(daily.brokeDown)
    && isStrArr(daily.claimed)
    && isObj(rewards) && isStrArr(rewards.dailySet) && isStrArr(rewards.fullSet)
    && isObj(cosmetics) && isStrArr(cosmetics.cardBacks)
    && isObj(settings) && isBool(settings.haptics) && isBool(settings.skipAnimation);
  if (!basic || !petsOk(x.pets)) return false;
  const cards = x.cards as { id: string }[];
  return cardIdsConsistent(cards, x.nextCardId as number)
    && slotsConsistent((wall as Obj).slots as (string | null)[], (wall as Obj).unlocked as number, cards);
}
