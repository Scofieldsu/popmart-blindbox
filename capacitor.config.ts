import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mengzhua.kahe',
  appName: '萌爪卡盒',
  webDir: 'dist',
  android: {
    // 离线包，不允许网页去拉 http 资源
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      // 等界面画好再由 prepareShell 收掉，避免先闪一帧白
      launchAutoHide: false,
      backgroundColor: '#FFF8F0',
      androidScaleType: 'CENTER',
      showSpinner: false,
      splashFullScreen: true,
    },
  },
};

export default config;
