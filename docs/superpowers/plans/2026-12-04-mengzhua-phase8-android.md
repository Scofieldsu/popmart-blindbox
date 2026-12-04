# 萌爪卡盒 第 8 阶段：Android 打包 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用 Capacitor 9 把萌爪卡盒打成竖屏 APK。真机走 Capacitor 插件，网页和测试保持原来的实现。调试包和签名发布包都要能在本机编出来，体积小于 60 MB。

**Architecture:**
1. 先收掉前几阶段留给安卓的小问题（存档快照、后台清卡面、DPR≥2 关抗锯齿、待机 30fps 等）。这些不依赖 Capacitor。
2. `src/native` 在 `Capacitor.isNativePlatform()` 为真时用 Preferences、Haptics、App、Status Bar、Splash Screen。网页、开发和 Vitest 里这个判断是假的，继续用 localStorage、`navigator.vibrate` 和 `visibilitychange`。不读 WebView 里残留的 localStorage。
3. 图标从 `content-src/app/icon.jpg` 用本机 Chrome 画出来。前景缩在 66/108 安全区里，底是薄荷绿渐变。启动图米白 `#FFF8F0`。
4. `npx cap add android` 生成工程后改清单：竖屏、去掉 INTERNET、versionName `0.1.0`。Gradle 包装器使用钉死 sha256 的 Gradle 9.8.2 zip（官方源在这台机器上会超时）。
5. `scripts/android.ts` 自己找 JDK 21 和 Android SDK，不改系统环境变量。发布签名的密钥库在仓库外。

**Tech Stack:** Node 26、npm 11、TypeScript 7、Vite 8、Vitest 5、Preact 11、three 0.187、Playwright 1.65（本机 Chrome）、Capacitor 9.0.0（preferences / haptics / app / status-bar / splash-screen 用各自的 9.0.x）、AGP 9.4.1、Gradle 9.8.2、JDK 21、Android SDK 37。

本计划是 8 个阶段里的最后一段。第 1～7 阶段已完成，当前（`e115f217d268fc068d9f598346acca11e287e74f`）672 个单测、148 个截图测试全绿。入口包 149.0 KB 且不含 three，共享 three 按需包 571.5 KB，开盒 37.8 KB，展示墙 9.0 KB。

排练结束时：693 个单测、148 个截图测试（两遍，外加 `test:visual:preview`）。入口包 160.7 KB，three 仍是 571.5 KB 的一个共享包，开盒 38.3 KB，展示墙 9.3 KB。调试 APK 13.2 MB（13,878,468 字节），签名发布 APK 8.7 MB（9,103,582 字节）。

**参考文档：**
- 主设计 `docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md` §8、§9、§10.3、§11。
- 宠物设计 `docs/superpowers/specs/2026-12-01-mengzhua-pets-design.md`。
- 第 7 阶段计划 `docs/superpowers/plans/2026-12-03-mengzhua-phase7-content.md`：约束和提交写法。

## Global Constraints

**界面和文案：**
- 游戏名「萌爪卡盒」。代码注释和用户可见的文案用中文，标识符用英文，测试名用中文。
- 不改游戏规则和数字。不改 `scripts/check-bundle.mjs`：入口包不含 `__THREE__` 或 `THREE.WebGLRenderer`，three 只出现在一个按需包里。
- 抗锯齿判断不要抽成开盒和展示墙共用的模块。共用模块会让 Rollup 把 three 包命名成 `gl-*.js`。判断只放在 `src/three/opening/antialias.ts`，展示墙把 `!(dpr >= 2)` 写在自己文件里。

**模块边界：**
- `src/native` 只能静态依赖自己、`../src/save/storage` 和 `@capacitor/*`。不能依赖界面、卡面、3D。这是放行插件，不是放宽「界面不引 three」的规则。
- `src/ui` 不直接 import `@capacitor/*`。返回键的监听和 `App.exitApp` 留在 `src/native/back.ts`，`src/ui/back.ts` 只负责把 store 接上去。

**命令和端口：**
- 每个任务结束：`npm test`、`npm run typecheck`、`npm run build`，然后 `$env:MZ_VISUAL_PORT = '5287'; npx playwright test`。
- 最后一个任务再跑一遍截图，并跑 `npm run test:visual:preview`。
- 不用 5173 和 5199。手动看页面用 5288。探活用 `localhost`。
- Vite 8 同一个项目同时只能开一个开发服务器。
- PowerShell 5 不能用 `&&`。变量不跨命令保留。含 `\"` 的 `node -e` 会被拒绝，脚本写成文件。
- `npm warn Unknown env config "devdir"` 忽略。

