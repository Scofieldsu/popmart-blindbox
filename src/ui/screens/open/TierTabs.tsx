import { BOX_TIERS, type BoxTier } from '../../../content/types';
import { ECONOMY } from '../../../config/economy';
import { Coin } from '../../components/CoinPill';
import { fmt, TIER_NAME } from '../../model/format';

interface Props {
  tier: BoxTier;
  tickets: Record<BoxTier, number>;
  onChange(tier: BoxTier): void;
}

/** 三个档位标签：名字、价格，有免费券时角上标张数 */
export function TierTabs({ tier, tickets, onChange }: Props) {
  return (
    <div class="mz-tiers" role="tablist" aria-label="盒子档位">
      {BOX_TIERS.map(t => (
        <button key={t} role="tab" aria-selected={t === tier} class={t === tier ? 'on' : ''} data-tier={t} onClick={() => onChange(t)}>
          <b>{TIER_NAME[t]}</b>
          <span class="price">
            <Coin />
            {fmt(ECONOMY.boxPrice[t])}
          </span>
          {tickets[t] > 0 && <span class="ticket">券 ×{tickets[t]}</span>}
        </button>
      ))}
    </div>
  );
}
