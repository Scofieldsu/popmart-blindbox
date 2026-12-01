import { cryptoRng } from './engine/rng';
import { webHaptics } from './native/haptics';
import { appStorage } from './native/storage';
import { startApp } from './ui/boot';
import { browserProbe } from './ui/webview';

const root = document.getElementById('app');
if (root) {
  void startApp(root, { kv: appStorage(), now: () => Date.now(), rng: cryptoRng(), haptics: webHaptics(), probe: browserProbe() });
}
