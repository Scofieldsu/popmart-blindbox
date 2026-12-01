import { fmt } from '../model/format';
import { Paw } from './icons';

/** 爪爪币图标（金色圆片上一个爪印） */
export function Coin() {
  return (
    <span class="mz-ci">
      <Paw />
    </span>
  );
}

export function CoinPill({ coins }: { coins: number }) {
  return (
    <div class="mz-coin" aria-label={`爪爪币 ${fmt(coins)}`} data-testid="coins">
      <Coin />
      {fmt(coins)}
    </div>
  );
}