**进程和环境：**
- 只停自己起的进程，按 PID：`taskkill /PID <pid> /T /F`。不要按名字杀 `node`、`vite`、`java`。
- 停 Gradle 用 `android\gradlew.bat -p android --stop`（包装器自己的命令）。
- 不改用户或系统环境变量，不改 `git config`，不改 `%USERPROFILE%\.gradle\gradle.properties`。
- JDK 21 在 `C:\Users\lenovo\AppData\Local\Programs\Microsoft\jdk-21.0.13.1+2`。系统 `JAVA_HOME` 是 JDK 25，脚本发现它不是 21 就忽略，改去 `%LOCALAPPDATA%\Programs\Microsoft\jdk-21*`。
- Android SDK 在 `C:\Users\lenovo\AppData\Local\Android\Sdk`。没有 `ANDROID_HOME`。SDK 路径写进不提交的 `android/local.properties`。
- 发布密钥库默认在 `%USERPROFILE%\.mengzhua\`。排练设置 `MZ_KEYSTORE_DIR` 到临时目录，不要创建用户主目录下的 `.mengzhua`。
- 不要碰 `graphify-out/` 或 `.superpowers/`。本计划文件不要提交。不要推送。
- `public/assets/fonts/charset.txt` 在 Windows 上 `core.autocrlf` 会显示成已修改，但内容和提交的 LF blob 相同。不要 `git checkout` 这个文件，也不要把它提交进去。需要的话 `git update-index --assume-unchanged public/assets/fonts/charset.txt`。

**提交：**
- 直接在 `main` 上提交。每个任务一次。只 `git add` 点名的路径。提交说明用 `feat: …`。

## 本阶段的决定

排练按「建议」做。选备选就要改对应任务。

1. 任务拆成 6 个。建议：小问题、插件、图标、安卓工程和调试包、脚本和签名发布包、返回键和安全区。备选：合成 4 个任务（中途没有可安装的调试包，失败时更难看）。
2. 图标。建议本机 Chrome 画布，不加 sharp，也不加 `@capacitor/assets`。前景缩到画布的 66/108 并居中，四周透明；自适应图标的底是 XML 渐变，上 `#9CB597` 下 `#D1E8CE`，角度 270。旧版方标和圆标把同一张渐变和前景画进 PNG。启动图 1080×1920，底 `#FFF8F0`，图标 512px 居中。备选：`@capacitor/assets` 加 sharp（多两个依赖，和「用现成 Chrome」冲突）。
3. 卡面 `alphaToCoverage`。建议不做。打开后每张开盒基准图都会变，而且桌面 Chrome 和安卓 WebView 不一样。备选：只在真机打开（桌面截图不变，但真机边缘和截图对不上）。
4. 高分屏和待机。建议两件都做：`dpr >= 2` 时关 MSAA；开盒没有动画时用 `RenderLoop.setFrameGap(1000/30)`，不要写在 `stage.tick` 里面（写进去会跳过最后一帧，时钟测试失败）。备选：只关 MSAA，或只降待机帧率。
5. 商店弹性。建议只让 `.mz-page:not(.mz-grid) { flex: none }`。不要给 `.mz-grid` 加 `align-content: start`（换装和玩具截图会变）。只重拍 `app-shop-snack.png`。备选：网格也顶对齐（要重拍换装和玩具）。
6. INTERNET。建议从清单里删掉。离线游戏，Capacitor 的 `https://localhost` 不需要它。`android:check` 断言没有这条权限。震动插件会带上 `VIBRATE`，留下。备选：保留 INTERNET。
7. 返回键。建议：先关对话框（当作取消），再关庆祝，再退出沉浸，再回到上一页（设置回到进来的那一页，款式回到图鉴或展示墙，换装 / 商店 / 领养回到家）。五个主入口上第一次提示「再按一次退出」，两秒内再按一次才 `App.exitApp()`。备选：根页按一下直接退出，或返回键什么都不做。
8. 安全区。建议状态栏叠在网页上（`setOverlaysWebView({ overlay: true })`），图标用 `Style.Light`（浅色底上的深色字；枚举名字和视觉相反）。只给 `.mz-top` 和 `.mz-nav` 加 `env(safe-area-inset-*)`，不要再给 `.mz-app` 加一层。桌面 insets 是 0，截图不变。备选：状态栏不透明，网页不延伸到状态栏下面。
9. 启动图底色。建议 `#FFF8F0`，和 `--mz-bg` 一样。备选：`#F7F3EA`。
10. 版本。建议 `versionName` `0.1.0`、`versionCode` 1，和 `package.json`、设置页的 `APP_VERSION` 一致。备选：改成 `1.0.0`。
11. 帧率浮层。建议设置页连点「版本」五行打开，再点五行关掉。默认关。显示 fps、帧时间和 `performance.memory.usedJSHeapSize`；没有这个 API 时写「JS 堆不可用」。备选：一直开着（截图会变），或只在 `?perf=1` 时开。
12. 存档。建议真机只读写 Preferences。不把网页 localStorage 迁进去。备选：第一次启动把 localStorage 拷进 Preferences（WebView 里的旧键会被当成存档）。
13. 边界测试。建议 `tests/ui-boundary.test.ts` 允许 `@capacitor/*`，其余照旧，并且断言 native 里确实有插件 import。备选：插件改成动态 `import()`，边界测试一个字不改（测试扫不到动态 import，插件进不了静态图）。
14. 不做的遗留：Zzz 镜像（会改宠物像素）、把「穿过」的所有权收紧（超过原计划）、经济表快照（是覆盖率不是缺陷）。披风层断言和存档夹具 `'{oops'` 要做。

