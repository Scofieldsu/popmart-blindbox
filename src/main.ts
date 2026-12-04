import { cryptoRng } from './engine/rng';
import { appHaptics } from './native/haptics';
import { bootNative } from './native/shell';
import { appStorage } from './native/storage';
import { showBootFailure, startApp } from './ui/boot';
import { browserProbe } from './ui/webview';

const root = document.getElementById('app');
if (root) {
  void bootNative(
    () => startApp(root, { kv: appStorage(), now: () => Date.now(), rng: cryptoRng(), haptics: appHaptics(), probe: browserProbe() }),
    err => showBootFailure(root, err),
  );
}
