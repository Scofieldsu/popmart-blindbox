import { useNow, useServices, useSnapshot } from '../hooks';
import { taskAttention } from '../model/tasks';
import type { Route, Tab } from '../store';
import { TabIcon } from './icons';

/** 五个入口（宠物设计文档 §6.1）；家在第 6 阶段之前是占位页 */
export const TABS: readonly { tab: Tab; label: string }[] = [
  { tab: 'open', label: '开盒' },
  { tab: 'dex', label: '图鉴' },
  { tab: 'wall', label: '展示墙' },
  { tab: 'home', label: '家' },
  { tab: 'tasks', label: '任务' },
];

/** 当前页属于哪个入口：详情页和设置页算进打开它们的那个入口（设置页记的是完整路由，跟着往前追一层） */
export function tabOf(route: Route): Tab {
  if (route.name === 'settings') return tabOf(route.back);
  if (route.name === 'style') return route.back;
  if (route.name === 'dress' || route.name === 'shop' || route.name === 'adopt') return 'home';
  return route.name;
}

export function NavBar() {
  const { store } = useServices();
  const { route, game, immersive } = useSnapshot();
  // 每分钟看一次：过了零点，签到红点要亮起来
  const now = useNow(60_000);
  const current = tabOf(route);
  const dot: Partial<Record<Tab, boolean>> = { tasks: taskAttention(game, now) };
  return (
    // 沉浸（开盒动画、结果页）时导航收走了，键盘和读屏也进不来
    <nav class="mz-nav" aria-label="主导航" inert={immersive || undefined}>
      {TABS.map(({ tab, label }) => (
        <button
          key={tab}
          class={tab === current ? 'on' : ''}
          aria-current={tab === current ? 'page' : undefined}
          data-tab={tab}
          onClick={() => store.go({ name: tab })}
        >
          <TabIcon tab={tab} />
          {label}
          {dot[tab] && <i class="mz-dot" aria-label="有可以领的奖励" />}
        </button>
      ))}
    </nav>
  );
}
