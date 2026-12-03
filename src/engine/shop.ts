import { ECONOMY } from '../config/economy';
import { getItem } from '../content/shop';
import type { SaveState } from './state';

export type ShopError = 'unknown_item' | 'already_owned' | 'bad_quantity' | 'insufficient_coins';

function wholeQuantity(n: number): boolean {
  return Number.isInteger(n) && n >= 1 && n <= ECONOMY.shop.maxPerPurchase;
}

/**
 * 买一件商品。直接改传入的 state（调用方已克隆）。
 * 专属装扮不出售，按未知商品拒绝。衣服和玩具数量必须是 1。
 */
export function purchase(state: SaveState, itemId: string, quantity: number): { ok: true; cost: number } | { ok: false; error: ShopError } {
  if (!wholeQuantity(quantity)) return { ok: false, error: 'bad_quantity' };
  const item = getItem(itemId);
  const price = ECONOMY.shop.price[itemId];
  if (!item || item.exclusiveFor !== undefined || price === undefined) return { ok: false, error: 'unknown_item' };
  if (item.kind === 'wear' || item.kind === 'toy') {
    if (quantity !== 1) return { ok: false, error: 'bad_quantity' };
    if (state.pets.items.includes(itemId)) return { ok: false, error: 'already_owned' };
  } else {
    const stock = state.pets.snacks[itemId] ?? 0;
    if (stock + quantity > ECONOMY.shop.maxSnackStock) return { ok: false, error: 'bad_quantity' };
  }
  const cost = price * quantity;
  if (state.coins < cost) return { ok: false, error: 'insufficient_coins' };
  state.coins -= cost;
  if (item.kind === 'snack') state.pets.snacks[itemId] = (state.pets.snacks[itemId] ?? 0) + quantity;
  else state.pets.items.push(itemId);
  return { ok: true, cost };
}
