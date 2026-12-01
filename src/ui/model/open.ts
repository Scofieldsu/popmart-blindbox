import { BOX_TIERS, type BoxTier } from '../../content/types';
import { ECONOMY } from '../../config/economy';
import type { SaveState } from '../../engine/state';
import { fmt } from './format';

/** 开盒按钮（设计文档 §5.3）：有这一档的免费券先用券；币不够时置灰并显示还差多少 */
export type OpenButton =
  | { kind: 'ticket'; label: string; useTicket: true }
  | { kind: 'coins'; label: string; useTicket: false }
  | { kind: 'short'; label: string; short: number };

export function openButton(state: SaveState, tier: BoxTier): OpenButton {
  const tickets = state.tickets[tier];
  if (tickets > 0) return { kind: 'ticket', label: `用免费券开盒（剩 ${tickets}）`, useTicket: true };
  const price = ECONOMY.boxPrice[tier];
  if (state.coins >= price) return { kind: 'coins', label: `开盒 · ${fmt(price)} 爪爪币`, useTicket: false };
  const short = price - Math.floor(state.coins);
  return { kind: 'short', label: `还差 ${fmt(short)} 爪爪币`, short };
}

/** 新玩家提示（设计文档 §7.4）：一张卡都没有、还有普通盒免费券时，在普通盒页提示「免费开 N 盒」 */
export function newPlayerHint(state: SaveState, tier: BoxTier): string | null {
  if (state.cards.length > 0 || tier !== 'basic' || state.tickets.basic < 1) return null;
  return `免费开 ${state.tickets.basic} 盒`;
}

/** 左右滑动换档：-1 往左一档，+1 往右一档，到头不动 */
export function stepTier(tier: BoxTier, step: -1 | 1): BoxTier {
  const i = BOX_TIERS.indexOf(tier) + step;
  return BOX_TIERS[Math.min(BOX_TIERS.length - 1, Math.max(0, i))]!;
}

/** 水平滑动多远算换档（像素）；竖直位移比水平大时不算 */
export const SWIPE_PX = 40;

export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dy) > Math.abs(dx)) return 0;
  // 手指往左划，露出右边那一档
  return dx < 0 ? 1 : -1;
}