## 核对后的修订（执行以本节为准）

用户确认：上面 14 条全部按建议，启动图的图标用圆角方块。

**执行方式：** 排练的 6 个提交在 `%TEMP%\mz-p8-scratch`（`b17cdfb`、`f0b0ef8`、`6ad7418`、`b2bb255`、`9f77c12`、`014011c`，依次对应任务 1～6，基于 `e115f21`）。每个任务先 `git fetch "$env:TEMP\mz-p8-scratch" main`（只进 `FETCH_HEAD`，不加 remote），再 `git cherry-pick -n <提交>`，然后按本节修改，跑完该任务的验证再提交（提交说明用原来那一句）。不要整串一起搬。本计划文件由主代理单独先提交，所以 Global Constraints 里「本计划文件不要提交」不再适用。仍然不推送。

**A. 任务 2：启动失败也要关启动图。** `launchAutoHide: false` 时，`startApp` 一抛错就没人调 `SplashScreen.hide()`，「启动失败，请重新打开」被启动图盖住。改成：
- `src/native/shell.ts` 拆出 `hideSplash()`：不是真机就返回；失败只 `console.error`。`prepareShell()` 先设状态栏（失败照旧只打控制台），然后无论成败都 `await hideSplash()`。
- `shell.ts` 加 `bootNative(start: () => Promise<void>, onFail: (err: unknown) => void): Promise<void>`：成功走 `prepareShell()`，失败先 `onFail(err)` 再 `hideSplash()`。`main.ts` 写成 `void bootNative(() => startApp(...), err => showBootFailure(root, err))`。`shell.ts` 不 import 界面。
- `tests/native.test.ts` 加两条：真机上 `start` 失败时 `onFail` 和 `SplashScreen.hide` 都被调；状态栏抛错时 `hide` 仍被调。

**B. 任务 3：图标接缝。** 排练把自带薄荷底的源图缩到 66/108，贴在 XML 渐变上，内框四边有色阶（xxxhdpi 旧版图 y=96：框外 `B6CEB2`、框内 `C3D9C0`）。圆形遮罩的可见半径是 36/108，比内框的 33 大，接缝落在可见区里。改成：
- 源图画到边长的 `73/108`，居中。源图里猫和礼盒都在内切圆半径的 0.9 以内，73 × 0.9 / 2 ≈ 32.9 < 33，主体仍在安全圆里；73 > 72，任何遮罩的可见区都只看得到源图本身。
- 源图外面那一圈用源图自己的边缘外延：把离边 4px 的那一行 / 列拉伸到画布边，四角用离角 4px 那一点。不再用 XML 渐变。前景 PNG 因此整张不透明；`drawable/ic_launcher_background.xml` 改成纯色 `<shape>`（源图四角的平均色），只是兜底。
- 旧版 `ic_launcher.png` / `ic_launcher_round.png`：同一张整画面，只取中间 72/108（minSdk 26 实际用不到，但工程里要有）。
- 脚本在 Chrome 里生成后自查：沿源图边框内外各取一像素，任一通道差超过 6 就中文报错退出。单测仍只读 PNG 头和 XML。

**C. 任务 3、4：启动图。** 排练对启动画面的理解有误：Capacitor 9 的 SplashScreen 在安卓 8 起所有版本都先走 AndroidX `installSplashScreen`，显示的是 `windowSplashScreenAnimatedIcon`（自适应图标，系统裁成圆形）加 `#FFF8F0` 底。`@drawable/splash` 只在这条路失败时的旧路径和主题的 `android:background` 里用到。排练还把同一张 360 KB 的 1080×1920 图复制成 11 份，发布包里占 2.8 MB，而且整张位图当背景时会被拉伸变形。改成：
- 去掉 1080×1920 的 `splash.png`。生成 `drawable-nodpi/splash_icon.png`：480×480，源图整张，圆角半径为边长的 22%，四角透明。
- `drawable/splash.xml` 是 `<layer-list>`：底层 `<shape>` 纯色 `#FFF8F0`；上层 `<item android:width="160dp" android:height="160dp" android:gravity="center" android:drawable="@drawable/splash_icon" />`。
- 任务 4 删掉工程里所有 `drawable*/splash.png`（含 `drawable-port-*`、`drawable-land-*` 共 11 份），只放上面两份文件。`assertApk` 里的 `drawable/splash:` 照旧；再加一条：APK 里 `res/` 下没有大于 256 KB 的文件。发布包预计比排练小 2.8 MB 左右，以实测为准。

