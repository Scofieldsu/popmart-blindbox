import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import type { Route } from '../store';
import { tapVersion } from '../perf';
import { APP_VERSION } from '../version';

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <div class="mz-row">
      <div>
        {label}
        <small>{hint}</small>
      </div>
      <button class="mz-switch" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />
    </div>
  );
}

/** 设置页从哪页进来的，返回就回哪页（含款式详情这样的完整路由） */
export function SettingsScreen({ back }: { back: Route }) {
  const { store } = useServices();
  const { settings } = useSnapshot().game;
  const set = (patch: Partial<typeof settings>) => void store.dispatch({ type: 'updateSettings', patch });
  return (
    <section class="mz-screen" data-screen="settings">
      <TopBar title="设置" onBack={() => store.go(back)} />
      <div class="mz-scroll">
        <div class="mz-list">
          <Toggle label="震动反馈" hint="开盒、领奖时手机轻轻震一下" checked={settings.haptics} onChange={v => set({ haptics: v })} />
          <Toggle label="跳过开盒动画" hint="开盒直接翻开卡片看结果" checked={settings.skipAnimation} onChange={v => set({ skipAnimation: v })} />
        </div>
        <p class="mz-section-title">关于</p>
        <div class="mz-list">
          <div
            class="mz-row"
            role="button"
            tabIndex={0}
            onClick={() => tapVersion()}
            onKeyDown={e => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              // 空格的默认动作是滚动页面
              if (e.key === ' ') e.preventDefault();
              tapVersion();
            }}
          >
            版本
            <span class="value">{APP_VERSION}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
