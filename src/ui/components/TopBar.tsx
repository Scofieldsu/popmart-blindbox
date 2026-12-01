import type { ComponentChildren } from 'preact';
import { useServices, useSnapshot } from '../hooks';
import { CoinPill } from './CoinPill';
import { Back, Gear } from './icons';
import { tabOf } from './NavBar';

interface Props {
  title: ComponentChildren;
  /** 标题后面的小字或小按钮（图鉴的「猫 ▾」） */
  sub?: ComponentChildren;
  onBack?: () => void;
}

/** 每页自己的顶栏：标题、爪爪币、设置齿轮（设置页里不显示齿轮） */
export function TopBar({ title, sub, onBack }: Props) {
  const { store } = useServices();
  const { route, game } = useSnapshot();
  return (
    <header class="mz-top">
      <h1>
        {onBack && (
          <button class="mz-backbtn" aria-label="返回" onClick={onBack}>
            <Back />
          </button>
        )}
        {title}
        {sub && <small>{sub}</small>}
      </h1>
      <div class="mz-top-right">
        <CoinPill coins={game.coins} />
        {route.name !== 'settings' && (
          <button class="mz-gear" aria-label="设置" onClick={() => store.go({ name: 'settings', back: tabOf(route) })}>
            <Gear />
          </button>
        )}
      </div>
    </header>
  );
}