**D. 任务 4、5：Gradle 包装器。** 排练把 `distributionUrl` 改成不提交的相对 zip，新克隆或 Android Studio 直接跑 `gradlew` 会失败。改成：
- `gradle-wrapper.properties` 保留官方 `distributionUrl=https\://services.gradle.org/distributions/gradle-9.8.2-all.zip` 和 `distributionSha256Sum=a1bb7e96…8fdf`（完整值见任务 4），删掉 `validateDistributionUrl=false`。`networkTimeout`、`retries` 可以留着。`.gitignore` 不需要 `android/gradle/wrapper/*.zip`。
- 任务 5 的脚本在调 `gradlew` 之前预置包装器缓存：`<GRADLE_USER_HOME，没有就 %USERPROFILE%\.gradle>\wrapper\dists\gradle-9.8.2-all\5xecsnx1v1ypz0za8yyzm2yym\gradle-9.8.2-all.zip`。目录名是 URL 的 MD5 按 36 进制写出来的（单测用 `node:crypto` 算出来对上这一串）。已有 `gradle-9.8.2-all.zip.ok` 或者 sha256 对的 zip 就跳过；否则从腾讯镜像下到 `.part`，sha256 对了再改名。包装器看到 zip 会自己校验再解压。
- 任务 4 手动打调试包时还没有脚本：先把 `%TEMP%\mz-p8-dl\gradle-9.8.2-all.zip`（核对 sha256）复制到当前 Shell 的 `GRADLE_USER_HOME` 下同一个目录。不要动 `%USERPROFILE%\.gradle` 里已经装好的那份。

**E. 任务 6：帧率浮层。** `.mz-perf` 的 `top` 改成 `calc(env(safe-area-inset-top, 0px) + var(--mz-top-h) + 8px)`，不压住顶栏的爪爪币。默认关，截图不变。

**F. 数字。** 单测数会因为 A、B、C、D 的新测试比排练多几条；APK 体积、README 和设计文档 §11 里的数字都以真实执行时的实测为准。

## 文件一览

| 路径 | 任务 | 作用 |
|---|---|---|
| `src/ui/store.ts`、`src/ui/boot.ts`、`src/main.ts` | 1、2、6 | 发布最新状态、启动失败文案、接上插件和返回键 |
| `src/three/opening/antialias.ts` 及开盒 / 展示墙循环 | 1 | DPR 抗锯齿、待机 30fps、粒子和光环 |
| `src/native/*.ts` | 2、6 | Preferences、震动、前后台、状态栏、返回键 |
| `content-src/app/`、`scripts/app-icons.ts` | 3 | 图标源图和生成结果 |
| `capacitor.config.ts`、`android/` | 4 | 工程、竖屏、图标、调试包 |
| `scripts/android.ts`、`scripts/lib/android-tool.ts` | 5 | 同步、打包、签名、检查 |
| `src/ui/perf.tsx`、`src/ui/ui.css` | 6 | 帧率浮层和安全区 |
| `README.md`、设计文档 §11 | 6 | 怎么打 APK、密钥要备份 |

## 任务 1：收掉留给安卓阶段的小问题

**Files:**
- Modify: `src/ui/store.ts`、`src/ui/boot.ts`、`src/main.ts`、`src/cards/render.ts`、`src/cards/CardView.tsx`
- Modify: `src/three/opening/loop.ts`、`stage.ts`、`boxViewer.ts`、`burst.ts`、`fallback2d.ts`、`tiers/deluxe.ts`
- Create: `src/three/opening/antialias.ts`
- Modify: `src/three/wall/layout.ts`、`loop.ts`、`scene.ts`
- Modify: `src/ui/screens/HomeScreen.tsx`、`ShopScreen.tsx`、`home.css`
- Create: `dev/wallLabel.ts`
- Modify: `dev/fixtures.ts`、`dev/wall.tsx`
- Test: `tests/ui-store.test.ts`、`tests/ui-boot-fail.test.ts`、`tests/cards-face-lifecycle.test.ts`、`tests/three-gl.test.ts`、`tests/three-loop.test.ts`、`tests/three-wall-*.test.ts`、`tests/dev-wall-label.test.ts`
- Snapshot: `tests/visual/__screenshots__/win32/app-shop-snack.png`

**Produces:** 682 个单测，148 个截图。入口 149.7 KB，three 571.5 KB，开盒 38.3 KB，展示墙 9.3 KB。

- [ ] **Step 1: 存档发布最新状态**

`Store` 在 `await save` 之后，如果 `seq > publishedSeq`，发布 `this.latest`，不要发布这次自己的 `result.state`。后一次动作已经算进 `latest` 时，先写完的那次不能把旧快照刷上界面。

改 `tests/ui-store.test.ts`：连点两次时期望界面看到的是 `[1]` 而不是 `[2, 1]`。SaveQueue 合并那条，第一次写完时 `tickets.basic` 是 `0`（第三次已经算进 latest），结束状态仍然是 0 张券、3 张卡、一条「保存失败」。

- [ ] **Step 2: 启动失败和后台清卡面**

`showBootFailure` 把根节点写成「启动失败，请重新打开」，并 `console.error('启动失败', err)`。`main.ts` 用 `startApp(...).catch(err => showBootFailure(root, err))`。

