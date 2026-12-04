import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

/** 系统栏和启动图插件的那一点。测试传入假的，避免碰到真插件 */
export interface NativeShell {
  isNative(): boolean;
  statusBar: {
    setOverlaysWebView(options: { overlay: boolean }): Promise<void>;
    setStyle(options: { style: Style }): Promise<void>;
  };
  splash: { hide(): Promise<void> };
}

const CAPACITOR_SHELL: NativeShell = {
  isNative: () => Capacitor.isNativePlatform(),
  statusBar: StatusBar,
  splash: SplashScreen,
};

/**
 * 启动 App：成功后设系统栏、收启动图；失败先写上失败页再收启动图。
 * 启动图不自己消失（launchAutoHide: false），失败时不收就会一直盖住失败页。
 * start 同步抛错（比如参数求值时）也算启动失败；onFail 自己抛错时照样收启动图，错误留给调用方。
 */
export function bootNative(start: () => Promise<unknown>, onFail: (err: unknown) => void, shell: NativeShell = CAPACITOR_SHELL): Promise<void> {
  return Promise.resolve()
    .then(start)
    .then(() => prepareShell(shell), async err => {
      try {
        onFail(err);
      } finally {
        await hideSplash(shell);
      }
    });
}

/**
 * 界面已经画出来之后调用。
 * 状态栏叠在网页上（targetSdk 37 本来就是 edge-to-edge），字是深色，因为页面是米白底。
 * 启动图等到这一步再收，避免白一下。插件失败只打日志，游戏照样能玩。
 */
async function prepareShell(shell: NativeShell): Promise<void> {
  if (!shell.isNative()) return;
  try {
    await shell.statusBar.setOverlaysWebView({ overlay: true });
    await shell.statusBar.setStyle({ style: Style.Light });
  } catch (err) {
    console.error('系统栏设置失败', err);
  }
  await hideSplash(shell);
}

async function hideSplash(shell: NativeShell): Promise<void> {
  if (!shell.isNative()) return;
  try {
    await shell.splash.hide();
  } catch (err) {
    console.error('启动图收不掉', err);
  }
}
