import { setAssetResolver } from '../src/cards/assets';
import { cryptoRng, mulberry32 } from '../src/engine/rng';
import { webHaptics, type HapticKind, type Haptics } from '../src/native/haptics';
import { localStorageKV, type KV } from '../src/save/storage';
import { startApp, type AppHandle } from '../src/ui/boot';
import type { Celebration, Route, Tab } from '../src/ui/store';
import { browserProbe } from '../src/ui/webview';
import { devResolve } from './devAssets';
import { failingKV, FIXTURE_SAVES, fixtureKV, fixtureNow, type FixtureSave } from './fixtures';

declare global {
  interface Window {
    /** 截图测试用：启动好的 App */
    __mzApp?: AppHandle;
    /** 截图测试用：存储（?kv=memory 时能直接看 data）和震动记录 */
    __mzDev?: { kv: KV & { data?: Record<string, string> }; haptics: HapticKind[] };
  }
}

/**
 * 开发版 App（npm run dev 后打开 /dev/app.html）：用设计稿照片，参数换存档和环境。
 * ?save=new|mid|corrupt|backup|future（默认 mid）  ?kv=memory|local|failing（默认 memory；local 是真的 localStorage，忽略 save）
 * ?now=fixed（时间固定在 2026-12-01 10:00）  ?seed=数字（固定随机数）  ?gl=0（开盒舞台用 2D）  ?webview=old（假装 WebView 太旧）
 * ?route=dex|wall|home|tasks|settings|style:<款式 id>|dress:<系列 id>|shop:wear|shop:toy|shop:snack|adopt:<系列 id>
 * ?celebrate=daily:<系列 id>|full:<系列 id>
 */
const q = new URLSearchParams(location.search);
setAssetResolver(devResolve);

const fixed = q.get('now') === 'fixed';
const start = fixtureNow();
const now = fixed ? () => start : () => Date.now();
const save: FixtureSave = (FIXTURE_SAVES as readonly string[]).includes(q.get('save') ?? '') ? (q.get('save') as FixtureSave) : 'mid';
const kvMode = q.get('kv') ?? 'memory';
const memory = fixtureKV(save, now());
const kv: KV & { data?: Record<string, string> } = kvMode === 'local' ? localStorageKV() : kvMode === 'failing' ? failingKV(memory) : memory;
const seed = q.get('seed');

const log: HapticKind[] = [];
const device = webHaptics();
const haptics: Haptics = {
  impact(kind) {
    log.push(kind);
    device.impact(kind);
  },
};
window.__mzDev = { kv, haptics: log };

const probe = q.get('webview') === 'old' ? { supports: () => false, registerProperty: false, conicGradient: false } : browserProbe();

function parseRoute(value: string | null): Route | null {
  if (!value) return null;
  if (value === 'settings') return { name: 'settings', back: { name: 'open' } };
  if (value.startsWith('style:')) return { name: 'style', styleId: value.slice('style:'.length), back: 'dex' };
  if (value.startsWith('dress:')) return { name: 'dress', seriesId: value.slice('dress:'.length) };
  if (value.startsWith('shop:')) {
    const tab = value.slice('shop:'.length);
    return { name: 'shop', tab: tab === 'toy' || tab === 'snack' ? tab : 'wear', seriesId: null, focus: null };
  }
  if (value.startsWith('adopt:')) return { name: 'adopt', seriesId: value.slice('adopt:'.length) };
  return ['open', 'dex', 'wall', 'home', 'tasks'].includes(value) ? { name: value as Tab } : null;
}

void startApp(document.getElementById('app')!, {
  kv,
  now,
  rng: seed === null ? cryptoRng() : mulberry32(Number(seed)),
  haptics,
  probe,
  forceFallback: q.get('gl') === '0',
}).then(app => {
  const route = parseRoute(q.get('route'));
  if (route) app.store.go(route);
  const celebrate = q.get('celebrate')?.split(':');
  if (celebrate && (celebrate[0] === 'daily' || celebrate[0] === 'full') && celebrate[1]) {
    const kind: Celebration['kind'] = celebrate[0];
    app.store.celebrate({ kind, seriesId: celebrate[1], coins: kind === 'daily' ? 500 : 5000 });
  }
  window.__mzApp = app;
});