`watchAppVisibility` 看到后台：`clearCardFaces()` 再 `dispatch({ type: 'settleWall' })`。回到前台：`resumeCardFaces()`。`CardView` 在清缓存时丢掉手里的图，并且在隐藏期间不要重新去要（避免后台又把位图分配出来）。

- [ ] **Step 3: 3D 和布局**

`antialiasForDpr(dpr)` 在 `dpr >= 2` 时返回 false。只给开盒用。展示墙内联同一句，并且保留 `preserveDrawingBuffer: true`。

`RenderLoop.setFrameGap`：间隔大于 0 且离上一帧不足 `gap - 0.5` ms 时重新排队、不 tick。`stage.tick` 在没有动画也没有暂停时把间隔设成 `1000/30`，否则 0。假循环没有 `setFrameGap`，舞台单测仍按 60fps。不要在 `tick` 里直接丢掉这一帧。

粒子用 `setDrawRange`，不要把没用的点放到 `y = -50`。光环 `DynamicDrawUsage`，`auraOpacity` 为 0 时 `visible = false` 并且不写位置。2D 降级在 `clearRun` / `dispose` 里把画布宽高设成 0。

展示墙：`noteLost()` 闩住之后不再画。减少动态效果从隐藏回到可见时要 dirty 一帧。`setMotion(false)` 之后 `invalidate()`。`finiteSlots` 拒绝 NaN 和 Infinity。`CONTENT_TOP` 给内容跨度、相机和覆盖层共用。

- [ ] **Step 4: 界面小问题**

`.mz-page { flex: 1 }`，`.mz-page:not(.mz-grid) { flex: none }`。商店「给某只穿上」成功后 `haptics.impact('light')`。`const slot = item?.slot` 提到异步函数外面。

家：选中的宠物变了就清掉浮动字；900ms 后再清一次。按住姿势的计时器按 `seriesId` 存，后一次按住取消前一次。

`dev/wallLabel.ts` 的 `labLockText`：没有价格返回 `''`，不要「解锁 0」。夹具里坏 JSON 写成 `'{oops'`。披风穿戴层的测试补上断言。

- [ ] **Step 5: 验证并提交**

```powershell
npm test
npm run typecheck
npm run build
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/home.spec.ts -g snack --update-snapshots
npx playwright test
```

Expected: 682 passed。入口约 149.7 KB。`three.module-*.js` 571.5 KB，文件名不是 `gl-`。截图 148 passed。只有 `app-shop-snack.png` 变了。

```powershell
git add <上面点名的路径>
git commit -m "feat: 收掉留给安卓阶段的小问题"
```

## 任务 2：真机插件，网页保持原样

**Files:**
- Modify: `package.json`、`package-lock.json`（先装，版本在任务 5 钉死）
- Modify: `src/native/storage.ts`、`haptics.ts`、`lifecycle.ts`
- Create: `src/native/shell.ts`
- Modify: `src/main.ts`、`tests/native.test.ts`、`tests/ui-boundary.test.ts`

- [ ] **Step 1: 安装**

```powershell
npm install @capacitor/core@9.0.0 @capacitor/preferences@9.0.2 @capacitor/haptics@9.0.0 @capacitor/app@9.0.2 @capacitor/status-bar@9.0.2 @capacitor/splash-screen@9.0.2
npm install -D @capacitor/cli@9.0.0 @capacitor/android@9.0.0
```

- [ ] **Step 2: 存档、震动、前后台**

`appStorage()`：`Capacitor.isNativePlatform()` 时用 `preferencesKV(Preferences)`，否则 `localStorageKV()`。`preferencesKV` 只调传入的 `get` / `set`。

`appHaptics()`：真机把 `light/medium/heavy` 映射到 `ImpactStyle`，插件抛错吞掉。网页仍用 `VIBRATE_MS`。

`watchAppVisibility`：真机听 `pause`（false）和 `resume`（true），不立刻回调当前状态。网页仍走 `visibilitychange`。

`prepareShell()`：不是真机就返回。真机上 `StatusBar.setOverlaysWebView({ overlay: true })`、`StatusBar.setStyle({ style: Style.Light })`、`SplashScreen.hide()`。失败只 `console.error('系统栏设置失败', err)`。

`main.ts`：`startApp(...).then(() => prepareShell()).catch(...)`。震动用 `appHaptics()`。

边界测试改成：native 的静态 import 只能是自己、`../src/save/storage` 或 `@capacitor/` 开头，并且 `@capacitor/` 的数量大于 0。

- [ ] **Step 3: 验证并提交**

Expected: 685 passed。入口 158.8 KB（比任务 1 多约 9 KB，是 Capacitor 运行时）。three 仍是 571.5 KB 的 `three.module-*.js`。另有四个很小的 `web-*.js`，那是插件的网页实现，里面没有 three。截图 148 passed。

```powershell
git commit -m "feat: 真机存档、震动和前后台走 Capacitor，网页保持原样"
```

## 任务 3：图标和启动图

**Files:**
- Create: `content-src/app/icon.jpg`（从选定的 1024×1024 橘猫图标复制，不要重编码）
- Create: `scripts/app-icons.ts`、`tests/app-icons.test.ts`
- Create: `content-src/app/res/**`（脚本生成）

- [ ] **Step 1: 生成**

`node scripts/app-icons.ts` 用 `scripts/lib/raster.ts` 的 `withChrome`。源图必须是 1024×1024，否则中文报错退出。

前景 PNG（带 alpha）：mdpi 108、hdpi 162、xhdpi 216、xxhdpi 324、xxxhdpi 432。画面缩到边长的 66/108，居中。

旧版 `ic_launcher.png` 和 `ic_launcher_round.png`：48、72、96、144、192。先铺 `#9CB597` → `#D1E8CE` 的竖直渐变，再画同样的 66/108 前景。两张 PNG 字节相同。

`drawable/splash.png`：1080×1920，填 `#FFF8F0`，源图 512px 居中。

XML：

```xml
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
```

`drawable/ic_launcher_background.xml` 是 `angle="270"` 的渐变，`startColor="#9CB597"`，`endColor="#D1E8CE"`。`ic_launcher_round.xml` 和 `ic_launcher.xml` 内容相同。

- [ ] **Step 2: 测试**

`tests/app-icons.test.ts` 读 PNG 头（签名 `89504e470d0a1a0a`，IHDR 宽高）和 XML 字符串。不要在测试里再开 Chrome。

Expected: 687 passed。截图仍是 148。入口大小不变。

```powershell
git commit -m "feat: 用本机 Chrome 生成安卓图标和启动图"
```

## 任务 4：安卓工程和调试包

**Files:**
- Create: `capacitor.config.ts`
- Create: `android/`（`npx cap add android` 之后按下面改）
- Modify: `.gitignore`

- [ ] **Step 1: 配置并生成**

`capacitor.config.ts`：`appId` `com.mengzhua.kahe`，`appName` `萌爪卡盒`，`webDir` `dist`，`allowMixedContent: false`。SplashScreen：`launchAutoHide: false`，`backgroundColor: '#FFF8F0'`，`androidScaleType: 'CENTER'`，`showSpinner: false`，`splashFullScreen: true`。

`.gitignore` 加上：

```
android/local.properties
android/.gradle/
android/**/build/
android/app/release/
*.jks
*.keystore
android/signing.properties
android/gradle/wrapper/*.zip
```

先 `npm run build`，再 `npx cap add android`。模板应是 minSdk 26、compileSdk/targetSdk 37、AGP 9.4.1、Gradle 9.8.2、Java 21。

- [ ] **Step 2: 改清单、版本、图标、包装器**

活动加上 `android:screenOrientation="portrait"`。删掉 `android.permission.INTERNET`。

`android/app/build.gradle` 的 `defaultConfig` 加上 `targetSdkVersion rootProject.ext.targetSdkVersion`，`versionName "0.1.0"`，`versionCode` 保持 1。签名块放在 `apply from: 'capacitor.build.gradle'` 之后，用 `android.signingConfigs.create('release')`。不要写 `signingConfigs.release { }`，AGP 9 没有这个动态方法。文件不存在时不要创建空的签名配置。

把 `content-src/app/res` 覆盖到 `android/app/src/main/res` 的同名 mipmap 和 `drawable/ic_launcher_background.xml`、`drawable/splash.png`。每张 `drawable-port-*` 和 `drawable-land-*` 的 `splash.png` 也换成这一张。删掉 `drawable-v24/ic_launcher_foreground.xml`（那是 Capacitor 的默认矢量）。

`values/ic_launcher_background.xml` 增加 `splash_background` `#FFF8F0`。`AppTheme.NoActionBarLaunch` 设置 `windowSplashScreenBackground`、`windowSplashScreenAnimatedIcon` 为 `@mipmap/ic_launcher`、`postSplashScreenTheme` 为 `AppTheme.NoActionBar`，并保留 `@drawable/splash`。

`gradle-wrapper.properties`：

```
distributionUrl=gradle-9.8.2-all.zip
networkTimeout=600000
retries=3
retryBackOffMs=2000
validateDistributionUrl=false
distributionSha256Sum=a1bb7e9651ef09e4cd9a62d471564e0ee23b5757e5f21fd7358d7cfc21018fdf
```

zip 放在 `android/gradle/wrapper/gradle-9.8.2-all.zip`，不提交。先试腾讯镜像 `https://mirrors.cloud.tencent.com/gradle/gradle-9.8.2-all.zip`，sha256 必须是上面这一串（264,652,692 字节）。不对就再试 `https://services.gradle.org/distributions/gradle-9.8.2-all.zip`。官方源在这台机器上会连接重置，不要把包装器的超时改回 10 秒然后干等。

`android/local.properties` 写 `sdk.dir=C:\\Users\\lenovo\\AppData\\Local\\Android\\Sdk`，不提交。

- [ ] **Step 3: 打调试包**

```powershell
$env:JAVA_HOME = "C:\Users\lenovo\AppData\Local\Programs\Microsoft\jdk-21.0.13.1+2"
$env:Path = "$env:JAVA_HOME\bin;" + $env:Path
.\android\gradlew.bat -p android assembleDebug
```

Expected: `BUILD SUCCESSFUL`。`android/app/build/outputs/apk/debug/app-debug.apk` 约 13.2 MB。`aapt dump badging`：包名 `com.mengzhua.kahe`，versionName `0.1.0`，versionCode `1`，sdkVersion `26`，targetSdkVersion `37`，没有 INTERNET，有 VIBRATE。`aapt dump xmltree` 里 `screenOrientation` 的值是 `(type 0x10)0x1`。

网页测试仍是 687 / 148（这一任务不改游戏 JS）。

```powershell
git add .gitignore capacitor.config.ts android
git commit -m "feat: 加上竖屏的安卓工程，打出调试包"
```

确认暂存区里没有 `local.properties`、没有 zip、没有 `build/`、没有 apk。

## 任务 5：脚本、签名发布包和检查

**Files:**
- Create: `scripts/lib/android-tool.ts`、`scripts/android.ts`、`tests/android-tool.test.ts`
- Modify: `package.json`、`package-lock.json`、`android/app/build.gradle`（若任务 4 的签名块还是 `release { }`，改成 `create('release')`）

- [ ] **Step 1: 纯逻辑**

`findJdk21`：`JAVA_HOME` 的 `release` 文件是 `JAVA_VERSION="21..."` 才用它，否则在 Microsoft 目录里找 `jdk-21*`。`findSdk`：`local.properties` 的 `sdk.dir` 优先，否则 `%LOCALAPPDATA%\Android\Sdk`。`parseBadging` 读包名、版本、sdk、权限、`application-label`。`assertApk` 要求包名、`0.1.0` / `1`、minSdk 26、targetSdk 37、应用名「萌爪卡盒」、没有 INTERNET、清单里有 portrait、资源表里有 `mipmap/ic_launcher:`、`mipmap/ic_launcher_round:`、`mipmap/ic_launcher_foreground:`、`drawable/splash:`（冒号避免 `ic_launcher` 误匹配 foreground）、体积小于 60×1024×1024。

发布包会把资源文件名缩短，不能用 `aapt list` 里的 `ic_launcher.png` 当证据。竖屏在 xmltree 里是 `(type 0x10)0x1`，不是字符串 `portrait`。

- [ ] **Step 2: 命令**

`package.json` 把 Capacitor 版本钉成不带 `^` 的 `9.0.0` / `9.0.2`，并加上：

```
android:sync
android:debug
android:release
android:check
```

都是 `node scripts/android.ts <子命令>`。`check` 还要一个 `debug` 或 `release`。

`scripts/android.ts` 的行为就是上面读到的实现：子进程的 `JAVA_HOME` 只设在 `env` 上。`keytool` 用 `spawnSync` 且 **不要** `shell: true`（PowerShell 会把 `-dname` 里的空格拆开）。密码不要写进失败日志。`dname` 用 `CN=Mengzhua, OU=Mengzhua, O=Mengzhua, C=CN`。密钥库 RSA 2048、别名 `mengzhua`、有效期 10000 天。`signing.properties` 的 `storeFile` 用正斜杠。

`debug` 和 `release` 先保证 Gradle zip 的 sha256，再 `npm run build`、`npx cap sync android`，然后 `gradlew.bat assembleDebug` 或 `assembleRelease`。`release` 在调用 Gradle 之前把 `MZ_KEYSTORE_DIR` 放进子进程环境。

- [ ] **Step 3: 打发布包**

排练：

```powershell
$env:MZ_KEYSTORE_DIR = Join-Path $env:TEMP 'mz-p8-keystore'
node scripts/android.ts check debug
node scripts/android.ts release
node scripts/android.ts check release
```

Expected:

```
debug APK 13.2 MB，包名 com.mengzhua.kahe，minSdk 26，targetSdk 37，无 INTERNET，竖屏
release APK 8.7 MB，包名 com.mengzhua.kahe，minSdk 26，targetSdk 37，无 INTERNET，竖屏
```

`%USERPROFILE%\.mengzhua` 仍然不存在。

网页：690 passed，截图 148。入口仍是 158.8 KB（这一任务不加游戏代码）。

```powershell
git commit -m "feat: 安卓调试包、签名发布包和安装包检查"
```

## 任务 6：返回键、安全区、帧率浮层和说明

**Files:**
- Create: `src/native/back.ts`、`src/ui/back.ts`、`src/ui/perf.tsx`
- Modify: `src/ui/boot.ts`、`src/ui/app.tsx`、`src/ui/screens/SettingsScreen.tsx`、`src/ui/ui.css`、`src/ui/screens/open/open.css`
- Modify: `README.md`、`docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md` §11
- Test: `tests/native-back.test.ts`、`tests/ui-perf.test.ts`

- [ ] **Step 1: 返回键**

`createBackPress()` 按决定 7 的顺序处理。根页用 `EXIT_WINDOW_MS = 2000` 和「再按一次退出」。`watchHardwareBack` 在非真机时返回空函数。`exitApp` 调 `App.exitApp()`。`installBackButton(store, now)` 在 `startApp` 里注册，`dispose` 时卸掉。

`parentRoute` 不要 import 界面模块。设置的 `back` 是对象就原样返回；款式的 `back` 是字符串就变成 `{ name }`；换装、商店、领养回到 `{ name: 'home' }`。`store.go` 在 `src/ui/back.ts` 里把这个对象看成 `Route`（运行时就是 store 自己给出去的路由）。

- [ ] **Step 2: 安全区和浮层**

`.mz-top` 的高度和上内边距加上 `env(safe-area-inset-top, 0px)`。`.mz-nav` 的高度和 `padding-bottom` 加上 `env(safe-area-inset-bottom, 0px)`，`box-sizing: border-box`。`.mz-body` 的底和 `.mz-open-ui` 的 `padding-bottom` 同样加上这个 inset。不要改 `.mz-app` 的 `inset`。

`tapVersion()` 累计 5 次翻转 `perfEnabled()`。`PerfHud` 默认不渲染。打开后用 `requestAnimationFrame` 每 500ms 更新一行 fps、一行帧毫秒、一行堆。挂在 `Shell` 里，`data-perf="on"`。设置页的版本行是原来的 `div.mz-row`，加上 `role="button"` 和 `onClick`，不要改成 `<button>`（截图会变）。

- [ ] **Step 3: 文档**

README 进度表第 8 行写成已完成：调试包 13.2 MB，发布包 8.7 MB，单测 693，截图 148。脚本一节加上四条 `android:*`，并写明密钥在 `%USERPROFILE%\.mengzhua\`，要备份，丢了不能给已安装的包升级。

设计文档 §11 末尾加实现注记：脚本自己找 JDK 21 和 SDK；两条 npm 命令和实测体积；竖屏、minSdk 26、targetSdk 37、无 INTERNET；状态栏和安全区；返回键；连点版本看帧率。写明没有在真机上测帧率。

- [ ] **Step 4: 验证并提交**

```powershell
npm test
npm run typecheck
npm run build
$env:MZ_VISUAL_PORT = '5287'
npx playwright test
npx playwright test
npm run test:visual:preview
```

Expected: 693 passed。入口 `160.7 KB`。three `571.5 KB` 且仍是 `three.module-*.js`。开盒 `38.3 KB`，展示墙 `9.3 KB`。截图 148，两遍都过，preview 也过。不要重拍基准图。

```powershell
git commit -m "feat: 返回键、安全区和帧率浮层，补上安卓说明"
```

最后：

```powershell
.\android\gradlew.bat -p android --stop
netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '
```

没有 LISTENING 才算停干净。

## 和设计文档不一致的地方

- §10.3 要求在中端机上测 60fps、低端不低于 30fps。没有模拟器，也没有接手机。计划用设置页里的帧率浮层，让人在自己的手机上看。代理没有读过这个数。
- §11 写的是 `npx cap sync` 然后 Gradle。实际入口是 `npm run android:debug` / `android:release`，里面包含构建、同步和找 JDK。
- 设计没写死要删 INTERNET。本阶段删了，离线包不需要。
- 设计没写返回键。本阶段按决定 7 做了。
- `alphaToCoverage`、Zzz 镜像、收紧穿过所有权、经济表快照：不做。见决定 3 和 14。
- Gradle 包装器不从 `services.gradle.org` 现拉。zip 的 sha256 和官方 9.8.2-all 一致，只是先放在包装器旁边。`validateDistributionUrl=false` 是因为相对路径过不了「必须是 services.gradle.org」的检查。

## 自检

- 入口从 149.0 KB 到 160.7 KB。多出来的是任务 1 的逻辑（约 0.7 KB）、Capacitor 运行时（约 9 KB）和返回键 / 浮层（约 1.9 KB）。three 的字节数没变。
- 曾把抗锯齿抽成 `src/three/gl.ts`，three 包被命名成 `gl-*.js`。计划要求判断只留在开盒文件里。
- 待机降帧如果写在 `stage.tick` 里，会跳过最后一次绘制，时钟测试的 `lastTime` 对不上。间隔做在 `RenderLoop` 上。
- 商店网格如果 `align-content: start`，换装和玩具截图会差大约 3%。只改非网格页面，只重拍零食。
- `charset.txt` 检出后是 CRLF，字体测试会失败。不要提交它，也不要 checkout。
- AGP 9 不能写 `android.signingConfigs.release { }`。用 `create('release')`。
- `keytool` 不能走 `shell: true`，`-dname` 的空格会被拆开。
- 发布包的 `aapt list` 里没有 `ic_launcher.png` 这个文件名。检查资源表。
- 调试包 13.2 MB，发布包 8.7 MB，都小于 60 MB。
- 边界测试允许 `@capacitor/*`，仍然禁止界面和 3D。`check-bundle` 没改。
- 排练的发布密钥在临时目录。用户主目录的 `.mengzhua` 没有被创建。
