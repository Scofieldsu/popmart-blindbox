# 萌爪卡盒 第 4 阶段：界面 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用 Preact 把游戏做成浏览器里能玩的样子。包括：
- App 外壳和底部五个入口（开盒 / 图鉴 / 展示墙 / 家 / 任务），设置在顶栏齿轮里；
- 启动时的存档说明和 WebView 检测；
- 开盒页：按需加载第 3 阶段的 3D 舞台，先存档再播动画，可以跳过，有震动，最后是结果页；
- 图鉴、款式详情、展示墙（先用 CSS 网格）、任务、设置，以及可复用的集齐庆祝弹窗；家先做占位页。

另外把第 2、3 阶段留下的卡片组件和开盒舞台补强项做掉，加上页面截图测试和一次生产包截图测试。

**Architecture:** 分三层。
1. `src/ui/store.ts` 是界面唯一的状态来源。
   - `dispatch(action)` 调纯函数的游戏动作（全项目只有它 import `engine/actions` 的值）。
   - 顺序是：算出新状态 → 等存档写完（`SaveQueue` 同一时间只写一次，最新的优先）→ 刷新界面。事件变成提示和庆祝弹窗。
   - 路由、当前系列、提示、对话框、庆祝弹窗和沉浸模式都在快照里。
2. `src/ui/model/` 是每页数据的纯函数：按钮文案、图鉴格子、版本标签、展示墙格子、签到格等。
   - 不 import preact、CSS、界面其他模块、`src/native/` 和 three。
   - 都在 Node 里单测。
3. `src/ui/components/` 和 `src/ui/screens/` 是 Preact 组件，样式照搬设计稿 `screens-v1.html`。
   - 开盒页一直挂着。它的 3D 舞台由 `screens/open/stage.ts` 动态 import，这是全项目唯一的动态 import。
   - `screens/open/flow.ts` 是开盒流程的状态机，在 Node 里用假舞台测。

另外：
- `src/native/` 封装震动、存储和前后台切换，第 8 阶段换成 Capacitor 插件。
- 开发版 App `dev/app.html` 用设计稿照片和固定存档（`?save=` 等参数），Playwright 在 390×844 下截页面图。

**Tech Stack:** Node 26、npm 11、TypeScript 7、Vite 8、Vitest 5、Preact 11、three 0.187、Playwright 1.65（本机 Chrome）都已经装好；本阶段不加依赖。

本计划是 8 个阶段中的第 4 个。第 1 阶段（游戏逻辑）、第 2 阶段（卡面渲染）和第 3 阶段（3D 开盒）已完成，当前（`0037fea`）446 个单测、64 个截图测试全绿。后续阶段都不在本计划范围内：
- 5：3D 展示墙。本阶段的 CSS 网格墙留下来，当它的 WebGL 降级版（设计文档 §9）。
- 6：宠物之家。换掉本阶段的「家」占位页，复用庆祝弹窗。
- 7：内容生产。正式照片、毛发图和字体子集。
- 8：Android 打包。Capacitor 的震动、存储和前后台事件。

**参考文档：**
- 设计文档 `docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`：
  - 卡面用途和效果层 §4.5；
  - 开盒页 §5.3、开盒流程 §5.4、动画时间轴 §5.5；
  - 图鉴 §6.1、款式详情 §6.2、集齐奖励 §6.3；
  - 展示墙 §7.1、离线累计 §7.3、其他收入 §7.4；
  - 技术架构 §8（目录 §8.2、模块边界 §8.3、数据流 §8.5）；
  - 错误处理 §9、测试 §10。
- 宠物设计文档 `docs/superpowers/specs/2026-12-01-mengzhua-pets-design.md` 的 §6.1（导航）和 §10（开发计划）：五个入口，「家」先做占位页，系列标签按 7 个以上设计，庆祝弹窗做成可复用组件。本阶段不做任何宠物功能，也不加 Q 版数据。
- 设计稿 `docs/superpowers/specs/2026-11-30-mengzhua-prototypes/screens-v1.html` 是画面的标准。本计划里的颜色、圆角、阴影和字号都照搬它的 CSS，但不引用这个文件本身。效果图是 `docs/images/screens.jpg`。

## Global Constraints

**界面和文案：**
- 游戏名「萌爪卡盒」。代码注释和用户可见的文案用中文，标识符用英文，测试名用中文。

**模块边界：**
- 第 1～3 阶段的约束仍然有效：
  - `src/engine/` 不访问 DOM，不调用 `Date.now()` 或 `Math.random()`；
  - `tests/cards-boundary.test.ts` 和 `tests/three-boundary.test.ts` 不放宽；
  - `src/three/` 里没有动态 `import(`。
- 本阶段的新规则由 `tests/ui-boundary.test.ts` 检查（Task 3 建，Task 4 加一项）：
  - `src/ui/` 对 `src/three/` 和 `three` 只能 `import type`。唯一的动态 import 是 `src/ui/screens/open/stage.ts` 里的 `import('../../../three/opening')`。
  - 只有 `src/ui/store.ts` 能 import `engine/actions` 的值。
  - `src/ui/model/` 不 import `preact`、CSS、`src/ui/` 的其他模块、`src/native/` 和 three，连 `import type` 也不行。所以 model 里用字面量类型（如 `'open' | 'wall' | 'dex'`），不用 store 的 `Tab`。
  - `src/native/` 只依赖自己和 `src/save/storage`；存档读写 `save/storage` 的值只在 `src/ui/boot.ts` 和 `src/native/storage.ts` 里 import。
  - 界面 TSX 里的 class 名不能和卡片组件、开盒舞台 CSS 里的 `.mz-*`、`.mzo-*` 类名重名。
- 生产包的入口包里不能有 three。`npm run build` 的最后一步 `scripts/check-bundle.mjs`（Task 5）检查这一条。
- 本阶段只在 `src/engine/` 加一个导出（Task 3 的 `nextCheckinIndex`），不改游戏规则和数值。`src/save/`、`src/content/`、`src/config/` 不改。

**命令和端口：**
- 测试命令：
  - `npm test`（Vitest）
  - `npm run typecheck`
  - `npm run build`
  - `npm run test:visual`（Playwright，本机 Chrome）
  - `npm run test:visual:preview`（Task 11 加，跑在生产包上）
- 端口：执行本计划时起的服务器都不用 5173 和 5199（用户可能开着别的开发服务器，Playwright 会直接复用占着 5199 的那个）。
  - 截图测试前先 `$env:MZ_VISUAL_PORT = '5287'`。
  - 手动看页面和截图用 5288。
  - 最后用 `netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '` 确认没有残留，没有输出才对。
- Vite 8 同一个项目同时只能开一个开发服务器。跑 `npm run test:visual` 前先关掉自己在 5288 开着的服务器，不然 Playwright 起的服务器会直接退出。

**进程：**
- 只停自己起的进程，并且按它自己的 PID 停（`Stop-Process -Id <pid>` 或 `taskkill /PID <pid> /T /F`）。
- 绝对不要按名字杀进程（不用 `Stop-Process -Name node`，也不杀所有 `vite` / `node` 进程），用户别处的开发服务器会被一起停掉。
- 手动起服务器的写法：

```powershell
$server = Start-Process node -ArgumentList 'node_modules/vite/bin/vite.js', '--port', '5288', '--strictPort' -PassThru -WindowStyle Hidden
# … 用完
taskkill /PID $server.Id /T /F
```

**Playwright 写法：**
- 开盒页一直挂着（只是藏起来），所以别的页面上的顶栏标题、爪爪币和系列标签在 DOM 里各有两份。定位这些元素要先限定到 `[data-screen="dex"]` 这样的页面根元素，否则会因为匹配到多个元素报 strict mode 错误。
- 透明度为 0 的元素 Playwright 仍算可见。沉浸模式（开盒动画和结果页）要查 `.mz-app` 有没有 `immersive` class，不要查导航是否隐藏。

**环境和提交：**
- Windows + PowerShell，Node 26、npm 11。每条 `npm` 命令都会打印 `npm warn Unknown env config "devdir"`，忽略。
- 直接在 `main` 分支上提交（用户已同意），每个任务提交一次。
- 只按明确的路径 `git add`，不用 `git add -A` 或 `git add .`。
- 提交说明用 `feat: …`、`chore: …` 这类格式。
- 不碰 `graphify-out/`（用户自己的未跟踪目录）和 `.superpowers/`。

## 本阶段的决定

**整体结构**

- **一个长期存在的开盒舞台（第 3 阶段终审 I-3）：**
  - 开盒页 `OpenScreen` 一直挂着，切到别的页只是藏起来并 `setPaused(true)`，舞台不随切页重建。
  - 每个舞台有一个 WebGL2 上下文和约 6 MB 的 PMREM，所以只建一个。
  - 「建 / 销毁约 10 次」的实验室检查是给每页一个舞台的方案准备的，这里用不上。
- **three 按需加载：**
  - `src/ui/screens/open/stage.ts` 是 `await import('../../../three/opening')`，其他地方只 `import type`。
  - 舞台建在自己的子宿主 `.mz-stage-host` 里，页面只定位外层（懒加载的 `opening.css` 在层叠里更靠后，`.mzo-stage` 的 `position` 会压过页面规则）。
  - three 打包后约 610 KB，`chunkSizeWarningLimit` 设为 700，免得每次构建都警告。
  - `scripts/check-bundle.mjs` 读 Vite 的 manifest，确认入口包和它静态引入的包里都没有 three，而按需包里有。
- **状态：** `Store` 是唯一的状态来源。
  - 派发顺序照设计文档 §8.5：算出新状态 → `await` 存档 → 刷新界面。
  - 写失败时新状态留在内存里（下一次动作会再写），并提示「保存失败」（§9）。
  - 有一个 `persist()`：启动时新开了局或换用了备份，马上写一次主存档。
  - 详情页的「分解重复」是一个 `breakDown` 动作带多张卡，其中一张不能分解就整批都不做。
  - 一次动作里同一来源的得币合成一条提示，比如「分解获得 +40 爪爪币」只弹一次。
- **存档写入队列（第 1 阶段终审 M-6）：**
  - `SaveQueue` 同一时间只有一次写入在跑（`writeSave` 先读主存档再写备份和主存档，两次交叠会把备份写乱）。
  - 写的过程中又来了新存档，只记住最新的一份。中间被跳过的那几次，调用方拿到的是最新那次写入的结果。
  - `save()` 不会 reject。
- **签到下标（第 1 阶段终审 R-1）：** `engine/daily.ts` 导出 `nextCheckinIndex(state)`（对循环长度取模）。签到动作和任务页都用它，旧存档里超出范围的下标不会让任务页出错。
- **原生能力：**
  - `src/native/haptics.ts` 现在用 `navigator.vibrate`（light 12 / medium 24 / heavy 40 毫秒），浏览器不支持时什么都不做。
  - `src/native/storage.ts` 现在是 localStorage。
  - `src/native/lifecycle.ts` 监听 `visibilitychange`：App 切到后台时先派发 `settleWall` 结算展示墙，再存档（§8.5）。
  - 第 8 阶段把这三个换成 Capacitor 的 Haptics、Preferences 和 App 插件，接口不变。

**外壳和导航**

- **导航（宠物设计文档 §6.1）：**
  - 底部五个入口：开盒 / 图鉴 / 展示墙 / 家 / 任务。原型 `screens-v1.html` 只有 4 个，以较新的宠物设计文档为准。
  - 「家」用新画的房子图标。
  - 设置从每页顶栏右边的齿轮进去（设置页自己不显示齿轮），返回回到打开它的那一页。
  - 款式详情和设置有返回按钮。
- **每页自己的顶栏：** 标题加爪爪币余额加齿轮。图鉴和开盒页的标题后面带「猫 ▾」动物切换，点开列出动物，现在只有猫能选，狗和小宠标着「即将推出」（§6.1）。
- **系列标签（宠物设计文档 §10）：**
  - 横向滑动，按 7 个以上系列设计，并且留了角标位（`badgeOf`）。第 6 阶段的 Q 版系列在这里挂「Q版」角标，本阶段没有 Q 版数据，所以不显示。
  - 标签文字是系列名去掉「系列」两个字：橘猫 / 布偶猫 / 英短蓝猫 / 暹罗猫。设计文档 §5.3 写的是「布偶 / 暹罗」，这里用了内容数据里的全名，见文末「和设计文档不一致的地方」。
- **任务红点：** 能签到，或者有做完没领的每日任务时，导航的「任务」上显示红点。
- **启动时的说明（§9）：**
  - 存档从备份恢复、两份都坏了新开一局、存档来自更新的版本，各弹一个说明框。
  - WebView 缺特性时提示更新 Android System WebView。
  - 多个说明排队一个一个弹。新玩家不弹（开盒页有提示）。
- **WebView 检测（第 2 阶段终审 I-3，§9 的四项）：**
  - 检查四项：容器查询单位、`@property`、`mask-composite`（或 `-webkit-` 版）、Canvas 锥形渐变。
  - 界面 CSS 没有用 `color-mix`、`:has()`、`@container` 查询、`dvh` 这些比容器查询单位更新的特性，所以清单不用加项。
  - 探测在 `src/ui/webview.ts`，判断是纯函数 `model/webview.ts`。
- **集齐庆祝弹窗（宠物设计文档 §10）：**
  - `CelebrationModal` 是可复用组件（卡图、标题、副标题、奖励行、按钮）。第 6 阶段的升级庆祝和「领养」按钮复用它。
  - `CelebrationHost` 按队列一个一个弹，沉浸模式（开盒动画和结果页）期间先不弹，等结果页关掉再弹。
- **设置页：** 「震动反馈」和「跳过开盒动画」两个开关，「关于」里是版本号。版本号是 `src/ui/version.ts` 的常量 `0.1.0`，和 `package.json` 一致，第 8 阶段打包时再统一来源。
- **照片：** 正式入口 `index.html` 用真的内容路径。第 7 阶段之前没有照片，卡面显示系列色占位。开发版 App `dev/app.html` 用设计稿里的 12 张 AI 照片（`dev/devAssets.ts`）。

**开盒页**

- **待机：**
  - 档位标签有这一档免费券时挂「券 ×N」角标，N 是当前张数。
  - 左右滑动换档（水平超过 40 像素，并且比竖直位移大）。
  - 按钮上方是保底进度「隐藏款保底：再开 N 盒必出」。
  - 新玩家（一张卡都没有、还有普通盒券）只在普通盒页显示「免费开 N 盒」的气泡（§7.4）。
- **舞台加载：**
  - 第一次 `setBox` 之前等字体（第 3 阶段终审 M-6，盒面上的系列名画在贴图上）。
  - 加载失败显示「开盒舞台没加载出来，点这里重试」。
  - GPU 上下文丢过（建的时候是 WebGL、现在是 2D）并且开盒页空闲时，自动重建回 3D。
- **系统开了「减少动态效果」：** 待机盒子用 `renderFrame` 画成静止的一帧，开盒当作「跳过开盒动画」。
- **开盒流程（§5.4）：** 状态机 `OpeningFlow`，状态是 `idle → busy → playing → result`。
  1. 点开盒先进沉浸模式（藏起顶栏和导航），然后派发 `openBox`，存档写完才拿结果。
  2. 画好正反两面卡面。
  3. `playOpening`，等 `done`。播放中点舞台任何地方都调 `run.skip()`。
  4. 显示结果页。
- **卡面延迟（第 3 阶段终审 Phase 4 readiness 第 3 条）：** 两张卡面在 `playOpening` 之前画好（命中缓存时几乎不花时间）。点开盒到摇晃之间的延迟留到第 8 阶段真机量，必要时再改成卡面晚到。
- **结果页：**
  - 透明叠在舞台上，舞台在后面恢复亮度（§5.5 的 3.4～4.6）。
  - DOM 大卡（可拖动、跟陀螺仪）放在 3D 卡片停住的位置（`debugCardRect` 放大 1.06 倍），换手时看不出来。
  - 卡片下方是款式名、「保底必出」标签、版本名和编号、系列名；新版本格挂「NEW」角标。
  - 三个按钮：「再开一次」「放上展示墙」（已在墙上就显示「已在展示墙」并置灰）「看图鉴」。右上角有 × 关闭。
  - × 在顶部 84px 处，避开舞台的结果标题（第 3 阶段终审 Phase 4 readiness 第 7 条）。
  - 结果页出来 1.2 秒后（`SETTLE_MS`，τ 约 4.6，亮度恢复完）`setPaused(true)`，舞台不再一直 60fps 地画（I-3）。
- **跳过动画：**
  - 「跳过开盒动画」开着，或者系统要求减少动态效果，或者卡面画不出来、舞台没加载好时，不播动画，直接显示「蒙版结果」。
  - 蒙版结果是深色蒙版加自己的结果标题，卡片居中，做一次简短翻面（§5.4.4）；减少动态效果时不翻。
- **放上展示墙：** 放到第一个空格，提示「已放上展示墙第 N 格」。墙满了就关掉结果页去展示墙，提示「展示墙没有空格了，先取下一张或解锁新格子」。
- **震动（§5.5，Phase 4 readiness 第 4 条）：**
  - `onCue` 接 `cueFeedback`：shake → medium、unlock → light、flash → heavy。
  - 设置里「震动反馈」关掉就不震。
  - 跳过时补发的 flash 照样震。

**图鉴和详情**

- **图鉴缩略图用卡面：**
  - 缩略图用卡面（5:7，设计文档 §4.5「图鉴缩略图」），不用 `screens-v1.html` 的方形照片，见文末「和设计文档不一致的地方」。
  - 已拥有的显示最好的那一张（版本越贵越好）；未拥有的常规款显示灰度半透明的日常版卡面加「未拥有」。
  - 未拥有的隐藏款用锁定卡面（紫色星空加跳动的问号，只有它开效果层），名字「隐藏款 ？？？」，点不开。
  - 缩略图不开效果层（§4.5）。
- **图鉴横幅：**
  - 显示下一个还没领的集齐奖励：先是「集齐日常版奖励：500 爪爪币 + 橘猫限定卡背」，再是「集齐全版本奖励：5,000 爪爪币 + 金色系列徽章」。
  - 全领了显示「集齐奖励已全部领取」，横幅加金色徽章（§6.3）。
- **款式详情：**
  - 默认选已拥有的最高版本。
  - 未拥有的版本显示这一版的灰色展示卡（日常版、闪耀银、烫金厚卡），下面写「未拥有」。
  - 同一版本多张时用「上一张 / 下一张」翻，排序是版本越贵越前，编号越小越前。
- **分解重复（§7.4）：**
  - 「分解重复」先弹确认框，然后一次分解这一款所有可分解的重复卡。
  - 每个变体留一张：留墙上那张，不然留最早拿到的。
  - 没有可分解的重复时按钮置灰，信息行写「没有可分解的重复」。
- **详情页放墙：** 放上展示墙和结果页一样（满了去展示墙）；已在墙上就是「从展示墙取下」。

**展示墙、任务**

- **展示墙先用 CSS 网格（§7.1 的 3D 墙在第 5 阶段）：**
  - 布局照搬 `screens-v1.html`：顶部收益卡（每小时产出、离线累计进度条、上限 8 小时、「收取 N」），3 列相框，每张卡头上是可收爪爪币的气泡，底部是加成标签。
  - 点任何一个气泡或「收取」，一次收全部（§7.1）。
  - 锁定格只有下一个能点。币够就弹确认框「花 X 爪爪币解锁第 N 格」，币不够就提示「还差 N 爪爪币」。
  - 点空格从底部弹出选卡面板：没上墙的卡按「款式 + 变体 + 编号」合并成一格，显示张数，按每小时产量从高到低排。
  - 点墙上的卡也弹面板：可以取下、看详情，或者直接选别的卡换上去。
- **任务页（`screens-v1.html` 没有这一页，按它的样式新设计）：**
  - 7 天签到一行，第 7 天是精品盒免费券。漏签不重置（§7.4）。
  - 签到按钮「签到领 +N 爪爪币」，签过以后是「今天已签到」。
  - 每日任务三行加「三项都完成」一行，每行有进度条、奖励和按钮。按钮是：领取 / 已领 / 去开盒 / 去收取 / 去分解，其中「去…」直接跳到对应的页。
  - 三项任务都做完（不用先领）就能领全勤奖励，和游戏逻辑一致。

**样式和测试**

- **样式：**
  - 照搬 `screens-v1.html` 的 CSS，图鉴格子按原型放大 1.3 倍。
  - `ui.css` 在 `app.tsx` 最后 import。
  - 全局按钮重置写成 `:where(.mz-app) button`，不占优先级。原来的 `.mz-app button` 会盖过各处按钮自己的字号和颜色，Task 8 改掉并重拍受影响的 8 张基准图。
- **卡片组件补强（第 2 阶段终审 M-5、M-7、M-9、M-10，第 2 阶段定下的「金箔遮罩挂载期间不释放」，第 3 阶段终审的「卡面在 effect 前被淘汰」）：**
  - 挂载期间占住卡面，缓存不淘汰它，金箔遮罩 URL 也不释放（`retainCardFace`）。
  - 命中缓存时同步取卡面，不闪骨架（`peekCardFace`）。
  - 图片加载后先 `img.decode()`。
  - 加 `data-state`（loading / ready / error）和读屏用的 `role="img"` + `aria-label`。
  - 没给背面时 `flipped` 不起作用。
  - 系统减少动态效果时关掉自动摆动和陀螺仪。
  - 陀螺仪基准按 4 秒时间常数慢慢跟上手机姿态。
  - `touch-action: none` 的说明写进 `interactive` 的注释：可滚动列表里的小卡（图鉴缩略图、选卡面板）都不开 `interactive`。
  - 新增 6 张卡面截图：两张翻到卡背、两张关掉效果层、一张出错、一张 DPR 3 的至尊卡。
- **开盒舞台补强（第 3 阶段终审 M-1、M-2、M-4、M-5、I-3）：**
  - 舞台时钟按帧间隔走（暂停或切后台回来不跳）。
  - 停着时 `setBox`、`playOpening`、`skip`、`reset` 也各画一帧。
  - `done` 说明结束原因（`'completed' | 'interrupted'`）。
  - `playOpening` 不抛错（建盒子失败时错误异步抛出，`done` 立刻是 interrupted）。
  - 三档盒子模型缓存（`TierShelf`），切档只换显示。
  - 开盒前预热着色器和卡面贴图（不预热的话，第一次开盒在 τ≈1.4 卡一下）。
  - `debugCardRect` 前 `camera.updateMatrixWorld()`；resize 时重取像素比。
  - 设计文档 §8.3 的 `done` 类型在 Task 11 同步改。
- **页面截图测试（§10.2）：**
  - 都在开发版 App 上拍，参数 `?now=fixed&seed=1`（时间固定在 2026-12-01 10:00，随机数种子固定），存档用固定的中期存档 `midGame`，视口 390×844、DPR 1。
  - 说明框和庆祝弹窗叠在「家」页上拍（开盒页的 3D 舞台不进这两张图）。
  - 新增基准图共 18 张：卡面 6 张，页面 12 张。
- **中期存档 `midGame`（`dev/fixtures.ts`）：**
  - 16 张卡 c1～c16。展示墙解锁 7 格，放了 6 张：`[c11, c13, c14, c6, c15, c16, 空]`。
  - 12,860 爪爪币，1 张精品盒券，橘猫保底已经 37。
  - 2.5 小时前结算过，此刻每小时 +342、可收 855。
  - 签到第 4 天，昨天签过；今天开了 2 盒，收取过 1 次（已领「收取」任务）。
  - 截图和交互测试都以它为准。
- **生产包截图测试（第 2 阶段终审 M-7）：**
  - `MZ_BUILD_DEV_PAGES=1 vite build` 把开发页也打包到 `dist-dev/`，`npm run test:visual:preview` 对 `vite preview` 跑全部截图测试。
  - 正常的 `npm run build` 和 `dist/` 不变。
  - DPR 3 和翻面截图在 Task 1 加。

**不在本阶段（原因）：**
- **恢复位入口：** 第 1 阶段终审说恢复位只写不读，需要的话做恢复入口。要不要做、做在哪（设置页？启动说明框里？）需要用户定，本计划不做。
- **`FACE_CACHE_CAPACITY` 定上限：** 要真机测内存，放到第 8 阶段。现在被占住的卡面不算在淘汰里，一页挂的卡超过 64 张也不会丢流光。
- **卡面延迟：** 第 8 阶段真机量，理由见上面「卡面延迟」。
- **实验室「建 / 销毁 10 次」检查：** 用一个长期舞台，不需要。
- **近景脚本 `dev/opening-closeup.mjs` 的报错处理：** 结果卡的大小按舞台卡片的位置定，没有再用这个脚本。
- **高 DPR 下 DOM 大卡偏软：** 第 3 阶段用户定了保持 600×840。详情页大卡宽 224 CSS px，结果卡最宽 240 CSS px，在 DPR 2.75 的手机上会略微放大。Task 1 加了 DPR 3 的截图，第 8 阶段真机上再看。
- **「第 6 / 7 阶段须带上」的各项：** 留在各自的阶段。
- **其他阶段的功能：** 3D 展示墙（第 5 阶段）、宠物之家和 Q 版系列（第 6 阶段）、正式照片（第 7 阶段）、Capacitor（第 8 阶段）。

## File Structure

| 文件 | 职责 |
|---|---|
| `src/cards/cache.ts`、`render.ts`、`art-state.ts`、`assets.ts`、`text.ts`、`tilt.ts`、`CardView.tsx` | （修改）占住和同步取卡面、`data-state`、读屏说明、图片解码、减少动态效果、陀螺仪慢校准 |
| `dev/shots.ts`、`dev/gallery.tsx`、`tests/visual/cards.spec.ts` | （修改）翻面、关效果层、出错、DPR 3 截图 |
| `src/three/opening/shelf.ts` | 三档盒子模型缓存 `TierShelf` |
| `src/three/opening/stage.ts`、`types.ts`、`boxViewer.ts`、`card3d.ts`、`index.ts`、`dev/opening.tsx` | （修改）时钟、停着重画、`done` 原因、不抛错、预热、矩阵和像素比 |
| `src/engine/daily.ts`、`src/engine/actions.ts` | （修改）`nextCheckinIndex` |
| `src/native/haptics.ts`、`storage.ts`、`lifecycle.ts` | 震动、存储、前后台的封装 |
| `src/ui/store.ts` | 状态、动作派发、提示、对话框、庆祝弹窗、路由 |
| `src/ui/saveQueue.ts`、`src/ui/feedback.ts` | 存档写入队列；开盒触感时刻 → 震动 |
| `src/ui/boot.ts`、`src/ui/app.tsx`、`src/ui/hooks.ts`、`src/ui/ui.css`、`src/ui/version.ts`、`src/ui/webview.ts`、`src/main.ts` | 启动、外壳、Preact 上下文和小 hook、全局样式、版本号、WebView 探测、正式入口 |
| `src/ui/components/*.tsx` | 顶栏、爪爪币、导航、图标、提示、对话框、庆祝弹窗、动物切换、系列标签 |
| `src/ui/model/*.ts` | 每页数据的纯函数：`format`、`notices`、`webview`、`home`、`open`、`result`、`dex`、`style`、`wall`、`tasks` |
| `src/ui/screens/open/*` | 开盒页：`OpenScreen`、`TierTabs`、`ResultView`、`flow.ts`（状态机）、`stage.ts`（按需加载）、`useStage.ts`、`open.css`、`result.css` |
| `src/ui/screens/*Screen.tsx`、`dex.css`、`style.css`、`wall.css`、`tasks.css` | 图鉴、详情、展示墙、家、任务、设置 |
| `scripts/check-bundle.mjs` | 生产包检查：three 不在入口包里 |
| `scripts/visual-preview.mjs` | 生产包截图测试 |
| `dev/app.html`、`dev/app.ts`、`dev/fixtures.ts` | 开发版 App 和固定存档 |
| `tests/ui-*.test.ts`、`tests/native.test.ts`、`tests/cards-retain.test.ts`、`tests/cards-view-props.test.ts`、`tests/three-shelf.test.ts` | 单测和界面模块边界 |
| `tests/visual/app-helpers.ts`、`tests/visual/{app,open,open-flow,dex,style,wall,tasks}.spec.ts` | 页面截图和交互测试 |
| `vite.config.ts`、`playwright.config.ts`、`package.json`、`.gitignore`、`README.md`、设计文档 §8.3 | （修改）开发页入口、分包、生产包截图测试、README 进度和试玩说明 |

**任务和预期测试数：**

| Task | 内容 | Vitest | Playwright |
|---|---|---|---|
| 1 | 卡片组件补强 | 467 | 70 |
| 2 | 开盒舞台补强 | 478 | 70 |
| 3 | 界面状态、存档队列、原生封装 | 508 | 70 |
| 4 | App 外壳、导航、启动、庆祝弹窗 | 533 | 83 |
| 5 | 开盒页待机（按需加载舞台、生产包检查） | 543 | 91 |
| 6 | 开盒流程和结果页 | 554 | 100 |
| 7 | 图鉴 | 561 | 103 |
| 8 | 款式详情（顺带修全局按钮样式） | 567 | 109 |
| 9 | 展示墙（CSS 网格） | 571 | 116 |
| 10 | 任务页 | 574 | 120 |
| 11 | 生产包截图测试、README、设计文档 §8.3 | 574 | 120 |

---

### Task 1: 卡片组件补强

**Files:**
- Modify: `src/cards/cache.ts`、`src/cards/render.ts`、`src/cards/art-state.ts`、`src/cards/assets.ts`、`src/cards/text.ts`、`src/cards/tilt.ts`、`src/cards/CardView.tsx`、`dev/shots.ts`、`dev/gallery.tsx`、`tests/visual/cards.spec.ts`
- Test: `tests/cards-retain.test.ts`、`tests/cards-view-props.test.ts`
- Create: `tests/visual/__screenshots__/win32/` 下 6 张基准图（`flip-daily-n`、`flip-shine-gold`、`nofx-shine-gold`、`nofx-tr-one`、`error`、`dpr3-tr-one`，第一次运行生成）

**Interfaces:**
- Consumes（第 2、3 阶段已有）：
  - `FaceCache<T>(capacity, onEvict)` 的 `get(key, make)`、`clear()`；
  - `getCardFace(face, deps?)`、`goldMaskUrl(art)`、`clearCardFaces()`、`FACE_CACHE_CAPACITY`（64）；
  - `artFor`、`maskFor`、`needsMask`；
  - `loadImageElement`；
  - `formatSerial`、`VARIANT_NAME`、`EDITION_NAME`；
  - `pointFromOrientation`、`idlePoint`；
  - `dev/shots.ts` 的 `SHOTS`、`SHOT_POINT`；
  - `tests/canvas-fake.ts` 的 `fakeCanvas`、`fakeImage`、`fakeTarget`。
- Produces:
  - `cache.ts`：`peek(key): T | undefined`、`retain(key)`、`release(key)`。被占住的 key 不淘汰（缓存可以暂时超出容量），放开后按最久没用的顺序淘汰；`clear()` 连被占住的也清掉，占用计数保留。
  - `render.ts`：`peekCardFace(face): FaceArt | null`、`retainCardFace(face): () => void`（返回的放开函数多次调用只放开一次）。
  - `art-state.ts`：
    - `artFor(stored, key, cached = null)`：存的结果对不上键时，用缓存里同一键已经画好的；
    - `type CardViewState = 'loading' | 'ready' | 'error'`、`SideStatus`、`viewState(front, back)`；
    - `cardClass({ interactive, flipped, hasBack })`。
  - `assets.ts`：`loadImageElement` 加载后先 `img.decode()`，解码失败照样用这张图。
  - `text.ts`：`faceLabel(face): string`（读屏说明）。
  - `tilt.ts`：`Orientation`、`recalibrate(rest, current, dt, tau = 4)`、`motionInputs({ idle, gyro }, reducedMotion)`。
  - `CardView`：
    - 根元素加 `role="img"`、`aria-label`、`data-state`；
    - 挂载期间占住正反面；
    - 没给背面时不翻；
    - 系统减少动态效果时不摆、不跟陀螺仪；
    - 光点没变的帧不写 CSS 变量。
  - `dev/shots.ts`：`VariantShot`、`VARIANT_SHOTS`、`BROKEN_FACE`；画廊 `?shot=error` 和四个变体截图。

- [ ] **Step 1: 写失败的测试 tests/cards-retain.test.ts**

```ts
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FaceCache } from '../src/cards/cache';
import { artFor } from '../src/cards/art-state';
import type { CardFace } from '../src/cards/face';
import { FACE_CACHE_CAPACITY, clearCardFaces, getCardFace, goldMaskUrl, peekCardFace, retainCardFace, type RenderDeps } from '../src/cards/render';
import { fakeCanvas } from './canvas-fake';

const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0));

describe('卡面缓存：占住与同步取', () => {
  const make = (v: string) => async () => v;

  it('被占住的项不淘汰，缓存可以暂时超出容量；放开后再按最久没用的顺序淘汰', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(2, v => evicted.push(v));
    cache.retain('a');
    await cache.get('a', make('A'));
    await cache.get('b', make('B'));
    await cache.get('c', make('C')); // a 被占住，淘汰的是 b
    await flush();
    expect(evicted).toEqual(['B']);
    cache.retain('c');
    cache.retain('d');
    await cache.get('d', make('D')); // a、c、d 都被占住：暂时 3 项
    await flush();
    expect(evicted).toEqual(['B']);
    expect(cache.size).toBe(3);
    cache.release('a');
    await flush();
    expect(evicted).toEqual(['B', 'A']);
    expect(cache.size).toBe(2);
  });

  it('同一 key 占两次要放开两次', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(1, v => evicted.push(v));
    cache.retain('a');
    cache.retain('a');
    await cache.get('a', make('A'));
    cache.release('a'); // 还占着一次
    await cache.get('b', make('B')); // 能淘汰的只有 b
    await flush();
    expect(evicted).toEqual(['B']);
    cache.release('a');
    await cache.get('c', make('C'));
    await flush();
    expect(evicted).toEqual(['B', 'A']);
  });

  it('peek 只给已经生成好的值，不改变淘汰顺序', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(2, v => evicted.push(v));
    let finish: (v: string) => void = () => {};
    const pending = cache.get('a', () => new Promise<string>(resolve => { finish = resolve; }));
    expect(cache.peek('a')).toBeUndefined();
    finish('A');
    await pending;
    expect(cache.peek('a')).toBe('A');
    await cache.get('b', make('B'));
    cache.peek('a');
    await cache.get('c', make('C')); // peek 没把 a 移到最新，淘汰的仍然是 a
    await flush();
    expect(evicted).toEqual(['A']);
    expect(cache.peek('a')).toBeUndefined();
  });

  it('生成失败后 peek 仍然是 undefined', async () => {
    const cache = new FaceCache<string>(2);
    await expect(cache.get('k', async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    await flush();
    expect(cache.peek('k')).toBeUndefined();
  });

  it('clear 连被占住的也清掉，但占用计数还在', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(1, v => evicted.push(v));
    cache.retain('a');
    await cache.get('a', make('A'));
    cache.clear();
    await flush();
    expect(evicted).toEqual(['A']);
    await cache.get('a', make('A2'));
    await cache.get('b', make('B'));
    await flush();
    expect(evicted).toEqual(['A', 'B']);
  });
});

describe('retainCardFace / peekCardFace', () => {
  const foil = (serial: number): CardFace => ({ kind: 'card', styleId: 'cat-orange-01', variant: 'shine_gold', serial });
  const plain = (serial: number): CardFace => ({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily', serial });
  let urls = 0;
  const deps: RenderDeps = {
    createCanvas: (width, height) => fakeCanvas(width, height).canvas,
    loadImage: async () => null,
    waitFonts: async () => {},
    toUrl: async () => `blob:mask-${++urls}`,
  };
  let revoke: MockInstance<(url: string) => void>;

  beforeEach(() => {
    urls = 0;
    clearCardFaces();
    revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });
  afterEach(async () => {
    clearCardFaces();
    await flush();
    revoke.mockRestore();
  });

  it(`占住的金箔卡面再请求 ${FACE_CACHE_CAPACITY} 多张别的卡面也不淘汰，遮罩 URL 一直有效；放开后轮到它才释放`, async () => {
    const release = retainCardFace(foil(1));
    const gold = await getCardFace(foil(1), deps); // 最老的一张
    expect(await goldMaskUrl(gold)).toBe('blob:mask-1');
    for (let i = 0; i < FACE_CACHE_CAPACITY + 5; i++) await getCardFace(plain(100 + i), deps);
    await flush();
    expect(revoke).not.toHaveBeenCalled();
    expect(peekCardFace(foil(1))).toBe(gold);
    expect(await goldMaskUrl(gold)).toBe('blob:mask-1');
    release();
    release(); // 多调一次不会多放开
    await flush();
    expect(revoke).not.toHaveBeenCalled(); // 占住的也算在容量里，放开时没有超出，不用淘汰
    await getCardFace(plain(999), deps); // 再来一张：最老的金箔卡面被淘汰
    await flush();
    expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:mask-1']);
    expect(peekCardFace(foil(1))).toBeNull();
  });

  it('peekCardFace：画好之前是 null，画好之后同步拿到同一张', async () => {
    expect(peekCardFace(plain(1))).toBeNull();
    const pending = getCardFace(plain(1), deps);
    expect(peekCardFace(plain(1))).toBeNull();
    const art = await pending;
    expect(peekCardFace(plain(1))).toBe(art);
  });

  it('artFor：存的结果对不上键时，用缓存里同一键已经画好的卡面（不闪骨架）', async () => {
    const art = await getCardFace(plain(1), deps);
    const other = await getCardFace(plain(2), deps);
    expect(artFor(null, art.key, peekCardFace(plain(1)))).toBe(art);
    expect(artFor({ key: other.key, value: other }, art.key, art)).toBe(art);
    expect(artFor(null, art.key, other)).toBe('loading'); // 键不一致的缓存值不算
    expect(artFor({ key: art.key, value: 'error' }, art.key, art)).toBe('error'); // 本次尝试的结果优先
    expect(artFor(null, null, art)).toBeNull();
  });
});
```

- [ ] **Step 2: 写失败的测试 tests/cards-view-props.test.ts**

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardClass, viewState, type ArtState } from '../src/cards/art-state';
import { loadImageElement } from '../src/cards/assets';
import { faceLabel } from '../src/cards/text';
import { motionInputs, recalibrate } from '../src/cards/tilt';

const art = { key: 'a' } as unknown as ArtState;
const side = (a: ArtState | null, maskSettled = true) => ({ art: a, maskSettled });

describe('卡片状态 data-state', () => {
  it('正面画好、遮罩有结果 → ready；没有背面时只看正面', () => {
    expect(viewState(side(art), null)).toBe('ready');
    expect(viewState(side(art, false), null)).toBe('loading');
    expect(viewState(side('loading'), null)).toBe('loading');
  });

  it('给了背面时两面都好才 ready', () => {
    expect(viewState(side(art), side('loading'))).toBe('loading');
    expect(viewState(side(art), side(art, false))).toBe('loading');
    expect(viewState(side(art), side(art))).toBe('ready');
  });

  it('任何一面画失败 → error', () => {
    expect(viewState(side('error'), null)).toBe('error');
    expect(viewState(side(art), side('error'))).toBe('error');
    expect(viewState(side('loading'), side('error'))).toBe('error');
  });
});

describe('卡片 class', () => {
  it('有背面才翻面，没给背面时 flipped 不起作用', () => {
    expect(cardClass({ interactive: false, flipped: true, hasBack: true })).toBe('mz-card mz-flipped');
    expect(cardClass({ interactive: false, flipped: true, hasBack: false })).toBe('mz-card');
    expect(cardClass({ interactive: true, flipped: false, hasBack: true })).toBe('mz-card mz-interactive');
  });
});

describe('读屏说明 faceLabel', () => {
  it('卡片写款式名、变体名和收藏编号', () => {
    expect(faceLabel({ kind: 'card', styleId: 'cat-orange-02', variant: 'shine_gold', serial: 23 })).toBe('歪头杀 · 闪耀版 · 金色限量 23/50');
    expect(faceLabel({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily' })).toBe('揣手面包 · 日常版');
  });

  it('锁定隐藏款和卡背', () => {
    expect(faceLabel({ kind: 'locked', seriesId: 'cat-orange' })).toBe('橘猫系列隐藏款 · 还没开出');
    expect(faceLabel({ kind: 'back', edition: 'shine', rarity: 'n' })).toBe('卡背 · 闪耀版');
    expect(faceLabel({ kind: 'back', edition: 'daily', rarity: 'n', seriesId: 'cat-british' })).toBe('卡背 · 英短蓝猫系列限定 · 日常版');
  });

  it('查不到内容时不抛错', () => {
    expect(faceLabel({ kind: 'card', styleId: 'cat-orange-99', variant: 'daily' })).toBe('卡片');
  });
});

describe('动效输入', () => {
  it('减少动态效果时关掉自动摆动和陀螺仪', () => {
    expect(motionInputs({ idle: true, gyro: true }, true)).toEqual({ idle: false, gyro: false });
    expect(motionInputs({ idle: true, gyro: false }, false)).toEqual({ idle: true, gyro: false });
  });

  it('陀螺仪基准按时间常数慢慢跟上当前姿态', () => {
    const rest = { beta: 40, gamma: 0 };
    const now = { beta: 60, gamma: 10 };
    expect(recalibrate(rest, now, 0)).toEqual(rest);
    const one = recalibrate(rest, now, 4, 4); // 一个时间常数走完约 63%
    expect(one.beta).toBeCloseTo(40 + 20 * (1 - Math.exp(-1)), 6);
    expect(one.gamma).toBeCloseTo(10 * (1 - Math.exp(-1)), 6);
    let r = rest;
    for (let i = 0; i < 60 * 30; i++) r = recalibrate(r, now, 1 / 60); // 30 秒后基本追上
    expect(r.beta).toBeCloseTo(60, 1);
    expect(recalibrate(rest, now, -1)).toEqual(rest); // 时间倒退时不动
  });
});

describe('loadImageElement', () => {
  class FakeImage {
    static decodeResult: 'ok' | 'fail' | 'none' = 'ok';
    static decoded = 0;
    decoding = '';
    naturalWidth = 768;
    naturalHeight = 1024;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    decode?: () => Promise<void>;
    constructor() {
      if (FakeImage.decodeResult !== 'none') {
        this.decode = () => {
          FakeImage.decoded++;
          return FakeImage.decodeResult === 'ok' ? Promise.resolve() : Promise.reject(new Error('decode'));
        };
      }
    }
    set src(url: string) {
      setTimeout(() => (url === 'bad' ? this.onerror?.() : this.onload?.()), 0);
    }
  }

  afterEach(() => vi.unstubAllGlobals());

  it.each(['ok', 'fail', 'none'] as const)('加载完先解码再交出图片（解码结果：%s）', async result => {
    FakeImage.decodeResult = result;
    FakeImage.decoded = 0;
    vi.stubGlobal('Image', FakeImage);
    const img = await loadImageElement('a.webp');
    expect(img).toMatchObject({ width: 768, height: 1024 });
    expect(FakeImage.decoded).toBe(result === 'none' ? 0 : 1);
  });

  it('加载失败返回 null', async () => {
    vi.stubGlobal('Image', FakeImage);
    expect(await loadImageElement('bad')).toBeNull();
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/cards-retain.test.ts tests/cards-view-props.test.ts`
Expected: FAIL，`Tests  19 failed | 2 passed (21)`。
- `cards-retain` 的 8 个测试全部失败（`cache.retain is not a function`、`cache.peek is not a function`、`retainCardFace is not a function`、`peekCardFace is not a function`）。
- `cards-view-props` 13 个里 11 个失败（如 `viewState is not a function`）。

- [ ] **Step 4: 改 src/cards/cache.ts**

改完是：

```ts
/**
 * 卡面缓存：同一 key 并发请求只生成一次；超过容量淘汰最久没用、并且没有被占住的；生成失败不缓存。
 * 正在显示的卡用 retain / release 占住自己的 key，挂载期间不会被淘汰，所以一页挂的卡超过容量时缓存会暂时超出容量
 */
export class FaceCache<T> {
  private readonly entries = new Map<string, Promise<T>>();
  /** 已经生成好的值：peek 同步取 */
  private readonly values = new Map<string, T>();
  /** key → 占住它的次数（retain 次数减 release 次数） */
  private readonly pins = new Map<string, number>();
  private readonly capacity: number;
  private readonly onEvict: ((value: T) => void) | undefined;

  constructor(capacity: number, onEvict?: (value: T) => void) {
    this.capacity = capacity;
    this.onEvict = onEvict;
  }

  get size(): number {
    return this.entries.size;
  }

  get(key: string, make: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit) {
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit;
    }
    const p = make();
    this.entries.set(key, p);
    p.then(
      value => {
        if (this.entries.get(key) === p) this.values.set(key, value);
      },
      () => {
        if (this.entries.get(key) === p) this.entries.delete(key);
      },
    );
    this.trim();
    return p;
  }

  /** 已经生成好的值；还在生成、生成失败或不在缓存里时为 undefined。不改变淘汰顺序 */
  peek(key: string): T | undefined {
    return this.values.get(key);
  }

  /** 占住 key（可以在它进缓存之前占）：被占住的不会被淘汰 */
  retain(key: string): void {
    this.pins.set(key, (this.pins.get(key) ?? 0) + 1);
  }

  /** 放开一次；没人占了以后，超出容量的部分按最久没用的顺序淘汰 */
  release(key: string): void {
    const n = (this.pins.get(key) ?? 0) - 1;
    if (n > 0) this.pins.set(key, n);
    else this.pins.delete(key);
    this.trim();
  }

  /** 全部淘汰（包括被占住的）；占用计数保留，之后再进缓存的同一 key 仍然算被占住 */
  clear(): void {
    for (const key of [...this.entries.keys()]) this.evict(key);
  }

  private trim(): void {
    if (this.entries.size <= this.capacity) return;
    for (const key of [...this.entries.keys()]) {
      if (this.entries.size <= this.capacity) return;
      if (!this.pins.has(key)) this.evict(key);
    }
  }

  private evict(key: string): void {
    const p = this.entries.get(key);
    this.entries.delete(key);
    this.values.delete(key);
    if (p && this.onEvict) p.then(this.onEvict, () => {});
  }
}
```

- [ ] **Step 5: 改 src/cards/render.ts**

改完是：

```ts
import { loadCardAssets, loadImageElement, memoLoader, type ImageLoader } from './assets';
import { FaceCache } from './cache';
import { faceKey, resolveFace, type CardFace } from './face';
import { waitForCardFonts } from './fonts';
import {
  CARD_H, CARD_W, FULL, LOCKED_EFFECTS, backEffects, backLayout, effectsOf, layoutOf,
  type CardLayout, type EffectSpec, type FrameKind,
} from './layout';
import { paintBack, paintCard, paintLocked, type PaintTarget } from './paint';
import { roundRectPath } from './paint/common';

/** 画好的一面：静态卡面画布 + DOM 效果层要用的信息 */
export interface FaceArt {
  readonly key: string;
  /**
   * 600×840 卡面；第 3、5 阶段直接当 three.js 贴图。
   * 它是缓存里共享的同一张画布：只能复制或当贴图用，不能往上画
   */
  readonly canvas: HTMLCanvasElement;
  /** 正面的卡框；锁定卡和卡背为 null */
  readonly frame: FrameKind | null;
  /** 和效果表一样是全局共享的表项，只读 */
  readonly layout: Readonly<CardLayout>;
  readonly effects: Readonly<EffectSpec>;
  /**
   * 金箔遮罩画布（金箔元素的白色剪影），只有带金箔流光的卡有。
   * 和 canvas 一样只能复制或当贴图用；DOM 流光层要的 URL 用 goldMaskUrl(art) 按需生成
   */
  readonly goldMask: HTMLCanvasElement | null;
  /** 毛发图 URL（毛发视差层用），缺图时为 null */
  readonly furUrl: string | null;
  /** 照片缺失，照片窗画的是占位 */
  readonly placeholder: boolean;
}

/** 浏览器相关的依赖，测试时换成假的 */
export interface RenderDeps {
  createCanvas: (width: number, height: number) => HTMLCanvasElement;
  loadImage: ImageLoader;
  waitFonts: () => Promise<void>;
  /** 金箔遮罩画布 → 可以给 CSS mask-image 用的 URL */
  toUrl: (canvas: HTMLCanvasElement) => Promise<string>;
}

export const browserDeps: RenderDeps = {
  createCanvas: (width, height) => Object.assign(document.createElement('canvas'), { width, height }),
  loadImage: memoLoader(loadImageElement),
  waitFonts: waitForCardFonts,
  toUrl: canvas => new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('gold mask toBlob failed'))));
  }),
};

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d unavailable');
  return ctx;
}

/** 画一面，不缓存。照片缺失时画占位，不会因为缺图失败 */
export async function renderCardFace(face: CardFace, deps: RenderDeps): Promise<FaceArt> {
  const r = resolveFace(face);
  const frame = r.kind === 'card' ? r.frame : null;
  const layout = r.kind === 'card' ? layoutOf(r.frame) : r.kind === 'locked' ? layoutOf('hidden') : backLayout(r.edition, r.rarity);
  const effects = r.kind === 'card' ? effectsOf(r.frame) : r.kind === 'locked' ? LOCKED_EFFECTS : backEffects(r.edition);
  const assets = r.kind === 'card'
    ? await loadCardAssets(r.series, r.style, layout.fur !== null, deps.loadImage)
    : { photo: null, fur: null, furUrl: null };
  await deps.waitFonts();
  const canvas = deps.createCanvas(CARD_W, CARD_H);
  const goldCanvas = effects.shimmer ? deps.createCanvas(CARD_W, CARD_H) : null;
  const target: PaintTarget = { ctx: context2d(canvas), gold: goldCanvas ? context2d(goldCanvas) : null };
  for (const ctx of [target.ctx, target.gold]) {
    if (!ctx) continue;
    roundRectPath(ctx, FULL, layout.radius);
    ctx.clip();
  }
  if (r.kind === 'card') {
    paintCard(target, { series: r.series, style: r.style, variant: r.variant, serial: r.serial, frame: r.frame, layout, photo: assets.photo, fur: assets.fur });
  } else if (r.kind === 'locked') {
    paintLocked(target, { series: r.series, layout });
  } else {
    paintBack(target, { edition: r.edition, series: r.series, layout });
  }
  const art: FaceArt = {
    key: faceKey(face),
    canvas,
    frame,
    layout,
    effects,
    goldMask: goldCanvas,
    furUrl: assets.furUrl,
    placeholder: r.kind === 'card' && assets.photo === null,
  };
  if (goldCanvas) encoders.set(art, deps.toUrl);
  return art;
}

/** 每张带遮罩的卡面用哪个 toUrl 编码（画它的那套依赖） */
const encoders = new WeakMap<FaceArt, RenderDeps['toUrl']>();
/** 已经开始生成的遮罩 URL：每张卡面只编码一次 */
const maskUrls = new WeakMap<FaceArt, Promise<string | null>>();
/** 已被缓存淘汰的卡面：URL 已释放，不再生成新的（否则没人释放） */
const evicted = new WeakSet<FaceArt>();

/**
 * 金箔遮罩的 blob URL（给 CSS mask-image 用），第一次调用时才编码，之后返回同一个 Promise。
 * 没有遮罩、编码失败、或卡面已被缓存淘汰时得到 null；不会 reject，也不打日志（只是没有流光层）
 */
export function goldMaskUrl(art: FaceArt): Promise<string | null> {
  const known = maskUrls.get(art);
  if (known) return known;
  const encode = encoders.get(art);
  if (!art.goldMask || !encode || evicted.has(art)) return Promise.resolve(null);
  const p = encode(art.goldMask).catch(() => null);
  maskUrls.set(art, p);
  return p;
}

/** 淘汰时释放已经生成（或正在生成）的 URL；没请求过 URL 的卡面什么都不用做 */
function releaseMask(art: FaceArt): void {
  evicted.add(art);
  const p = maskUrls.get(art);
  if (!p) return;
  maskUrls.delete(art);
  void p.then(url => {
    if (url) URL.revokeObjectURL(url);
  });
}

/** 卡面缓存容量；每张约 1.9 MiB 画布。被占住的卡面不算在淘汰里，真机内存预算在第 8 阶段测后定 */
export const FACE_CACHE_CAPACITY = 64;

const cache = new FaceCache<FaceArt>(FACE_CACHE_CAPACITY, releaseMask);

/**
 * 取一面（带缓存）：同一张卡并发请求只画一次，最多缓存 FACE_CACHE_CAPACITY 张（被占住的除外）。
 * 缓存只按卡面 key，所以 `deps` 只在缓存未命中时才用到
 */
export function getCardFace(face: CardFace, deps: RenderDeps = browserDeps): Promise<FaceArt> {
  return cache.get(faceKey(face), () => renderCardFace(face, deps));
}

/** 已经画好的这一面（同步取，不排队）；还没画好、画失败或已被淘汰时为 null。CardView 命中缓存时用它，免掉一帧骨架 */
export function peekCardFace(face: CardFace): FaceArt | null {
  return cache.peek(faceKey(face)) ?? null;
}

/**
 * 占住这一面：占住期间不会被缓存淘汰，金箔遮罩 URL 也不会被释放（CardView 挂载期间占住自己的正反面）。
 * 可以在 getCardFace 之前调用；返回放开的函数，多次调用只放开一次
 */
export function retainCardFace(face: CardFace): () => void {
  const key = faceKey(face);
  cache.retain(key);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    cache.release(key);
  };
}

/** 清空卡面缓存并释放已生成的金箔遮罩 URL */
export function clearCardFaces(): void {
  cache.clear();
}
```

- [ ] **Step 6: 改 src/cards/art-state.ts**

改完是：

```ts
import type { FaceArt } from './render';

export type ArtState = FaceArt | 'loading' | 'error';

/** 结果连同它所属的卡面键一起存，换卡后旧结果就不会被误认成新卡面 */
export interface StoredArt {
  key: string;
  value: FaceArt | 'error';
}

/**
 * 渲染时派生：没有卡面 → null；键对得上 → 存的结果；否则看缓存里有没有已经画好的（cached，同步取到就不显示骨架），
 * 都没有就是加载中
 */
export function artFor(stored: StoredArt | null, key: string | null, cached: FaceArt | null = null): ArtState | null {
  if (key === null) return null;
  if (stored !== null && stored.key === key) return stored.value;
  return cached !== null && cached.key === key ? cached : 'loading';
}

/** 换键（effect 清理）时丢掉失败结果，换回该卡面会重新从 loading 开始重试；成功的卡面对原键仍然正确，保留复用 */
export function forgetError(stored: StoredArt | null): StoredArt | null {
  return stored !== null && stored.value === 'error' ? null : stored;
}

/** 这一面要不要金箔遮罩 URL：画好了、带金箔流光、有遮罩画布，并且挂了效果层 */
export function needsMask(art: ArtState | null, effects: boolean): art is FaceArt {
  return effects && art !== null && typeof art === 'object' && art.effects.shimmer && art.goldMask !== null;
}

/** 遮罩 URL 的结果连同它所属的卡面一起存 */
export interface StoredMask {
  art: FaceArt;
  url: string | null;
}

/** 渲染时派生遮罩状态：不需要遮罩 → 已就绪；结果属于当前卡面 → 已就绪（url 可能是 null，表示编码失败）；否则还在等 */
export function maskFor(stored: StoredMask | null, art: ArtState | null, effects: boolean): { url: string | null; settled: boolean } {
  if (!needsMask(art, effects)) return { url: null, settled: true };
  return stored !== null && stored.art === art ? { url: stored.url, settled: true } : { url: null, settled: false };
}

/** 卡片整体的状态（写在 data-state 上）：任一面画失败 → error；正面（和给了的背面）连同遮罩都好了 → ready；否则 loading */
export type CardViewState = 'loading' | 'ready' | 'error';

export interface SideStatus {
  art: ArtState | null;
  maskSettled: boolean;
}

export function viewState(front: SideStatus, back: SideStatus | null): CardViewState {
  if (front.art === 'error' || back?.art === 'error') return 'error';
  const ok = (s: SideStatus) => s.art !== null && typeof s.art === 'object' && s.maskSettled;
  return ok(front) && (back === null || ok(back)) ? 'ready' : 'loading';
}

/** 根元素的 class：没有背面时不翻（翻过去只会看到一片空白） */
export function cardClass(o: { interactive: boolean; flipped: boolean; hasBack: boolean }): string {
  return `mz-card${o.interactive ? ' mz-interactive' : ''}${o.flipped && o.hasBack ? ' mz-flipped' : ''}`;
}
```

- [ ] **Step 7: 改 src/cards/assets.ts**

改完是：

```ts
import type { Series, Style } from '../content/types';

/** 解码好的图片 */
export interface CardImage {
  source: CanvasImageSource;
  width: number;
  height: number;
}

/** 加载一张图；失败返回 null（缺图是正常情况，不抛错） */
export type ImageLoader = (url: string) => Promise<CardImage | null>;

/** 内容路径（如 assets/content/cat/orange/01.webp）→ 可以加载的 URL */
export type AssetResolver = (path: string) => string;

export const defaultResolve: AssetResolver = path => `${import.meta.env.BASE_URL}${path}`;

let resolver: AssetResolver = defaultResolve;

/**
 * 换资源解析方式（开发画廊用设计稿照片顶替）；传 null 恢复默认。
 * 只能在启动时、第一次 getCardFace 之前配置一次：它不会让已缓存的卡面和已加载的图片失效
 */
export function setAssetResolver(r: AssetResolver | null): void {
  resolver = r ?? defaultResolve;
}

export function resolveAsset(path: string): string {
  return resolver(path);
}

/** 加载完先在后台解码（img.decode），画卡面时 drawImage 不用在主线程上解码；解码失败照样用这张图 */
export const loadImageElement: ImageLoader = url => new Promise(resolve => {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const done = () => resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight });
    if (typeof img.decode === 'function') img.decode().then(done, done);
    else done();
  };
  img.onerror = () => resolve(null);
  img.src = url;
});

/** 同一 URL 只加载一次（成功和失败都记住）；加载函数抛错当作失败 */
export function memoLoader(load: ImageLoader): ImageLoader {
  const cache = new Map<string, Promise<CardImage | null>>();
  return url => {
    let p = cache.get(url);
    if (!p) {
      p = load(url).catch(() => null);
      cache.set(url, p);
    }
    return p;
  };
}

export interface CardAssets {
  photo: CardImage | null;
  fur: CardImage | null;
  /** 毛发图加载成功时的 URL（DOM 毛发视差层用），否则 null */
  furUrl: string | null;
}

/** 加载一张卡要用的照片和（需要时）毛发图，两张并行 */
export async function loadCardAssets(series: Series, style: Style, needFur: boolean, load: ImageLoader): Promise<CardAssets> {
  const photoUrl = resolveAsset(style.image);
  const furUrl = needFur ? resolveAsset(series.furImage) : null;
  const [photo, fur] = await Promise.all([load(photoUrl), furUrl ? load(furUrl) : Promise.resolve(null)]);
  return { photo, fur, furUrl: fur ? furUrl : null };
}
```

- [ ] **Step 8: 改 src/cards/text.ts**

改完是：

```ts
import { ECONOMY } from '../config/economy';
import { getSeries, getStyle } from '../content';
import type { Edition, Rarity, Style, Variant } from '../content/types';
import type { CardFace } from './face';

export const RARITY_BADGE: Record<Rarity, string> = { n: '★ 普通', r: '★★ 稀有', sp: '✦ 隐藏' };

export const EDITION_NAME: Record<Edition, string> = { daily: '日常版', shine: '闪耀版', treasure: '珍藏版' };

export const VARIANT_NAME: Record<Variant, string> = {
  daily: '日常版',
  shine_silver: '闪耀版 · 银色折射',
  shine_gold: '闪耀版 · 金色限量',
  tr_base: '珍藏版 · 烫金厚卡',
  tr_fur: '珍藏版 · 毛毛卡',
  tr_auto: '珍藏版 · 爪印签名卡',
  tr_one: '珍藏版 · 至尊 1/1',
};

/** 款式编号：常规款 No.01，隐藏款「隐藏款」 */
export function styleNoLabel(style: Style): string {
  return style.rarity === 'sp' ? '隐藏款' : `No.${String(style.no).padStart(2, '0')}`;
}

/** 收藏编号文字，按上限位数补零（23/50、08/25）；至尊每款只有一张，固定写 1 / 1；没有编号的变体返回 null */
export function formatSerial(variant: Variant, serial: number | undefined): string | null {
  if (variant === 'tr_one') return '1 / 1';
  const max = ECONOMY.serialMax[variant];
  if (max === undefined || serial === undefined) return null;
  return `${String(serial).padStart(String(max).length, '0')}/${max}`;
}

/** 读屏用的卡片说明（CardView 的 aria-label），如「歪头杀 · 闪耀版 · 金色限量 23/50」；查不到内容数据时只写「卡片」，不抛错 */
export function faceLabel(face: CardFace): string {
  switch (face.kind) {
    case 'card': {
      const found = getStyle(face.styleId);
      if (!found) return '卡片';
      const serial = formatSerial(face.variant, face.serial);
      return `${found.style.name} · ${VARIANT_NAME[face.variant]}${serial ? ` ${serial}` : ''}`;
    }
    case 'locked':
      return `${getSeries(face.seriesId)?.name ?? ''}隐藏款 · 还没开出`;
    case 'back': {
      const series = face.seriesId ? getSeries(face.seriesId) : undefined;
      return series ? `卡背 · ${series.name}限定 · ${EDITION_NAME[face.edition]}` : `卡背 · ${EDITION_NAME[face.edition]}`;
    }
  }
}

/** 量文字宽度：(文字, 字号) → 像素宽 */
export type Measure = (text: string, size: number) => number;

/** 一行放不下时先按 1px 缩小字号，缩到 minSize 还放不下就截断并加「…」 */
export function fitText(measure: Measure, text: string, maxWidth: number, size: number, minSize: number): { text: string; size: number } {
  let s = size;
  while (s > minSize && measure(text, s) > maxWidth) s -= 1;
  s = Math.max(s, minSize);
  if (measure(text, s) <= maxWidth) return { text, size: s };
  const chars = [...text];
  while (chars.length > 1 && measure(`${chars.join('')}…`, s) > maxWidth) chars.pop();
  return { text: `${chars.join('')}…`, size: s };
}
```

- [ ] **Step 9: 改 src/cards/tilt.ts**

改完是：

```ts
/** 卡面上的光点位置，0–1，左上为 (0, 0) */
export interface Point {
  x: number;
  y: number;
}

/** 倾斜角（度）和光点位置（百分比） */
export interface Tilt {
  rx: number;
  ry: number;
  mx: number;
  my: number;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** 光点 → 倾斜：上下最多 ±9°，左右最多 ±11°（原型的手感） */
export function tiltFromPoint(p: Point): Tilt {
  const x = clamp01(p.x);
  const y = clamp01(p.y);
  return { rx: (0.5 - y) * 18, ry: (x - 0.5) * 22, mx: x * 100, my: y * 100 };
}

/** 没有指针和陀螺仪时的自动摆动（t 是秒）；phase 让同屏的卡不同步 */
export function idlePoint(t: number, phase: number): Point {
  return { x: 0.5 + Math.sin(t * 0.8 + phase) * 0.25, y: 0.45 + Math.cos(t * 0.6 + phase) * 0.2 };
}

/** 陀螺仪（deviceorientation 的 beta 前后、gamma 左右，单位度）→ 光点；rest 是开始时的手机姿态，偏 ±20° 到边 */
export function pointFromOrientation(beta: number, gamma: number, rest: Orientation): Point {
  return { x: clamp01(0.5 + (gamma - rest.gamma) / 40), y: clamp01(0.5 + (beta - rest.beta) / 40) };
}

export interface Orientation {
  beta: number;
  gamma: number;
}

/** 陀螺仪基准跟着当前姿态慢慢走（时间常数 tau 秒，dt 是距上一次事件的秒数）：换个姿势拿手机后，卡片几秒内回到居中 */
export function recalibrate(rest: Orientation, current: Orientation, dt: number, tau = 4): Orientation {
  const k = 1 - Math.exp(-Math.max(0, dt) / tau);
  return { beta: rest.beta + (current.beta - rest.beta) * k, gamma: rest.gamma + (current.gamma - rest.gamma) * k };
}

/** 系统开了「减少动态效果」时不自动摆动、不跟陀螺仪；手指拖动是用户自己动的，照常 */
export function motionInputs(o: { idle: boolean; gyro: boolean }, reducedMotion: boolean): { idle: boolean; gyro: boolean } {
  return reducedMotion ? { idle: false, gyro: false } : { idle: o.idle, gyro: o.gyro };
}

/** 写到 .mz-card 上的 CSS 变量 */
export function tiltVars(t: Tilt): Record<'--rx' | '--ry' | '--mx' | '--my', string> {
  return { '--rx': `${t.rx.toFixed(2)}deg`, '--ry': `${t.ry.toFixed(2)}deg`, '--mx': `${t.mx.toFixed(1)}%`, '--my': `${t.my.toFixed(1)}%` };
}

/** 由卡面 key 算出固定的摆动相位，范围 [0, 6.28) */
export function phaseOf(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return (h % 628) / 100;
}
```

- [ ] **Step 10: 运行测试确认通过**

Run: `npx vitest run tests/cards-retain.test.ts tests/cards-view-props.test.ts`
Expected: PASS，`Tests  21 passed (21)`

- [ ] **Step 11: 改 src/cards/CardView.tsx**

改完是：

```tsx
import type { CSSProperties, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './effects.css';
import { artFor, cardClass, forgetError, maskFor, needsMask, viewState, type ArtState, type StoredArt, type StoredMask } from './art-state';
import { faceKey, type CardFace } from './face';
import { PX_PER_CQW, STICKER_RADIUS, maskHole, pctRadius, pctRect, type Rect } from './layout';
import { getCardFace, goldMaskUrl, peekCardFace, retainCardFace, type FaceArt } from './render';
import { faceLabel } from './text';
import { idlePoint, motionInputs, phaseOf, pointFromOrientation, recalibrate, tiltFromPoint, tiltVars, type Orientation, type Point } from './tilt';

export interface CardViewProps {
  face: CardFace;
  /** 背面；给了才能翻面（没给背面时 flipped 不起作用） */
  back?: CardFace;
  flipped?: boolean;
  /** 显示宽度（数字是像素）；不给就撑满父元素 */
  width?: number | string;
  /** 动态效果层，默认开；小缩略图可以关掉省性能 */
  effects?: boolean;
  /**
   * 跟随指针倾斜。会给卡片加 touch-action: none（手指在卡上拖动只倾斜、不滚动页面），
   * 所以不要用在可滚动列表里的小卡上
   */
  interactive?: boolean;
  /** 没有指针输入时自动摆动；系统开了「减少动态效果」时不摆 */
  idle?: boolean;
  /** 跟随陀螺仪；系统开了「减少动态效果」时不跟 */
  gyro?: boolean;
  /** 固定光点（截图测试用）；给了就不再响应输入 */
  fixedPoint?: Point;
  onClick?: () => void;
}

const isArt = (s: ArtState | null): s is FaceArt => s !== null && typeof s === 'object';

const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function useFaceArt(face: CardFace | undefined): ArtState | null {
  const key = face ? faceKey(face) : null;
  const [stored, setStored] = useState<StoredArt | null>(null);
  useEffect(() => {
    if (!face || key === null) return;
    let alive = true;
    // 挂载期间占住这一面：缓存满了也不会把正在显示的卡面（和它的金箔遮罩 URL）淘汰掉
    const release = retainCardFace(face);
    getCardFace(face).then(
      art => {
        if (alive) setStored({ key, value: art });
      },
      err => {
        console.error('卡面绘制失败', err);
        if (alive) setStored({ key, value: 'error' });
      },
    );
    return () => {
      alive = false;
      release();
      // 失败结果只对本次尝试有效；换键后丢掉，换回来时从 loading 重试
      setStored(forgetError);
    };
  }, [key]);
  // 渲染时按当前键派生：换卡的第一帧就是 loading（缓存里已经画好就直接用），不会带着新 data-face 显示旧卡面
  return artFor(stored, key, face ? peekCardFace(face) : null);
}

/** 挂流光层时才请求金箔遮罩 URL；settled 表示已经有结果（失败时 url 是 null，只是没有流光） */
function useMaskUrl(art: ArtState | null, effects: boolean): { url: string | null; settled: boolean } {
  const [stored, setStored] = useState<StoredMask | null>(null);
  const wanted = needsMask(art, effects) ? art : null;
  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    void goldMaskUrl(wanted).then(url => {
      if (alive) setStored({ art: wanted, url });
    });
    return () => {
      alive = false;
    };
  }, [wanted]);
  return maskFor(stored, art, effects);
}

interface TiltOptions {
  key: string;
  interactive: boolean;
  idle: boolean;
  gyro: boolean;
  fixedPoint?: Point;
}

/** 把倾斜写成根元素上的 CSS 变量：固定光点 > 指针 > 陀螺仪 > 自动摆动 > 居中；光点没变的帧不写 */
function useTilt(ref: { current: HTMLDivElement | null }, o: TiltOptions): void {
  const fx = o.fixedPoint?.x;
  const fy = o.fixedPoint?.y;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let last: Point | null = null;
    const apply = (p: Point) => {
      if (last !== null && last.x === p.x && last.y === p.y) return;
      last = p;
      for (const [name, value] of Object.entries(tiltVars(tiltFromPoint(p)))) el.style.setProperty(name, value);
    };
    if (fx !== undefined && fy !== undefined) {
      apply({ x: fx, y: fy });
      return;
    }
    const { idle, gyro } = motionInputs(o, prefersReducedMotion());
    if (!o.interactive && !idle && !gyro) {
      apply({ x: 0.5, y: 0.5 });
      return;
    }
    let pointer: Point | null = null;
    let tilted: Point | null = null;
    let rest: Orientation | null = null;
    let lastOrient = 0;
    const phase = phaseOf(o.key);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number): void => {
      apply(pointer ?? tilted ?? (idle ? idlePoint((now - start) / 1000, phase) : { x: 0.5, y: 0.5 }));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    };
    const leave = () => {
      pointer = null;
    };
    const orient = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      const now = performance.now();
      const current = { beta: e.beta, gamma: e.gamma };
      // 基准慢慢跟上手机现在的姿态：一直斜着拿，卡片也会回到居中
      rest = rest === null ? current : recalibrate(rest, current, (now - lastOrient) / 1000);
      lastOrient = now;
      tilted = pointFromOrientation(e.beta, e.gamma, rest);
    };
    if (o.interactive) {
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerdown', move);
      el.addEventListener('pointerleave', leave);
      el.addEventListener('pointercancel', leave);
    }
    if (gyro) window.addEventListener('deviceorientation', orient);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointercancel', leave);
      window.removeEventListener('deviceorientation', orient);
    };
  }, [o.key, o.interactive, o.idle, o.gyro, fx, fy]);
}

/** 缓存里的卡面画布可能同时用在好几处，所以按显示尺寸 × 设备像素比复制一份；不超过卡面本身的分辨率，更大的部分由 CSS 放大 */
function ArtCanvas({ art }: { art: FaceArt }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let size = '';
    const draw = () => {
      const w = Math.max(1, Math.min(art.canvas.width, Math.round(canvas.clientWidth * devicePixelRatio)));
      const h = Math.max(1, Math.min(art.canvas.height, Math.round(canvas.clientHeight * devicePixelRatio)));
      if (`${w}x${h}` === size) return;
      size = `${w}x${h}`;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(art.canvas, 0, 0, w, h);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [art]);
  return <canvas ref={ref} class="mz-art" />;
}

function box(r: Rect, radius: number, extra: CSSProperties = {}): CSSProperties {
  return { ...pctRect(r), borderRadius: pctRadius(radius, r), ...extra };
}

/** 按 EffectSpec 叠动态效果层（顺序就是叠放顺序）；maskUrl 是金箔遮罩，还没生成或生成失败时为 null */
function Layers({ art, maskUrl }: { art: FaceArt; maskUrl: string | null }) {
  const { effects: fx, layout } = art;
  const prizm: CSSProperties = { opacity: fx.prizm };
  [layout.photo, layout.plate].filter((r): r is Rect => r !== null).forEach((r, i) => {
    const hole = maskHole(r);
    prizm[`--mz-hole${i + 1}-size`] = hole.size;
    prizm[`--mz-hole${i + 1}-pos`] = hole.position;
  });
  return (
    <>
      {fx.photoHolo > 0 && layout.photo && <div class="mz-rect mz-holo" style={box(layout.photo, layout.photoRadius, { opacity: fx.photoHolo })} />}
      {fx.prizm > 0 && <div class="mz-full mz-prizm" style={prizm} />}
      {fx.fur && layout.fur && art.furUrl && (
        <div class="mz-rect mz-fur" style={box(layout.fur, layout.photoRadius, { backgroundImage: `url("${art.furUrl}")` })} />
      )}
      {fx.fur && layout.fur && <div class="mz-rect mz-fur-sheen" style={box(layout.fur, layout.photoRadius)} />}
      {fx.sticker && layout.sticker && <div class="mz-rect mz-sticker" style={box(layout.sticker, STICKER_RADIUS)} />}
      {fx.shimmer && maskUrl && <div class="mz-full mz-shimmer" style={{ '--mz-gold-mask': `url("${maskUrl}")` }} />}
      {fx.holo > 0 && <div class="mz-full mz-holo" style={{ opacity: fx.holo }} />}
      {fx.edge && <div class={`mz-full mz-edge mz-edge-${fx.edge.palette}`} style={{ '--mz-edge': `${+(fx.edge.width / PX_PER_CQW).toFixed(3)}cqw` }} />}
      {fx.pulse && <div class="mz-full mz-pulse" />}
      {fx.glare && <div class="mz-full mz-glare" />}
    </>
  );
}

interface FaceSideProps {
  art: ArtState | null;
  effects: boolean;
  maskUrl: string | null;
  back?: boolean;
}

function FaceSide({ art, effects, maskUrl, back = false }: FaceSideProps) {
  const side = back ? ' mz-back' : '';
  if (!isArt(art)) {
    return (
      <div class={`mz-face${side}`} style={{ borderRadius: pctRadius(31) }}>
        {art === 'error' ? <div class="mz-error">卡面加载失败</div> : <div class="mz-loading" />}
      </div>
    );
  }
  return (
    <div class={`mz-face${side}${art.effects.thick ? ' mz-thick' : ''}`} style={{ borderRadius: pctRadius(art.layout.radius) }} data-face={art.key}>
      <ArtCanvas art={art} />
      {effects && <Layers art={art} maskUrl={maskUrl} />}
    </div>
  );
}

/** 一张卡：静态卡面画布 + 动态效果层 + 3D 倾斜 + 翻面 */
export function CardView(props: CardViewProps): JSX.Element {
  const { face, back, flipped = false, width, effects = true, interactive = false, idle = false, gyro = false, fixedPoint, onClick } = props;
  const key = faceKey(face);
  const front = useFaceArt(face);
  const rear = useFaceArt(back);
  const frontMask = useMaskUrl(front, effects);
  const rearMask = useMaskUrl(rear, effects);
  const root = useRef<HTMLDivElement>(null);
  useTilt(root, { key, interactive, idle, gyro, fixedPoint });
  // 带流光的卡要等遮罩 URL 有了结果才算画好，截图不会拍到还没有流光层的一帧
  const state = viewState({ art: front, maskSettled: frontMask.settled }, back === undefined ? null : { art: rear, maskSettled: rearMask.settled });
  return (
    <div
      ref={root}
      class={cardClass({ interactive, flipped, hasBack: back !== undefined })}
      style={width === undefined ? undefined : { width: typeof width === 'number' ? `${width}px` : width }}
      role="img"
      aria-label={faceLabel(face)}
      data-face={key}
      data-ready={String(state === 'ready')}
      data-state={state}
      onClick={onClick}
    >
      <div class="mz-tilt">
        <div class="mz-flip">
          <FaceSide art={front} effects={effects} maskUrl={frontMask.url} />
          {back && <FaceSide art={rear} effects={effects} maskUrl={rearMask.url} back />}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 12: 画廊加翻面、关效果层和出错的截图模式**

`dev/shots.ts` 改完是：

```ts
import type { CardFace } from '../src/cards/face';
import type { Point } from '../src/cards/tilt';
import type { Variant } from '../src/content/types';

export interface Shot {
  id: string;
  caption: string;
  face: CardFace;
}

const card = (styleId: string, variant: Variant, serial?: number): CardFace => ({ kind: 'card', styleId, variant, serial });

/** 截图测试的 16 张：每种卡框、锁定隐藏款、四种卡背、两种缺图占位（暹罗猫系列没有照片） */
export const SHOTS: readonly Shot[] = [
  { id: 'daily-n', caption: '日常版 · 普通（拍立得）', face: card('cat-orange-01', 'daily') },
  { id: 'daily-r', caption: '日常版 · 稀有（收藏闪卡）', face: card('cat-orange-03', 'daily') },
  { id: 'daily-sp', caption: '日常版 · 隐藏（圆角全图）', face: card('cat-orange-sp', 'daily') },
  { id: 'shine-silver', caption: '闪耀版 · 银色折射', face: card('cat-orange-01', 'shine_silver') },
  { id: 'shine-gold', caption: '闪耀版 · 金色限量', face: card('cat-orange-02', 'shine_gold', 23) },
  { id: 'tr-base', caption: '珍藏版 · 烫金厚卡', face: card('cat-orange-01', 'tr_base') },
  { id: 'tr-fur', caption: '珍藏版 · 毛毛卡', face: card('cat-orange-02', 'tr_fur', 12) },
  { id: 'tr-auto', caption: '珍藏版 · 爪印签名卡', face: card('cat-orange-03', 'tr_auto', 8) },
  { id: 'tr-one', caption: '珍藏版 · 至尊 1/1', face: card('cat-orange-sp', 'tr_one', 1) },
  { id: 'locked', caption: '图鉴 · 未开出的隐藏款', face: { kind: 'locked', seriesId: 'cat-orange' } },
  { id: 'back-daily', caption: '卡背 · 日常版', face: { kind: 'back', edition: 'daily', rarity: 'n' } },
  { id: 'back-shine', caption: '卡背 · 闪耀版', face: { kind: 'back', edition: 'shine', rarity: 'n' } },
  { id: 'back-treasure', caption: '卡背 · 珍藏版', face: { kind: 'back', edition: 'treasure', rarity: 'n' } },
  { id: 'back-limited', caption: '卡背 · 橘猫系列限定', face: { kind: 'back', edition: 'daily', rarity: 'n', seriesId: 'cat-orange' } },
  { id: 'placeholder-daily', caption: '缺图占位 · 拍立得', face: card('cat-siamese-01', 'daily') },
  { id: 'placeholder-fur', caption: '缺图占位 · 毛毛卡', face: card('cat-siamese-03', 'tr_fur', 5) },
];

/** 在 SHOTS 的某一张上换个显示方式：翻到卡背（卡背按 backFace 选）或关掉动态效果层 */
export interface VariantShot {
  id: string;
  base: string;
  flip?: boolean;
  effects?: boolean;
}

export const VARIANT_SHOTS: readonly VariantShot[] = [
  { id: 'flip-daily-n', base: 'daily-n', flip: true },
  { id: 'flip-shine-gold', base: 'shine-gold', flip: true },
  { id: 'nofx-shine-gold', base: 'shine-gold', effects: false },
  { id: 'nofx-tr-one', base: 'tr-one', effects: false },
];

/** ?shot=error 用的卡面：款式不存在，画不出来，显示「卡面加载失败」 */
export const BROKEN_FACE: CardFace = card('cat-orange-99', 'daily');

/** 截图时的固定光点：偏左上，反光和镭射都看得出来 */
export const SHOT_POINT: Point = { x: 0.35, y: 0.3 };

/** README 展示图的 12 张（两行六张） */
export const README_SHOTS: readonly string[] = [
  'daily-n', 'daily-r', 'daily-sp', 'shine-silver', 'shine-gold', 'locked',
  'tr-base', 'tr-fur', 'tr-auto', 'tr-one', 'back-daily', 'placeholder-daily',
];
```

`dev/gallery.tsx`：

第 1 处，找到：

```tsx
import { EDITIONS, VARIANTS, type Variant } from '../src/content/types';
import { devResolve } from './devAssets';
import './gallery.css';
import { README_SHOTS, SHOT_POINT, SHOTS } from './shots';

declare global {
  interface Window {
    /** 截图测试核对用的卡面 id 列表 */
    __SHOT_IDS__?: string[];
  }
}

setAssetResolver(devResolve);
window.__SHOT_IDS__ = SHOTS.map(s => s.id);

/** 限量变体在画廊里用的示例编号 */
const DEMO_SERIAL: Partial<Record<Variant, number>> = { shine_gold: 23, tr_fur: 12, tr_auto: 8, tr_one: 1 };
```

换成：

```tsx
import { EDITIONS, VARIANTS, type Variant } from '../src/content/types';
import { devResolve } from './devAssets';
import './gallery.css';
import { BROKEN_FACE, README_SHOTS, SHOT_POINT, SHOTS, VARIANT_SHOTS } from './shots';

declare global {
  interface Window {
    /** 截图测试核对用的卡面 id 列表 */
    __SHOT_IDS__?: string[];
    __VARIANT_SHOT_IDS__?: string[];
  }
}

setAssetResolver(devResolve);
window.__SHOT_IDS__ = SHOTS.map(s => s.id);
window.__VARIANT_SHOT_IDS__ = VARIANT_SHOTS.map(v => v.id);

/** 限量变体在画廊里用的示例编号 */
const DEMO_SERIAL: Partial<Record<Variant, number>> = { shine_gold: 23, tr_fur: 12, tr_auto: 8, tr_one: 1 };
```

第 2 处，找到：

```tsx
  );
}

/** ?shot=<id>：一张 240px 的卡，固定光点，给截图测试用 */
function ShotView({ id }: { id: string }) {
  const shot = SHOTS.find(s => s.id === id);
  if (!shot) return <p class="gl-missing">没有这张截图：{id}</p>;
  return (
    <div id="shot">
      <CardView face={shot.face} width={240} fixedPoint={SHOT_POINT} />
    </div>
  );
}
```

换成：

```tsx
  );
}

/** ?shot=<id>：一张 240px 的卡，固定光点，给截图测试用；id 可以是 SHOTS、VARIANT_SHOTS 里的，或者 error */
function ShotView({ id }: { id: string }) {
  if (id === 'error') {
    return (
      <div id="shot">
        <CardView face={BROKEN_FACE} width={240} fixedPoint={SHOT_POINT} />
      </div>
    );
  }
  const variant = VARIANT_SHOTS.find(v => v.id === id);
  const shot = SHOTS.find(s => s.id === (variant?.base ?? id));
  if (!shot) return <p class="gl-missing">没有这张截图：{id}</p>;
  const face = shot.face;
  const back = variant?.flip && face.kind === 'card' ? backFace(face, []) : undefined;
  return (
    <div id="shot">
      <CardView face={face} back={back} flipped={back !== undefined} effects={variant?.effects ?? true} width={240} fixedPoint={SHOT_POINT} />
    </div>
  );
}
```

- [ ] **Step 13: 改 tests/visual/cards.spec.ts**

改完是：

```ts
import { expect, test, type Page } from '@playwright/test';

/** 和 dev/shots.ts 的 SHOTS 一一对应，第一个测试会核对 */
const SHOT_IDS = [
  'daily-n', 'daily-r', 'daily-sp', 'shine-silver', 'shine-gold', 'tr-base', 'tr-fur', 'tr-auto', 'tr-one',
  'locked', 'back-daily', 'back-shine', 'back-treasure', 'back-limited', 'placeholder-daily', 'placeholder-fur',
];

/** 和 dev/shots.ts 的 VARIANT_SHOTS 一一对应：翻面、关掉效果层 */
const VARIANT_SHOT_IDS = ['flip-daily-n', 'flip-shine-gold', 'nofx-shine-gold', 'nofx-tr-one'];

async function shoot(page: Page, id: string, name = `${id}.png`): Promise<void> {
  await page.goto(`/dev/gallery.html?shot=${id}`);
  await expect(page.locator('#shot .mz-card')).toHaveCount(1);
  await expect(page.locator('#shot .mz-card:not([data-ready="true"])')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#shot')).toHaveScreenshot(name);
}

test('截图列表和画廊里的 SHOTS、VARIANT_SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/gallery.html?shot=daily-n');
  await expect.poll(() => page.evaluate(() => window.__SHOT_IDS__)).toEqual(SHOT_IDS);
  await expect.poll(() => page.evaluate(() => window.__VARIANT_SHOT_IDS__)).toEqual(VARIANT_SHOT_IDS);
});

for (const id of [...SHOT_IDS, ...VARIANT_SHOT_IDS]) {
  test(`卡面截图 ${id}`, async ({ page }) => {
    await shoot(page, id);
  });
}

test('卡面截图 error：画不出来的卡显示「卡面加载失败」，data-state 是 error', async ({ page }) => {
  await page.goto('/dev/gallery.html?shot=error');
  const card = page.locator('#shot .mz-card');
  await expect(card).toHaveAttribute('data-state', 'error');
  await expect(card).toHaveAttribute('aria-label', '卡片');
  await expect(card.locator('.mz-error')).toHaveText('卡面加载失败');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator('#shot')).toHaveScreenshot('error.png');
});

test.describe('高像素比（DPR 3）', () => {
  test.use({ deviceScaleFactor: 3 });

  test('卡面截图 dpr3-tr-one', async ({ page }) => {
    await shoot(page, 'tr-one', 'dpr3-tr-one.png');
  });
});

test('完整画廊：41 张卡都画好，没有报错', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    // 缺图（404）是正常路径，浏览器会打印 Failed to load resource
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/dev/gallery.html');
  await expect(page.locator('.mz-card')).toHaveCount(41);
  // 等到没有一张卡还没画好（而不是只等第一张）
  await expect(page.locator('.mz-card:not([data-ready="true"])')).toHaveCount(0);
  await expect(page.locator('.mz-card[data-state="ready"]')).toHaveCount(41);
  expect(errors).toEqual([]);
});
```

- [ ] **Step 14: 全量单测和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 467 个测试）；类型检查退出码 0

- [ ] **Step 15: 第一次跑卡面截图，生成 6 张新基准图**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/cards.spec.ts
```
Expected: `6 failed`、`18 passed`。
- 失败的 6 个都提示 ``A snapshot doesn't exist at …\tests\visual\__screenshots__\win32\<名字>.png, writing actual.``：`flip-daily-n`、`flip-shine-gold`、`nofx-shine-gold`、`nofx-tr-one`、`error`、`dpr3-tr-one`。
- 通过的是原来的 16 张卡面截图、两项检查（列表核对、完整画廊 41 张卡都是 `data-state="ready"`）。

如果有测试不是因为缺基准图而失败（比如原来 16 张里有一张对不上、等 `data-ready` 超时），先修好，删掉这次生成的 PNG，再从这一步开始。

- [ ] **Step 16: 逐张检查新基准图**

用 Read 工具打开 6 张 PNG：
- `flip-daily-n`：日常版卡背。深紫底、星星暗纹、金色细边框，中间是金色问号圆章、「萌爪卡盒」「MENGZHUA KAHE」和「日常版」小标签。
- `flip-shine-gold`：闪耀版卡背。蓝灰底，星星暗纹、金色细边框、问号圆章和两行字和日常版卡背一样，小标签是「闪耀版」。
- `nofx-shine-gold`、`nofx-tr-one`：和原来的 `shine-gold`、`tr-one` 是同一张卡面，但没有反光、折射纹和金箔流光（只有静态卡面）。
- `error`：浅灰卡片，中间写「卡面加载失败」。
- `dpr3-tr-one`：和 `tr-one` 一样的至尊 1/1，图片是 3 倍大小，小字清楚。

- [ ] **Step 17: 跑全部截图测试，确认旧基准图没变**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
git status --short tests/visual
```
Expected:
- `70 passed`。
- `git status` 只有 ` M tests/visual/cards.spec.ts` 和 6 个 `?? tests/visual/__screenshots__/win32/…png`（新的 6 张），原来的 PNG 没有出现在改动里。
- 6 张新图合计约 486 KB（这台机器上是 486,412 bytes）。

- [ ] **Step 18: 提交**

```powershell
git add dev/gallery.tsx dev/shots.ts src/cards/CardView.tsx src/cards/art-state.ts src/cards/assets.ts
git add src/cards/cache.ts src/cards/render.ts src/cards/text.ts src/cards/tilt.ts tests/cards-retain.test.ts
git add tests/cards-view-props.test.ts tests/visual/__screenshots__/win32/dpr3-tr-one.png tests/visual/__screenshots__/win32/error.png tests/visual/__screenshots__/win32/flip-daily-n.png tests/visual/__screenshots__/win32/flip-shine-gold.png
git add tests/visual/__screenshots__/win32/nofx-shine-gold.png tests/visual/__screenshots__/win32/nofx-tr-one.png tests/visual/cards.spec.ts
git commit -m "feat: 卡片组件补强（挂载占住卡面、同步命中、解码、data-state、读屏说明、减少动态效果、陀螺仪慢校准）"
git status --short
```

---

### Task 2: 开盒舞台补强

**Files:**
- Create: `src/three/opening/shelf.ts`
- Modify: `src/three/opening/types.ts`、`src/three/opening/stage.ts`、`src/three/opening/index.ts`、`src/three/opening/card3d.ts`、`src/three/opening/boxViewer.ts`、`dev/opening.tsx`
- Test: `tests/three-shelf.test.ts`、`tests/three-stage.test.ts`

**Interfaces:**
- Consumes（第 3 阶段已有）：
  - `createStage(host, options, deps)`、`StageImpl` / `ImplRun` / `FrameInput`（`impl.ts`）；
  - `CueTracker`、`MAX_STEP`、`TAU_DONE`、`TAU_FLASH`；
  - `buildTier(tier, series, deps)` 和 `TierModel`（`group`、`dims`、`setSeries`、`dispose`）；
  - `Card3D`、`faceTexture`；
  - `tests/three-stage.test.ts` 里的假实现和假时钟。
- Produces:
  - `types.ts`：
    - `type OpeningEnd = 'completed' | 'interrupted'`；
    - `OpeningRun.done: Promise<OpeningEnd>`（不会 reject）；
    - 文档写明 `playOpening` 不抛错、`setBox` 失败时抛错且原来的盒子不变、暂停时各操作也画一帧、`renderFrame` 也用于减少动态效果时的静止盒子。
  - `index.ts`：多导出类型 `OpeningEnd`。
  - `stage.ts`：
    - 舞台时钟 `time += min(dt, MAX_STEP)`；
    - `setBox`、`playOpening`、`skip`、`reset` 之后都 `redraw()`；
    - `ensureBox` 和 `impl.startRun` 抛错时 `clearRun`、错误用 `queueMicrotask` 异步抛出，返回 `done` 立刻是 interrupted 的 run。
  - `shelf.ts`：
    - `ShelfModel`、`ShelfHooks<M>`；
    - `class TierShelf<M>`：`current`、`put(tier, series)`、`dispose()`。每档第一次用到才建，切档只换显示；同一档换系列才 `setSeries`；建失败时原来的盒子照常显示。
  - `card3d.ts`：`Card3D.textures`（这张卡自己的贴图，预热用）。
  - `boxViewer.ts`：
    - 用 `TierShelf` 放三档盒子（每个模型带自己尺寸的盒缝漏光）；
    - `startRun` 里 `warmUp(card)`（临时显示卡片和粒子后 `renderer.compile`、`initTexture`）；
    - resize 时重取像素比；
    - `cardRect` 前 `camera.updateMatrixWorld()`。

- [ ] **Step 1: 写失败的测试 tests/three-shelf.test.ts**

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { FaceArt } from '../src/cards/render';
import type { BoxTier } from '../src/content/types';
import { Card3D } from '../src/three/opening/card3d';
import { TierShelf, type ShelfModel } from '../src/three/opening/shelf';
import type { OpeningSeries } from '../src/three/opening/types';

const ORANGE: OpeningSeries = { name: '橘猫系列', color: '#F29340', colorDark: '#B8621F' };
const RAGDOLL: OpeningSeries = { name: '布偶猫系列', color: '#E58DB0', colorDark: '#B85C82' };

class FakeModel implements ShelfModel {
  series: string[] = [];
  disposed = false;
  constructor(readonly tier: BoxTier, series: OpeningSeries) {
    this.series.push(series.name);
  }
  setSeries(s: OpeningSeries) { this.series.push(s.name); }
  dispose() { this.disposed = true; }
}

function shelf(failOn: BoxTier[] = []) {
  const log: string[] = [];
  const built: FakeModel[] = [];
  const s = new TierShelf<FakeModel>({
    build(tier, series) {
      log.push(`build ${tier}`);
      if (failOn.includes(tier)) throw new Error(`build ${tier}`);
      const m = new FakeModel(tier, series);
      built.push(m);
      return m;
    },
    show: m => log.push(`show ${m.tier}`),
    hide: m => log.push(`hide ${m.tier}`),
  });
  return { s, log, built };
}

describe('三档盒子的货架', () => {
  it('每档第一次用到才建；切回来只换显示，不重建', () => {
    const { s, log, built } = shelf();
    s.put('basic', ORANGE);
    s.put('premium', ORANGE);
    s.put('basic', ORANGE);
    expect(log).toEqual(['build basic', 'show basic', 'build premium', 'hide basic', 'show premium', 'hide premium', 'show basic']);
    expect(built.map(m => m.tier)).toEqual(['basic', 'premium']);
    expect(s.current).toBe(built[0]);
  });

  it('同一档同一系列什么都不做；换系列只重画这一档', () => {
    const { s, log, built } = shelf();
    s.put('basic', ORANGE);
    s.put('basic', { ...ORANGE });
    expect(log).toEqual(['build basic', 'show basic']);
    s.put('basic', RAGDOLL);
    s.put('premium', RAGDOLL);
    s.put('basic', RAGDOLL); // basic 已经是布偶猫，不再重画
    expect(built[0]!.series).toEqual(['橘猫系列', '布偶猫系列']);
    expect(built[1]!.series).toEqual(['布偶猫系列']);
  });

  it('建失败时抛错，原来的盒子照常显示；下次再试', () => {
    const { s, log } = shelf(['deluxe']);
    const basic = s.put('basic', ORANGE);
    expect(() => s.put('deluxe', ORANGE)).toThrow('build deluxe');
    expect(s.current).toBe(basic);
    expect(log).toEqual(['build basic', 'show basic', 'build deluxe']);
    expect(() => s.put('deluxe', ORANGE)).toThrow('build deluxe');
    expect(log.filter(l => l === 'build deluxe').length).toBe(2);
  });

  it('dispose 释放所有建过的模型', () => {
    const { s, built } = shelf();
    s.put('basic', ORANGE);
    s.put('deluxe', ORANGE);
    s.dispose();
    expect(built.map(m => m.disposed)).toEqual([true, true]);
    expect(s.current).toBeNull();
  });
});

describe('开盒卡片的贴图清单', () => {
  const art = (key: string) =>
    ({ key, canvas: { width: 600, height: 840 }, layout: { radius: 13 }, effects: { thick: false }, goldMask: null }) as unknown as FaceArt;

  it('textures 列出正反面贴图（稀有和隐藏款再加镭射罩），预热时逐张传上 GPU', () => {
    const shared = new THREE.Texture();
    const n = new Card3D({ front: art('f'), back: art('b'), rarity: 'n', holo: shared });
    expect(n.textures.map(t => (t.image as { width: number }).width)).toEqual([600, 600]);
    const sp = new Card3D({ front: art('f'), back: art('b'), rarity: 'sp', holo: shared });
    expect(sp.textures.length).toBe(3);
    expect(sp.textures).not.toContain(shared);
  });
});
```

- [ ] **Step 2: 在 tests/three-stage.test.ts 加「第 4 阶段补强」的测试**

第 1 处，找到：

```ts
  disposed = false;
  /** 下一次 setBox 要抛的错 */
  setBoxError: Error | null = null;
  constructor(readonly mode: StageMode) {}
  setBox(tier: BoxTier, series: OpeningSeries) {
    this.calls.push(['setBox', tier, series.name]);
```

换成：

```ts
  disposed = false;
  /** 下一次 setBox 要抛的错 */
  setBoxError: Error | null = null;
  /** 下一次 startRun 要抛的错 */
  startRunError: Error | null = null;
  constructor(readonly mode: StageMode) {}
  setBox(tier: BoxTier, series: OpeningSeries) {
    this.calls.push(['setBox', tier, series.name]);
```

第 2 处，找到：

```ts
      throw e;
    }
  }
  startRun(run: ImplRun) { this.calls.push(['startRun', run.tier, run.rarity, run.seed]); }
  clearRun() { this.calls.push(['clearRun']); }
  render(frame: FrameInput) { this.frames.push(frame); }
  resize(w: number, h: number) { this.calls.push(['resize', w, h]); }
```

换成：

```ts
      throw e;
    }
  }
  startRun(run: ImplRun) {
    this.calls.push(['startRun', run.tier, run.rarity, run.seed]);
    if (this.startRunError) {
      const e = this.startRunError;
      this.startRunError = null;
      throw e;
    }
  }
  clearRun() { this.calls.push(['clearRun']); }
  render(frame: FrameInput) { this.frames.push(frame); }
  resize(w: number, h: number) { this.calls.push(['resize', w, h]); }
```

第 3 处，找到：

```ts
  /** 推进 seconds 秒，每帧 dt（默认 60fps） */
  run(seconds: number, dt?: number): void;
  tick(dt: number): void;
  paused: boolean[];
  resize(w: number, h: number): void;
  lose(): void;
```

换成：

```ts
  /** 推进 seconds 秒，每帧 dt（默认 60fps） */
  run(seconds: number, dt?: number): void;
  tick(dt: number): void;
  /** rAF 时间戳往前跳（模拟暂停或切到后台），不调 tick */
  jump(seconds: number): void;
  paused: boolean[];
  resize(w: number, h: number): void;
  lose(): void;
```

第 4 处，找到：

```ts
      for (let t = 0; t < seconds - 1e-9; t += dt) step(dt);
    },
    tick: step,
    resize: (w, hh) => onResize(w, hh),
    lose: () => lost(),
    loopDisposed: () => loopDisposed,
```

换成：

```ts
      for (let t = 0; t < seconds - 1e-9; t += dt) step(dt);
    },
    tick: step,
    jump: seconds => void (now += seconds * 1000),
    resize: (w, hh) => onResize(w, hh),
    lose: () => lost(),
    loopDisposed: () => loopDisposed,
```

第 5 处，找到：

```ts
  return { tier, rarity, series, cardFront: front, cardBack: back, resultTitle: '★★ 稀有款  测试', onCue: c => cues.push(c) };
}

const settled = async (p: Promise<void>) => {
  let done = false;
  void p.then(() => (done = true));
  await Promise.resolve();
```

换成：

```ts
  return { tier, rarity, series, cardFront: front, cardBack: back, resultTitle: '★★ 稀有款  测试', onCue: c => cues.push(c) };
}

const settled = async (p: Promise<unknown>) => {
  let done = false;
  void p.then(() => (done = true));
  await Promise.resolve();
```

第 6 处，找到：

```ts
    expect(lastTau(h.fallbacks[0]!)).toBeGreaterThan(0);
  });
});
```

换成：

```ts
    expect(lastTau(h.fallbacks[0]!)).toBeGreaterThan(0);
  });
});

describe('开盒舞台：第 4 阶段补强', () => {
  const thrown: unknown[] = [];
  afterEach(() => {
    vi.unstubAllGlobals();
    thrown.length = 0;
  });
  const captureAsync = () => {
    const queued: (() => void)[] = [];
    vi.stubGlobal('queueMicrotask', (fn: () => void) => queued.push(fn));
    return () => {
      for (const fn of queued.splice(0)) {
        try {
          fn();
        } catch (e) {
          thrown.push(e);
        }
      }
    };
  };
  const lastTime = (impl: FakeImpl) => impl.frames[impl.frames.length - 1]!.time;

  it('舞台时钟按帧间隔走：暂停或切到后台回来（dt = 0）不跳；卡顿一帧最多走 0.1 秒', () => {
    const h = harness();
    h.stage.setBox('basic', ORANGE);
    h.run(1);
    const t = lastTime(h.gl!);
    expect(t).toBeCloseTo(1, 6);
    h.jump(600);
    h.tick(0);
    expect(lastTime(h.gl!)).toBeCloseTo(t, 10);
    h.tick(3);
    expect(lastTime(h.gl!)).toBeCloseTo(t + 0.1, 10);
  });

  it('暂停时 setBox、playOpening、skip、reset 各画一帧，画面不停在旧状态', () => {
    const h = harness();
    h.stage.setPaused(true);
    h.stage.setBox('basic', ORANGE);
    expect(h.gl!.frames).toEqual([{ time: 0, phase: expect.any(Number), tau: null }]);
    const run = h.stage.playOpening(params('basic', 'r'));
    expect(lastTau(h.gl!)).toBe(0);
    run.skip();
    expect(lastTau(h.gl!)).toBe(TAU_FLASH);
    expect(h.overlay[h.overlay.length - 1]).toMatchObject({ tau: TAU_FLASH });
    h.stage.reset();
    expect(lastTau(h.gl!)).toBeNull();
    expect(h.gl!.frames.length).toBe(4);
  });

  it('done 说明结束原因：播完是 completed；reset、setBox、下一次开盒、截图帧、dispose 打断是 interrupted', async () => {
    const h = harness();
    const done = h.stage.playOpening(params('basic', 'r'));
    h.run(3.5);
    expect(await done.done).toBe('completed');
    const interrupted: Promise<unknown>[] = [];
    const cut = (fn: () => void) => {
      interrupted.push(h.stage.playOpening(params('basic', 'r')).done);
      fn();
    };
    cut(() => h.stage.reset());
    cut(() => h.stage.setBox('premium', ORANGE));
    cut(() => h.stage.playOpening(params('basic', 'n')));
    cut(() => h.stage.renderFrame({ tier: 'basic', series: ORANGE }));
    cut(() => h.stage.dispose());
    expect(await Promise.all(interrupted)).toEqual(Array(5).fill('interrupted'));
    expect(await h.stage.playOpening(params('basic', 'r')).done).toBe('interrupted');
  });

  it('跳过后播完仍是 completed', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'n'));
    run.skip();
    h.run(0.5);
    expect(await run.done).toBe('completed');
  });

  it.each(['startRun', 'setBox'] as const)('playOpening 时 impl.%s 抛错：不抛给调用方，done 立刻 interrupted，错误异步抛出，舞台照常能用', async which => {
    const flush = captureAsync();
    const h = harness();
    const boom = new Error(which);
    if (which === 'startRun') h.gl!.startRunError = boom;
    else h.gl!.setBoxError = boom;
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening(params('basic', 'r', cues));
    expect(await run.done).toBe('interrupted');
    expect(cues).toEqual([]);
    run.skip();
    flush();
    expect(thrown).toEqual([boom]);
    const again = h.stage.playOpening(params('basic', 'r', cues));
    h.run(3.5);
    expect(await again.done).toBe('completed');
    expect(cues).toEqual(['shake', 'flash']);
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/three-shelf.test.ts tests/three-stage.test.ts`
Expected: FAIL，`Test Files  2 failed (2)`、`Tests  6 failed | 40 passed (46)`。
- `three-shelf.test.ts` 整个文件报 `Cannot find module '../src/three/opening/shelf'`。
- `three-stage` 新加的 6 个测试失败：
  - 时钟（`expected 601 to be close to 0.9999999999999991`）；
  - 暂停时重画（`expected [] to deeply equal [ { time: +0, …(2) } ]`）；
  - 两个 done 原因（`expected undefined to be 'completed'`）；
  - 两个抛错（`Error: startRun`、`Error: setBox`）。

- [ ] **Step 4: 改 src/three/opening/types.ts**

改完是：

```ts
import type { FaceArt } from '../../cards/render';
import type { BoxTier, Rarity } from '../../content/types';

/** 开盒舞台要的系列信息：系列名印在盒面上；主色、深色给普通盒腰封和问号徽章 */
export interface OpeningSeries {
  name: string;
  color: string;
  colorDark: string;
}

/** 开盒动画里要震动的三个时刻：摇晃开始、豪华盒开锁、翻面闪爆 */
export type OpeningCue = 'shake' | 'unlock' | 'flash';

export interface OpeningParams {
  tier: BoxTier;
  rarity: Rarity;
  series: OpeningSeries;
  /** 卡片正面和背面（第 2 阶段 getCardFace 的结果）。舞台只把它们的画布当贴图或复制，不往上画 */
  cardFront: FaceArt;
  cardBack: FaceArt;
  /** 翻面后显示的结果标题，如「★★ 稀有款  粉肉垫击掌」 */
  resultTitle: string;
  /** 每个时刻只回调一次（跳过时只补翻面闪爆） */
  onCue?: (cue: OpeningCue) => void;
}

/** 一次开盒怎么结束的：播到 τ ≥ 3.4 是 completed；被 setBox、reset、renderFrame、下一次开盒、dispose 打断，或者根本没开起来，是 interrupted */
export type OpeningEnd = 'completed' | 'interrupted';

export interface OpeningRun {
  /** τ ≥ 3.4（界面该显示按钮了）时以 completed 完成；被打断时以 interrupted 完成。不会 reject */
  done: Promise<OpeningEnd>;
  /** 直接跳到 τ = 2.97（翻面闪爆）；已经过了这个时刻就什么都不做 */
  skip(): void;
}

export type StageMode = 'webgl' | '2d';

export interface OpeningOptions {
  /** 不试 WebGL，直接用 2D 降级 */
  forceFallback?: boolean;
  /** 渲染像素比上限，默认 2（设计文档 §10.3） */
  pixelRatioCap?: number;
  /** 待机摆动的相位、粒子的种子；默认 Math.random */
  random?: () => number;
}

/** 截图用的固定帧：待机的盒子。time 是摆动用的时钟，不给就用固定值 */
export interface IdleFrame {
  tier: BoxTier;
  series: OpeningSeries;
  time?: number;
}

/** 截图用的固定帧：开盒动画在 τ 时刻 */
export interface RunFrame extends Omit<OpeningParams, 'onCue'> {
  tau: number;
  time?: number;
}

/** 舞台上的矩形，CSS 像素，相对舞台左上角 */
export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OpeningStage {
  /** 当前用的是 WebGL 还是 2D 降级；WebGL 上下文丢失后会变成 '2d' */
  readonly mode: StageMode;
  /** 换成某一档、某个系列的待机盒子（在展台上轻轻摆动）。建盒子失败时抛错，原来的盒子不变 */
  setBox(tier: BoxTier, series: OpeningSeries): void;
  /** 播放一次开盒；正在播的上一次直接结束。不抛错：建盒子或卡片失败时错误异步抛出，返回的 done 立刻以 interrupted 完成 */
  playOpening(params: OpeningParams): OpeningRun;
  /** 回到待机的盒子 */
  reset(): void;
  /** 暂停时不渲染，开盒的 τ 也不前进；暂停期间 setBox、playOpening、skip、reset 仍会各画一帧，画面不会停在旧状态 */
  setPaused(paused: boolean): void;
  /**
   * 只画这一帧（截图测试、系统开了「减少动态效果」时的静止盒子）。时间相关的效果全部由 τ、time 和固定种子决定；
   * 之后渲染循环不再画，直到下一次 setBox、playOpening 或 reset
   */
  renderFrame(frame: IdleFrame | RunFrame): void;
  /** 卡片当前在舞台上占的矩形；没有卡片时为 null。开发页显示卡面分辨率用 */
  debugCardRect(): ScreenRect | null;
  dispose(): void;
}
```

- [ ] **Step 5: 改 src/three/opening/index.ts**

改完是：

```ts
import './opening.css';
import { createWebGLImpl } from './boxViewer';
import { createFallbackImpl } from './fallback2d';
import { RenderLoop } from './loop';
import { createOverlay } from './overlay';
import { createStage, type StageDeps } from './stage';
import type { OpeningOptions, OpeningStage } from './types';

export type {
  IdleFrame, OpeningCue, OpeningEnd, OpeningOptions, OpeningParams, OpeningRun, OpeningSeries, OpeningStage, RunFrame, ScreenRect, StageMode,
} from './types';

const browserDeps: StageDeps = {
  createWebGL: (host, o, onLost) => createWebGLImpl(host, o.pixelRatioCap, onLost),
  createFallback: (host, o) => createFallbackImpl(host, o.pixelRatioCap),
  createOverlay,
  createLoop: (host, tick) => new RenderLoop(host, tick),
  watchSize(host, onResize) {
    const report = () => onResize(host.clientWidth, host.clientHeight);
    const ro = new ResizeObserver(report);
    ro.observe(host);
    report();
    return () => ro.disconnect();
  },
};

/** 在 host 里建开盒舞台（host 的尺寸由调用方定，舞台铺满它） */
export function createOpeningStage(host: HTMLElement, options: OpeningOptions = {}): OpeningStage {
  return createStage(host, options, browserDeps);
}
```

- [ ] **Step 6: 改 src/three/opening/stage.ts**

改完是：

```ts
import type { BoxTier } from '../../content/types';
import type { FrameInput, ImplRun, StageImpl } from './impl';
import type { Tick } from './loop';
import type { Overlay, OverlayState } from './overlay';
import { CueTracker, FRAME_SEED, MAX_STEP, TAU_DONE, TAU_FLASH, frameTime } from './timeline';
import type { IdleFrame, OpeningCue, OpeningEnd, OpeningOptions, OpeningParams, OpeningRun, OpeningSeries, OpeningStage, RunFrame, ScreenRect, StageMode } from './types';

export interface ImplOptions {
  pixelRatioCap: number;
}

/** 舞台用到的外部能力；createOpeningStage 给浏览器实现，测试给假的 */
export interface StageDeps {
  /**
   * 建 WebGL 实现；不支持 WebGL 时返回 null。onLost 在 WebGL 上下文丢失时调用：
   * 可以在返回之后的任何时候调用，也可以在 createWebGL 返回之前同步调用（此时舞台丢弃返回的实现，直接用 2D）
   */
  createWebGL(host: HTMLElement, options: ImplOptions, onLost: () => void): StageImpl | null;
  createFallback(host: HTMLElement, options: ImplOptions): StageImpl;
  createOverlay(host: HTMLElement): Overlay;
  createLoop(host: HTMLElement, tick: Tick): { setPaused(paused: boolean): void; dispose(): void };
  /** 订阅舞台尺寸（CSS 像素），立刻回调一次；返回取消订阅。宿主还没排版时可能报 0×0，舞台会忽略 */
  watchSize(host: HTMLElement, onResize: (width: number, height: number) => void): () => void;
}

interface ActiveRun {
  params: OpeningParams;
  impl: ImplRun;
  tau: number;
  tracker: CueTracker;
  finish: (end: OpeningEnd) => void;
  finished: boolean;
}

/** 开不了盒时给的 run：done 立刻以 interrupted 完成，skip 什么都不做 */
const deadRun = (): OpeningRun => ({ done: Promise.resolve('interrupted'), skip() {} });

/** 截图帧：画好后渲染循环不再画，尺寸变了就重画同一帧 */
interface FrozenFrame {
  frame: FrameInput;
  overlay: OverlayState | null;
}

const sameSeries = (a: OpeningSeries, b: OpeningSeries) => a.name === b.name && a.color === b.color && a.colorDark === b.colorDark;

/**
 * 开盒舞台的外壳：时钟、开盒的 τ、触感时刻、done 都在这里，渲染实现只按给定的帧画。
 * WebGL 上下文丢失时换成 2D 实现，把盒子和这次开盒原样交过去，τ 和已经发过的触感时刻都不变
 */
export function createStage(host: HTMLElement, options: OpeningOptions, deps: StageDeps): OpeningStage {
  const random = options.random ?? Math.random;
  const implOptions: ImplOptions = { pixelRatioCap: options.pixelRatioCap ?? 2 };
  const phase = random() * 6;
  host.classList.add('mzo-stage');

  let box: { tier: BoxTier; series: OpeningSeries } | null = null;
  let active: ActiveRun | null = null;
  let frozen: FrozenFrame | null = null;
  /** 截图帧的开盒参数（上下文丢失后要交给新的实现） */
  let frozenRun: ImplRun | null = null;
  /** 最近一次有效的舞台尺寸；还没有有效尺寸时为 null */
  let size: { width: number; height: number } | null = null;
  let time = 0;
  let disposed = false;
  /** createWebGL 还没返回；这期间报告的丢失记在 lostEarly */
  let building = true;
  let lostEarly = false;

  const gl = options.forceFallback ? null : deps.createWebGL(host, implOptions, contextLost);
  building = false;
  let impl: StageImpl;
  if (gl && lostEarly) {
    gl.dispose();
    impl = deps.createFallback(host, implOptions);
  } else {
    impl = gl ?? deps.createFallback(host, implOptions);
  }
  const overlay = deps.createOverlay(host);

  const loop = deps.createLoop(host, tick);
  const unwatch = deps.watchSize(host, (width, height) => {
    if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) return;
    size = { width, height };
    impl.resize(width, height);
    redraw();
  });

  function ensureBox(tier: BoxTier, series: OpeningSeries): void {
    if (box && box.tier === tier && sameSeries(box.series, series)) return;
    impl.setBox(tier, series);
    box = { tier, series };
  }

  /** 回调或渲染实现抛的错不能打断状态机：异步再抛出去，交给全局错误处理 */
  function rethrow(e: unknown): void {
    queueMicrotask(() => {
      throw e;
    });
  }

  /** 触感时刻交给调用方 */
  function emit(run: ActiveRun, cues: OpeningCue[]): void {
    for (const cue of cues) {
      try {
        run.params.onCue?.(cue);
      } catch (e) {
        rethrow(e);
      }
    }
  }

  function finishRun(run: ActiveRun, end: OpeningEnd): void {
    if (run.finished) return;
    run.finished = true;
    run.finish(end);
  }

  /** 打断当前开盒（done 以 interrupted 完成），收起卡片 */
  function endRun(): void {
    if (!active) return;
    finishRun(active, 'interrupted');
    active = null;
    impl.clearRun();
  }

  /** 离开截图帧：渲染循环接着画，截图帧的卡片收起 */
  function unfreeze(): void {
    frozen = null;
    if (frozenRun) {
      frozenRun = null;
      impl.clearRun();
    }
  }

  function overlayState(): OverlayState | null {
    return active ? { tau: active.tau, rarity: active.params.rarity, title: active.params.resultTitle } : null;
  }

  function draw(): void {
    impl.render({ time, phase, tau: active?.tau ?? null });
    overlay.update(overlayState());
  }

  function drawFrozen(): void {
    if (!frozen) return;
    impl.render(frozen.frame);
    overlay.update(frozen.overlay);
  }

  /**
   * 补画一次当前画面（不推进 τ、不发触感时刻）：尺寸变了、换了实现、换盒子、开盒、跳过、回到待机之后都画，
   * 渲染循环停着（暂停、不可见）时画面也是对的；循环在跑时只是多画一帧。还没有盒子时实现没东西可画
   */
  function redraw(): void {
    if (frozen) drawFrozen();
    else if (box) draw();
  }

  function tick(dt: number): void {
    if (disposed || frozen) return;
    // 舞台时钟只按帧间隔走：暂停或切到后台回来时 dt 是 0，摆动、宝石呼吸这些不会跳一下
    const step = Math.min(dt, MAX_STEP);
    time += step;
    const run = active;
    if (run) {
      run.tau += step;
      emit(run, run.tracker.advance(run.tau));
      if (active === run && run.tau >= TAU_DONE) finishRun(run, 'completed');
    }
    if (!disposed && !frozen) draw();
  }

  function contextLost(): void {
    if (building) {
      lostEarly = true;
      return;
    }
    if (disposed || impl.mode === '2d') return;
    const lost = impl;
    impl = deps.createFallback(host, implOptions);
    lost.dispose();
    if (size) impl.resize(size.width, size.height);
    if (box) impl.setBox(box.tier, box.series);
    const run = active?.impl ?? frozenRun;
    if (run) impl.startRun(run);
    redraw();
  }

  function skip(run: ActiveRun): void {
    if (disposed || run !== active || run.tau >= TAU_FLASH) return;
    run.tau = TAU_FLASH;
    emit(run, run.tracker.skipTo(TAU_FLASH));
    redraw();
  }

  return {
    get mode(): StageMode {
      return impl.mode;
    },
    setBox(tier, series) {
      if (disposed) return;
      endRun();
      unfreeze();
      ensureBox(tier, series);
      redraw();
    },
    playOpening(params): OpeningRun {
      if (disposed) return deadRun();
      endRun();
      unfreeze();
      const implRun: ImplRun = {
        tier: params.tier,
        rarity: params.rarity,
        series: params.series,
        cardFront: params.cardFront,
        cardBack: params.cardBack,
        seed: Math.floor(random() * 1e6),
      };
      try {
        ensureBox(params.tier, params.series);
        impl.startRun(implRun);
      } catch (e) {
        // 建盒子或卡片失败（比如内存紧张拿不到画布）：不抛给调用方，界面照样能显示结果
        impl.clearRun();
        rethrow(e);
        redraw();
        return deadRun();
      }
      let finish!: (end: OpeningEnd) => void;
      const done = new Promise<OpeningEnd>(resolve => (finish = resolve));
      const run: ActiveRun = { params, impl: implRun, tau: 0, tracker: new CueTracker(params.tier), finish, finished: false };
      active = run;
      emit(run, run.tracker.advance(0));
      if (active === run) redraw();
      return { done, skip: () => skip(run) };
    },
    reset() {
      if (disposed) return;
      endRun();
      unfreeze();
      redraw();
    },
    setPaused(paused) {
      if (!disposed) loop.setPaused(paused);
    },
    renderFrame(frame: IdleFrame | RunFrame) {
      if (disposed) return;
      endRun();
      ensureBox(frame.tier, frame.series);
      if ('tau' in frame) {
        frozenRun = { tier: frame.tier, rarity: frame.rarity, series: frame.series, cardFront: frame.cardFront, cardBack: frame.cardBack, seed: FRAME_SEED };
        impl.startRun(frozenRun);
        frozen = { frame: { time: frameTime(frame.tau, frame.time), phase: 0, tau: frame.tau }, overlay: { tau: frame.tau, rarity: frame.rarity, title: frame.resultTitle } };
      } else {
        unfreeze();
        frozen = { frame: { time: frameTime(null, frame.time), phase: 0, tau: null }, overlay: null };
      }
      drawFrozen();
    },
    debugCardRect(): ScreenRect | null {
      return disposed ? null : impl.cardRect();
    },
    dispose() {
      if (disposed) return;
      endRun();
      disposed = true;
      loop.dispose();
      unwatch();
      overlay.dispose();
      impl.dispose();
      host.classList.remove('mzo-stage');
    },
  };
}
```

- [ ] **Step 7: 写 src/three/opening/shelf.ts**

```ts
import type { BoxTier } from '../../content/types';
import type { OpeningSeries } from './types';

/** 货架上的一个盒子模型：知道自己是哪一档，能换系列，能释放 */
export interface ShelfModel {
  readonly tier: BoxTier;
  setSeries(series: OpeningSeries): void;
  dispose(): void;
}

export interface ShelfHooks<M extends ShelfModel> {
  /** 建一档的模型；抛错时货架和当前显示的模型都不变 */
  build(tier: BoxTier, series: OpeningSeries): M;
  /** 换上来显示 */
  show(model: M): void;
  /** 换下去藏起来（模型留着，下次切回来不用重建） */
  hide(model: M): void;
}

const sameSeries = (a: OpeningSeries, b: OpeningSeries) => a.name === b.name && a.color === b.color && a.colorDark === b.colorDark;

/**
 * 三档盒子模型的缓存（设计文档 §5.3 左右滑切档）：每档第一次用到时才建，之后切档只换显示，不重画贴图、不重新编译着色器。
 * 先建好再换下旧的，建失败时原来的盒子照常显示；同一档换系列时才重画系列贴图
 */
export class TierShelf<M extends ShelfModel> {
  private readonly models = new Map<BoxTier, { model: M; series: OpeningSeries }>();
  private shown: M | null = null;
  private readonly hooks: ShelfHooks<M>;

  constructor(hooks: ShelfHooks<M>) {
    this.hooks = hooks;
  }

  /** 当前显示的模型；还没放过盒子时为 null */
  get current(): M | null {
    return this.shown;
  }

  /** 显示某一档、某个系列的盒子 */
  put(tier: BoxTier, series: OpeningSeries): M {
    let entry = this.models.get(tier);
    if (!entry) {
      entry = { model: this.hooks.build(tier, series), series };
      this.models.set(tier, entry);
    } else if (!sameSeries(entry.series, series)) {
      entry.model.setSeries(series);
      entry.series = series;
    }
    const model = entry.model;
    if (this.shown !== model) {
      if (this.shown) this.hooks.hide(this.shown);
      this.hooks.show(model);
      this.shown = model;
    }
    return model;
  }

  dispose(): void {
    for (const { model } of this.models.values()) model.dispose();
    this.models.clear();
    this.shown = null;
  }
}
```

- [ ] **Step 8: 运行测试确认通过**

Run: `npx vitest run tests/three-shelf.test.ts tests/three-stage.test.ts`
Expected: PASS，`Tests  51 passed (51)`

- [ ] **Step 9: 改 src/three/opening/card3d.ts**

第 1 处，找到：

```ts
/** 开盒里的那张卡：正反两面 + 稀有 / 隐藏款的镭射罩 + 珍藏版的金色厚边。几何体、材质、贴图都归这张卡，dispose 时释放 */
export class Card3D {
  readonly group = new THREE.Group();
  private readonly owned: { dispose(): void }[] = [];
  private readonly holoTexture: THREE.Texture | null;

```

换成：

```ts
/** 开盒里的那张卡：正反两面 + 稀有 / 隐藏款的镭射罩 + 珍藏版的金色厚边。几何体、材质、贴图都归这张卡，dispose 时释放 */
export class Card3D {
  readonly group = new THREE.Group();
  /** 这张卡自己的贴图（正反面、镭射罩），开盒前预先传上 GPU 用 */
  readonly textures: THREE.Texture[] = [];
  private readonly owned: { dispose(): void }[] = [];
  private readonly holoTexture: THREE.Texture | null;

```

第 2 处，找到：

```ts
      this.owned.push(x);
      return x;
    };
    const thick = front.effects.thick;
    const half = (thick ? THICK_DEPTH : 0.008) / 2;
    const r = cardRadius(front);
    const geometry = own(roundedRectGeometry(CARD_SIZE.w, CARD_SIZE.h, r));
    const face = (art: FaceArt) => own(new THREE.MeshBasicMaterial({ map: own(faceTexture(art)), alphaTest: 0.5, toneMapped: false }));

    const frontMesh = new THREE.Mesh(geometry, face(front));
    frontMesh.name = 'front';
```

换成：

```ts
      this.owned.push(x);
      return x;
    };
    const texture = <T extends THREE.Texture>(t: T): T => {
      this.textures.push(t);
      return own(t);
    };
    const thick = front.effects.thick;
    const half = (thick ? THICK_DEPTH : 0.008) / 2;
    const r = cardRadius(front);
    const geometry = own(roundedRectGeometry(CARD_SIZE.w, CARD_SIZE.h, r));
    const face = (art: FaceArt) => own(new THREE.MeshBasicMaterial({ map: texture(faceTexture(art)), alphaTest: 0.5, toneMapped: false }));

    const frontMesh = new THREE.Mesh(geometry, face(front));
    frontMesh.name = 'front';
```

第 3 处，找到：

```ts

    this.holoTexture = null;
    if (HOLO_OPACITY[rarity] > 0) {
      const t = own(holo.clone());
      t.needsUpdate = true;
      this.holoTexture = t;
      const material = own(new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: HOLO_OPACITY[rarity], blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
```

换成：

```ts

    this.holoTexture = null;
    if (HOLO_OPACITY[rarity] > 0) {
      const t = texture(holo.clone());
      t.needsUpdate = true;
      this.holoTexture = t;
      const material = own(new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: HOLO_OPACITY[rarity], blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
```

- [ ] **Step 10: 改 src/three/opening/boxViewer.ts**

改完是：

```ts
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BoxTier } from '../../content/types';
import { browserCanvas, createFxTextures } from './boxTextures';
import { Burst, burstSpecs } from './burst';
import { fitCamera } from './camera';
import { CARD_SIZE, Card3D } from './card3d';
import type { FrameInput, ImplRun, StageImpl } from './impl';
import { STAGE_LOOK, lightLevels, omenColor, stageBackground } from './look';
import { TierShelf } from './shelf';
import { PEDESTAL_H, buildTier, type TierModel } from './tiers';
import { CARD_REST, beam, beamSpin, boxShake, cardPose, halo, idleSway, innerLight, sceneDim, seamGlow } from './timeline';
import type { OpeningSeries, ScreenRect } from './types';

/** WebGL2 上下文的参数：和 three 的默认值基本一致，但 three 默认 alpha: true，这里用 alpha: false（舞台背景不透明），另开抗锯齿 */
const CONTEXT: WebGLContextAttributes = { alpha: false, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default' };

/**
 * WebGL 舞台（原型 BoxViewer）：展台、三档盒子、盒缝漏光、盒内光、光柱、光晕、两团粒子和卡片。
 * 拿不到 WebGL2 上下文时返回 null（不打日志），舞台改用 2D；上下文丢失时调用 onLost
 */
export function createWebGLImpl(host: HTMLElement, pixelRatioCap: number, onLost: () => void): StageImpl | null {
  const canvas = document.createElement('canvas');
  canvas.className = 'mzo-gl';
  const gl = canvas.getContext('webgl2', CONTEXT);
  if (!gl) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  } catch {
    return null;
  }
  host.prepend(canvas);
  let lost = false;
  const handleLost = () => {
    lost = true;
    onLost();
  };
  canvas.addEventListener('webglcontextlost', handleLost);

  const pixelRatio = () => Math.min(globalThis.devicePixelRatio || 1, pixelRatioCap);
  renderer.setPixelRatio(pixelRatio());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const background = new THREE.Color();
  scene.background = background;
  // 房间环境光照只生成一次
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  const ambient = new THREE.AmbientLight(0xffffff, 0.5);
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -1.5, near: 1, far: 15 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(ambient, sun);

  const fx = createFxTextures(browserCanvas);
  const owned: { dispose(): void }[] = [fx, environment];
  const own = <T extends { dispose(): void }>(x: T): T => {
    owned.push(x);
    return x;
  };

  // 展台（豪华盒加一圈金边）
  const pedestalMaterial = own(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }));
  const pedestal = new THREE.Mesh(own(new THREE.CylinderGeometry(1.5, 1.56, PEDESTAL_H, 72)), pedestalMaterial);
  pedestal.position.y = PEDESTAL_H / 2;
  pedestal.receiveShadow = true;
  const ring = new THREE.Mesh(own(new THREE.TorusGeometry(1.53, 0.028, 12, 120)), own(new THREE.MeshStandardMaterial({ color: '#F2C14E', metalness: 1, roughness: 0.3 })));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = PEDESTAL_H;
  scene.add(pedestal, ring);

  const additive = { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false } as const;
  const glowMaterial = own(new THREE.MeshBasicMaterial({ ...additive }));
  const inner = new THREE.PointLight(0xffffff, 0, 5, 1.2);
  const beamGeometry = own(new THREE.CylinderGeometry(0.78, 0.3, 2.8, 48, 1, true));
  beamGeometry.translate(0, 1.4, 0);
  const beamMaterial = own(new THREE.MeshBasicMaterial({ ...additive, map: fx.beam, side: THREE.DoubleSide }));
  const beamMesh = new THREE.Mesh(beamGeometry, beamMaterial);
  const haloMaterial = own(new THREE.SpriteMaterial({ ...additive, map: fx.spark }));
  const haloSprite = new THREE.Sprite(haloMaterial);
  haloSprite.scale.set(2.6, 2.6, 1);
  const bursts = [new Burst(fx.spark), new Burst(fx.spark)];
  for (const b of bursts) own(b);
  scene.add(inner, beamMesh, haloSprite, ...bursts.map(b => b.points));

  // 三档盒子各建一次，切档只换显示；每个模型带一块自己尺寸的盒缝漏光
  const shelf = new TierShelf<TierModel>({
    build(tier, series) {
      const m = buildTier(tier, series, { createCanvas: browserCanvas, spark: fx.spark });
      m.group.position.y = PEDESTAL_H;
      const [gw, gh, gd, gy] = m.dims.seam;
      const glow = new THREE.Mesh(own(new THREE.BoxGeometry(gw, gh, gd)), glowMaterial);
      glow.position.y = gy;
      m.group.add(glow);
      m.group.visible = false;
      scene.add(m.group);
      return m;
    },
    show(m) {
      m.group.visible = true;
      inner.position.y = PEDESTAL_H + m.dims.lightY;
      beamMesh.position.y = PEDESTAL_H + m.dims.topY - 0.08;
    },
    hide(m) {
      m.group.visible = false;
    },
  });
  let card: Card3D | null = null;
  let run: ImplRun | null = null;
  let size = { width: 0, height: 0 };
  const color = new THREE.Color();

  function dropCard(): void {
    if (!card) return;
    scene.remove(card.group);
    card.dispose();
    card = null;
  }

  /**
   * 开盒前把卡片和粒子的着色器编好、卡面贴图传上 GPU。three 只在物体第一次可见地画出来时才编译、上传，
   * 不预热的话第一次开盒正好卡在卡片出盒（τ≈1.4）那一下；compile 只看可见物体，所以先临时显示出来
   */
  function warmUp(c: Card3D): void {
    if (lost) return;
    const hidden = [c.group, ...bursts.map(b => b.points)].filter(o => !o.visible);
    for (const o of hidden) o.visible = true;
    try {
      renderer.compile(scene, camera);
      for (const t of c.textures) renderer.initTexture(t);
    } finally {
      for (const o of hidden) o.visible = false;
    }
  }

  function dim(k: number): void {
    const l = lightLevels(k);
    sun.intensity = l.sun;
    ambient.intensity = l.ambient;
    scene.environmentIntensity = l.environment;
  }

  function setTier(tier: BoxTier): void {
    const look = STAGE_LOOK[tier];
    pedestalMaterial.color.set(look.pedestal);
    ring.visible = look.ring;
  }

  return {
    mode: 'webgl',
    setBox(tier, series: OpeningSeries) {
      shelf.put(tier, series);
      setTier(tier);
    },
    startRun(r) {
      dropCard();
      run = r;
      card = new Card3D({ front: r.cardFront, back: r.cardBack, rarity: r.rarity, holo: fx.holo });
      scene.add(card.group);
      const top = PEDESTAL_H + (shelf.current?.dims.topY ?? 1);
      burstSpecs(r.rarity, top, CARD_REST, r.seed).forEach((spec, i) => bursts[i]!.setup(spec, r.rarity));
      warmUp(card);
    },
    clearRun() {
      dropCard();
      run = null;
      for (const b of bursts) b.clear();
    },
    render({ time, phase, tau }: FrameInput) {
      const B = shelf.current;
      if (!B || lost || !size.width || !size.height) return;
      const sway = idleSway(time, phase);
      if (!run || tau === null) {
        background.set(stageBackground(B.tier, 0));
        dim(0);
        B.group.rotation.set(0, sway.yaw, 0);
        B.group.position.y = PEDESTAL_H + sway.bob;
        B.pose(0, time);
        glowMaterial.opacity = 0;
        inner.intensity = 0;
        beamMaterial.opacity = 0;
        haloMaterial.opacity = 0;
        for (const b of bursts) b.update(-1);
      } else {
        const k = sceneDim(tau);
        background.set(stageBackground(B.tier, k));
        dim(k);
        color.set(omenColor(run.rarity, time));
        const shake = boxShake(tau, run.rarity);
        B.group.rotation.set(0, sway.yaw * shake.idleYaw, shake.roll);
        B.group.position.y = PEDESTAL_H + shake.lift;
        B.pose(tau, time);
        glowMaterial.color.copy(color);
        glowMaterial.opacity = seamGlow(tau);
        inner.color.copy(color);
        inner.intensity = innerLight(tau);
        const b = beam(tau, run.rarity);
        beamMaterial.color.copy(color);
        beamMaterial.opacity = b.opacity;
        beamMesh.scale.set(b.radius, b.height, b.radius);
        beamMesh.rotation.y = beamSpin(time);
        const h = halo(tau, b.opacity, glowMaterial.opacity);
        const seamY = B.dims.seam[3];
        haloMaterial.color.copy(color);
        haloMaterial.opacity = h.opacity;
        haloSprite.position.y = PEDESTAL_H + seamY + (B.dims.topY + 0.1 - seamY) * h.rise;
        for (const p of bursts) p.update(tau);
        card?.pose(cardPose(tau, PEDESTAL_H + B.dims.topY), time);
      }
      renderer.render(scene, camera);
    },
    resize(width, height) {
      size = { width, height };
      if (!width || !height) return;
      // 窗口挪到另一块屏幕、浏览器缩放都会改设备像素比
      renderer.setPixelRatio(pixelRatio());
      renderer.setSize(width, height, false);
      const fit = fitCamera(width / height);
      camera.aspect = width / height;
      camera.fov = fit.fov;
      camera.position.set(...fit.position);
      camera.lookAt(...fit.target);
      camera.updateProjectionMatrix();
    },
    cardRect(): ScreenRect | null {
      if (!card || !card.group.visible || !size.width) return null;
      // 还没渲染过新相机位置（比如刚 resize）时，相机的世界矩阵是旧的
      camera.updateMatrixWorld();
      card.group.updateMatrixWorld();
      const xs: number[] = [];
      const ys: number[] = [];
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const p = new THREE.Vector3((sx * CARD_SIZE.w) / 2, (sy * CARD_SIZE.h) / 2, 0).applyMatrix4(card.group.matrixWorld).project(camera);
        xs.push(((p.x + 1) / 2) * size.width);
        ys.push(((1 - p.y) / 2) * size.height);
      }
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', handleLost);
      dropCard();
      shelf.dispose();
      for (const x of owned) x.dispose();
      renderer.dispose();
      if (!lost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
```

- [ ] **Step 11: 开盒实验室只在播完时记 done**

`dev/opening.tsx`：

找到：

```tsx
    startRef.current = performance.now();
    const run = stage.playOpening({ tier, rarity, series: toSeries(series), ...art, resultTitle: labTitle(seriesId, rarity), onCue: c => note(c) });
    runRef.current = run;
    // 被重置、换盒子、下一次开盒打断时 done 也会完成，这些不记
    void run.done.then(() => {
      if (runRef.current === run) note('done');
    });
  }

```

换成：

```tsx
    startRef.current = performance.now();
    const run = stage.playOpening({ tier, rarity, series: toSeries(series), ...art, resultTitle: labTitle(seriesId, rarity), onCue: c => note(c) });
    runRef.current = run;
    // 被重置、换盒子、下一次开盒打断时 done 以 interrupted 完成，这些不记
    void run.done.then(end => {
      if (end === 'completed') note('done');
    });
  }

```

- [ ] **Step 12: 全量单测和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 478 个测试）；类型检查退出码 0

- [ ] **Step 13: 截图测试确认开盒画面没变**

`boxViewer.ts` 只能在浏览器里验证：43 张开盒截图覆盖了三档盒子的建模、切档和开盒的每一帧。

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
git status --short tests/visual
```
Expected: `70 passed`；`git status` 没有输出（基准图没有变化）

- [ ] **Step 14: 提交**

```powershell
git add dev/opening.tsx src/three/opening/boxViewer.ts src/three/opening/card3d.ts src/three/opening/index.ts src/three/opening/shelf.ts
git add src/three/opening/stage.ts src/three/opening/types.ts tests/three-shelf.test.ts tests/three-stage.test.ts
git commit -m "feat: 开盒舞台补强（时钟按帧走、停着也重画、done 说明原因、开盒不抛错、三档盒子缓存、着色器预热）"
git status --short
```

---

### Task 3: 界面状态、存档写入队列和原生能力封装

**Files:**
- Modify: `src/engine/daily.ts`、`src/engine/actions.ts`、`tests/daily.test.ts`
- Create: `src/native/haptics.ts`、`src/native/storage.ts`、`src/native/lifecycle.ts`、`src/ui/feedback.ts`、`src/ui/saveQueue.ts`、`src/ui/store.ts`
- Test: `tests/native.test.ts`、`tests/ui-save-queue.test.ts`、`tests/ui-store.test.ts`、`tests/ui-boundary.test.ts`

**Interfaces:**
- Consumes（第 1 阶段已有）：
  - `engine/actions.ts` 的全部动作、`Ctx`、`GameError`、`GameEvent`、`ActionResult`；
  - `engine/daily.ts` 的 `canCheckin`；
  - `ECONOMY.checkin`；
  - `save/storage.ts` 的 `KV`、`localStorageKV()`、`loadSave`、`writeSave`；
  - `engine/rng.ts` 的 `mulberry32`；
  - 第 3 阶段的 `OpeningCue`（只 `import type`）。
- Produces:
  - `engine/daily.ts`：`nextCheckinIndex(state): number`，`actions.checkin` 改用它。
  - `native/haptics.ts`：
    - `type HapticKind = 'light' | 'medium' | 'heavy'`、`interface Haptics { impact(kind): void }`；
    - `VIBRATE_MS`、`Vibrator`；
    - `webHaptics(nav = navigator)`：没有 `vibrate` 时什么都不做，`vibrate` 抛错也不外抛。
  - `native/storage.ts`：`appStorage(): KV`（现在是 localStorage）。
  - `native/lifecycle.ts`：`VisibilitySource`、`watchAppVisibility(onChange, source = document): () => void`（状态真的变了才回调）。
  - `ui/feedback.ts`：`CUE_HAPTIC`（shake → medium、unlock → light、flash → heavy）、`cueFeedback(haptics, enabled): (cue) => void`。
  - `ui/saveQueue.ts`：`class SaveQueue { constructor(write, onError?); save(state): Promise<boolean>; idle(): Promise<void> }`。
  - `ui/store.ts`：
    - 类型和常量：`Action`、`Dispatched`、`Tab`、`Route`、`Toast`、`Celebration`、`DialogAction`、`Dialog`、`Snapshot`、`StoreDeps { now(); rng; save(state): Promise<boolean> }`、`ERROR_TEXT`；
    - `feedbackFor(events)`；
    - `class Store`：`snapshot`、`subscribe`、`now`、`dispatch`、`persist`、`go`、`selectSeries`、`setImmersive`、`toast`、`dismissToast`、`dismissCelebration`、`ask`、`confirm`、`answer`。
  - `tests/ui-boundary.test.ts`：界面模块边界（见 Global Constraints），并带防空转下限。

- [ ] **Step 1: 改 tests/daily.test.ts**

改完是：

```ts
import { describe, expect, it } from 'vitest';
import { canCheckin, dailyTasks, nextCheckinIndex, rollDaily } from '../src/engine/daily';
import { localDateKey } from '../src/engine/time';
import { T0, days, freshState } from './helpers';

describe('本地日期', () => {
  it('YYYY-MM-DD，跨零点换日', () => {
    expect(localDateKey(new Date(2026, 10, 30, 23, 59).getTime())).toBe('2026-11-30');
    expect(localDateKey(new Date(2026, 11, 1, 0, 1).getTime())).toBe('2026-12-01');
    expect(localDateKey(new Date(2027, 0, 5, 12, 0).getTime())).toBe('2027-01-05');
  });
});

describe('每日重置', () => {
  it('日期前进时清零', () => {
    const s = freshState();
    s.daily.opened = 2;
    s.daily.claimed = ['open3'];
    rollDaily(s, T0 + days(1));
    expect(s.daily).toEqual({ date: '2026-12-01', opened: 0, collected: 0, brokeDown: 0, claimed: [] });
  });

  it('同一天和时钟往回调都不清零', () => {
    const s = freshState();
    s.daily.opened = 2;
    rollDaily(s, T0 + 3_600_000);
    rollDaily(s, T0 - days(2));
    expect(s.daily.opened).toBe(2);
    expect(s.daily.date).toBe('2026-11-30');
  });
});

describe('签到判定', () => {
  it('从未签到可签；签过后同一天和更早的日期不可签', () => {
    const s = freshState();
    expect(canCheckin(s, T0)).toBe(true);
    s.checkin.lastDate = '2026-11-30';
    expect(canCheckin(s, T0)).toBe(false);
    expect(canCheckin(s, T0 - days(1))).toBe(false);
    expect(canCheckin(s, T0 + days(1))).toBe(true);
  });
});

describe('每日任务进度', () => {
  it('进度封顶在目标值，记录完成和已领', () => {
    const s = freshState();
    s.daily.opened = 5;
    s.daily.collected = 1;
    s.daily.claimed = ['collect1'];
    const t = dailyTasks(s, T0);
    expect(t.map(x => [x.id, x.progress, x.done, x.claimed])).toEqual([
      ['open3', 3, true, false],
      ['collect1', 1, true, true],
      ['breakdown1', 0, false, false],
    ]);
  });

  it('存档日期是昨天时按全 0 显示，且不修改 state', () => {
    const s = freshState();
    s.daily.opened = 3;
    const t = dailyTasks(s, T0 + days(1));
    expect(t.every(x => x.progress === 0 && !x.claimed)).toBe(true);
    expect(s.daily.opened).toBe(3);
  });
});

describe('下一次签到的下标', () => {
  it('按循环长度取模：旧存档里超出范围的下标也落在 0–6', () => {
    for (const [dayIndex, idx] of [[0, 0], [6, 6], [7, 0], [13, 6], [15, 1]] as const) {
      expect(nextCheckinIndex(freshState({ checkin: { lastDate: null, dayIndex } })), String(dayIndex)).toBe(idx);
    }
  });
});
```

- [ ] **Step 2: 写失败的测试 tests/native.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { VIBRATE_MS, webHaptics, type HapticKind } from '../src/native/haptics';
import { watchAppVisibility, type VisibilitySource } from '../src/native/lifecycle';
import { CUE_HAPTIC, cueFeedback } from '../src/ui/feedback';

describe('震动', () => {
  it('网页版用 navigator.vibrate，强度换成时长', () => {
    const calls: unknown[] = [];
    const h = webHaptics({ vibrate: (p: number) => (calls.push(p), true) });
    h.impact('light');
    h.impact('heavy');
    expect(calls).toEqual([VIBRATE_MS.light, VIBRATE_MS.heavy]);
    expect(VIBRATE_MS.light).toBeLessThan(VIBRATE_MS.medium);
    expect(VIBRATE_MS.medium).toBeLessThan(VIBRATE_MS.heavy);
  });

  it('不支持或抛错时什么都不做', () => {
    expect(() => webHaptics({}).impact('medium')).not.toThrow();
    expect(() => webHaptics(undefined).impact('medium')).not.toThrow();
    expect(() => webHaptics({ vibrate: () => { throw new Error('no gesture'); } }).impact('medium')).not.toThrow();
  });

  it('开盒触感：摇晃 medium、开锁 light、闪爆 heavy；设置关了就不震', () => {
    expect(CUE_HAPTIC).toEqual({ shake: 'medium', unlock: 'light', flash: 'heavy' });
    const got: HapticKind[] = [];
    const haptics = { impact: (k: HapticKind) => got.push(k) };
    const on = cueFeedback(haptics, true);
    on('shake');
    on('flash');
    cueFeedback(haptics, false)('flash');
    expect(got).toEqual(['medium', 'heavy']);
  });
});

describe('前后台', () => {
  function fakeDocument() {
    const listeners = new Set<() => void>();
    const doc = {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: (_: 'visibilitychange', l: () => void) => listeners.add(l),
      removeEventListener: (_: 'visibilitychange', l: () => void) => listeners.delete(l),
    };
    const set = (state: DocumentVisibilityState) => {
      doc.visibilityState = state;
      for (const l of [...listeners]) l();
    };
    return { doc: doc as VisibilitySource, set, count: () => listeners.size };
  }

  it('切到后台、回到前台各回调一次；状态没变不回调；取消订阅后不再回调', () => {
    const f = fakeDocument();
    const seen: boolean[] = [];
    const off = watchAppVisibility(v => seen.push(v), f.doc);
    f.set('hidden');
    f.set('hidden');
    f.set('visible');
    off();
    f.set('hidden');
    expect(seen).toEqual([false, true]);
    expect(f.count()).toBe(0);
  });
});
```

- [ ] **Step 3: 写失败的测试 tests/ui-save-queue.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import type { SaveState } from '../src/engine/state';
import { SaveQueue } from '../src/ui/saveQueue';
import { freshState } from './helpers';

/** 写入要手动放行：记下每次写的是哪一份，release(ok) 结束最早那次 */
function gatedWriter() {
  const writes: number[] = [];
  const gates: ((ok: boolean) => void)[] = [];
  let active = 0;
  let maxActive = 0;
  const write = (state: SaveState) => {
    writes.push(state.coins);
    active++;
    maxActive = Math.max(maxActive, active);
    return new Promise<void>((resolve, reject) => {
      gates.push(ok => {
        active--;
        if (ok) resolve();
        else reject(new Error('disk full'));
      });
    });
  };
  const release = async (ok = true) => {
    gates.shift()!(ok);
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  return { write, writes, release, maxActive: () => maxActive };
}

const state = (coins: number) => freshState({ coins });

describe('存档写入队列', () => {
  it('同一时间只写一份；写的时候来的几份只写最新那份，等着的都拿到那次的结果', async () => {
    const w = gatedWriter();
    const q = new SaveQueue(w.write);
    const results: boolean[] = [];
    const track = (p: Promise<boolean>) => void p.then(ok => results.push(ok));
    track(q.save(state(1)));
    track(q.save(state(2)));
    track(q.save(state(3)));
    expect(w.writes).toEqual([1]);
    await w.release();
    expect(results).toEqual([true]);
    expect(w.writes).toEqual([1, 3]);
    await w.release();
    expect(results).toEqual([true, true, true]);
    expect(w.maxActive()).toBe(1);
  });

  it('写失败返回 false、交给 onError，不 reject；之后的写入照常', async () => {
    const w = gatedWriter();
    const errors: unknown[] = [];
    const q = new SaveQueue(w.write, e => errors.push(e));
    const first = q.save(state(1));
    await w.release(false);
    expect(await first).toBe(false);
    expect(errors).toHaveLength(1);
    const second = q.save(state(2));
    await w.release();
    expect(await second).toBe(true);
  });

  it('idle 等排着的写入全部结束；空闲时立刻完成', async () => {
    const w = gatedWriter();
    const q = new SaveQueue(w.write);
    let idle = false;
    await q.idle();
    void q.save(state(1));
    void q.save(state(2));
    void q.idle().then(() => (idle = true));
    await w.release();
    expect(idle).toBe(false);
    await w.release();
    expect(idle).toBe(true);
  });

  it('写入同步抛错也算写失败', async () => {
    const q = new SaveQueue(() => {
      throw new Error('sync');
    });
    expect(await q.save(state(1))).toBe(false);
  });
});
```

- [ ] **Step 4: 写失败的测试 tests/ui-store.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { breakdownValue } from '../src/engine/collection';
import { mulberry32 } from '../src/engine/rng';
import type { SaveState } from '../src/engine/state';
import { Store, feedbackFor } from '../src/ui/store';
import { T0, card, freshState } from './helpers';

/** 存档写入可以手动放行的假 save */
function deferredSave() {
  const saved: SaveState[] = [];
  const pending: ((ok: boolean) => void)[] = [];
  return {
    saved,
    save: (s: SaveState) => {
      saved.push(s);
      return new Promise<boolean>(resolve => pending.push(resolve));
    },
    finish: async (ok = true) => {
      pending.shift()!(ok);
      for (let i = 0; i < 5; i++) await Promise.resolve();
    },
  };
}

function store(game = freshState(), save: (s: SaveState) => Promise<boolean> = async () => true) {
  return new Store(game, { now: () => T0, rng: mulberry32(7), save });
}

describe('界面状态：派发动作', () => {
  it('先写存档，写完才刷新界面', async () => {
    const d = deferredSave();
    const s = store(freshState(), d.save);
    let notified = 0;
    s.subscribe(() => notified++);
    const result = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    await Promise.resolve();
    expect(d.saved).toHaveLength(1);
    expect(d.saved[0]!.tickets.basic).toBe(2);
    expect(s.snapshot.game.tickets.basic).toBe(3);
    expect(notified).toBe(0);
    await d.finish();
    const r = await result;
    expect(r.ok && r.saved).toBe(true);
    expect(s.snapshot.game.tickets.basic).toBe(2);
    expect(s.snapshot.game.cards).toHaveLength(1);
    expect(notified).toBeGreaterThan(0);
  });

  it('写失败：新状态照样留在内存里，提示「保存失败」', async () => {
    const s = store(freshState(), async () => false);
    const r = await s.dispatch({ type: 'checkin' });
    expect(r.ok && r.saved).toBe(false);
    expect(s.snapshot.game.coins).toBe(700);
    expect(s.snapshot.toasts.map(t => [t.text, t.tone])).toEqual([['保存失败', 'error'], ['签到 +100 爪爪币', 'info']]);
  });

  it('游戏规则不允许：不写存档、状态不变，提示原因', async () => {
    const saves: SaveState[] = [];
    const s = store(freshState(), async st => (saves.push(st), true));
    const r = await s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'deluxe', useTicket: false });
    expect(r).toEqual({ ok: false, error: 'insufficient_coins' });
    expect(saves).toEqual([]);
    expect(s.snapshot.game.coins).toBe(600);
    expect(s.snapshot.toasts.map(t => t.text)).toEqual(['爪爪币不够']);
  });

  it('连点两次：第二次从第一次的结果算，按顺序刷新', async () => {
    const d = deferredSave();
    const s = store(freshState(), d.save);
    const seen: number[] = [];
    s.subscribe(() => seen.push(s.snapshot.game.tickets.basic));
    const a = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    const b = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    await Promise.resolve();
    expect(d.saved.map(x => x.tickets.basic)).toEqual([2, 1]);
    await d.finish();
    await d.finish();
    await Promise.all([a, b]);
    expect(seen).toEqual([2, 1]);
    expect(s.snapshot.game.cards.map(c => c.id)).toEqual(['c1', 'c2']);
  });

  it('后一次先写完时，前一次写完不会把界面退回旧状态', async () => {
    const resolvers: ((ok: boolean) => void)[] = [];
    const s = store(freshState(), () => new Promise<boolean>(resolve => resolvers.push(resolve)));
    const a = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    const b = s.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'basic', useTicket: true });
    resolvers[1]!(true);
    await b;
    expect(s.snapshot.game.tickets.basic).toBe(1);
    resolvers[0]!(true);
    await a;
    expect(s.snapshot.game.tickets.basic).toBe(1);
  });

  it('一次分解几张只写一次存档；其中一张是最后一张时整批不做', async () => {
    const copies = [card('cat-orange-01'), card('cat-orange-01'), card('cat-orange-01')];
    const saves: SaveState[] = [];
    const s = store(freshState({ cards: copies }), async st => (saves.push(st), true));
    const r = await s.dispatch({ type: 'breakDown', cardIds: [copies[0]!.id, copies[1]!.id] });
    expect(r.ok && r.events.length).toBe(2);
    expect(saves).toHaveLength(1);
    expect(s.snapshot.game.cards.map(c => c.id)).toEqual([copies[2]!.id]);
    expect(s.snapshot.game.coins).toBe(600 + 2 * breakdownValue(copies[0]!));
    expect(s.snapshot.game.daily.brokeDown).toBe(2);

    const two = [card('cat-orange-02'), card('cat-orange-02')];
    const t = store(freshState({ cards: two }));
    expect(await t.dispatch({ type: 'breakDown', cardIds: two.map(c => c.id) })).toEqual({ ok: false, error: 'last_copy' });
    expect(t.snapshot.game.cards).toHaveLength(2);
    expect(t.snapshot.toasts.map(x => x.text)).toEqual(['最后一张不能分解']);
  });

  it('persist 不经过动作写一次当前存档；写失败提示', async () => {
    const saves: SaveState[] = [];
    const game = freshState();
    const ok = store(game, async st => (saves.push(st), true));
    expect(await ok.persist()).toBe(true);
    expect(saves).toEqual([game]);
    const bad = store(game, async () => false);
    expect(await bad.persist()).toBe(false);
    expect(bad.snapshot.toasts.map(t => t.text)).toEqual(['保存失败']);
  });

  it('设置不依赖时间，也走存档', async () => {
    const saves: SaveState[] = [];
    const s = store(freshState(), async st => (saves.push(st), true));
    await s.dispatch({ type: 'updateSettings', patch: { haptics: false } });
    expect(s.snapshot.game.settings).toEqual({ haptics: false, skipAnimation: false });
    expect(saves).toHaveLength(1);
  });
});

describe('界面状态：事件反馈', () => {
  it('得币、得券弹提示；集齐弹庆祝；抽到卡不在这里处理', () => {
    const c = card('cat-orange-01');
    expect(feedbackFor([
      { type: 'cardObtained', card: c, isNew: true, pityTriggered: false },
      { type: 'coinsGained', amount: 37, source: 'collect' },
      { type: 'coinsGained', amount: 20, source: 'breakdown' },
      { type: 'coinsGained', amount: 100, source: 'task' },
      { type: 'ticketGained', tier: 'premium', source: 'checkin' },
      { type: 'setCompleted', seriesId: 'cat-orange', kind: 'daily', coins: 500 },
    ])).toEqual({
      toasts: ['收取 +37 爪爪币', '分解获得 +20 爪爪币', '领取 +100 爪爪币', '获得精品盒免费券 ×1'],
      celebrations: [{ kind: 'daily', seriesId: 'cat-orange', coins: 500 }],
    });
  });

  it('签到第 7 天得精品盒券；庆祝弹窗排队，关掉一个少一个', async () => {
    const s = store(freshState({ checkin: { lastDate: null, dayIndex: 6 } }));
    await s.dispatch({ type: 'checkin' });
    expect(s.snapshot.game.tickets.premium).toBe(1);
    expect(s.snapshot.toasts.map(t => t.text)).toEqual(['获得精品盒免费券 ×1']);
    s.dismissToast(s.snapshot.toasts[0]!.id);
    expect(s.snapshot.toasts).toEqual([]);
  });
});

describe('界面状态：导航、对话框', () => {
  it('切页、选系列、沉浸模式；没变化时不通知', () => {
    const s = store();
    let n = 0;
    const off = s.subscribe(() => n++);
    expect(s.snapshot.route).toEqual({ name: 'open' });
    s.go({ name: 'style', styleId: 'cat-orange-01', back: 'dex' });
    s.selectSeries('cat-ragdoll');
    s.selectSeries('cat-ragdoll');
    s.setImmersive(true);
    s.setImmersive(true);
    expect(n).toBe(3);
    expect(s.snapshot).toMatchObject({ route: { name: 'style', styleId: 'cat-orange-01', back: 'dex' }, seriesId: 'cat-ragdoll', immersive: true });
    off();
    s.go({ name: 'wall' });
    expect(n).toBe(3);
  });

  it('对话框排队；点哪个按钮就返回哪个值', async () => {
    const s = store();
    const a = s.confirm('分解重复', '分解 2 张，得 40 爪爪币', '分解');
    const b = s.ask({ title: '存档无法读取', body: '已经新开一局。', actions: [{ label: '知道了', value: 'ok' }] });
    expect(s.snapshot.dialogs.map(d => d.title)).toEqual(['分解重复', '存档无法读取']);
    expect(s.snapshot.dialogs[0]!.actions.map(x => x.label)).toEqual(['取消', '分解']);
    s.answer(s.snapshot.dialogs[0]!.id, 'cancel');
    expect(await a).toBe(false);
    s.answer(s.snapshot.dialogs[0]!.id, 'ok');
    expect(await b).toBe('ok');
    expect(s.snapshot.dialogs).toEqual([]);
  });
});
```

- [ ] **Step 5: 写界面模块边界测试 tests/ui-boundary.test.ts**

```ts
import { describe, expect, it } from 'vitest';

const uiFiles = import.meta.glob<string>('../src/ui/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
const nativeFiles = import.meta.glob<string>('../src/native/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
const srcFiles = import.meta.glob<string>('../src/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });

/** 静态 import / export … from（同 three-boundary）：第 1 组 type，第 2 组导入的名字，第 4 组模块说明符 */
const IMPORT = /^(?:import|export)\s+(type\s+)?(?:([^'";]*?)\s+from\s+)?(['"])([^'"\r\n]+)\3/gm;
/** 语句开头：用来核对 IMPORT 没有漏认 */
const STATEMENT = /^[ \t]*(?:import(?=[\s{*'"])|export\s+(?:type\s+)?(?:\*[^;'"]*|\{[^}]*\})\s*from\s*['"])/gm;
/** 任何动态加载：import(、require(、import.meta.glob */
const DYNAMIC_ANY = /(?<![\w$.])(?:import|require)\s*\(|\bimport\.meta\.glob\b/g;
/** 参数是字符串字面量的 import('x') */
const DYNAMIC_LITERAL = /(?<![\w$.])import\s*\(\s*(['"])([^'"\r\n]+)\1\s*\)/g;

/** 唯一允许的动态 import：开盒页按需加载 3D 舞台 */
const STAGE_LOADER = '../src/ui/screens/open/stage.ts';

function resolve(file: string, spec: string): string {
  if (!spec.startsWith('.')) return spec;
  const parts = file.split('/').slice(0, -1);
  for (const seg of spec.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

interface Spec {
  file: string;
  typeOnly: boolean;
  target: string;
}

function specifiers(files: Record<string, string>): Spec[] {
  return Object.entries(files).flatMap(([file, source]) =>
    [...source.matchAll(IMPORT)].map(m => ({ file, typeOnly: Boolean(m[1]), target: resolve(file, m[4]!) })),
  );
}

const under = (target: string, dir: string) => target === dir || target.startsWith(`${dir}/`);

describe('界面模块边界', () => {
  const ui = specifiers(uiFiles);

  it('src/ui 不静态引入 3D 舞台的代码（只能 import type），three 只在开盒页按需加载', () => {
    const bad = ui.filter(s => (under(s.target, '../src/three') || s.target === 'three' || s.target.startsWith('three/')) && !s.typeOnly);
    expect(bad.map(s => `${s.file} → ${s.target}`)).toEqual([]);
  });

  it(`动态 import 只有 ${STAGE_LOADER} 里的 import('…/three/opening')`, () => {
    const found: string[] = [];
    for (const [file, source] of Object.entries(uiFiles)) {
      const any = source.match(DYNAMIC_ANY)?.length ?? 0;
      const literal = [...source.matchAll(DYNAMIC_LITERAL)].map(m => resolve(file, m[2]!));
      expect(any, `${file}：动态加载的参数必须是字符串字面量`).toBe(literal.length);
      for (const target of literal) found.push(`${file} → ${target}`);
    }
    expect(found.every(f => f === `${STAGE_LOADER} → ../src/three/opening`), found.join('\n')).toBe(true);
    expect(found.length).toBeLessThanOrEqual(1);
  });

  it('只有 store.ts 调用游戏动作（engine/actions）', () => {
    const bad = ui.filter(s => s.target === '../src/engine/actions' && !s.typeOnly && s.file !== '../src/ui/store.ts');
    expect(bad.map(s => s.file)).toEqual([]);
    expect(ui.some(s => s.target === '../src/engine/actions' && s.file === '../src/ui/store.ts')).toBe(true);
  });

  it('存档读写（save/storage）只在启动（boot.ts）和原生存储（native/storage.ts）里', () => {
    const all = [...ui, ...specifiers(nativeFiles)];
    const bad = all.filter(s => s.target === '../src/save/storage' && !s.typeOnly && s.file !== '../src/ui/boot.ts' && s.file !== '../src/native/storage.ts');
    expect(bad.map(s => s.file)).toEqual([]);
  });

  it('src/native 只依赖自己和 save/storage，不依赖界面、卡面和 3D', () => {
    const bad = specifiers(nativeFiles).filter(s => !under(s.target, '../src/native') && s.target !== '../src/save/storage');
    expect(bad.map(s => `${s.file} → ${s.target}`)).toEqual([]);
  });

  it('src/ui/model 是纯逻辑：不依赖 Preact、样式、界面其余部分和原生能力', () => {
    const model = ui.filter(s => s.file.startsWith('../src/ui/model/'));
    const bad = model.filter(s =>
      s.target === 'preact' || s.target.startsWith('preact/') || s.target.endsWith('.css')
      || (under(s.target, '../src/ui') && !under(s.target, '../src/ui/model'))
      || under(s.target, '../src/native') || under(s.target, '../src/three'));
    expect(bad.map(s => `${s.file} → ${s.target}`)).toEqual([]);
  });

  it('src 里除了界面，没有别处引入 src/ui', () => {
    const others = Object.fromEntries(Object.entries(srcFiles).filter(([f]) => !f.startsWith('../src/ui/') && !f.startsWith('../src/main.')));
    const bad = specifiers(others).filter(s => under(s.target, '../src/ui'));
    expect(bad.map(s => `${s.file} → ${s.target}`)).toEqual([]);
  });

  it('防空转：扫描看到了文件和 import，每条语句都被认出来', () => {
    expect(Object.keys(uiFiles).length).toBeGreaterThanOrEqual(3);
    expect(Object.keys(nativeFiles).length).toBeGreaterThanOrEqual(3);
    expect(ui.length).toBeGreaterThanOrEqual(8);
    for (const [file, source] of Object.entries({ ...uiFiles, ...nativeFiles })) {
      expect([...source.matchAll(IMPORT)].length, file).toBe(source.match(STATEMENT)?.length ?? 0);
    }
  });

  it('规则本身：动态 import 的识别', () => {
    const src = [`const m = await import('../../../three/opening');`, `import('x' + y);`, `require('z');`, `import.meta.glob('./*.ts');`, `import.meta.env.DEV;`].join('\n');
    expect(src.match(DYNAMIC_ANY)?.length).toBe(4);
    expect([...src.matchAll(DYNAMIC_LITERAL)].map(m => m[2])).toEqual(['../../../three/opening']);
    expect(resolve(STAGE_LOADER, '../../../three/opening')).toBe('../src/three/opening');
  });
});
```

- [ ] **Step 6: 运行测试确认失败**

Run: `npx vitest run tests/daily.test.ts tests/native.test.ts tests/ui-boundary.test.ts tests/ui-save-queue.test.ts tests/ui-store.test.ts`
Expected: FAIL，`Test Files  5 failed (5)`、`Tests  3 failed | 13 passed (16)`。
- `native`、`ui-save-queue`、`ui-store` 三个文件分别报 `Cannot find module '../src/native/haptics'`、`'../src/ui/saveQueue'`、`'../src/ui/store'`。
- `daily` 的「按循环长度取模」失败（`nextCheckinIndex is not a function`）。
- `ui-boundary` 有两个失败：「只有 store.ts 调用游戏动作」（`expected false to be true`）和防空转（`expected 0 to be greater than or equal to 3`）。

- [ ] **Step 7: 改 src/engine/daily.ts**

改完是：

```ts
import { ECONOMY, type DailyTaskDef } from '../config/economy';
import type { DailyState, SaveState } from './state';
import { localDateKey } from './time';

export const ALL_BONUS_ID = 'all';

const emptyDaily = (date: string): DailyState => ({ date, opened: 0, collected: 0, brokeDown: 0, claimed: [] });

/** 本地日期前进时清零每日计数。直接修改传入的 state，调用方应传入克隆 */
export function rollDaily(state: SaveState, now: number): void {
  const today = localDateKey(now);
  if (today > state.daily.date) state.daily = emptyDaily(today);
}

export function canCheckin(state: SaveState, now: number): boolean {
  const last = state.checkin.lastDate;
  return last === null || localDateKey(now) > last;
}

/**
 * 下一次签到领第几天的奖励（0 起）。存档里的下标先对循环长度取模：以后改循环天数时，
 * 旧存档里超出范围的下标不会让存档失效或崩溃。签到动作和任务页都用它
 */
export function nextCheckinIndex(state: SaveState): number {
  return state.checkin.dayIndex % ECONOMY.checkin.length;
}

export interface TaskStatus extends DailyTaskDef {
  progress: number;
  done: boolean;
  claimed: boolean;
}

export function dailyTasks(state: SaveState, now: number): TaskStatus[] {
  const today = localDateKey(now);
  const d = today > state.daily.date ? emptyDaily(today) : state.daily;
  return ECONOMY.dailyTasks.map(t => {
    const progress = Math.min(d[t.counter], t.target);
    return { ...t, progress, done: progress >= t.target, claimed: d.claimed.includes(t.id) };
  });
}
```

- [ ] **Step 8: 改 src/engine/actions.ts**

第 1 处，找到：

```ts
import { editionOf, type BoxTier } from '../content/types';
import { ECONOMY } from '../config/economy';
import { breakdownValue, canBreakDown, grantSetRewards, ownedEditions } from './collection';
import { ALL_BONUS_ID, canCheckin, dailyTasks, rollDaily } from './daily';
import { rollCard } from './gacha';
import type { Rng } from './rng';
import type { CardInstance, SaveState } from './state';
```

换成：

```ts
import { editionOf, type BoxTier } from '../content/types';
import { ECONOMY } from '../config/economy';
import { breakdownValue, canBreakDown, grantSetRewards, ownedEditions } from './collection';
import { ALL_BONUS_ID, canCheckin, dailyTasks, nextCheckinIndex, rollDaily } from './daily';
import { rollCard } from './gacha';
import type { Rng } from './rng';
import type { CardInstance, SaveState } from './state';
```

第 2 处，找到：

```ts
export function checkin(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (!canCheckin(s, ctx.now)) return fail('already_checked_in');
  // 下标先对循环长度取模：以后改循环天数时，旧存档里超出范围的下标不会让存档失效或崩溃
  const len = ECONOMY.checkin.length;
  const idx = s.checkin.dayIndex % len;
  const reward = ECONOMY.checkin[idx]!;
  s.checkin.lastDate = localDateKey(ctx.now);
  s.checkin.dayIndex = (idx + 1) % len;
  if ('coins' in reward) {
    s.coins += reward.coins;
    return done(s, [{ type: 'coinsGained', amount: reward.coins, source: 'checkin' }]);
```

换成：

```ts
export function checkin(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (!canCheckin(s, ctx.now)) return fail('already_checked_in');
  const idx = nextCheckinIndex(s);
  const reward = ECONOMY.checkin[idx]!;
  s.checkin.lastDate = localDateKey(ctx.now);
  s.checkin.dayIndex = (idx + 1) % ECONOMY.checkin.length;
  if ('coins' in reward) {
    s.coins += reward.coins;
    return done(s, [{ type: 'coinsGained', amount: reward.coins, source: 'checkin' }]);
```

- [ ] **Step 9: 写 src/native/haptics.ts**

```ts
/** 震动强度：开盒摇晃 medium、豪华盒开锁 light、翻面闪爆 heavy */
export type HapticKind = 'light' | 'medium' | 'heavy';

export interface Haptics {
  impact(kind: HapticKind): void;
}

/** 网页版的震动时长（毫秒）；第 8 阶段打包时换成 Capacitor Haptics 的 impact 强度 */
export const VIBRATE_MS: Record<HapticKind, number> = { light: 12, medium: 24, heavy: 40 };

/** 网页版要用的 navigator 的那一点 */
export interface Vibrator {
  vibrate?(pattern: number): boolean;
}

/** 网页版：navigator.vibrate；浏览器不支持或拒绝时什么都不做 */
export function webHaptics(nav: Vibrator | undefined = globalThis.navigator): Haptics {
  return {
    impact(kind) {
      try {
        nav?.vibrate?.(VIBRATE_MS[kind]);
      } catch {
        // 有的 WebView 在没有用户手势时直接抛错，震动不是必需的
      }
    },
  };
}
```

- [ ] **Step 10: 写 src/native/storage.ts**

```ts
import { localStorageKV, type KV } from '../save/storage';

/** App 的存档存储。网页版用 localStorage；第 8 阶段打包时换成 Capacitor Preferences（接口不变） */
export function appStorage(): KV {
  return localStorageKV();
}
```

- [ ] **Step 11: 写 src/native/lifecycle.ts**

```ts
/** 页面能不能看见：前台 true、切到后台 / 锁屏 false */
export interface VisibilitySource {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

/**
 * App 切到后台 / 回到前台时回调（不立刻回调当前状态）；返回取消订阅。
 * 网页版用 visibilitychange，第 8 阶段打包时换成 Capacitor App 的 pause / resume
 */
export function watchAppVisibility(onChange: (visible: boolean) => void, source: VisibilitySource = document): () => void {
  let last = source.visibilityState === 'visible';
  const handle = () => {
    const visible = source.visibilityState === 'visible';
    if (visible === last) return;
    last = visible;
    onChange(visible);
  };
  source.addEventListener('visibilitychange', handle);
  return () => source.removeEventListener('visibilitychange', handle);
}
```

- [ ] **Step 12: 写 src/ui/feedback.ts**

```ts
import type { HapticKind, Haptics } from '../native/haptics';
import type { OpeningCue } from '../three/opening';

/** 开盒的三个触感时刻对应的震动强度 */
export const CUE_HAPTIC: Record<OpeningCue, HapticKind> = { shake: 'medium', unlock: 'light', flash: 'heavy' };

/** 开盒舞台的 onCue：设置里关了震动反馈就什么都不做 */
export function cueFeedback(haptics: Haptics, enabled: boolean): (cue: OpeningCue) => void {
  return cue => {
    if (enabled) haptics.impact(CUE_HAPTIC[cue]);
  };
}
```

- [ ] **Step 13: 写 src/ui/saveQueue.ts**

```ts
import type { SaveState } from '../engine/state';

/**
 * 存档写入队列：同一时间只有一次写入在跑（writeSave 先读主存档再写备份和主存档，两次交叠会把备份写乱）。
 * 写的过程中又来了新存档，只记住最新的一份，这次写完接着写它；中间被跳过的那几份，调用方拿到的是最新那次写入的结果
 */
export class SaveQueue {
  private running: Promise<void> | null = null;
  private pending: { state: SaveState; waiters: ((ok: boolean) => void)[] } | null = null;
  private readonly write: (state: SaveState) => Promise<void>;
  private readonly onError: (error: unknown) => void;

  constructor(write: (state: SaveState) => Promise<void>, onError: (error: unknown) => void = () => {}) {
    this.write = write;
    this.onError = onError;
  }

  /** 排队写入；写成功是 true，写失败是 false（不会 reject） */
  save(state: SaveState): Promise<boolean> {
    return new Promise(resolve => {
      if (this.pending) {
        this.pending.state = state;
        this.pending.waiters.push(resolve);
      } else {
        this.pending = { state, waiters: [resolve] };
      }
      this.running ??= this.drain();
    });
  }

  /** 等排着的写入全部结束 */
  idle(): Promise<void> {
    return this.running ?? Promise.resolve();
  }

  private async drain(): Promise<void> {
    while (this.pending) {
      const { state, waiters } = this.pending;
      this.pending = null;
      let ok = true;
      try {
        await this.write(state);
      } catch (e) {
        ok = false;
        this.onError(e);
      }
      for (const resolve of waiters) resolve(ok);
    }
    this.running = null;
  }
}
```

- [ ] **Step 14: 写 src/ui/store.ts**

```ts
import { SERIES } from '../content';
import type { BoxTier } from '../content/types';
import * as actions from '../engine/actions';
import type { ActionResult, Ctx, GameError, GameEvent } from '../engine/actions';
import type { Rng } from '../engine/rng';
import type { SaveState } from '../engine/state';

/** 界面能派发的动作（设计文档 §8.5：界面只通过这里改存档） */
export type Action =
  | { type: 'openBox'; seriesId: string; tier: BoxTier; useTicket: boolean }
  | { type: 'placeOnWall'; slot: number; cardId: string }
  | { type: 'removeFromWall'; slot: number }
  | { type: 'unlockWallSlot' }
  | { type: 'collectWall' }
  | { type: 'settleWall' }
  /** 一次分解几张（详情页「分解重复」）；其中一张不能分解时整批都不做 */
  | { type: 'breakDown'; cardIds: string[] }
  | { type: 'checkin' }
  | { type: 'claimDailyTask'; taskId: string }
  | { type: 'claimDailyAllBonus' }
  | { type: 'updateSettings'; patch: Partial<SaveState['settings']> };

export type Dispatched =
  | { ok: true; state: SaveState; events: GameEvent[]; saved: boolean }
  | { ok: false; error: GameError };

/** 底部导航的五个入口（宠物设计文档 §6.1） */
export type Tab = 'open' | 'dex' | 'wall' | 'home' | 'tasks';

export type Route =
  | { name: Tab }
  | { name: 'style'; styleId: string; back: Tab }
  | { name: 'settings'; back: Tab };

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error';
}

/** 集齐奖励的庆祝弹窗（宠物阶段的等级提升也会用同一个弹窗） */
export interface Celebration {
  id: number;
  kind: 'daily' | 'full';
  seriesId: string;
  coins: number;
}

export interface DialogAction {
  label: string;
  value: string;
  primary?: boolean;
}

export interface Dialog {
  id: number;
  title: string;
  body: string;
  actions: DialogAction[];
}

export interface Snapshot {
  game: SaveState;
  route: Route;
  /** 开盒页和图鉴当前选的系列（两页共用） */
  seriesId: string;
  toasts: Toast[];
  celebrations: Celebration[];
  dialogs: Dialog[];
  /** 开盒动画和结果页：藏起顶栏和底部导航，庆祝弹窗等结果页关掉再弹 */
  immersive: boolean;
}

export interface StoreDeps {
  now(): number;
  rng: Rng;
  /** 写存档：写成功 true、失败 false，不 reject（SaveQueue.save） */
  save(state: SaveState): Promise<boolean>;
}

export const ERROR_TEXT: Record<GameError, string> = {
  unknown_series: '这个系列还没上架',
  insufficient_coins: '爪爪币不够',
  no_ticket: '没有免费券了',
  card_not_found: '找不到这张卡',
  card_on_wall: '这张卡在展示墙上，先取下来',
  last_copy: '最后一张不能分解',
  slot_locked: '这个格子还没解锁',
  max_slots: '格子已经全部解锁',
  already_checked_in: '今天已经签到过了',
  unknown_task: '没有这个任务',
  task_not_done: '任务还没完成',
  already_claimed: '已经领过了',
};

const TIER_NAME: Record<BoxTier, string> = { basic: '普通盒', premium: '精品盒', deluxe: '豪华盒' };
const COIN_SOURCE: Record<Extract<GameEvent, { type: 'coinsGained' }>['source'], string> = {
  collect: '收取',
  breakdown: '分解获得',
  checkin: '签到',
  task: '领取',
};

/** 事件该给的反馈：得币、得券弹提示；集齐弹庆祝。抽到卡由开盒页自己显示，不在这里 */
export function feedbackFor(events: readonly GameEvent[]): { toasts: string[]; celebrations: Omit<Celebration, 'id'>[] } {
  const toasts: string[] = [];
  const celebrations: Omit<Celebration, 'id'>[] = [];
  for (const e of events) {
    if (e.type === 'coinsGained') toasts.push(`${COIN_SOURCE[e.source]} +${e.amount} 爪爪币`);
    else if (e.type === 'ticketGained') toasts.push(`获得${TIER_NAME[e.tier]}免费券 ×1`);
    else if (e.type === 'setCompleted') celebrations.push({ kind: e.kind, seriesId: e.seriesId, coins: e.coins });
  }
  return { toasts, celebrations };
}

function apply(state: SaveState, action: Action, ctx: Ctx): ActionResult {
  switch (action.type) {
    case 'openBox':
      return actions.openBox(state, action, ctx);
    case 'placeOnWall':
      return actions.placeOnWall(state, action, ctx);
    case 'removeFromWall':
      return actions.removeFromWall(state, action, ctx);
    case 'unlockWallSlot':
      return actions.unlockWallSlot(state, ctx);
    case 'collectWall':
      return actions.collectWall(state, ctx);
    case 'settleWall':
      return actions.settleWall(state, ctx);
    case 'breakDown': {
      let s = state;
      const events: GameEvent[] = [];
      for (const cardId of action.cardIds) {
        const r = actions.breakDown(s, { cardId }, ctx);
        if (!r.ok) return r;
        s = r.state;
        events.push(...r.events);
      }
      return { ok: true, state: s, events };
    }
    case 'checkin':
      return actions.checkin(state, ctx);
    case 'claimDailyTask':
      return actions.claimDailyTask(state, action, ctx);
    case 'claimDailyAllBonus':
      return actions.claimDailyAllBonus(state, ctx);
    case 'updateSettings':
      return actions.updateSettings(state, action.patch);
  }
}

/**
 * 界面唯一的状态来源。派发动作的顺序（设计文档 §8.5）：算出新状态 → 等存档写完 → 再刷新界面。
 * 写失败时新状态照样留在内存里（游戏能接着玩，下一次动作会再写），并提示「保存失败」
 */
export class Store {
  private snap: Snapshot;
  /** 最新算出来的存档（可能还在写）；下一个动作从它算 */
  private latest: SaveState;
  private seq = 0;
  private publishedSeq = 0;
  private nextId = 1;
  private readonly listeners = new Set<() => void>();
  private readonly answers = new Map<number, (value: string) => void>();
  private readonly deps: StoreDeps;

  constructor(game: SaveState, deps: StoreDeps) {
    this.deps = deps;
    this.latest = game;
    this.snap = { game, route: { name: 'open' }, seriesId: SERIES[0]!.id, toasts: [], celebrations: [], dialogs: [], immersive: false };
  }

  get snapshot(): Snapshot {
    return this.snap;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  now(): number {
    return this.deps.now();
  }

  async dispatch(action: Action): Promise<Dispatched> {
    const result = apply(this.latest, action, { now: this.deps.now(), rng: this.deps.rng });
    if (!result.ok) {
      this.toast(ERROR_TEXT[result.error], 'error');
      return result;
    }
    this.latest = result.state;
    const seq = ++this.seq;
    const saved = await this.deps.save(result.state);
    if (seq > this.publishedSeq) {
      this.publishedSeq = seq;
      this.patch({ game: result.state });
    }
    if (!saved) this.toast('保存失败', 'error');
    const { toasts, celebrations } = feedbackFor(result.events);
    for (const text of toasts) this.toast(text);
    if (celebrations.length) this.patch({ celebrations: [...this.snap.celebrations, ...celebrations.map(c => ({ ...c, id: this.nextId++ }))] });
    return { ok: true, state: result.state, events: result.events, saved };
  }

  /** 不经过动作把当前存档写一次（启动时新开了局或换用了备份，让它成为主存档）；写失败提示「保存失败」 */
  async persist(): Promise<boolean> {
    const saved = await this.deps.save(this.latest);
    if (!saved) this.toast('保存失败', 'error');
    return saved;
  }

  go(route: Route): void {
    this.patch({ route });
  }

  selectSeries(seriesId: string): void {
    if (seriesId !== this.snap.seriesId) this.patch({ seriesId });
  }

  setImmersive(immersive: boolean): void {
    if (immersive !== this.snap.immersive) this.patch({ immersive });
  }

  toast(text: string, tone: Toast['tone'] = 'info'): void {
    this.patch({ toasts: [...this.snap.toasts, { id: this.nextId++, text, tone }] });
  }

  dismissToast(id: number): void {
    this.patch({ toasts: this.snap.toasts.filter(t => t.id !== id) });
  }

  dismissCelebration(id: number): void {
    this.patch({ celebrations: this.snap.celebrations.filter(c => c.id !== id) });
  }

  /** 弹一个对话框，等玩家选一个按钮；多个对话框排队，一次显示一个 */
  ask(dialog: Omit<Dialog, 'id'>): Promise<string> {
    const id = this.nextId++;
    this.patch({ dialogs: [...this.snap.dialogs, { ...dialog, id }] });
    return new Promise(resolve => this.answers.set(id, resolve));
  }

  /** 确认框：点「确定」那一个按钮是 true，取消是 false */
  async confirm(title: string, body: string, ok = '确定'): Promise<boolean> {
    return (await this.ask({ title, body, actions: [{ label: '取消', value: 'cancel' }, { label: ok, value: 'ok', primary: true }] })) === 'ok';
  }

  answer(id: number, value: string): void {
    const resolve = this.answers.get(id);
    this.answers.delete(id);
    this.patch({ dialogs: this.snap.dialogs.filter(d => d.id !== id) });
    resolve?.(value);
  }

  private patch(p: Partial<Snapshot>): void {
    this.snap = { ...this.snap, ...p };
    for (const listener of [...this.listeners]) listener();
  }
}
```

- [ ] **Step 15: 运行测试确认通过**

Run: `npx vitest run tests/daily.test.ts tests/native.test.ts tests/ui-boundary.test.ts tests/ui-save-queue.test.ts tests/ui-store.test.ts`
Expected: PASS，`Tests  36 passed (36)`

- [ ] **Step 16: 全量单测和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 508 个测试）；类型检查退出码 0。本任务不改画面，截图测试仍是 70 个，不用跑。

- [ ] **Step 17: 提交**

```powershell
git add src/engine/actions.ts src/engine/daily.ts src/native/haptics.ts src/native/lifecycle.ts src/native/storage.ts
git add src/ui/feedback.ts src/ui/saveQueue.ts src/ui/store.ts tests/daily.test.ts tests/native.test.ts
git add tests/ui-boundary.test.ts tests/ui-save-queue.test.ts tests/ui-store.test.ts
git commit -m "feat: 界面状态、存档写入队列和原生能力封装"
git status --short
```

---

### Task 4: App 外壳、导航、启动流程和庆祝弹窗

**Files:**
- Create:
  - `src/ui/app.tsx`、`src/ui/boot.ts`、`src/ui/hooks.ts`、`src/ui/ui.css`、`src/ui/version.ts`、`src/ui/webview.ts`；
  - `src/ui/components/{icons,CoinPill,TopBar,NavBar,Toasts,DialogHost,Celebration}.tsx`；
  - `src/ui/model/{format,notices,webview,home,tasks}.ts`；
  - `src/ui/screens/{Home,Settings,Dex,Style,Wall,Tasks}Screen.tsx`、`src/ui/screens/open/OpenScreen.tsx`；
  - `dev/fixtures.ts`、`dev/app.html`、`dev/app.ts`；
  - `tests/visual/app-helpers.ts`、`tests/visual/app.spec.ts`；
  - 5 张基准图 `app-settings`、`app-home`、`app-dialog-corrupt`、`app-celebrate-daily`、`app-celebrate-full`。
- Modify: `src/ui/store.ts`、`src/main.ts`、`vite.config.ts`、`tests/ui-boundary.test.ts`、`tests/cards-boundary.test.ts`
- Test: `tests/ui-shell.test.ts`

图鉴、详情、展示墙、任务页和开盒页在这里先放占位（标题加「…还在做」），Task 5～10 换成真的。家和设置这里就是最终版。

**Interfaces:**
- Consumes：
  - Task 3 的 `Store`、`SaveQueue`、`webHaptics`、`watchAppVisibility`、`appStorage`；
  - `save/storage.ts` 的 `loadSave(kv, now) → LoadResult { state, source, corrupted, mainProblem }`、`writeSave`、`localStorageKV`、`KV`；
  - `engine/daily.ts` 的 `ALL_BONUS_ID`、`canCheckin`、`dailyTasks`，`engine/time.ts` 的 `localDateKey`；
  - `engine/collection.ts` 的 `seriesProgress`；
  - `cards/` 的 `CardView`、`setAssetResolver`；
  - `dev/devAssets.ts` 的 `devResolve`。
- Produces：
  - `dev/fixtures.ts`：`FIXTURE_SAVES`（`new | mid | corrupt | backup | future`）、`FixtureSave`、`fixtureNow()`（2026-12-01 10:00 本地时间）、`midGame(now)`、`fixtureKV(save, now)`、`failingKV(inner)`。
  - `model/format.ts`：`fmt(n)`（千分位）、`formatHours(hours)`（「2 小时 30 分」）、`TIER_NAME`、`seriesShortName(series)`。
  - `model/notices.ts`：`Notice`、`bootNotices(loaded, missing): Notice[]`。
  - `model/webview.ts`：`WebViewProbe`、`WEBVIEW_FEATURES`、`missingFeatures(probe)`。`webview.ts`：`browserProbe()`。
  - `model/home.ts`：`SeriesDailyProgress`、`topDailyProgress(state, count = 3)`。
  - `model/tasks.ts`：`allBonusClaimed(state, now)`、`taskAttention(state, now)`（导航红点）。
  - `version.ts`：`APP_VERSION = '0.1.0'`。
  - `store.ts`：加 `celebrate(c)`；`TIER_NAME` 挪到 `model/format.ts`。
  - `hooks.ts`：`AppServices { store; haptics; forceFallback }`、`Services`、`useServices()`、`useSnapshot()`、`useNow(intervalMs = 1000)`、`useReducedMotion()`。
  - 组件：
    - `TopBar({ title, sub?, onBack? })`；
    - `Coin`、`CoinPill({ coins })`；
    - `TABS`、`tabOf(route)`、`NavBar`；
    - `TOAST_MS`、`Toasts`；
    - `DialogHost`；
    - `CelebrationModal({ art, title, sub, rewards, button?, onClose })`、`CelebrationHost`；
    - 图标 `Paw`、`TabIcon`、`Gear`、`Back`、`Lock`。
  - 页面：每页根元素是 `<section class="mz-screen" data-screen="…">`。
  - `app.tsx`：`App({ services })`。外壳是 `.mz-app`（沉浸模式加 `immersive`）和 `data-route`；开盒页一直挂着，其他页在 `main.mz-body` 里。
  - `boot.ts`：`BootDeps { kv; now; rng; haptics; probe; forceFallback?; visibility? }`、`AppHandle { store; queue; dispose() }`、`startApp(root, deps)`。
  - `dev/app.ts`：开发版 App，参数见文件开头的注释；挂出 `window.__mzApp`（`AppHandle`）和 `window.__mzDev`（`{ kv, haptics }`，震动记录）。
  - `tests/visual/app-helpers.ts`：`PHONE`（390×844）、`openApp(page, query)`、`cardsReady(page)`、`savedGame(page)`、`watchErrors(page, allow?)`。

- [ ] **Step 1: 写失败的测试 tests/ui-shell.test.ts**

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIXTURE_SAVES, fixtureKV, fixtureNow, midGame } from '../dev/fixtures';
import { createNewSave } from '../src/engine/state';
import { mulberry32 } from '../src/engine/rng';
import { localDateKey } from '../src/engine/time';
import { loadSave } from '../src/save/storage';
import { validateSave } from '../src/save/schema';
import { TABS, tabOf } from '../src/ui/components/NavBar';
import { fmt, formatHours, seriesShortName } from '../src/ui/model/format';
import { topDailyProgress } from '../src/ui/model/home';
import { bootNotices } from '../src/ui/model/notices';
import { allBonusClaimed, taskAttention } from '../src/ui/model/tasks';
import { missingFeatures, type WebViewProbe } from '../src/ui/model/webview';
import { Store } from '../src/ui/store';
import { APP_VERSION } from '../src/ui/version';

const NOW = fixtureNow();
const fresh = { source: 'new', corrupted: false, mainProblem: null } as const;
const allOk: WebViewProbe = { supports: () => true, registerProperty: true, conicGradient: true };

describe('启动说明', () => {
  it('新玩家、正常读到主存档：不弹', () => {
    expect(bootNotices(fresh, [])).toEqual([]);
    expect(bootNotices({ source: 'main', corrupted: false, mainProblem: null }, [])).toEqual([]);
    expect(bootNotices({ source: 'backup', corrupted: false, mainProblem: null }, [])).toEqual([]);
  });

  it('主存档坏了、用了备份：提示从备份恢复', () => {
    const [n] = bootNotices({ source: 'backup', corrupted: true, mainProblem: 'invalid' }, []);
    expect(n!.title).toBe('存档已从备份恢复');
    expect(n!.body).toContain('最近一次操作可能没有保存上');
  });

  it('两份都读不出来：提示新开一局', () => {
    const [n] = bootNotices({ source: 'new', corrupted: true, mainProblem: 'read_error' }, []);
    expect(n!.title).toBe('存档无法读取');
    expect(n!.body).toBe('存档和备份都读不出来，已经新开一局。');
  });

  it('存档来自更新版本：说明原因，不承诺能恢复', () => {
    const [n] = bootNotices({ source: 'new', corrupted: true, mainProblem: 'future_version' }, []);
    expect(n!.body).toContain('更新版本');
    expect(n!.body).not.toContain('恢复');
  });

  it('WebView 缺特性：列出缺的特性，提示去更新；和存档说明一起时排在后面', () => {
    const notices = bootNotices({ source: 'new', corrupted: true, mainProblem: 'invalid' }, ['@property', 'Canvas 锥形渐变']);
    expect(notices.map(n => n.title)).toEqual(['存档无法读取', '请更新 Android System WebView']);
    expect(notices[1]!.body).toContain('@property、Canvas 锥形渐变');
    expect(notices.every(n => n.actions.length === 1 && n.actions[0]!.label === '知道了')).toBe(true);
  });
});

describe('WebView 特性检查', () => {
  it('都支持时没有缺的；都不支持时缺 4 个', () => {
    expect(missingFeatures(allOk)).toEqual([]);
    expect(missingFeatures({ supports: () => false, registerProperty: false, conicGradient: false })).toEqual([
      '容器查询单位', '@property', 'mask-composite', 'Canvas 锥形渐变',
    ]);
  });

  it('mask-composite 只有 -webkit- 写法也算支持', () => {
    const probe = { ...allOk, supports: (c: string) => c !== 'mask-composite: exclude' };
    expect(missingFeatures(probe)).toEqual([]);
  });
});

describe('界面小工具', () => {
  it('千分位、时长、系列短名', () => {
    expect(fmt(12860)).toBe('12,860');
    expect(fmt(999.9)).toBe('999');
    expect(formatHours(0.01)).toBe('不到 1 分');
    expect(formatHours(0.5)).toBe('30 分');
    expect(formatHours(2)).toBe('2 小时');
    expect(formatHours(5.2)).toBe('5 小时 12 分');
    expect(seriesShortName({ name: '英短蓝猫系列' })).toBe('英短蓝猫');
  });

  it('导航五个入口的顺序；详情页和设置页算进打开它们的入口', () => {
    expect(TABS.map(t => t.label)).toEqual(['开盒', '图鉴', '展示墙', '家', '任务']);
    expect(tabOf({ name: 'wall' })).toBe('wall');
    expect(tabOf({ name: 'style', styleId: 'cat-orange-01', back: 'dex' })).toBe('dex');
    expect(tabOf({ name: 'settings', back: 'home' })).toBe('home');
  });

  it('设置页的版本号和 package.json 一致', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('store.celebrate 排队，每个有自己的 id', () => {
    const store = new Store(createNewSave(NOW), { now: () => NOW, rng: mulberry32(1), save: async () => true });
    store.celebrate({ kind: 'daily', seriesId: 'cat-orange', coins: 500 });
    store.celebrate({ kind: 'full', seriesId: 'cat-orange', coins: 5000 });
    const [a, b] = store.snapshot.celebrations;
    expect([a!.kind, b!.kind]).toEqual(['daily', 'full']);
    expect(a!.id).not.toBe(b!.id);
  });
});

describe('任务入口的红点', () => {
  const checkedIn = () => {
    const s = midGame(NOW);
    s.checkin.lastDate = localDateKey(NOW);
    return s;
  };

  it('今天还没签到：亮', () => {
    expect(taskAttention(createNewSave(NOW), NOW)).toBe(true);
    expect(taskAttention(midGame(NOW), NOW)).toBe(true);
  });

  it('签到过、没有做完没领的任务：不亮；开满 3 盒（任务做完没领）：亮', () => {
    const s = checkedIn();
    expect(taskAttention(s, NOW)).toBe(false);
    s.daily.opened = 3;
    expect(taskAttention(s, NOW)).toBe(true);
  });

  it('三个任务都领了：全勤奖励没领时亮，领了不亮', () => {
    const s = checkedIn();
    s.daily = { ...s.daily, opened: 3, collected: 1, brokeDown: 1, claimed: ['open3', 'collect1', 'breakdown1'] };
    expect(taskAttention(s, NOW)).toBe(true);
    s.daily.claimed.push('all');
    expect(taskAttention(s, NOW)).toBe(false);
  });

  it('跨天后昨天领过的全勤奖励不算今天的', () => {
    const s = checkedIn();
    s.daily = { date: localDateKey(NOW - 24 * 3_600_000), opened: 3, collected: 1, brokeDown: 1, claimed: ['open3', 'collect1', 'breakdown1', 'all'] };
    expect(allBonusClaimed(s, NOW)).toBe(false);
    expect(taskAttention(s, NOW)).toBe(false);
  });
});

describe('家（占位页）的系列进度', () => {
  it('新玩家：按系列顺序取前 3 个，都是 0/9', () => {
    expect(topDailyProgress(createNewSave(NOW)).map(r => [r.seriesId, r.daily, r.total])).toEqual([
      ['cat-orange', 0, 9], ['cat-ragdoll', 0, 9], ['cat-british', 0, 9],
    ]);
  });

  it('按日常版进度从高到低', () => {
    expect(topDailyProgress(midGame(NOW)).map(r => [r.seriesId, r.daily])).toEqual([
      ['cat-orange', 7], ['cat-ragdoll', 1], ['cat-british', 0],
    ]);
  });
});

describe('开发页的存档', () => {
  it('midGame 能通过存档校验', () => {
    expect(validateSave(midGame(NOW))).toBe(true);
  });

  it.each([
    ['new', 'new', false, null],
    ['mid', 'main', false, null],
    ['corrupt', 'new', true, 'invalid'],
    ['backup', 'backup', true, 'invalid'],
    ['future', 'new', true, 'future_version'],
  ] as const)('?save=%s 读出来是 source=%s corrupted=%s', async (save, source, corrupted, mainProblem) => {
    const loaded = await loadSave(fixtureKV(save, NOW), NOW);
    expect([loaded.source, loaded.corrupted, loaded.mainProblem]).toEqual([source, corrupted, mainProblem]);
  });

  it('每种存档都有用例', () => {
    expect([...FIXTURE_SAVES]).toEqual(['new', 'mid', 'corrupt', 'backup', 'future']);
  });
});
```

- [ ] **Step 2: 界面边界加 class 重名检查**

`tests/ui-boundary.test.ts`：

第 1 处，找到：

```ts
import { describe, expect, it } from 'vitest';

const uiFiles = import.meta.glob<string>('../src/ui/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
```

换成：

```ts
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const uiFiles = import.meta.glob<string>('../src/ui/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
```

第 2 处，找到：

```ts
    }
  });

  it('规则本身：动态 import 的识别', () => {
    const src = [`const m = await import('../../../three/opening');`, `import('x' + y);`, `require('z');`, `import.meta.glob('./*.ts');`, `import.meta.env.DEV;`].join('\n');
    expect(src.match(DYNAMIC_ANY)?.length).toBe(4);
```

换成：

```ts
    }
  });

  it('界面标签上的 class 不和卡片组件、开盒舞台样式里的类名重名（重名会被套上卡片的样式，比如 mz-back 会被翻转 180°）', () => {
    // Vitest 不处理 CSS（?raw 也是空串），直接读文件
    const componentCss = ['cards', 'three'].flatMap(dir => {
      const root = new URL(`../src/${dir}/`, import.meta.url);
      return readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.css')).map(f => readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8'));
    });
    const taken = new Set(componentCss.flatMap(css => [...css.matchAll(/\.(mzo?-[\w-]+)/g)].map(m => m[1]!)));
    const used = Object.values(uiFiles).flatMap(source =>
      [...source.matchAll(/\bclass=(?:"([^"]*)"|\{`([^`]*)`\})/g)].flatMap(m => (m[1] ?? m[2]!).replace(/\$\{[^}]*\}/g, ' ').split(/\s+/).filter(Boolean)),
    );
    expect(taken.size).toBeGreaterThanOrEqual(20);
    expect(used.length).toBeGreaterThanOrEqual(20);
    expect(used.filter(c => taken.has(c))).toEqual([]);
  });

  it('规则本身：动态 import 的识别', () => {
    const src = [`const m = await import('../../../three/opening');`, `import('x' + y);`, `require('z');`, `import.meta.glob('./*.ts');`, `import.meta.env.DEV;`].join('\n');
    expect(src.match(DYNAMIC_ANY)?.length).toBe(4);
```

- [ ] **Step 3: cards-boundary 的防空转改看正式入口**

`src/main.ts` 不再有画廊链接，改成启动 App。`tests/cards-boundary.test.ts`：

第 1 处，找到：

```ts
  target === '../dev' || target.startsWith('../dev/') || spec === '/dev' || spec.startsWith('/dev/');

describe('src 不依赖 dev', () => {
  it('src/**/*.{ts,tsx} 的所有 import 都不指向 dev/（main.ts 里的 /dev/gallery.html 只是 href 字符串，不算）', () => {
    const bad: string[] = [];
    let total = 0;
    for (const [file, source] of Object.entries(srcFiles)) {
```

换成：

```ts
  target === '../dev' || target.startsWith('../dev/') || spec === '/dev' || spec.startsWith('/dev/');

describe('src 不依赖 dev', () => {
  it('src/**/*.{ts,tsx} 的所有 import 都不指向 dev/', () => {
    const bad: string[] = [];
    let total = 0;
    for (const [file, source] of Object.entries(srcFiles)) {
```

第 2 处，找到：

```ts
      }
    }
    expect(bad).toEqual([]);
    // 防空转：扫描必须看到足够多的文件和 import，并且真的读到了 main.ts 里那个 href
    expect(Object.keys(srcFiles).length).toBeGreaterThanOrEqual(30);
    expect(total).toBeGreaterThanOrEqual(60);
    expect(srcFiles['../src/main.ts']).toContain('/dev/gallery.html');
  });
});

```

换成：

```ts
      }
    }
    expect(bad).toEqual([]);
    // 防空转：扫描必须看到足够多的文件和 import，并且真的读到了入口 main.ts
    expect(Object.keys(srcFiles).length).toBeGreaterThanOrEqual(30);
    expect(total).toBeGreaterThanOrEqual(60);
    expect(srcFiles['../src/main.ts']).toContain("from './ui/boot'");
  });
});

```

- [ ] **Step 4: 运行测试确认失败**

Run: `npx vitest run tests/cards-boundary.test.ts tests/ui-boundary.test.ts tests/ui-shell.test.ts`
Expected: FAIL，`Test Files  3 failed (3)`、`Tests  2 failed | 13 passed (15)`。
- `ui-shell.test.ts` 报 `Cannot find module '../dev/fixtures'`。
- `cards-boundary` 的防空转失败（`expected 'const app = document.getElementById(\…' to contain 'from \'./ui/boot\''`）。
- `ui-boundary` 的 class 重名检查失败（`expected 0 to be greater than or equal to 20`，还没有界面标签）。

- [ ] **Step 5: 写开发用的固定存档 dev/fixtures.ts**

```ts
import type { Variant } from '../src/content/types';
import { createNewSave, type CardInstance, type SaveState } from '../src/engine/state';
import { HOUR_MS, localDateKey } from '../src/engine/time';
import { BACKUP_KEY, MAIN_KEY, memoryKV, type KV } from '../src/save/storage';

/** 开发页 ?save= 的几种存档 */
export const FIXTURE_SAVES = ['new', 'mid', 'corrupt', 'backup', 'future'] as const;
export type FixtureSave = (typeof FIXTURE_SAVES)[number];

/** 截图用的固定时间：2026-12-01 10:00（本机时区） */
export function fixtureNow(): number {
  return new Date(2026, 11, 1, 10, 0, 0).getTime();
}

const DAY_MS = 24 * HOUR_MS;

/** [styleId, variant, serial?]；顺序就是卡片 id 的顺序（c1、c2…） */
const MID_CARDS: readonly [string, Variant, number?][] = [
  ['cat-orange-01', 'daily'],
  ['cat-orange-02', 'daily'],
  ['cat-orange-02', 'daily'],
  ['cat-orange-02', 'daily'],
  ['cat-orange-03', 'daily'],
  ['cat-orange-04', 'daily'],
  ['cat-orange-04', 'daily'],
  ['cat-orange-05', 'daily'],
  ['cat-orange-06', 'daily'],
  ['cat-orange-07', 'daily'],
  ['cat-orange-01', 'tr_base'],
  ['cat-orange-01', 'shine_silver'],
  ['cat-orange-02', 'shine_gold', 23],
  ['cat-orange-03', 'tr_auto', 8],
  ['cat-ragdoll-01', 'daily'],
  ['cat-british-01', 'shine_silver'],
];

/**
 * 玩了几天的存档：橘猫日常版 7/9（歪头杀 3 张、伸懒腰 2 张可分解），几张闪耀版和珍藏版；
 * 展示墙解锁 7 格放了 6 张（照 screens-v1.html），2.5 小时前收取过；昨天签到到第 3 天；今天开了 2 盒、收取过 1 次
 */
export function midGame(now: number): SaveState {
  const s = createNewSave(now - 6 * DAY_MS);
  s.coins = 12860;
  s.tickets = { basic: 0, premium: 1, deluxe: 0 };
  s.cards = MID_CARDS.map(([styleId, variant, serial], i): CardInstance => ({
    id: `c${i + 1}`,
    styleId,
    variant,
    ...(serial === undefined ? {} : { serial }),
    obtainedAt: now - (MID_CARDS.length - i) * HOUR_MS,
  }));
  s.nextCardId = MID_CARDS.length + 1;
  s.pity = { 'cat-orange': 37, 'cat-ragdoll': 1, 'cat-british': 1 };
  s.wall.unlocked = 7;
  s.wall.slots = ['c11', 'c13', 'c14', 'c6', 'c15', 'c16', null, null, null, null, null, null];
  s.wall.bank = 0;
  s.wall.lastTick = now - 2.5 * HOUR_MS;
  s.checkin = { lastDate: localDateKey(now - DAY_MS), dayIndex: 3 };
  s.daily = { date: localDateKey(now), opened: 2, collected: 1, brokeDown: 0, claimed: ['collect1'] };
  return s;
}

/** 开发页的存档内容：新玩家没有存档；corrupt 两份都坏；backup 主存档坏、备份是 midGame；future 是更新版本的存档 */
export function fixtureKV(save: FixtureSave, now: number): KV & { data: Record<string, string> } {
  switch (save) {
    case 'new':
      return memoryKV();
    case 'mid':
      return memoryKV({ [MAIN_KEY]: JSON.stringify(midGame(now)) });
    case 'corrupt':
      return memoryKV({ [MAIN_KEY]: '{"version":1,"coins":', [BACKUP_KEY]: 'not json' });
    case 'backup':
      return memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify(midGame(now)) });
    case 'future':
      return memoryKV({ [MAIN_KEY]: JSON.stringify({ ...midGame(now), version: 99 }) });
  }
}

/** 写入总是失败的存储（开发页 ?kv=failing），读照常 */
export function failingKV(inner: KV): KV {
  return {
    get: key => inner.get(key),
    set: async () => {
      throw new Error('写入失败（开发页 ?kv=failing）');
    },
  };
}
```

- [ ] **Step 6: 写页面数据的纯函数**

`src/ui/model/format.ts`：

```ts
import type { BoxTier, Series } from '../../content/types';

/** 千分位：12860 → 12,860 */
export function fmt(n: number): string {
  return Math.floor(n).toLocaleString('en-US');
}

/** 小时数 → 「5 小时 12 分」；不到 1 分钟是「不到 1 分」 */
export function formatHours(hours: number): string {
  const minutes = Math.floor(hours * 60 + 1e-9);
  if (minutes < 1) return '不到 1 分';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} 分`;
  return m === 0 ? `${h} 小时` : `${h} 小时 ${m} 分`;
}

export const TIER_NAME: Record<BoxTier, string> = { basic: '普通盒', premium: '精品盒', deluxe: '豪华盒' };

/** 系列标签上的短名：去掉「系列」 */
export function seriesShortName(series: Pick<Series, 'name'>): string {
  return series.name.replace(/系列$/, '');
}
```

`src/ui/model/notices.ts`：

```ts
import type { LoadResult } from '../../save/storage';

/** 一条说明，交给 store.ask 弹出来（和 store 的 Dialog 去掉 id 同形） */
export interface Notice {
  title: string;
  body: string;
  actions: { label: string; value: string; primary?: boolean }[];
}

const OK = [{ label: '知道了', value: 'ok', primary: true }];

/** 启动时要弹的说明（设计文档 §9）：存档从备份恢复、存档读不出来新开了局、WebView 太旧。新玩家不弹（开盒页有提示） */
export function bootNotices(loaded: Pick<LoadResult, 'source' | 'corrupted' | 'mainProblem'>, missing: readonly string[]): Notice[] {
  const out: Notice[] = [];
  if (loaded.source === 'backup' && loaded.corrupted) {
    out.push({ title: '存档已从备份恢复', body: '主存档读不出来，已经换用备份，最近一次操作可能没有保存上。', actions: OK });
  } else if (loaded.source === 'new' && loaded.corrupted) {
    out.push(
      loaded.mainProblem === 'future_version'
        ? { title: '存档版本太新', body: '这份存档来自更新版本的萌爪卡盒，当前版本读不了，已经新开一局。', actions: OK }
        : { title: '存档无法读取', body: '存档和备份都读不出来，已经新开一局。', actions: OK },
    );
  }
  if (missing.length > 0) {
    out.push({
      title: '请更新 Android System WebView',
      body: `手机里的 Android System WebView 版本太旧，部分卡面和效果显示不出来（缺少：${missing.join('、')}）。请到应用商店更新「Android System WebView」后再打开萌爪卡盒。`,
      actions: OK,
    });
  }
  return out;
}
```

`src/ui/model/webview.ts`：

```ts
/** 启动时要检查的浏览器能力（设计文档 §9）；探测本身在 src/ui/webview.ts 的 browserProbe */
export interface WebViewProbe {
  /** CSS.supports(条件) */
  supports(condition: string): boolean;
  /** 'registerProperty' in CSS */
  registerProperty: boolean;
  /** 'createConicGradient' in CanvasRenderingContext2D.prototype */
  conicGradient: boolean;
}

/** 卡面依赖、旧 WebView 可能没有的特性；缺任何一个都提示更新 Android System WebView */
export const WEBVIEW_FEATURES: readonly { name: string; ok(p: WebViewProbe): boolean }[] = [
  { name: '容器查询单位', ok: p => p.supports('width: 1cqw') },
  { name: '@property', ok: p => p.registerProperty },
  { name: 'mask-composite', ok: p => p.supports('mask-composite: exclude') || p.supports('-webkit-mask-composite: xor') },
  { name: 'Canvas 锥形渐变', ok: p => p.conicGradient },
];

/** 缺了哪些特性（名字列表）；都有就是空数组 */
export function missingFeatures(probe: WebViewProbe): string[] {
  return WEBVIEW_FEATURES.filter(f => !f.ok(probe)).map(f => f.name);
}
```

`src/ui/model/home.ts`：

```ts
import { SERIES } from '../../content';
import { seriesProgress } from '../../engine/collection';
import type { SaveState } from '../../engine/state';

export interface SeriesDailyProgress {
  seriesId: string;
  name: string;
  color: string;
  daily: number;
  total: number;
}

/** 日常版进度最高的几个系列（宠物设计文档 §6.2 的空房间提示）；进度一样时按系列顺序 */
export function topDailyProgress(state: SaveState, count = 3): SeriesDailyProgress[] {
  return SERIES.map((s, i) => {
    const p = seriesProgress(state, s.id);
    return { i, row: { seriesId: s.id, name: s.name, color: s.color, daily: p.daily, total: p.dailyTotal } };
  })
    .sort((a, b) => b.row.daily - a.row.daily || a.i - b.i)
    .slice(0, count)
    .map(x => x.row);
}
```

`src/ui/model/tasks.ts`：

```ts
import { ALL_BONUS_ID, canCheckin, dailyTasks } from '../../engine/daily';
import type { SaveState } from '../../engine/state';
import { localDateKey } from '../../engine/time';

/** 今天的全勤奖励领过没有（跨天后存档里的 claimed 还是昨天的，不算） */
export function allBonusClaimed(state: SaveState, now: number): boolean {
  return state.daily.date === localDateKey(now) && state.daily.claimed.includes(ALL_BONUS_ID);
}

/** 任务入口要不要亮红点：今天还没签到，或者有做完没领的任务、全勤奖励 */
export function taskAttention(state: SaveState, now: number): boolean {
  if (canCheckin(state, now)) return true;
  const tasks = dailyTasks(state, now);
  if (tasks.some(t => t.done && !t.claimed)) return true;
  return tasks.every(t => t.done) && !allBonusClaimed(state, now);
}
```

- [ ] **Step 7: store 加 celebrate，TIER_NAME 挪到 format**

`src/ui/store.ts`：

第 1 处，找到：

```ts
import type { ActionResult, Ctx, GameError, GameEvent } from '../engine/actions';
import type { Rng } from '../engine/rng';
import type { SaveState } from '../engine/state';

/** 界面能派发的动作（设计文档 §8.5：界面只通过这里改存档） */
export type Action =
```

换成：

```ts
import type { ActionResult, Ctx, GameError, GameEvent } from '../engine/actions';
import type { Rng } from '../engine/rng';
import type { SaveState } from '../engine/state';
import { TIER_NAME } from './model/format';

/** 界面能派发的动作（设计文档 §8.5：界面只通过这里改存档） */
export type Action =
```

第 2 处，找到：

```ts
  already_claimed: '已经领过了',
};

const TIER_NAME: Record<BoxTier, string> = { basic: '普通盒', premium: '精品盒', deluxe: '豪华盒' };
const COIN_SOURCE: Record<Extract<GameEvent, { type: 'coinsGained' }>['source'], string> = {
  collect: '收取',
  breakdown: '分解获得',
```

换成：

```ts
  already_claimed: '已经领过了',
};

const COIN_SOURCE: Record<Extract<GameEvent, { type: 'coinsGained' }>['source'], string> = {
  collect: '收取',
  breakdown: '分解获得',
```

第 3 处，找到：

```ts
    if (!saved) this.toast('保存失败', 'error');
    const { toasts, celebrations } = feedbackFor(result.events);
    for (const text of toasts) this.toast(text);
    if (celebrations.length) this.patch({ celebrations: [...this.snap.celebrations, ...celebrations.map(c => ({ ...c, id: this.nextId++ }))] });
    return { ok: true, state: result.state, events: result.events, saved };
  }

```

换成：

```ts
    if (!saved) this.toast('保存失败', 'error');
    const { toasts, celebrations } = feedbackFor(result.events);
    for (const text of toasts) this.toast(text);
    for (const c of celebrations) this.celebrate(c);
    return { ok: true, state: result.state, events: result.events, saved };
  }

```

第 4 处，找到：

```ts
    this.patch({ toasts: this.snap.toasts.filter(t => t.id !== id) });
  }

  dismissCelebration(id: number): void {
    this.patch({ celebrations: this.snap.celebrations.filter(c => c.id !== id) });
  }
```

换成：

```ts
    this.patch({ toasts: this.snap.toasts.filter(t => t.id !== id) });
  }

  /** 排一个庆祝弹窗（集齐奖励由 dispatch 自动排；开发页也直接调） */
  celebrate(c: Omit<Celebration, 'id'>): void {
    this.patch({ celebrations: [...this.snap.celebrations, { ...c, id: this.nextId++ }] });
  }

  dismissCelebration(id: number): void {
    this.patch({ celebrations: this.snap.celebrations.filter(c => c.id !== id) });
  }
```

- [ ] **Step 8: 写 hooks、版本号和 WebView 探测**

`src/ui/hooks.ts`：

```ts
import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { Haptics } from '../native/haptics';
import type { Snapshot, Store } from './store';

export interface AppServices {
  store: Store;
  haptics: Haptics;
  /** 开盒舞台不试 WebGL，直接用 2D（开发页 ?gl=0） */
  forceFallback: boolean;
}

export const Services = createContext<AppServices | null>(null);

export function useServices(): AppServices {
  const services = useContext(Services);
  if (!services) throw new Error('界面组件要放在 Services.Provider 里');
  return services;
}

/** 强制重画一次的函数 */
function useRerender(): () => void {
  const [, setTick] = useState(0);
  return () => setTick(n => n + 1);
}

/** 当前界面状态；store 有变化就重画 */
export function useSnapshot(): Snapshot {
  const { store } = useServices();
  const bump = useRerender();
  const seen = store.snapshot;
  useEffect(() => {
    const off = store.subscribe(bump);
    // 订阅之前（渲染到 effect 之间）已经变了，补画一次
    if (store.snapshot !== seen) bump();
    return off;
  }, [store]);
  return store.snapshot;
}

/** 每隔 intervalMs 重画一次，返回 store 的当前时间（开发页可以把时间固定住） */
export function useNow(intervalMs = 1000): number {
  const { store } = useServices();
  const bump = useRerender();
  useEffect(() => {
    const id = setInterval(bump, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return store.now();
}

const reducedQuery = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null);

/** 系统是不是开了「减少动态效果」 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => reducedQuery()?.matches ?? false);
  useEffect(() => {
    const q = reducedQuery();
    if (!q) return;
    const update = () => setReduced(q.matches);
    q.addEventListener('change', update);
    update();
    return () => q.removeEventListener('change', update);
  }, []);
  return reduced;
}
```

`src/ui/version.ts`：

```ts
/** 设置页显示的版本号；和 package.json 的 version 一致（tests/ui-shell.test.ts 核对） */
export const APP_VERSION = '0.1.0';
```

`src/ui/webview.ts`：

```ts
import type { WebViewProbe } from './model/webview';

/** 在当前浏览器里探测 §9 的特性清单 */
export function browserProbe(): WebViewProbe {
  const css = typeof CSS === 'undefined' ? null : CSS;
  return {
    supports: condition => css?.supports(condition) ?? false,
    registerProperty: css !== null && 'registerProperty' in css,
    conicGradient: typeof CanvasRenderingContext2D !== 'undefined' && 'createConicGradient' in CanvasRenderingContext2D.prototype,
  };
}
```

- [ ] **Step 9: 写组件**

`src/ui/components/icons.tsx`：

```tsx
import type { Tab } from '../store';

/** 爪爪币上的爪印（screens-v1.html 的 PAW） */
export function Paw() {
  return (
    <svg viewBox="0 0 100 100" fill="#8A4A10" aria-hidden="true">
      <path d="M50 48 C36 48 26 60 27 70 C28 80 38 82 50 79 C62 82 72 80 73 70 C74 60 64 48 50 48Z" />
      <ellipse cx="22" cy="40" rx="9" ry="11.5" transform="rotate(-24 22 40)" />
      <ellipse cx="38" cy="25" rx="9.5" ry="12.5" />
      <ellipse cx="62" cy="25" rx="9.5" ry="12.5" />
      <ellipse cx="78" cy="40" rx="9" ry="11.5" transform="rotate(24 78 40)" />
    </svg>
  );
}

const line = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const;

/** 底部导航的图标；家的图标是新画的，其余照 screens-v1.html */
export function TabIcon({ tab }: { tab: Tab }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {tab === 'open' && <path d="M4 9 L12 5 L20 9 L20 18 L12 22 L4 18 Z M4 9 L12 13 L20 9 M12 13 L12 22" {...line} />}
      {tab === 'dex' && <path d="M5 4 H17 A2 2 0 0 1 19 6 V20 H7 A2 2 0 0 1 5 18 Z M5 18 A2 2 0 0 1 7 16 H19" {...line} />}
      {tab === 'wall' && (
        <>
          <rect x="3.5" y="5" width="7" height="9" rx="1" {...line} />
          <rect x="13.5" y="5" width="7" height="9" rx="1" {...line} />
          <path d="M3 19 H21" {...line} />
        </>
      )}
      {tab === 'home' && <path d="M3.5 11 L12 4 L20.5 11 M6 9.5 V20 H18 V9.5 M10 20 V15 A2 2 0 0 1 14 15 V20" {...line} />}
      {tab === 'tasks' && (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" {...line} />
          <path d="M8.5 10 L10.5 12 L15 8 M8.5 16 H15.5" {...line} />
        </>
      )}
    </svg>
  );
}

export function Gear() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" {...line} />
      <path
        d="M12 2.8 L13.6 2.8 L14.1 5.3 L16 6.1 L18.1 4.7 L19.3 5.9 L17.9 8 L18.7 9.9 L21.2 10.4 L21.2 13.6 L18.7 14.1 L17.9 16 L19.3 18.1 L18.1 19.3 L16 17.9 L14.1 18.7 L13.6 21.2 L10.4 21.2 L9.9 18.7 L8 17.9 L5.9 19.3 L4.7 18.1 L6.1 16 L5.3 14.1 L2.8 13.6 L2.8 10.4 L5.3 9.9 L6.1 8 L4.7 5.9 L5.9 4.7 L8 6.1 L9.9 5.3 L10.4 2.8 Z"
        {...line}
      />
    </svg>
  );
}

export function Back() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 5 L8 12 L15 19" {...line} stroke-width={2.4} />
    </svg>
  );
}

export function Lock() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" {...line} />
      <path d="M8 11 V8 A4 4 0 0 1 16 8 V11" {...line} />
    </svg>
  );
}
```

`src/ui/components/CoinPill.tsx`：

```tsx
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
```

`src/ui/components/TopBar.tsx`：

```tsx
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
```

`src/ui/components/NavBar.tsx`：

```tsx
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

/** 当前页属于哪个入口：详情页和设置页算进打开它们的那个入口 */
export function tabOf(route: Route): Tab {
  return 'back' in route ? route.back : route.name;
}

export function NavBar() {
  const { store } = useServices();
  const { route, game } = useSnapshot();
  // 每分钟看一次：过了零点，签到红点要亮起来
  const now = useNow(60_000);
  const current = tabOf(route);
  const dot: Partial<Record<Tab, boolean>> = { tasks: taskAttention(game, now) };
  return (
    <nav class="mz-nav" aria-label="主导航">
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
```

`src/ui/components/Toasts.tsx`：

```tsx
import { useEffect } from 'preact/hooks';
import { useServices, useSnapshot } from '../hooks';
import type { Toast } from '../store';

/** 提示条显示多久 */
export const TOAST_MS = 2400;

function ToastItem({ toast }: { toast: Toast }) {
  const { store } = useServices();
  useEffect(() => {
    const id = setTimeout(() => store.dismissToast(toast.id), TOAST_MS);
    return () => clearTimeout(id);
  }, [toast.id]);
  return <div class={`mz-toast ${toast.tone}`}>{toast.text}</div>;
}

export function Toasts() {
  const toasts = useSnapshot().toasts.slice(-3);
  return (
    <div class="mz-toasts" role="status" aria-live="polite">
      {toasts.map(t => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
```

`src/ui/components/DialogHost.tsx`：

```tsx
import { useServices, useSnapshot } from '../hooks';

/** 一次显示排在最前面的对话框（store.ask）；不点按钮关不掉 */
export function DialogHost() {
  const { store } = useServices();
  const dialog = useSnapshot().dialogs[0];
  if (!dialog) return null;
  return (
    <div class="mz-veil" data-testid="dialog">
      <div class="mz-dialog" role="alertdialog" aria-modal="true" aria-labelledby={`mz-dlg-${dialog.id}`}>
        <h2 id={`mz-dlg-${dialog.id}`}>{dialog.title}</h2>
        <p>{dialog.body}</p>
        <div class="mz-btns">
          {dialog.actions.map(a => (
            <button key={a.value} class={`mz-btn${a.primary ? ' pri' : ''}`} onClick={() => store.answer(dialog.id, a.value)}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
```

`src/ui/components/Celebration.tsx`：

```tsx
import type { ComponentChildren } from 'preact';
import { CardView } from '../../cards/CardView';
import { getSeries } from '../../content';
import { useServices, useSnapshot } from '../hooks';
import { fmt } from '../model/format';
import type { Celebration } from '../store';
import { Paw } from './icons';

interface ModalProps {
  art: ComponentChildren;
  title: string;
  sub?: string;
  rewards: readonly string[];
  button?: string;
  onClose(): void;
}

/** 通用庆祝弹窗：一张图、标题、奖励列表、一个按钮（集齐奖励用；宠物升级以后也用它） */
export function CelebrationModal({ art, title, sub, rewards, button = '好的', onClose }: ModalProps) {
  return (
    <div class="mz-veil" data-testid="celebration">
      <div class="mz-celebrate" role="dialog" aria-modal="true" aria-label={title}>
        <div class="mz-celebrate-art">{art}</div>
        <h2>{title}</h2>
        {sub && <p class="sub">{sub}</p>}
        <ul class="mz-rewards">
          {rewards.map(r => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <div class="mz-btns">
          <button class="mz-btn pri" onClick={onClose}>
            {button}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 集齐奖励的内容：日常版集齐给限定卡背，全版本集齐给金色徽章 */
function SetCompleteModal({ c, onClose }: { c: Celebration; onClose(): void }) {
  const series = getSeries(c.seriesId);
  const name = series?.name ?? '系列';
  const count = series?.styles.length ?? 9;
  if (c.kind === 'daily') {
    return (
      <CelebrationModal
        art={<CardView face={{ kind: 'back', edition: 'daily', rarity: 'n', seriesId: c.seriesId }} width={108} />}
        title={`集齐${name}日常版！`}
        sub={`${count} 款日常版全部到手`}
        rewards={[`+${fmt(c.coins)} 爪爪币`, `解锁限定卡背：${name}`]}
        onClose={onClose}
      />
    );
  }
  return (
    <CelebrationModal
      art={
        <div class="mz-badge">
          <div>
            <Paw />
            全版本
          </div>
        </div>
      }
      title={`${name}全版本集齐！`}
      sub={`${count} 款 × 3 个版本全部到手`}
      rewards={[`+${fmt(c.coins)} 爪爪币`]}
      onClose={onClose}
    />
  );
}

/** 庆祝排队，一次一个；开盒动画和结果页（immersive）期间、有对话框时先不弹 */
export function CelebrationHost() {
  const { store } = useServices();
  const { celebrations, immersive, dialogs } = useSnapshot();
  const first = celebrations[0];
  if (!first || immersive || dialogs.length > 0) return null;
  return <SetCompleteModal key={first.id} c={first} onClose={() => store.dismissCelebration(first.id)} />;
}
```

- [ ] **Step 10: 写家和设置页，其他页先放占位**

`src/ui/screens/HomeScreen.tsx`：

```tsx
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { topDailyProgress } from '../model/home';
import { seriesShortName } from '../model/format';

/** 家：第 6 阶段做宠物之前的占位页（宠物设计文档 §6.2 的空房间） */
export function HomeScreen() {
  const { store } = useServices();
  const { game } = useSnapshot();
  const rows = topDailyProgress(game);
  return (
    <section class="mz-screen" data-screen="home">
      <TopBar title="家" />
      <div class="mz-scroll">
        <div class="mz-room" aria-hidden="true">
          <div class="window" />
          <div class="floor" />
          <div class="rug" />
        </div>
        <div class="mz-home-card">
          <h2>宠物之家即将开放</h2>
          <p>集齐任意系列 9 款日常版，就能领养一只宠物</p>
          {rows.map(r => (
            <button
              key={r.seriesId}
              class="mz-progress-row"
              style={{ '--c': r.color }}
              onClick={() => {
                store.selectSeries(r.seriesId);
                store.go({ name: 'dex' });
              }}
            >
              <b>{seriesShortName(r)}</b>
              <div class="mz-bar">
                <i style={{ width: `${(r.daily / r.total) * 100}%` }} />
              </div>
              <span>
                {r.daily}/{r.total}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
```

`src/ui/screens/SettingsScreen.tsx`：

```tsx
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import type { Tab } from '../store';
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

export function SettingsScreen({ back }: { back: Tab }) {
  const { store } = useServices();
  const { settings } = useSnapshot().game;
  const set = (patch: Partial<typeof settings>) => void store.dispatch({ type: 'updateSettings', patch });
  return (
    <section class="mz-screen" data-screen="settings">
      <TopBar title="设置" onBack={() => store.go({ name: back })} />
      <div class="mz-scroll">
        <div class="mz-list">
          <Toggle label="震动反馈" hint="开盒、领奖时手机轻轻震一下" checked={settings.haptics} onChange={v => set({ haptics: v })} />
          <Toggle label="跳过开盒动画" hint="开盒直接翻开卡片看结果" checked={settings.skipAnimation} onChange={v => set({ skipAnimation: v })} />
        </div>
        <p class="mz-section-title">关于</p>
        <div class="mz-list">
          <div class="mz-row">
            版本
            <span class="value">{APP_VERSION}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
```

`src/ui/screens/DexScreen.tsx`（Task 7 换掉）：

```tsx
import { TopBar } from '../components/TopBar';

/** 图鉴（任务 7 换成真的） */
export function DexScreen() {
  return (
    <section class="mz-screen" data-screen="dex">
      <TopBar title="图鉴" />
      <p class="mz-soon">图鉴还在做</p>
    </section>
  );
}
```

`src/ui/screens/StyleScreen.tsx`（Task 8 换掉）：

```tsx
import { TopBar } from '../components/TopBar';
import { useServices } from '../hooks';
import type { Tab } from '../store';

/** 款式详情（任务 8 换成真的） */
export function StyleScreen({ back }: { styleId: string; back: Tab }) {
  const { store } = useServices();
  return (
    <section class="mz-screen" data-screen="style">
      <TopBar title="款式详情" onBack={() => store.go({ name: back })} />
      <p class="mz-soon">款式详情还在做</p>
    </section>
  );
}
```

`src/ui/screens/WallScreen.tsx`（Task 9 换掉）：

```tsx
import { TopBar } from '../components/TopBar';

/** 展示墙（任务 9 换成真的） */
export function WallScreen() {
  return (
    <section class="mz-screen" data-screen="wall">
      <TopBar title="展示墙" />
      <p class="mz-soon">展示墙还在做</p>
    </section>
  );
}
```

`src/ui/screens/TasksScreen.tsx`（Task 10 换掉）：

```tsx
import { TopBar } from '../components/TopBar';

/** 任务（任务 10 换成真的） */
export function TasksScreen() {
  return (
    <section class="mz-screen" data-screen="tasks">
      <TopBar title="任务" />
      <p class="mz-soon">任务页还在做</p>
    </section>
  );
}
```

`src/ui/screens/open/OpenScreen.tsx`（Task 5 换掉）：

```tsx
import { TopBar } from '../../components/TopBar';

/** 开盒页（任务 5 换成真的）。一直挂着，不在开盒页时藏起来 */
export function OpenScreen({ active }: { active: boolean }) {
  return (
    <section class="mz-screen mz-open" data-screen="open" hidden={!active}>
      <TopBar title="开盒" />
      <p class="mz-soon">开盒页还在做</p>
    </section>
  );
}
```

- [ ] **Step 11: 写外壳和全局样式**

`src/ui/app.tsx`：

```tsx
import { CelebrationHost } from './components/Celebration';
import { DialogHost } from './components/DialogHost';
import { NavBar } from './components/NavBar';
import { Toasts } from './components/Toasts';
import { Services, useSnapshot, type AppServices } from './hooks';
import { DexScreen } from './screens/DexScreen';
import { HomeScreen } from './screens/HomeScreen';
import { OpenScreen } from './screens/open/OpenScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StyleScreen } from './screens/StyleScreen';
import { TasksScreen } from './screens/TasksScreen';
import { WallScreen } from './screens/WallScreen';
import type { Route } from './store';
import './ui.css';

/** 开盒页以外的页面；开盒页一直挂着（3D 舞台不随切页重建） */
function Screen({ route }: { route: Exclude<Route, { name: 'open' }> }) {
  switch (route.name) {
    case 'dex':
      return <DexScreen />;
    case 'style':
      return <StyleScreen key={route.styleId} styleId={route.styleId} back={route.back} />;
    case 'wall':
      return <WallScreen />;
    case 'home':
      return <HomeScreen />;
    case 'tasks':
      return <TasksScreen />;
    case 'settings':
      return <SettingsScreen back={route.back} />;
  }
}

function Shell() {
  const { route, immersive } = useSnapshot();
  return (
    <div class={`mz-app${immersive ? ' immersive' : ''}`} data-route={route.name}>
      <OpenScreen active={route.name === 'open'} />
      {route.name !== 'open' && (
        <main class="mz-body">
          <Screen route={route} />
        </main>
      )}
      <NavBar />
      <CelebrationHost />
      <DialogHost />
      <Toasts />
    </div>
  );
}

export function App({ services }: { services: AppServices }) {
  return (
    <Services.Provider value={services}>
      <Shell />
    </Services.Provider>
  );
}
```

`src/ui/ui.css`（照搬 `screens-v1.html` 的颜色、顶栏、导航、按钮、对话框，加上庆祝弹窗、提示和占位页）：

```css
/* 萌爪卡盒界面：配色和版式照 screens-v1.html，按 390px 宽的手机放大约 1.3 倍 */
:root {
  --mz-bg: #FFF8F0;
  --mz-text: #3D2B1F;
  --mz-muted: #8A7360;
  --mz-soft: #B08B6A;
  --mz-line: #F0E2D3;
  --mz-accent: #F08A38;
  --mz-accent-dark: #D2691E;
  --mz-purple: #7A4FD0;
  --mz-nav-h: 64px;
  --mz-top-h: 58px;
}

html,
body {
  margin: 0;
  height: 100%;
  background: var(--mz-bg);
  overscroll-behavior: none;
}

.mz-app {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: var(--mz-bg);
  color: var(--mz-text);
  font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

.mz-app button {
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.mz-app [hidden] {
  display: none !important;
}

.mz-body {
  position: absolute;
  inset: 0 0 var(--mz-nav-h) 0;
  z-index: 1;
}

.mz-screen {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--mz-bg);
}

.mz-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 0 16px 24px;
  -webkit-overflow-scrolling: touch;
}

/* 顶栏 */
.mz-top {
  flex: none;
  height: var(--mz-top-h);
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 16px 6px;
  position: relative;
  z-index: 5;
}
.mz-top h1 {
  margin: 0;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 24px;
  font-weight: 900;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mz-top h1 small {
  font-size: 15px;
  font-weight: 700;
  color: var(--mz-soft);
}
.mz-backbtn {
  align-self: center;
  border: 0;
  background: none;
  padding: 0;
  margin-left: -6px;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
}
.mz-backbtn svg {
  width: 24px;
  height: 24px;
}
.mz-top-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.mz-gear {
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: #fff;
  display: grid;
  place-items: center;
  color: var(--mz-muted);
  box-shadow: 0 2px 6px rgba(150, 90, 30, 0.14);
}
.mz-gear svg {
  width: 20px;
  height: 20px;
}

/* 爪爪币 */
.mz-coin {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #fff;
  border-radius: 999px;
  padding: 4px 13px 4px 5px;
  font-size: 15px;
  font-weight: 800;
  box-shadow: 0 2px 6px rgba(150, 90, 30, 0.14);
  font-variant-numeric: tabular-nums;
}
.mz-ci {
  width: 23px;
  height: 23px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #FFF3B8, #F2B33D 60%, #C8841C);
  display: inline-grid;
  place-items: center;
  flex: none;
  box-shadow: inset 0 0 0 1px rgba(160, 100, 20, 0.35);
}
.mz-ci svg {
  width: 14px;
  height: 14px;
}

/* 底部导航 */
.mz-nav {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: var(--mz-nav-h);
  z-index: 20;
  display: flex;
  background: #fff;
  border-top: 1px solid #F1E6DA;
  transition: transform 0.25s ease, opacity 0.25s ease;
}
.mz-nav button {
  position: relative;
  flex: 1;
  border: 0;
  background: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  font-size: 12px;
  color: #B5A595;
  padding: 0 0 4px;
}
.mz-nav svg {
  width: 26px;
  height: 26px;
}
.mz-nav button.on {
  color: var(--mz-accent);
  font-weight: 800;
}
.mz-dot {
  position: absolute;
  top: 9px;
  left: calc(50% + 10px);
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #EE4D3D;
  box-shadow: 0 0 0 2px #fff;
}
.mz-app.immersive .mz-nav {
  transform: translateY(100%);
  opacity: 0;
  pointer-events: none;
}

/* 按钮 */
.mz-btns {
  display: flex;
  gap: 10px;
  margin-top: 13px;
}
.mz-btn {
  flex: 1;
  border: 0;
  border-radius: 15px;
  padding: 12px 0;
  font-size: 16px;
  font-weight: 800;
  background: #fff;
  color: #8A5A2C;
  box-shadow: inset 0 0 0 1.5px #F0C9A0;
}
.mz-btn.pri {
  background: linear-gradient(180deg, #FFA858, #F08A38);
  color: #fff;
  box-shadow: 0 3px 8px rgba(240, 138, 56, 0.35);
}
.mz-btn:disabled {
  background: #EDE3D8;
  color: #A8988A;
  box-shadow: none;
  cursor: default;
}

/* 系列标签：横向滑动，给 7 个以上系列留位置；Q 版系列带角标 */
.mz-series {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 2px 16px 10px;
  margin: 0 -16px;
}
.mz-series::-webkit-scrollbar {
  display: none;
}
.mz-series button {
  position: relative;
  flex: none;
  border: 0;
  font-size: 15px;
  font-weight: 700;
  padding: 6px 14px;
  border-radius: 999px;
  background: #fff;
  color: var(--mz-muted);
  box-shadow: inset 0 0 0 1px var(--mz-line);
  white-space: nowrap;
}
.mz-series button.on {
  background: var(--c);
  color: #fff;
  box-shadow: none;
}
.mz-series .badge {
  position: absolute;
  top: -5px;
  right: -4px;
  font-size: 10px;
  font-weight: 900;
  line-height: 1;
  padding: 2px 4px;
  border-radius: 6px;
  background: #7A4FD0;
  color: #fff;
}

/* 对话框 */
.mz-veil {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(40, 24, 10, 0.45);
}
.mz-dialog {
  width: 100%;
  max-width: 330px;
  box-sizing: border-box;
  border-radius: 20px;
  background: #fff;
  padding: 22px 20px 16px;
  box-shadow: 0 18px 40px rgba(60, 30, 0, 0.3);
}
.mz-dialog h2 {
  margin: 0 0 8px;
  font-size: 19px;
  font-weight: 900;
}
.mz-dialog p {
  margin: 0;
  font-size: 15px;
  line-height: 1.6;
  color: #6A5444;
  user-select: text;
}

/* 提示条 */
.mz-toasts {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(var(--mz-top-h) + 6px);
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  pointer-events: none;
}
.mz-toast {
  max-width: 80%;
  padding: 8px 16px;
  border-radius: 999px;
  background: rgba(61, 43, 31, 0.88);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
}
.mz-toast.error {
  background: rgba(196, 64, 48, 0.94);
}

/* 庆祝弹窗（集齐奖励；宠物升级以后也用） */
.mz-celebrate {
  position: relative;
  width: 100%;
  max-width: 320px;
  box-sizing: border-box;
  border-radius: 24px;
  padding: 26px 20px 18px;
  text-align: center;
  background: radial-gradient(circle at 50% 0%, #FFF3D6, #fff 60%);
  box-shadow: 0 20px 48px rgba(60, 30, 0, 0.35);
  overflow: hidden;
}
.mz-celebrate::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 101px;
  width: 560px;
  height: 560px;
  margin: -280px 0 0 -280px;
  background: repeating-conic-gradient(rgba(255, 196, 92, 0.26) 0deg 8deg, transparent 8deg 20deg);
  -webkit-mask-image: radial-gradient(closest-side, #000 30%, transparent 80%);
  mask-image: radial-gradient(closest-side, #000 30%, transparent 80%);
  pointer-events: none;
}
.mz-celebrate > * {
  position: relative;
}
.mz-celebrate h2 {
  margin: 14px 0 4px;
  font-size: 21px;
  font-weight: 900;
  color: #8A4A16;
}
.mz-celebrate .sub {
  margin: 0;
  font-size: 14px;
  color: var(--mz-muted);
}
.mz-celebrate-art {
  display: flex;
  justify-content: center;
  min-height: 150px;
  align-items: center;
}
.mz-rewards {
  list-style: none;
  margin: 14px 0 4px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.mz-rewards li {
  font-size: 15px;
  font-weight: 800;
  color: var(--mz-accent-dark);
  background: #FFF4E4;
  border-radius: 12px;
  padding: 7px 10px;
}
.mz-badge {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 35% 30%, #FFF6C8, #E9B949 55%, #A87420);
  box-shadow: 0 6px 16px rgba(140, 90, 10, 0.45), inset 0 0 0 4px rgba(255, 255, 255, 0.55);
  color: #5A3A0A;
  font-size: 15px;
  font-weight: 900;
  line-height: 1.3;
}
.mz-badge svg {
  width: 44px;
  height: 44px;
  display: block;
  margin: 0 auto 2px;
}

/* 设置 */
.mz-list {
  background: #fff;
  border-radius: 16px;
  padding: 2px 16px;
  box-shadow: inset 0 0 0 1px var(--mz-line);
  margin-top: 6px;
}
.mz-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 56px;
  border-bottom: 1px dashed var(--mz-line);
  font-size: 16px;
}
.mz-row:last-child {
  border: 0;
}
.mz-row small {
  display: block;
  font-size: 13px;
  color: var(--mz-muted);
  margin-top: 2px;
}
.mz-row span.value {
  color: var(--mz-muted);
}
.mz-switch {
  flex: none;
  width: 52px;
  height: 30px;
  border: 0;
  border-radius: 999px;
  background: #E3D6C8;
  position: relative;
  transition: background 0.2s;
}
.mz-switch::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s;
}
.mz-switch[aria-checked="true"] {
  background: var(--mz-accent);
}
.mz-switch[aria-checked="true"]::after {
  transform: translateX(22px);
}
.mz-section-title {
  margin: 18px 4px 4px;
  font-size: 14px;
  font-weight: 700;
  color: var(--mz-muted);
}

/* 家（第 6 阶段之前是占位页） */
.mz-room {
  position: relative;
  height: 300px;
  border-radius: 20px;
  overflow: hidden;
  background: repeating-linear-gradient(90deg, #F6E7D6 0 16px, #F2DFCB 16px 32px);
  box-shadow: inset 0 0 0 1px #EAD3BA;
}
.mz-room .window {
  position: absolute;
  left: 50%;
  top: 34px;
  width: 120px;
  height: 92px;
  margin-left: -60px;
  border-radius: 10px;
  background: linear-gradient(180deg, #CFE8F7, #EAF5FB);
  box-shadow: 0 0 0 6px #fff, 0 3px 8px rgba(120, 70, 20, 0.2);
}
.mz-room .window::before,
.mz-room .window::after {
  content: '';
  position: absolute;
  background: #fff;
}
.mz-room .window::before {
  left: 50%;
  top: 0;
  bottom: 0;
  width: 5px;
  margin-left: -2.5px;
}
.mz-room .window::after {
  top: 50%;
  left: 0;
  right: 0;
  height: 5px;
  margin-top: -2.5px;
}
.mz-room .floor {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 42%;
  background: repeating-linear-gradient(90deg, #D9A877 0 46px, #CF9C69 46px 92px);
  box-shadow: inset 0 6px 0 #B98454;
}
.mz-room .rug {
  position: absolute;
  left: 50%;
  bottom: 26px;
  width: 210px;
  height: 58px;
  margin-left: -105px;
  border-radius: 50%;
  background: radial-gradient(ellipse, #F7C9A6 0 45%, #F2B489 46% 60%, #F7C9A6 61%);
  box-shadow: 0 3px 0 rgba(120, 70, 20, 0.15);
}
.mz-home-card {
  margin-top: 14px;
  background: #fff;
  border-radius: 16px;
  padding: 16px;
  box-shadow: inset 0 0 0 1px var(--mz-line);
  text-align: center;
}
.mz-home-card h2 {
  margin: 0 0 6px;
  font-size: 19px;
  font-weight: 900;
}
.mz-home-card p {
  margin: 0 0 12px;
  font-size: 15px;
  line-height: 1.55;
  color: #6A5444;
}
.mz-progress-row {
  width: 100%;
  border: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 4px;
  background: none;
  border-top: 1px dashed var(--mz-line);
  font-size: 15px;
  text-align: left;
}
.mz-progress-row b {
  width: 92px;
  flex: none;
}
.mz-bar {
  flex: 1;
  height: 9px;
  border-radius: 9px;
  background: #F4E9DD;
  overflow: hidden;
}
.mz-bar i {
  display: block;
  height: 100%;
  border-radius: 9px;
  background: var(--c, var(--mz-accent));
}
.mz-progress-row span {
  width: 36px;
  text-align: right;
  font-weight: 800;
  color: #8A5A2C;
  font-variant-numeric: tabular-nums;
}

/* 还没做的页面（各阶段替换） */
.mz-soon {
  padding: 60px 16px;
  text-align: center;
  color: var(--mz-muted);
  font-size: 15px;
}
```

- [ ] **Step 12: 写启动流程和正式入口**

`src/ui/boot.ts`：

```ts
import { h, render } from 'preact';
import type { Rng } from '../engine/rng';
import type { Haptics } from '../native/haptics';
import { watchAppVisibility, type VisibilitySource } from '../native/lifecycle';
import { loadSave, writeSave, type KV } from '../save/storage';
import { App } from './app';
import { bootNotices } from './model/notices';
import { missingFeatures, type WebViewProbe } from './model/webview';
import { SaveQueue } from './saveQueue';
import { Store } from './store';

export interface BootDeps {
  kv: KV;
  now(): number;
  rng: Rng;
  haptics: Haptics;
  probe: WebViewProbe;
  /** 开盒舞台不试 WebGL（开发页 ?gl=0） */
  forceFallback?: boolean;
  /** App 切到后台的事件来源；默认 document */
  visibility?: VisibilitySource;
}

export interface AppHandle {
  store: Store;
  queue: SaveQueue;
  dispose(): void;
}

/**
 * 启动（设计文档 §9）：读存档 → 建 store → 新开了局或换用了备份就马上写一次主存档 →
 * 排好启动说明（存档恢复、WebView 太旧）→ 渲染。App 切到后台时先结算展示墙再存档（§8.5）
 */
export async function startApp(root: HTMLElement, deps: BootDeps): Promise<AppHandle> {
  const loaded = await loadSave(deps.kv, deps.now());
  const queue = new SaveQueue(state => writeSave(deps.kv, state), err => console.error('存档写入失败', err));
  const store = new Store(loaded.state, { now: deps.now, rng: deps.rng, save: state => queue.save(state) });
  if (loaded.source !== 'main') void store.persist();
  for (const notice of bootNotices(loaded, missingFeatures(deps.probe))) void store.ask(notice);
  render(h(App, { services: { store, haptics: deps.haptics, forceFallback: deps.forceFallback ?? false } }), root);
  const unwatch = watchAppVisibility(visible => {
    if (!visible) void store.dispatch({ type: 'settleWall' });
  }, deps.visibility);
  return {
    store,
    queue,
    dispose() {
      unwatch();
      render(null, root);
    },
  };
}
```

`src/main.ts` 整个文件换成：

```ts
import { cryptoRng } from './engine/rng';
import { webHaptics } from './native/haptics';
import { appStorage } from './native/storage';
import { startApp } from './ui/boot';
import { browserProbe } from './ui/webview';

const root = document.getElementById('app');
if (root) {
  void startApp(root, { kv: appStorage(), now: () => Date.now(), rng: cryptoRng(), haptics: webHaptics(), probe: browserProbe() });
}
```

- [ ] **Step 13: 写开发版 App**

`dev/app.html`：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <!-- 不让浏览器去要 /favicon.ico（404 会被截图测试当成报错） -->
    <link rel="icon" href="data:," />
    <title>萌爪卡盒 · 开发版</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/dev/app.ts"></script>
  </body>
</html>
```

`dev/app.ts`：

```ts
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
 * ?route=dex|wall|home|tasks|settings|style:<款式 id>  ?celebrate=daily:<系列 id>|full:<系列 id>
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
  if (value === 'settings') return { name: 'settings', back: 'open' };
  if (value.startsWith('style:')) return { name: 'style', styleId: value.slice('style:'.length), back: 'dex' };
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
```

`vite.config.ts` 改完是：

```ts
import preact from '@preact/preset-vite';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [preact()],
  optimizeDeps: {
    // 开发页也是入口：启动时一起扫描它们的依赖，免得第一次打开时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'tests/visual/**'],
    environment: 'node',
    passWithNoTests: true,
  },
});
```

- [ ] **Step 14: 运行测试确认通过**

Run: `npx vitest run tests/cards-boundary.test.ts tests/ui-boundary.test.ts tests/ui-shell.test.ts`
Expected: PASS，`Tests  39 passed (39)`

- [ ] **Step 15: 全量单测和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 533 个测试）；类型检查退出码 0

- [ ] **Step 16: 写页面测试的工具函数和外壳测试**

`tests/visual/app-helpers.ts`：

```ts
import { expect, type Page } from '@playwright/test';
import type { SaveState } from '../../src/engine/state';

/** 手机竖屏（设计文档 §6）；页面截图用 DPR 1，基准图小一些 */
export const PHONE = { width: 390, height: 844 };

/** 打开开发版 App：时间固定在 2026-12-01 10:00、随机数种子固定，等启动完、字体加载完 */
export async function openApp(page: Page, query = ''): Promise<void> {
  await page.goto(`/dev/app.html?now=fixed&seed=1&${query}`);
  await page.waitForFunction(() => window.__mzApp !== undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** 页面上的卡都画好了（包括流光遮罩） */
export async function cardsReady(page: Page): Promise<void> {
  await expect(page.locator('.mz-card:not([data-ready="true"])')).toHaveCount(0);
}

/** 等存档队列写完，读出主存档（?kv=memory） */
export async function savedGame(page: Page): Promise<SaveState | null> {
  return page.evaluate(async () => {
    await window.__mzApp!.queue.idle();
    const raw = window.__mzDev!.kv.data?.['mengzhua.save.main'];
    return raw ? (JSON.parse(raw) as SaveState) : null;
  });
}

/** 收集页面报错；缺图的 404 不算（第 7 阶段之前大部分照片都没有），allow 里是这个用例预期会有的报错 */
export function watchErrors(page: Page, allow: readonly RegExp[] = []): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (text.startsWith('Failed to load resource') || allow.some(r => r.test(text))) return;
    errors.push(text);
  });
  return errors;
}
```

`tests/visual/app.spec.ts`：

```ts
import { expect, test } from '@playwright/test';
import { PHONE, cardsReady, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

test('新玩家：直接进开盒页，没有对话框；底部 5 个入口，任务有红点', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new');
  await expect(page.locator('[data-screen="open"]')).toBeVisible();
  await expect(page.getByTestId('dialog')).toHaveCount(0);
  await expect(page.locator('.mz-nav button')).toHaveText(['开盒', '图鉴', '展示墙', '家', '任务']);
  await expect(page.locator('.mz-nav [data-tab="tasks"] .mz-dot')).toHaveCount(1);
  await expect(page.getByTestId('coins').first()).toHaveText('600');
  expect(errors).toEqual([]);
});

test('导航：点哪个入口就到哪页，当前入口高亮', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid');
  for (const tab of ['dex', 'wall', 'home', 'tasks', 'open']) {
    await page.locator(`.mz-nav [data-tab="${tab}"]`).click();
    await expect(page.locator(`[data-screen="${tab}"]`)).toBeVisible();
    await expect(page.locator('.mz-nav [aria-current="page"]')).toHaveAttribute('data-tab', tab);
  }
  // 开盒页一直挂着：切走时藏起来，不是卸掉
  await page.locator('.mz-nav [data-tab="home"]').click();
  await expect(page.locator('[data-screen="open"]')).toBeHidden();
  await expect(page.locator('[data-screen="open"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('设置：顶栏齿轮进入，开关写进存档，返回打开它的那一页', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=home');
  await page.getByRole('button', { name: '设置' }).click();
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
  await expect(page.locator('.mz-nav [aria-current="page"]')).toHaveAttribute('data-tab', 'home');
  const haptics = page.getByRole('switch', { name: '震动反馈' });
  await expect(haptics).toHaveAttribute('aria-checked', 'true');
  await haptics.click();
  await expect(haptics).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('switch', { name: '跳过开盒动画' }).click();
  expect((await savedGame(page))!.settings).toEqual({ haptics: false, skipAnimation: true });
  await page.getByRole('button', { name: '返回' }).click();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('设置页截图', async ({ page }) => {
  await openApp(page, 'save=mid&route=settings');
  await expect(page).toHaveScreenshot('app-settings.png');
});

test('家：占位页，列出日常版进度前三的系列，点一行去图鉴并选中那个系列', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=home');
  await expect(page.getByText('宠物之家即将开放')).toBeVisible();
  await expect(page.locator('.mz-progress-row')).toHaveText(['橘猫7/9', '布偶猫1/9', '英短蓝猫0/9']);
  await expect(page).toHaveScreenshot('app-home.png');
  await page.locator('.mz-progress-row').nth(1).click();
  await expect(page.locator('[data-screen="dex"]')).toBeVisible();
  expect(await page.evaluate(() => window.__mzApp!.store.snapshot.seriesId)).toBe('cat-ragdoll');
  expect(errors).toEqual([]);
});

test('两份存档都坏了：提示新开一局；新局马上写成主存档', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=corrupt&route=home');
  const dialog = page.getByTestId('dialog');
  await expect(dialog.getByRole('heading')).toHaveText('存档无法读取');
  await expect(page).toHaveScreenshot('app-dialog-corrupt.png');
  await dialog.getByRole('button', { name: '知道了' }).click();
  await expect(dialog).toHaveCount(0);
  expect((await savedGame(page))!.coins).toBe(600);
  expect(errors).toEqual([]);
});

test('主存档坏了：提示从备份恢复，用的是备份里的进度', async ({ page }) => {
  await openApp(page, 'save=backup');
  await expect(page.getByTestId('dialog').getByRole('heading')).toHaveText('存档已从备份恢复');
  await expect(page.getByTestId('coins').first()).toHaveText('12,860');
  expect((await savedGame(page))!.coins).toBe(12860);
});

test('存档来自更新版本：说明读不了、新开了一局', async ({ page }) => {
  await openApp(page, 'save=future');
  const dialog = page.getByTestId('dialog');
  await expect(dialog.getByRole('heading')).toHaveText('存档版本太新');
  await expect(dialog).toContainText('来自更新版本的萌爪卡盒');
});

test('WebView 太旧：提示更新 Android System WebView，可以关掉接着玩', async ({ page }) => {
  await openApp(page, 'save=mid&webview=old');
  const dialog = page.getByTestId('dialog');
  await expect(dialog.getByRole('heading')).toHaveText('请更新 Android System WebView');
  await dialog.getByRole('button', { name: '知道了' }).click();
  await expect(dialog).toHaveCount(0);
});

test('庆祝弹窗：集齐日常版，奖励爪爪币和限定卡背', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=home&celebrate=daily:cat-orange');
  const modal = page.getByTestId('celebration');
  await expect(modal.getByRole('heading')).toHaveText('集齐橘猫系列日常版！');
  await expect(modal.locator('li')).toHaveText(['+500 爪爪币', '解锁限定卡背：橘猫系列']);
  await cardsReady(page);
  await expect(page).toHaveScreenshot('app-celebrate-daily.png');
  await modal.getByRole('button', { name: '好的' }).click();
  await expect(modal).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('庆祝弹窗：全版本集齐，金色徽章', async ({ page }) => {
  await openApp(page, 'save=mid&route=home&celebrate=full:cat-orange');
  await expect(page.getByTestId('celebration').getByRole('heading')).toHaveText('橘猫系列全版本集齐！');
  await expect(page).toHaveScreenshot('app-celebrate-full.png');
});

test('存档写不进去：提示「保存失败」，界面照样更新', async ({ page }) => {
  const errors = watchErrors(page, [/存档写入失败/]);
  await openApp(page, 'save=mid&kv=failing&route=settings');
  const toggle = page.getByRole('switch', { name: '跳过开盒动画' });
  await toggle.click();
  await expect(page.locator('.mz-toast.error')).toHaveText('保存失败');
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(errors).toEqual([]);
});

test('切到后台：先结算展示墙再存档', async ({ page }) => {
  await openApp(page, 'save=mid');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const now = await page.evaluate(() => window.__mzApp!.store.now());
  await expect.poll(async () => (await savedGame(page))?.wall.lastTick).toBe(now);
  expect((await savedGame(page))!.wall.bank).toBeGreaterThan(0);
});
```

- [ ] **Step 17: 第一次运行，生成 5 张基准图**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/app.spec.ts
```
Expected: `5 failed`、`8 passed`。
- 失败的是设置页截图、家、两份存档都坏了、两个庆祝弹窗，都提示 ``A snapshot doesn't exist at …\tests\visual\__screenshots__\win32\app-….png, writing actual.``。
- 通过的 8 个是新玩家、导航、设置开关、备份恢复、更新版本存档、WebView 太旧、保存失败、切后台结算。

有不是因为缺基准图的失败就先修，删掉这次生成的 `app-*.png` 再从这一步开始。

- [ ] **Step 18: 逐张检查基准图**

用 Read 工具打开 5 张 PNG（都是 390×844）：
- `app-settings`：
  - 顶栏「‹ 设置」和爪爪币「12,860」，没有齿轮。
  - 白色圆角卡片里两行开关：「震动反馈」开（橘色）、「跳过开盒动画」关（灰色），各带一行灰色说明。
  - 「关于」下面是「版本 0.1.0」。
  - 底部导航五个入口，「开盒」高亮，「任务」有红点。
- `app-home`：
  - 顶栏「家」。
  - 上面是条纹墙纸、窗户、木地板和地毯的房间插画。
  - 下面白卡片「宠物之家即将开放」「集齐任意系列 9 款日常版，就能领养一只宠物」，三行进度：橘猫 7/9、布偶猫 1/9、英短蓝猫 0/9。
  - 导航「家」高亮。
- `app-dialog-corrupt`：家页面盖着半透明深色蒙版，中间白色对话框「存档无法读取」「存档和备份都读不出来，已经新开一局。」和橘色「知道了」按钮；顶栏爪爪币是 600（新局）。
- `app-celebrate-daily`：
  - 白色圆角弹窗，后面是放射状的淡金色光芒。
  - 上方是橘猫限定卡背（橘色底、问号圆章、「橘猫系列」）。
  - 标题「集齐橘猫系列日常版！」，副标题「9 款日常版全部到手」。
  - 两行奖励「+500 爪爪币」「解锁限定卡背：橘猫系列」和「好的」按钮。
- `app-celebrate-full`：同样的弹窗，上方是金色圆形徽章（爪印和「全版本」），标题「橘猫系列全版本集齐！」，一行奖励「+5,000 爪爪币」。
- 所有图：中文正常显示（没有方框），没有文字溢出。

- [ ] **Step 19: 第二次运行，确认全部通过**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```
Expected: `83 passed`（原来 70 个加外壳 13 个）

- [ ] **Step 20: 提交**

```powershell
git add dev/app.html dev/app.ts dev/fixtures.ts src/main.ts src/ui/app.tsx
git add src/ui/boot.ts src/ui/components/Celebration.tsx src/ui/components/CoinPill.tsx src/ui/components/DialogHost.tsx src/ui/components/NavBar.tsx
git add src/ui/components/Toasts.tsx src/ui/components/TopBar.tsx src/ui/components/icons.tsx src/ui/hooks.ts src/ui/model/format.ts
git add src/ui/model/home.ts src/ui/model/notices.ts src/ui/model/tasks.ts src/ui/model/webview.ts src/ui/screens/DexScreen.tsx
git add src/ui/screens/HomeScreen.tsx src/ui/screens/SettingsScreen.tsx src/ui/screens/StyleScreen.tsx src/ui/screens/TasksScreen.tsx src/ui/screens/WallScreen.tsx
git add src/ui/screens/open/OpenScreen.tsx src/ui/store.ts src/ui/ui.css src/ui/version.ts src/ui/webview.ts
git add tests/cards-boundary.test.ts tests/ui-boundary.test.ts tests/ui-shell.test.ts tests/visual/__screenshots__/win32/app-celebrate-daily.png tests/visual/__screenshots__/win32/app-celebrate-full.png
git add tests/visual/__screenshots__/win32/app-dialog-corrupt.png tests/visual/__screenshots__/win32/app-home.png tests/visual/__screenshots__/win32/app-settings.png tests/visual/app-helpers.ts tests/visual/app.spec.ts
git add vite.config.ts
git commit -m "feat: App 外壳、导航、启动流程和庆祝弹窗"
git status --short
```

---

### Task 5: 开盒页待机（按需加载 3D 舞台、系列和档位切换、开盒按钮、生产包检查）

**Files:**
- Create:
  - `src/ui/screens/open/stage.ts`、`src/ui/screens/open/useStage.ts`、`src/ui/screens/open/TierTabs.tsx`、`src/ui/screens/open/open.css`；
  - `src/ui/components/SeriesTabs.tsx`、`src/ui/components/AnimalSwitch.tsx`；
  - `src/ui/model/open.ts`；
  - `scripts/check-bundle.mjs`；
  - `tests/visual/open.spec.ts`；
  - 2 张基准图 `app-open-new`、`app-open-deluxe`。
- Modify: `src/ui/screens/open/OpenScreen.tsx`、`src/ui/ui.css`、`vite.config.ts`、`package.json`、`tests/three-camera.test.ts`
- Test: `tests/ui-open.test.ts`

**Interfaces:**
- Consumes：
  - Task 2 的 `OpeningStage`（`setBox`、`renderFrame`、`setPaused`、`mode`、`dispose`）、`OpeningSeries`、`createOpeningStage`；
  - `cards/fonts.ts` 的 `waitForCardFonts()`；
  - 第 3 阶段 `camera.ts` 的 `fitCamera(aspect)` 和 `tiers/pose.ts` 的尺寸；
  - Task 4 的 `TopBar`、`useSnapshot`、`useServices`、`useReducedMotion`、`fmt`、`TIER_NAME`、`seriesShortName`；
  - `ECONOMY.boxPrice`、`BOX_TIERS`、`engine/gacha.ts` 的 `boxesUntilPity(state, seriesId)`。
- Produces：
  - `model/open.ts`：
    - `type OpenButton = ticket | coins | short`、`openButton(state, tier)`；
    - `newPlayerHint(state, tier)`；
    - `stepTier(tier, step)`、`SWIPE_PX = 40`、`swipeStep(dx, dy): -1 | 0 | 1`。
  - `screens/open/stage.ts`：`createStage(host, options): Promise<OpeningStage>`，全项目唯一的动态 import。
  - `screens/open/useStage.ts`：
    - `StageStatus`、`StageControl { stage; status; rebuild(); lost() }`、`useStage(wrap, forceFallback)`；
    - 舞台建在自己的子宿主 `.mz-stage-host` 里，先等字体再建。
  - `TierTabs({ tier, tickets, onChange })`、`SeriesTabs({ animalId = 'cat', badgeOf? })`、`AnimalSwitch()`。
  - `OpenScreen`：
    - 待机盒子跟着档位和系列换；
    - 减少动态效果时用 `renderFrame` 画静止盒子；
    - 不在开盒页或页面藏起来时 `setPaused(true)`；
    - GPU 丢过就在回到开盒页、空闲时重建；
    - 舞台外层挂出 `data-stage`（`loading | ready | error`）和 `data-mode`（`webgl | 2d`）。
    - 本任务里 `toOpeningSeries` 在这个文件，Task 6 挪到 `flow.ts`。
  - `scripts/check-bundle.mjs`：读 `dist/.vite/manifest.json`，入口包及其静态依赖里有 three（标记字符串 `THREE.WebGLRenderer`）就失败，哪个包都没有 three 也失败。
  - `package.json` 的 `build` 末尾加 `&& node scripts/check-bundle.mjs`；`vite.config.ts` 加 `build.manifest` 和 `chunkSizeWarningLimit: 700`。
  - `tests/three-camera.test.ts`：在开盒页实际的舞台宽高比下，盒子待机、摇晃和卡片飞行途中都完整在画面里（第 3 阶段终审「相机测试补开盖、摇晃、卡片飞行中途」）。

- [ ] **Step 1: 写失败的测试 tests/ui-open.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { fixtureNow, midGame } from '../dev/fixtures';
import { createNewSave } from '../src/engine/state';
import { newPlayerHint, openButton, stepTier, swipeStep, SWIPE_PX } from '../src/ui/model/open';

const NOW = fixtureNow();

describe('开盒按钮', () => {
  it('有这一档的免费券：用券，显示还剩几张', () => {
    expect(openButton(createNewSave(NOW), 'basic')).toEqual({ kind: 'ticket', label: '用免费券开盒（剩 3）', useTicket: true });
  });

  it('没有券、币够：显示价格', () => {
    expect(openButton(midGame(NOW), 'deluxe')).toEqual({ kind: 'coins', label: '开盒 · 800 爪爪币', useTicket: false });
  });

  it('没有券、币不够：置灰，显示还差多少', () => {
    const s = createNewSave(NOW);
    expect(openButton(s, 'deluxe')).toEqual({ kind: 'short', label: '还差 200 爪爪币', short: 200 });
    s.coins = 0;
    s.tickets.basic = 0;
    expect(openButton(s, 'basic')).toEqual({ kind: 'short', label: '还差 100 爪爪币', short: 100 });
  });
});

describe('新玩家提示', () => {
  it('一张卡都没有、在普通盒页、还有普通盒免费券：提示免费开 N 盒', () => {
    expect(newPlayerHint(createNewSave(NOW), 'basic')).toBe('免费开 3 盒');
  });

  it('换到别的档、开过盒、券用完：都不提示', () => {
    const s = createNewSave(NOW);
    expect(newPlayerHint(s, 'premium')).toBeNull();
    expect(newPlayerHint(midGame(NOW), 'basic')).toBeNull();
    expect(newPlayerHint({ ...s, tickets: { basic: 0, premium: 0, deluxe: 0 } }, 'basic')).toBeNull();
  });
});

describe('左右滑动换档', () => {
  it('往左划露出右边一档，往右划回左边一档，到头不动', () => {
    expect(stepTier('basic', 1)).toBe('premium');
    expect(stepTier('deluxe', 1)).toBe('deluxe');
    expect(stepTier('premium', -1)).toBe('basic');
    expect(stepTier('basic', -1)).toBe('basic');
  });

  it(`水平划过 ${SWIPE_PX}px 才算；竖着划不算`, () => {
    expect(swipeStep(-60, 5)).toBe(1);
    expect(swipeStep(60, -5)).toBe(-1);
    expect(swipeStep(-SWIPE_PX + 1, 0)).toBe(0);
    expect(swipeStep(-50, 80)).toBe(0);
  });
});
```

- [ ] **Step 2: 相机测试补开盒页的手机全屏舞台**

`tests/three-camera.test.ts` 改完是：

```ts
import { Object3D, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BASE_FOV, CAMERA_POSITION, CAMERA_TARGET, fitCamera } from '../src/three/opening/camera';
import { boxShake, cardPose } from '../src/three/opening/timeline';

/** 卡片 0.9 × 1.26（世界单位，同原型） */
const CARD_W = 0.9;
const CARD_H = 1.26;
/** 三档盒子合着时的外框（世界坐标）：豪华盒最宽（金脚低到 0.11、宝石凸到前面 0.57），精品盒的蝴蝶结最高到 1.5 */
const BOX = { halfW: 0.61, halfD: 0.58, bottom: 0.11, top: 1.5 };
/** 待机时盒子左右摆动的最大转角（timeline.idleSway） */
const SWAY = 0.42;

function camera(aspect: number): PerspectiveCamera {
  const fit = fitCamera(aspect);
  const cam = new PerspectiveCamera(fit.fov, aspect, 0.1, 60);
  cam.position.set(...fit.position);
  cam.lookAt(...fit.target);
  cam.updateMatrixWorld();
  return cam;
}

/** 世界坐标点投影到 NDC（-1–1） */
function ndc(cam: PerspectiveCamera, p: Vector3): Vector3 {
  return p.clone().project(cam);
}

function cardCorners(tau: number): Vector3[] {
  const pose = cardPose(tau, BOX.top);
  const card = new Object3D();
  card.position.set(pose.x, pose.y, pose.z);
  card.rotation.set(pose.rx, pose.ry, pose.rz);
  card.scale.setScalar(pose.scale);
  card.updateMatrixWorld();
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => new Vector3((sx! * CARD_W) / 2, (sy! * CARD_H) / 2, 0).applyMatrix4(card.matrixWorld));
}

/** 外框的 8 个角，再按待机摆动转到最左、正中、最右 */
function boxCorners(): Vector3[] {
  const out: Vector3[] = [];
  for (const yaw of [-SWAY, 0, SWAY]) {
    for (const x of [-BOX.halfW, BOX.halfW]) for (const y of [BOX.bottom, BOX.top]) for (const z of [-BOX.halfD, BOX.halfD]) {
      out.push(new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), yaw));
    }
  }
  return out;
}

const ASPECTS = [0.46, 0.55, 0.66, 0.75, 0.9, 1.33];

describe('相机适配舞台宽高比', () => {
  it('宽舞台用原型相机：视角 28°，位置 (0, 2.6, 7)，看向 (0, 0.95, 0)', () => {
    for (const a of [0.9, 1, 1.33, 2]) expect(fitCamera(a)).toEqual({ fov: BASE_FOV, position: CAMERA_POSITION, target: CAMERA_TARGET });
    expect([BASE_FOV, CAMERA_POSITION, CAMERA_TARGET]).toEqual([28, [0, 2.6, 7], [0, 0.95, 0]]);
  });

  it('越窄视角越大，竖屏手机（0.46）约 39°', () => {
    const fovs = [0.46, 0.55, 0.66, 0.75].map(a => fitCamera(a).fov);
    for (let i = 1; i < fovs.length; i++) expect(fovs[i]!).toBeLessThanOrEqual(fovs[i - 1]!);
    expect(fovs[0]).toBeCloseTo(39.4, 0);
  });

  it.each(ASPECTS)('宽高比 %s：盒子摆到哪都完整在画面里，留出边距', aspect => {
    const cam = camera(aspect);
    for (const p of boxCorners()) {
      const q = ndc(cam, p);
      expect(Math.abs(q.x)).toBeLessThan(0.75);
      expect(Math.abs(q.y)).toBeLessThan(0.75);
    }
  });

  it.each(ASPECTS)('宽高比 %s：翻面后的卡片完整在画面里，宽和高都不超过画面 70%', aspect => {
    const cam = camera(aspect);
    for (const tau of [3.2, 3.6, 4.6]) {
      const qs = cardCorners(tau).map(p => ndc(cam, p));
      for (const q of qs) {
        expect(Math.abs(q.x)).toBeLessThan(0.9);
        expect(Math.abs(q.y)).toBeLessThan(0.9);
      }
      expect((Math.max(...qs.map(q => q.x)) - Math.min(...qs.map(q => q.x))) / 2).toBeLessThan(0.7);
      expect((Math.max(...qs.map(q => q.y)) - Math.min(...qs.map(q => q.y))) / 2).toBeLessThan(0.7);
    }
  });

  it.each([0.46, 0.55, 0.66, 0.75, 0.9])('竖屏 %s：翻面后的卡片宽度至少占画面 40%', aspect => {
    const qs = cardCorners(3.6).map(p => ndc(camera(aspect), p));
    expect((Math.max(...qs.map(q => q.x)) - Math.min(...qs.map(q => q.x))) / 2).toBeGreaterThan(0.4);
  });
});

/** 开盒页：舞台铺满 390×844 的手机屏，界面浮在上面（src/ui/screens/open/open.css） */
const PHONE = { width: 390, height: 844 };
/** 顶栏、系列标签、档位标签的下沿和保底进度的上沿（像素，截图 app-open-new.png 量的） */
const OPEN_UI = { top: 152, foot: 636 };
const toPxY = (q: Vector3) => ((1 - q.y) / 2) * PHONE.height;

describe('开盒页的手机全屏舞台', () => {
  const cam = camera(PHONE.width / PHONE.height);

  it('待机的盒子摆到哪都在档位标签和开盒按钮之间，不被界面挡住', () => {
    const ys = boxCorners().map(p => toPxY(ndc(cam, p)));
    expect(Math.min(...ys)).toBeGreaterThan(OPEN_UI.top);
    expect(Math.max(...ys)).toBeLessThan(OPEN_UI.foot);
  });

  it('卡片从盒子里升起、飞到镜头前的途中（τ 1.45–3.4）一直完整在画面里', () => {
    for (let tau = 1.45; tau <= 3.4; tau += 0.05) {
      for (const q of cardCorners(tau).map(p => ndc(cam, p))) {
        expect(Math.abs(q.x), `τ ${tau.toFixed(2)}`).toBeLessThan(1);
        expect(Math.abs(q.y), `τ ${tau.toFixed(2)}`).toBeLessThan(1);
      }
    }
  });

  it('摇晃（隐藏款幅度最大）时盒子也在档位标签和开盒按钮之间', () => {
    for (let tau = 0; tau <= 0.9; tau += 0.05) {
      const s = boxShake(tau, 'sp');
      const ys = boxCorners().map(p => {
        const q = p.clone().applyAxisAngle(new Vector3(0, 0, 1), s.roll).add(new Vector3(0, s.lift, 0));
        return toPxY(ndc(cam, q));
      });
      expect(Math.min(...ys)).toBeGreaterThan(OPEN_UI.top);
      expect(Math.max(...ys)).toBeLessThan(OPEN_UI.foot);
    }
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/three-camera.test.ts tests/ui-open.test.ts`
Expected: FAIL，`Test Files  1 failed | 1 passed (2)`、`Tests  22 passed (22)`。
- `ui-open.test.ts` 报 `Cannot find module '../src/ui/model/open'`。
- 相机的 22 个测试（含新加的 3 个）直接通过：新测试是把第 3 阶段的相机在开盒页的宽高比下钉住，不需要改 `camera.ts`。

- [ ] **Step 4: 写 src/ui/model/open.ts**

```ts
import { BOX_TIERS, type BoxTier } from '../../content/types';
import { ECONOMY } from '../../config/economy';
import type { SaveState } from '../../engine/state';
import { fmt } from './format';

/** 开盒按钮（设计文档 §5.3）：有这一档的免费券先用券；币不够时置灰并显示还差多少 */
export type OpenButton =
  | { kind: 'ticket'; label: string; useTicket: true }
  | { kind: 'coins'; label: string; useTicket: false }
  | { kind: 'short'; label: string; short: number };

export function openButton(state: SaveState, tier: BoxTier): OpenButton {
  const tickets = state.tickets[tier];
  if (tickets > 0) return { kind: 'ticket', label: `用免费券开盒（剩 ${tickets}）`, useTicket: true };
  const price = ECONOMY.boxPrice[tier];
  if (state.coins >= price) return { kind: 'coins', label: `开盒 · ${fmt(price)} 爪爪币`, useTicket: false };
  const short = price - Math.floor(state.coins);
  return { kind: 'short', label: `还差 ${fmt(short)} 爪爪币`, short };
}

/** 新玩家提示（设计文档 §7.4）：一张卡都没有、还有普通盒免费券时，在普通盒页提示「免费开 N 盒」 */
export function newPlayerHint(state: SaveState, tier: BoxTier): string | null {
  if (state.cards.length > 0 || tier !== 'basic' || state.tickets.basic < 1) return null;
  return `免费开 ${state.tickets.basic} 盒`;
}

/** 左右滑动换档：-1 往左一档，+1 往右一档，到头不动 */
export function stepTier(tier: BoxTier, step: -1 | 1): BoxTier {
  const i = BOX_TIERS.indexOf(tier) + step;
  return BOX_TIERS[Math.min(BOX_TIERS.length - 1, Math.max(0, i))]!;
}

/** 水平滑动多远算换档（像素）；竖直位移比水平大时不算 */
export const SWIPE_PX = 40;

export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dy) > Math.abs(dx)) return 0;
  // 手指往左划，露出右边那一档
  return dx < 0 ? 1 : -1;
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/three-camera.test.ts tests/ui-open.test.ts`
Expected: PASS，`Tests  29 passed (29)`

- [ ] **Step 6: 写按需加载和舞台 hook**

`src/ui/screens/open/stage.ts`：

```ts
import type { OpeningOptions, OpeningStage } from '../../../three/opening';

/** 按需加载开盒舞台：three 和舞台代码打在单独的包里，开盒页第一次要用时才加载，主包里没有 three */
export async function createStage(host: HTMLElement, options: OpeningOptions): Promise<OpeningStage> {
  const { createOpeningStage } = await import('../../../three/opening');
  return createOpeningStage(host, options);
}
```

`src/ui/screens/open/useStage.ts`：

```ts
import { useEffect, useRef, useState } from 'preact/hooks';
import { waitForCardFonts } from '../../../cards/fonts';
import type { OpeningStage, StageMode } from '../../../three/opening';
import { createStage } from './stage';

export type StageStatus = 'loading' | 'ready' | 'error';

export interface StageControl {
  stage: OpeningStage | null;
  status: StageStatus;
  /** 丢掉当前舞台重建（加载失败后重试、GPU 上下文丢失后回到 3D） */
  rebuild(): void;
  /** 建的时候是 WebGL、现在变成了 2D：GPU 上下文丢过（Android 切后台常见） */
  lost(): boolean;
}

/**
 * 开盒页唯一的舞台，跟开盒页一起长期存在（切页只暂停，不重建）。
 * 舞台建在自己的子宿主里：懒加载的 opening.css 在层叠里更靠后，.mzo-stage 的 position 会压过页面规则，所以页面只定位外层 wrap
 */
export function useStage(wrap: { current: HTMLDivElement | null }, forceFallback: boolean): StageControl {
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState<OpeningStage | null>(null);
  const [status, setStatus] = useState<StageStatus>('loading');
  const created = useRef<StageMode | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let alive = true;
    let made: OpeningStage | null = null;
    const host = document.createElement('div');
    host.className = 'mz-stage-host';
    el.append(host);
    setStatus('loading');
    void (async () => {
      try {
        // 盒面上的系列名画在贴图上：第一次 setBox 之前字体要到位
        await waitForCardFonts();
        const s = await createStage(host, { forceFallback });
        if (!alive) {
          s.dispose();
          return;
        }
        made = s;
        created.current = s.mode;
        setStage(s);
        setStatus('ready');
      } catch (err) {
        console.error('开盒舞台加载失败', err);
        if (alive) setStatus('error');
      }
    })();
    return () => {
      alive = false;
      made?.dispose();
      host.remove();
      setStage(null);
    };
  }, [attempt, forceFallback]);
  return {
    stage,
    status,
    rebuild: () => setAttempt(n => n + 1),
    lost: () => stage !== null && created.current === 'webgl' && stage.mode === '2d',
  };
}
```

- [ ] **Step 7: 写系列标签、动物切换和档位标签**

`src/ui/components/SeriesTabs.tsx`：

```tsx
import { seriesOfAnimal } from '../../content';
import type { Series } from '../../content/types';
import { useServices, useSnapshot } from '../hooks';
import { seriesShortName } from '../model/format';

interface Props {
  animalId?: string;
  /** 标签角上的小字（第 6 阶段的 Q 版系列传「Q版」） */
  badgeOf?: (series: Series) => string | null;
}

/** 系列标签行：横向滑动，按 7 个以上系列设计；开盒页和图鉴共用选中的系列 */
export function SeriesTabs({ animalId = 'cat', badgeOf }: Props) {
  const { store } = useServices();
  const { seriesId } = useSnapshot();
  return (
    <div class="mz-series" role="tablist" aria-label="系列">
      {seriesOfAnimal(animalId).map(s => {
        const badge = badgeOf?.(s);
        return (
          <button
            key={s.id}
            role="tab"
            aria-selected={s.id === seriesId}
            class={s.id === seriesId ? 'on' : ''}
            style={{ '--c': s.color }}
            data-series={s.id}
            onClick={() => store.selectSeries(s.id)}
          >
            {seriesShortName(s)}
            {badge && <span class="badge">{badge}</span>}
          </button>
        );
      })}
    </div>
  );
}
```

`src/ui/components/AnimalSwitch.tsx`：

```tsx
import { useState } from 'preact/hooks';
import { ANIMALS } from '../../content';

/** 顶栏标题旁的「猫 ▾」：现在只有猫，狗和小宠显示「即将推出」 */
export function AnimalSwitch() {
  const [open, setOpen] = useState(false);
  const current = ANIMALS.find(a => a.status === 'live') ?? ANIMALS[0]!;
  return (
    <>
      <button class="mz-animal" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {current.name} ▾
      </button>
      {open && (
        <>
          <div class="mz-menu-veil" onClick={() => setOpen(false)} />
          <div class="mz-menu" role="menu" aria-label="动物">
            {ANIMALS.map(a => (
              <button key={a.id} role="menuitem" disabled={a.status !== 'live'} onClick={() => setOpen(false)}>
                {a.name}
                {a.status === 'live' ? <span>✓</span> : <small>即将推出</small>}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
```

`src/ui/screens/open/TierTabs.tsx`：

```tsx
import { BOX_TIERS, type BoxTier } from '../../../content/types';
import { ECONOMY } from '../../../config/economy';
import { Coin } from '../../components/CoinPill';
import { fmt, TIER_NAME } from '../../model/format';

interface Props {
  tier: BoxTier;
  tickets: Record<BoxTier, number>;
  onChange(tier: BoxTier): void;
}

/** 三个档位标签：名字、价格，有免费券时角上标张数 */
export function TierTabs({ tier, tickets, onChange }: Props) {
  return (
    <div class="mz-tiers" role="tablist" aria-label="盒子档位">
      {BOX_TIERS.map(t => (
        <button key={t} role="tab" aria-selected={t === tier} class={t === tier ? 'on' : ''} data-tier={t} onClick={() => onChange(t)}>
          <b>{TIER_NAME[t]}</b>
          <span class="price">
            <Coin />
            {fmt(ECONOMY.boxPrice[t])}
          </span>
          {tickets[t] > 0 && <span class="ticket">券 ×{tickets[t]}</span>}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 8: 写开盒页**

`src/ui/screens/open/OpenScreen.tsx` 整个文件换成：

```tsx
import { useEffect, useRef, useState } from 'preact/hooks';
import { getSeries } from '../../../content';
import type { BoxTier, Series } from '../../../content/types';
import { boxesUntilPity } from '../../../engine/gacha';
import { watchAppVisibility } from '../../../native/lifecycle';
import type { OpeningSeries } from '../../../three/opening';
import { AnimalSwitch } from '../../components/AnimalSwitch';
import { SeriesTabs } from '../../components/SeriesTabs';
import { TopBar } from '../../components/TopBar';
import { useReducedMotion, useServices, useSnapshot } from '../../hooks';
import { newPlayerHint, openButton, stepTier, swipeStep } from '../../model/open';
import { TierTabs } from './TierTabs';
import { useStage } from './useStage';
import './open.css';

export const toOpeningSeries = (s: Series): OpeningSeries => ({ name: s.name, color: s.color, colorDark: s.colorDark });

/** 开盒页（设计文档 §5.3）。一直挂着：切到别的页时藏起来、舞台暂停，回来不用重建 3D */
export function OpenScreen({ active }: { active: boolean }) {
  const { forceFallback } = useServices();
  const { game, seriesId } = useSnapshot();
  const reduced = useReducedMotion();
  const [tier, setTier] = useState<BoxTier>('basic');
  const wrap = useRef<HTMLDivElement>(null);
  const ctl = useStage(wrap, forceFallback);
  const { stage } = ctl;
  const series = getSeries(seriesId)!;

  // 待机的盒子；系统开了「减少动态效果」时只画一帧静止的盒子
  useEffect(() => {
    if (!stage) return;
    try {
      if (reduced) stage.renderFrame({ tier, series: toOpeningSeries(series) });
      else stage.setBox(tier, toOpeningSeries(series));
    } catch (err) {
      console.error('盒子建不出来', err);
    }
  }, [stage, tier, seriesId, reduced]);

  useEffect(() => stage?.setPaused(!active), [stage, active]);

  // GPU 上下文丢过（舞台自己退到了 2D）：回到开盒页、App 回到前台时重建一次，试着回到 3D
  const [shownAt, setShownAt] = useState(0);
  useEffect(() => watchAppVisibility(visible => visible && setShownAt(n => n + 1)), []);
  useEffect(() => {
    if (active && ctl.lost()) ctl.rebuild();
  }, [active, shownAt]);

  const press = useRef<{ x: number; y: number } | null>(null);
  const button = openButton(game, tier);
  const hint = newPlayerHint(game, tier);
  return (
    <section class="mz-screen mz-open" data-screen="open" data-tier={tier} hidden={!active}>
      <div class="mz-stage-wrap" ref={wrap} data-stage={ctl.status} data-mode={stage?.mode} />
      <div class="mz-open-ui">
        <TopBar title="开盒" sub={<AnimalSwitch />} />
        <div class="mz-open-tabs">
          <SeriesTabs />
        </div>
        <TierTabs tier={tier} tickets={game.tickets} onChange={setTier} />
        <div
          class="mz-swipe"
          data-testid="swipe"
          onPointerDown={e => (press.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={e => {
            const start = press.current;
            press.current = null;
            const step = start ? swipeStep(e.clientX - start.x, e.clientY - start.y) : 0;
            if (step !== 0) setTier(t => stepTier(t, step));
          }}
          onPointerCancel={() => (press.current = null)}
        >
          {ctl.status === 'error' && (
            <button class="mz-stage-error" onClick={ctl.rebuild}>
              开盒舞台没加载出来，点这里重试
            </button>
          )}
        </div>
        <div class="mz-open-foot">
          <p class="mz-pity">
            隐藏款保底：再开 <b>{boxesUntilPity(game, seriesId)}</b> 盒必出
          </p>
          {hint && <div class="mz-hint">{hint}</div>}
          <button class="mz-btn pri mz-open-btn" data-kind={button.kind} disabled={button.kind === 'short'}>
            {button.label}
          </button>
        </div>
      </div>
    </section>
  );
}
```

`src/ui/screens/open/open.css`：

```css
/* 开盒页：整屏是 3D 舞台，界面浮在上面（舞台底色同普通盒的舞台，加载期间不闪） */
.mz-screen.mz-open {
  background: #F6F1EA;
}
.mz-stage-wrap {
  position: absolute;
  inset: 0;
  z-index: 0;
}
.mz-stage-host {
  width: 100%;
  height: 100%;
}
.mz-open-ui {
  position: relative;
  z-index: 1;
  height: 100%;
  box-sizing: border-box;
  padding-bottom: var(--mz-nav-h);
  display: flex;
  flex-direction: column;
  transition: opacity 0.25s ease;
}
.mz-open-tabs {
  padding: 0 16px;
}
.mz-swipe {
  flex: 1;
  display: grid;
  place-items: center;
  touch-action: pan-y;
}
.mz-stage-error {
  border: 0;
  border-radius: 14px;
  padding: 10px 16px;
  background: rgba(255, 255, 255, 0.9);
  color: var(--mz-muted);
  font-size: 14px;
}

/* 档位标签 */
.mz-tiers {
  display: flex;
  gap: 8px;
  padding: 0 16px;
}
.mz-tiers button {
  position: relative;
  flex: 1;
  border: 0;
  border-radius: 14px;
  padding: 7px 0 6px;
  background: rgba(255, 255, 255, 0.72);
  box-shadow: inset 0 0 0 1px var(--mz-line);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  color: var(--mz-muted);
}
.mz-tiers button b {
  font-size: 15px;
  font-weight: 800;
}
.mz-tiers button.on {
  background: #fff;
  color: var(--mz-text);
  box-shadow: inset 0 0 0 2px var(--mz-accent), 0 3px 8px rgba(150, 90, 30, 0.12);
}
.mz-tiers .price {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.mz-tiers .price .mz-ci {
  width: 16px;
  height: 16px;
}
.mz-tiers .price .mz-ci svg {
  width: 10px;
  height: 10px;
}
.mz-tiers .ticket {
  position: absolute;
  top: -7px;
  right: -3px;
  padding: 1px 6px;
  border-radius: 8px;
  background: #EE4D3D;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  box-shadow: 0 0 0 2px #fff;
}

/* 底部：保底进度、新手提示、开盒按钮 */
.mz-open-foot {
  padding: 0 22px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
}
.mz-pity {
  margin: 0;
  padding: 4px 13px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.82);
  font-size: 13px;
  color: var(--mz-muted);
}
.mz-pity b {
  color: var(--mz-purple);
}
.mz-hint {
  position: relative;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--mz-text);
  color: #fff;
  font-size: 14px;
  font-weight: 800;
  animation: mz-hint-bob 1.6s ease-in-out infinite;
}
.mz-hint::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -5px;
  margin-left: -6px;
  border: 6px solid transparent;
  border-bottom: 0;
  border-top-color: var(--mz-text);
}
@keyframes mz-hint-bob {
  50% {
    transform: translateY(-3px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .mz-hint {
    animation: none;
  }
}
.mz-btn.mz-open-btn {
  flex: none;
  width: 100%;
  padding: 15px 0;
  border-radius: 18px;
  font-size: 18px;
}
```

`src/ui/ui.css` 加上系列标签和动物切换的样式：

找到：

```css
  font-variant-numeric: tabular-nums;
}

/* 还没做的页面（各阶段替换） */
.mz-soon {
  padding: 60px 16px;
```

换成：

```css
  font-variant-numeric: tabular-nums;
}

/* 动物切换（顶栏「猫 ▾」） */
.mz-animal {
  border: 0;
  background: none;
  padding: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--mz-soft) !important;
}
.mz-menu-veil {
  position: fixed;
  inset: 0;
  z-index: 30;
}
.mz-menu {
  position: fixed;
  z-index: 31;
  top: calc(var(--mz-top-h) - 6px);
  left: 16px;
  min-width: 170px;
  background: #fff;
  border-radius: 14px;
  padding: 6px;
  box-shadow: 0 10px 28px rgba(80, 40, 10, 0.22);
}
.mz-menu button {
  width: 100%;
  border: 0;
  background: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 800;
  text-align: left;
}
.mz-menu button span {
  color: var(--mz-accent);
}
.mz-menu button small {
  font-size: 12px;
  font-weight: 700;
  color: var(--mz-muted);
}
.mz-menu button:disabled {
  color: #B9A999;
  cursor: default;
}

/* 还没做的页面（各阶段替换） */
.mz-soon {
  padding: 60px 16px;
```

- [ ] **Step 9: 生产包检查**

`scripts/check-bundle.mjs`：

```js
// 生产包检查（npm run build 的最后一步）：three 只能在开盒页按需加载的包里，入口和它静态引入的包里不能有
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
/** three 打包后一定留着的字符串（WebGLRenderer 的报错前缀） */
const THREE_MARK = 'THREE.WebGLRenderer';

const entry = Object.values(manifest).find(c => c.isEntry && c.src === 'index.html');
if (!entry) throw new Error('manifest 里没有 index.html 入口');

const eager = new Set();
const visit = key => {
  const chunk = manifest[key];
  if (!chunk || eager.has(chunk.file)) return;
  eager.add(chunk.file);
  for (const k of chunk.imports ?? []) visit(k);
};
visit(Object.keys(manifest).find(k => manifest[k] === entry));

const has = file => readFileSync(`dist/${file}`, 'utf8').includes(THREE_MARK);
const kb = file => (readFileSync(`dist/${file}`).length / 1024).toFixed(1);
const lazy = Object.values(manifest).filter(c => !eager.has(c.file) && c.file.endsWith('.js'));

const bad = [...eager].filter(has);
const withThree = lazy.filter(c => has(c.file));
for (const f of eager) console.log(`入口包  ${f}  ${kb(f)} KB`);
for (const c of lazy) console.log(`按需包  ${c.file}  ${kb(c.file)} KB${has(c.file) ? '  （含 three）' : ''}`);
if (bad.length) {
  console.error(`✗ 入口包里有 three：${bad.join('、')}`);
  process.exit(1);
}
if (withThree.length === 0) {
  console.error('✗ 哪个包里都没找到 three（检查标记字符串是不是变了）');
  process.exit(1);
}
console.log('✓ three 只在按需加载的包里');
```

`vite.config.ts` 改完是：

```ts
import preact from '@preact/preset-vite';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [preact()],
  build: {
    // scripts/check-bundle.mjs 读它，确认 three 不在入口包里
    manifest: true,
    // 开盒舞台的按需包里是整个 three（压缩后约 610 KB），只在开盒页加载
    chunkSizeWarningLimit: 700,
  },
  optimizeDeps: {
    // 开发页也是入口：启动时一起扫描它们的依赖，免得第一次打开时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'tests/visual/**'],
    environment: 'node',
    passWithNoTests: true,
  },
});
```

`package.json` 改完是：

```json
{
  "name": "mengzhua-kahe",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build && node scripts/check-bundle.mjs",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:visual": "playwright test",
    "test:visual:update": "playwright test --update-snapshots"
  },
  "devDependencies": {
    "@playwright/test": "^1.65.1",
    "@preact/preset-vite": "^2.10.6",
    "@types/node": "^26.6.11",
    "@types/three": "^0.187.0",
    "typescript": "^7.0.2",
    "vite": "^8.4.0",
    "vitest": "^5.1.2"
  },
  "dependencies": {
    "preact": "^11.2.0",
    "three": "^0.187.0"
  }
}
```

- [ ] **Step 10: 全量单测、类型检查和构建**

Run: `npm test; npm run typecheck; npm run build`
Expected:
- 单测全部 PASS（共 543 个测试），类型检查退出码 0。
- 构建最后打印：

```
入口包  assets/index-<hash>.js  82.6 KB
按需包  assets/opening-<hash>.js  609.3 KB  （含 three）
✓ three 只在按需加载的包里
```

入口包大小差几 KB 没关系；出现「✗ 入口包里有 three」说明有地方静态 import 了 `src/three/`。

- [ ] **Step 11: 写开盒页测试 tests/visual/open.spec.ts**

```ts
import { expect, test, type Page } from '@playwright/test';
import { PHONE, openApp, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

/** 舞台建好了（three 的按需包加载完、字体就绪、盒子画上） */
async function stageReady(page: Page, mode: 'webgl' | '2d' = 'webgl'): Promise<void> {
  const wrap = page.locator('.mz-stage-wrap');
  await expect(wrap).toHaveAttribute('data-stage', 'ready');
  await expect(wrap).toHaveAttribute('data-mode', mode);
  // 等两帧，让 renderFrame 画的那一帧上屏
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const button = (page: Page) => page.locator('.mz-open-btn');

test('新玩家：普通盒、用免费券开盒（剩 3），提示免费开 3 盒', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new');
  await stageReady(page);
  await expect(page.locator('.mz-tiers [aria-selected="true"]')).toHaveAttribute('data-tier', 'basic');
  await expect(page.locator('.mz-tiers [data-tier="basic"] .ticket')).toHaveText('券 ×3');
  await expect(button(page)).toHaveText('用免费券开盒（剩 3）');
  await expect(page.locator('.mz-hint')).toHaveText('免费开 3 盒');
  await expect(page.locator('.mz-pity')).toHaveText('隐藏款保底：再开 40 盒必出');
  await expect(page).toHaveScreenshot('app-open-new.png');
  expect(errors).toEqual([]);
});

test('档位标签：换档后按钮跟着变；币不够时置灰显示还差多少', async ({ page }) => {
  await openApp(page, 'save=new');
  await page.locator('.mz-tiers [data-tier="premium"]').click();
  await expect(button(page)).toHaveText('开盒 · 300 爪爪币');
  await expect(page.locator('.mz-hint')).toHaveCount(0);
  await page.locator('.mz-tiers [data-tier="deluxe"]').click();
  await expect(button(page)).toHaveText('还差 200 爪爪币');
  await expect(button(page)).toBeDisabled();
});

test('在舞台上左右滑动换档', async ({ page }) => {
  await openApp(page, 'save=mid');
  const box = (await page.getByTestId('swipe').boundingBox())!;
  const y = box.y + box.height / 2;
  const drag = async (from: number, to: number) => {
    await page.mouse.move(from, y);
    await page.mouse.down();
    await page.mouse.move(to, y, { steps: 5 });
    await page.mouse.up();
  };
  await drag(300, 100);
  await expect(page.locator('[data-screen="open"]')).toHaveAttribute('data-tier', 'premium');
  await expect(button(page)).toHaveText('用免费券开盒（剩 1）');
  await drag(300, 100);
  await expect(page.locator('[data-screen="open"]')).toHaveAttribute('data-tier', 'deluxe');
  await drag(100, 300);
  await expect(page.locator('[data-screen="open"]')).toHaveAttribute('data-tier', 'premium');
});

test('系列标签：保底进度跟着系列走；图鉴和开盒页共用选中的系列', async ({ page }) => {
  await openApp(page, 'save=mid');
  await expect(page.locator('.mz-series button')).toHaveText(['橘猫', '布偶猫', '英短蓝猫', '暹罗猫']);
  await expect(page.locator('.mz-pity')).toHaveText('隐藏款保底：再开 3 盒必出');
  await page.locator('.mz-series [data-series="cat-ragdoll"]').click();
  await expect(page.locator('.mz-pity')).toHaveText('隐藏款保底：再开 39 盒必出');
  expect(await page.evaluate(() => window.__mzApp!.store.snapshot.seriesId)).toBe('cat-ragdoll');
});

test('动物切换：只有猫能选，狗和小宠即将推出', async ({ page }) => {
  await openApp(page, 'save=mid');
  await page.getByRole('button', { name: '猫 ▾' }).click();
  const menu = page.getByRole('menu', { name: '动物' });
  await expect(menu.getByRole('menuitem')).toHaveText(['猫✓', '狗即将推出', '小宠即将推出']);
  await expect(menu.getByRole('menuitem', { name: /狗/ })).toBeDisabled();
  await page.locator('.mz-menu-veil').click({ position: { x: 200, y: 600 } });
  await expect(menu).toHaveCount(0);
});

test('豪华盒截图（有券的精品盒标签上有角标）', async ({ page }) => {
  await openApp(page, 'save=mid');
  await page.locator('.mz-tiers [data-tier="deluxe"]').click();
  await stageReady(page);
  await expect(page).toHaveScreenshot('app-open-deluxe.png');
});

test('?gl=0：舞台用 2D', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&gl=0');
  await stageReady(page, '2d');
  await expect(page.locator('.mz-stage-wrap .mzo-2d')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('GPU 上下文丢了：舞台先退到 2D，离开再回到开盒页时重建回 3D', async ({ page }) => {
  await openApp(page, 'save=mid');
  await stageReady(page);
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.mz-stage-wrap canvas.mzo-gl')!;
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(page.locator('.mz-stage-wrap .mzo-2d')).toHaveCount(1);
  await page.locator('.mz-nav [data-tab="dex"]').click();
  await page.locator('.mz-nav [data-tab="open"]').click();
  await expect(page.locator('.mz-stage-wrap canvas.mzo-gl')).toHaveCount(1);
  await expect(page.locator('.mz-stage-wrap .mzo-2d')).toHaveCount(0);
  await stageReady(page);
});
```

- [ ] **Step 12: 第一次运行，生成 2 张基准图**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/open.spec.ts
```
Expected: `2 failed`、`6 passed`。
- 失败的是「新玩家」和「豪华盒截图」，提示 ``A snapshot doesn't exist at …\app-open-new.png`` / ``…\app-open-deluxe.png``, writing actual。
- 通过的是档位切换、滑动换档、系列标签、动物切换、`?gl=0` 和 GPU 上下文丢失后重建。

- [ ] **Step 13: 检查基准图**

用 Read 工具打开两张 PNG：
- `app-open-new`：
  - 顶栏「开盒 猫 ▾」和「600」。
  - 系列标签「橘猫」选中，后面是布偶猫、英短蓝猫、暹罗猫。
  - 三个档位标签，普通盒选中并挂「券 ×3」。
  - 舞台中间是普通纸盒（米白盒身、橘色波浪腰封、问号）。
  - 下方「隐藏款保底：再开 40 盒必出」、黑色气泡「免费开 3 盒」和橘色按钮「用免费券开盒（剩 3）」。
- `app-open-deluxe`：
  - 中期存档的豪华盒页：靛蓝金边宝箱。
  - 精品盒标签挂「券 ×1」。
  - 按钮「开盒 · 800 爪爪币」，保底「再开 3 盒必出」。

两张图里盒子都完整地在档位标签和开盒按钮之间，没有被挡住。

- [ ] **Step 14: 第二次运行，确认全部通过**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```
Expected: `91 passed`

- [ ] **Step 15: 提交**

```powershell
git add package.json scripts/check-bundle.mjs src/ui/components/AnimalSwitch.tsx src/ui/components/SeriesTabs.tsx src/ui/model/open.ts
git add src/ui/screens/open/OpenScreen.tsx src/ui/screens/open/TierTabs.tsx src/ui/screens/open/open.css src/ui/screens/open/stage.ts src/ui/screens/open/useStage.ts
git add src/ui/ui.css tests/three-camera.test.ts tests/ui-open.test.ts tests/visual/__screenshots__/win32/app-open-deluxe.png tests/visual/__screenshots__/win32/app-open-new.png
git add tests/visual/open.spec.ts vite.config.ts
git commit -m "feat: 开盒页待机（按需加载 3D 舞台、系列和档位切换、开盒按钮、生产包检查）"
git status --short
```

---

### Task 6: 开盒流程和结果页（先存档再播动画、跳过、震动、放上展示墙）

**Files:**
- Create: `src/ui/model/result.ts`、`src/ui/screens/open/flow.ts`、`src/ui/screens/open/ResultView.tsx`、`src/ui/screens/open/result.css`、`tests/visual/open-flow.spec.ts`、基准图 `app-open-result`
- Modify: `src/ui/screens/open/OpenScreen.tsx`
- Test: `tests/ui-opening-flow.test.ts`

**Interfaces:**
- Consumes：
  - Task 2 的 `playOpening(params) → { done: Promise<OpeningEnd>, skip }`、`setPaused`、`reset`、`debugCardRect()`、`ScreenRect`；
  - Task 1 的 `CardView`（`interactive`、`gyro`、`flipped`、`back`）；
  - `cards/render.ts` 的 `getCardFace`，`cards/face.ts` 的 `cardFace(card)`、`backFace(card, unlockedBacks)`，`cards/text.ts` 的 `VARIANT_NAME`、`formatSerial`；
  - Task 3 的 `cueFeedback`、`Store.dispatch` / `setImmersive` / `go` / `selectSeries` / `toast`；
  - Task 5 的 `useStage`、`model/open.ts` 的 `openButton`。
- Produces：
  - `model/result.ts`：
    - `RARITY_TITLE`、`rarityOf(card)`、`resultTitle(card)`（「★ 普通款  揣手面包」，中间两个空格）、`variantLine(card)`（「闪耀版 · 金色限量 23/50」）；
    - `firstEmptySlot(state): number | null`（只看已解锁的格子）；
    - `Rect`、`RESULT_CARD_SCALE = 1.06`、`resultCardRect(from, stage)`：`from` 为 null 时卡宽取 min(0.56 × 舞台宽, 240)，5:7，中心在舞台高度的 0.44 处。
  - `screens/open/flow.ts`：
    - `toOpeningSeries`（从 `OpenScreen.tsx` 挪过来）、`Phase`、`OpenResult`、`FlowDeps`、`SETTLE_MS = 1200`；
    - `class OpeningFlow { phase; result; settled; open(seriesId, tier, useTicket); skip(); close() }`。
  - `ResultView({ result, settled, stageSize, reduced, canAgain, onAgain, onPlace, onDex, onClose })`：
    - 根元素 `data-testid="result"`，带 `data-veiled`、`data-settled`；
    - 按钮「再开一次」「放上展示墙 / 已在展示墙」「看图鉴」，× 的 `aria-label` 是「关闭」。
  - `OpenScreen`：`<section data-phase="idle|busy|playing|result">`；播放中盖一层 `.mz-skip`，点哪都跳过。

- [ ] **Step 1: 写失败的测试 tests/ui-opening-flow.test.ts**

```ts
import { describe, expect, it, vi } from 'vitest';
import type { FaceArt } from '../src/cards/render';
import { mulberry32 } from '../src/engine/rng';
import type { SaveState } from '../src/engine/state';
import type { HapticKind } from '../src/native/haptics';
import type { OpeningCue, OpeningEnd, OpeningParams, OpeningStage } from '../src/three/opening';
import { firstEmptySlot, resultCardRect, resultTitle, variantLine } from '../src/ui/model/result';
import { OpeningFlow, SETTLE_MS, type FlowDeps } from '../src/ui/screens/open/flow';
import { Store } from '../src/ui/store';
import { T0, card, freshState, withWall } from './helpers';

const ART = {} as FaceArt;

function fakeStage() {
  const played: OpeningParams[] = [];
  const paused: boolean[] = [];
  let finish: (end: OpeningEnd) => void = () => {};
  const skip = vi.fn();
  const stage = {
    mode: 'webgl',
    playOpening(params: OpeningParams) {
      played.push(params);
      return { done: new Promise<OpeningEnd>(r => (finish = r)), skip };
    },
    setPaused: (p: boolean) => paused.push(p),
    debugCardRect: () => ({ x: 100, y: 200, width: 180, height: 252 }),
  } as unknown as OpeningStage;
  return { stage, played, paused, skip, finish: (end: OpeningEnd = 'completed') => finish(end) };
}

function setup(o: { game?: SaveState; stage?: OpeningStage | null; skip?: boolean; faces?: FlowDeps['faces']; save?: () => Promise<boolean> } = {}) {
  const order: string[] = [];
  const store = new Store(o.game ?? freshState(), {
    now: () => T0,
    rng: mulberry32(3),
    save: async () => {
      order.push('save');
      return o.save ? o.save() : true;
    },
  });
  const timers: { fn: () => void; ms: number; cancelled: boolean }[] = [];
  const buzz: HapticKind[] = [];
  const flow = new OpeningFlow({
    store,
    stage: () => (o.stage === undefined ? null : o.stage),
    faces: o.faces ?? (async () => ({ front: ART, back: ART })),
    haptics: { impact: k => buzz.push(k) },
    skipAnimation: () => o.skip ?? false,
    later: (fn, ms) => {
      const t = { fn, ms, cancelled: false };
      timers.push(t);
      return () => (t.cancelled = true);
    },
    onChange: () => order.push(flow.phase),
  });
  return { store, flow, order, timers, buzz };
}

const flush = () => new Promise(r => setTimeout(r, 0));

describe('开盒流程', () => {
  it('先存档再播动画：存档写完才 playOpening，播完进结果页，矩形取舞台卡片的位置', async () => {
    const s = fakeStage();
    const { store, flow, order, timers } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    expect(flow.phase).toBe('busy');
    expect(store.snapshot.immersive).toBe(true);
    await flush();
    expect(order).toEqual(['busy', 'save', 'playing']);
    expect(s.played).toHaveLength(1);
    expect(store.snapshot.game.cards).toHaveLength(1);
    const got = store.snapshot.game.cards[0]!;
    expect(s.played[0]!).toMatchObject({ tier: 'basic', resultTitle: resultTitle(got), cardFront: ART, cardBack: ART });
    expect(s.played[0]!.series.name).toBe('橘猫系列');
    s.finish();
    await opening;
    expect(flow.phase).toBe('result');
    expect(flow.result).toMatchObject({ card: got, isNew: true, veiled: false, tier: 'basic', seriesId: 'cat-orange', rect: { x: 100, y: 200 } });
    expect(timers.map(t => t.ms)).toEqual([SETTLE_MS]);
    expect(flow.settled).toBe(false);
    timers[0]!.fn();
    expect(s.paused).toEqual([true]);
    expect(flow.settled).toBe(true);
  });

  it('被打断（interrupted）也进结果页', async () => {
    const s = fakeStage();
    const { flow } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    await flush();
    s.finish('interrupted');
    await opening;
    expect(flow.phase).toBe('result');
    expect(flow.result!.veiled).toBe(false);
  });

  it('设置里跳过动画、没有舞台、卡面画不出来：不播动画，结果页自己翻面', async () => {
    const s = fakeStage();
    const skipped = setup({ stage: s.stage, skip: true });
    await skipped.flow.open('cat-orange', 'basic', true);
    expect(skipped.flow.result).toMatchObject({ veiled: true, rect: null });

    const noStage = setup({ stage: null });
    await noStage.flow.open('cat-orange', 'basic', true);
    expect(noStage.flow.result!.veiled).toBe(true);

    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = setup({ stage: s.stage, faces: () => Promise.reject(new Error('坏了')) });
    await broken.flow.open('cat-orange', 'basic', true);
    expect(broken.flow.result!.veiled).toBe(true);
    expect(err).toHaveBeenCalledOnce();
    err.mockRestore();

    expect(s.played).toHaveLength(0);
    expect(skipped.timers).toHaveLength(0);
  });

  it('开不了（币不够）：退出 immersive 回到待机，不播动画', async () => {
    const s = fakeStage();
    const { store, flow } = setup({ stage: s.stage, game: freshState({ coins: 50, tickets: { basic: 0, premium: 0, deluxe: 0 } }) });
    await flow.open('cat-orange', 'basic', false);
    expect(flow.phase).toBe('idle');
    expect(store.snapshot.immersive).toBe(false);
    expect(store.snapshot.toasts.map(t => t.text)).toEqual(['爪爪币不够']);
    expect(s.played).toHaveLength(0);
  });

  it('震动反馈：开着时舞台的三个时刻各震一次，关了不震', async () => {
    const on = fakeStage();
    const a = setup({ stage: on.stage, game: freshState({ coins: 100_000 }) });
    void a.flow.open('cat-orange', 'deluxe', false);
    await flush();
    for (const cue of ['shake', 'unlock', 'flash'] as OpeningCue[]) on.played[0]!.onCue!(cue);
    expect(a.buzz).toEqual(['medium', 'light', 'heavy']);

    const off = fakeStage();
    const b = setup({ stage: off.stage, game: freshState({ settings: { ...freshState().settings, haptics: false } }) });
    void b.flow.open('cat-orange', 'basic', true);
    await flush();
    off.played[0]!.onCue!('flash');
    expect(b.buzz).toEqual([]);
  });

  it('播放中点屏幕跳到翻面；只在待机时能开下一盒', async () => {
    const s = fakeStage();
    const { flow, store } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    await flush();
    await flow.open('cat-orange', 'basic', true);
    expect(s.played).toHaveLength(1);
    flow.skip();
    expect(s.skip).toHaveBeenCalledOnce();
    s.finish();
    await opening;
    expect(store.snapshot.game.cards).toHaveLength(1);
  });

  it('关掉结果页：回到待机、退出 immersive；还没暂停的计时器取消', async () => {
    const s = fakeStage();
    const { flow, store, timers } = setup({ stage: s.stage });
    const opening = flow.open('cat-orange', 'basic', true);
    await flush();
    s.finish();
    await opening;
    flow.close();
    expect(flow.phase).toBe('idle');
    expect(flow.result).toBeNull();
    expect(store.snapshot.immersive).toBe(false);
    expect(timers[0]!.cancelled).toBe(true);
  });

  it('集齐的庆祝在 dispatch 里排队；结果页期间 immersive 为真（庆祝弹窗等结果页关掉再弹）', async () => {
    const owned = ['02', '03', '04', '05', '06', '07', '08', 'sp'].map(k => card(`cat-orange-${k}`));
    const { flow, store } = setup({ game: freshState({ cards: owned, coins: 100_000 }), skip: true });
    for (let i = 0; i < 60 && store.snapshot.celebrations.length === 0; i++) {
      flow.close();
      await flow.open('cat-orange', 'basic', false);
    }
    expect(store.snapshot.celebrations.map(c => c.kind)).toEqual(['daily']);
    expect(flow.phase).toBe('result');
    expect(store.snapshot.immersive).toBe(true);
    flow.close();
    expect(store.snapshot.immersive).toBe(false);
  });
});

describe('结果页的小工具', () => {
  it('结果标题、版本行', () => {
    expect(resultTitle({ styleId: 'cat-orange-03' })).toBe('★★ 稀有款  粉肉垫击掌');
    expect(resultTitle({ styleId: 'nope' })).toBe('');
    expect(variantLine({ variant: 'daily' })).toBe('日常版');
    expect(variantLine({ variant: 'shine_gold', serial: 23 })).toBe('闪耀版 · 金色限量 23/50');
  });

  it('大卡盖在舞台卡片上（以中心放大 1.06）；没有矩形时放在舞台中间偏上', () => {
    const r = resultCardRect({ x: 100, y: 200, width: 100, height: 140 }, { width: 390, height: 844 });
    expect(r.width).toBeCloseTo(106);
    expect(r.x + r.width / 2).toBeCloseTo(150);
    expect(r.y + r.height / 2).toBeCloseTo(270);
    const c = resultCardRect(null, { width: 390, height: 844 });
    expect(c.width).toBeCloseTo(218.4);
    expect(c.height).toBeCloseTo(305.76);
    expect(c.x + c.width / 2).toBeCloseTo(195);
    expect(c.y + c.height / 2).toBeCloseTo(371.36);
    expect(resultCardRect(null, { width: 800, height: 600 }).width).toBe(240);
  });

  it('展示墙第一个空的已解锁格子', () => {
    const game = withWall(freshState(), [card('cat-orange-01'), card('cat-orange-02')]);
    expect(firstEmptySlot(game)).toBe(2);
    expect(firstEmptySlot({ ...game, wall: { ...game.wall, unlocked: 2 } })).toBeNull();
    const gap = structuredClone(game);
    gap.wall.slots[0] = null;
    expect(firstEmptySlot(gap)).toBe(0);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/ui-opening-flow.test.ts`
Expected: FAIL，`Cannot find module '../src/ui/model/result'`（`Tests  no tests`）

- [ ] **Step 3: 写 src/ui/model/result.ts**

```ts
import { formatSerial, VARIANT_NAME } from '../../cards/text';
import { getStyle } from '../../content';
import type { Rarity } from '../../content/types';
import type { CardInstance, SaveState } from '../../engine/state';

/** 翻面时的结果标题（同开盒实验室）：「★★ 稀有款  粉肉垫击掌」 */
export const RARITY_TITLE: Record<Rarity, string> = { n: '★ 普通款', r: '★★ 稀有款', sp: '✦ 隐藏款 ✦' };

export function rarityOf(card: Pick<CardInstance, 'styleId'>): Rarity {
  return getStyle(card.styleId)?.style.rarity ?? 'n';
}

export function resultTitle(card: Pick<CardInstance, 'styleId'>): string {
  const found = getStyle(card.styleId);
  return found ? `${RARITY_TITLE[found.style.rarity]}  ${found.style.name}` : '';
}

/** 结果页大卡下面的版本行：「闪耀版 · 金色限量 23/50」 */
export function variantLine(card: Pick<CardInstance, 'variant' | 'serial'>): string {
  const serial = formatSerial(card.variant, card.serial);
  return `${VARIANT_NAME[card.variant]}${serial ? ` ${serial}` : ''}`;
}

/** 展示墙第一个空着的已解锁格子；没有就是 null */
export function firstEmptySlot(state: SaveState): number | null {
  const i = state.wall.slots.slice(0, state.wall.unlocked).indexOf(null);
  return i < 0 ? null : i;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** DOM 大卡比舞台上的卡大一点点，盖住舞台卡在 τ 3.4–4.6 的轻微浮动 */
export const RESULT_CARD_SCALE = 1.06;

/**
 * 结果页大卡的位置：盖在舞台卡片当时的矩形上（以中心放大 RESULT_CARD_SCALE）；
 * 没有矩形（不播动画、舞台没建好）时放在舞台中间偏上，宽度取舞台宽的 56%（最多 240px），5:7
 */
export function resultCardRect(from: Rect | null, stage: { width: number; height: number }): Rect {
  if (from && from.width > 0 && from.height > 0) {
    const cx = from.x + from.width / 2;
    const cy = from.y + from.height / 2;
    const width = from.width * RESULT_CARD_SCALE;
    const height = from.height * RESULT_CARD_SCALE;
    return { x: cx - width / 2, y: cy - height / 2, width, height };
  }
  const width = Math.min(stage.width * 0.56, 240);
  const height = (width * 7) / 5;
  return { x: (stage.width - width) / 2, y: stage.height * 0.44 - height / 2, width, height };
}
```

- [ ] **Step 4: 写 src/ui/screens/open/flow.ts**

```ts
import type { FaceArt } from '../../../cards/render';
import { getSeries } from '../../../content';
import type { BoxTier, Series } from '../../../content/types';
import type { GameEvent } from '../../../engine/actions';
import type { CardInstance } from '../../../engine/state';
import type { Haptics } from '../../../native/haptics';
import type { OpeningRun, OpeningSeries, OpeningStage, ScreenRect } from '../../../three/opening';
import { cueFeedback } from '../../feedback';
import { rarityOf, resultTitle } from '../../model/result';
import type { Store } from '../../store';

export const toOpeningSeries = (s: Series): OpeningSeries => ({ name: s.name, color: s.color, colorDark: s.colorDark });

/** idle 待机 → busy 扣费存档、画卡面 → playing 播动画 → result 结果页 */
export type Phase = 'idle' | 'busy' | 'playing' | 'result';

export interface OpenResult {
  card: CardInstance;
  /** 点亮了新的版本格（结果页「NEW」角标） */
  isNew: boolean;
  /** 保底出的隐藏款 */
  pity: boolean;
  tier: BoxTier;
  seriesId: string;
  /** 没播动画（设置里跳过、系统减少动态效果、舞台没建好、卡面画不出来）：结果页自己做一次翻面 */
  veiled: boolean;
  /** 动画结束时舞台上卡片的矩形（veiled 时为 null） */
  rect: ScreenRect | null;
}

export interface FlowDeps {
  store: Pick<Store, 'dispatch' | 'setImmersive'>;
  stage(): OpeningStage | null;
  /** 卡片正反面；背面用存档里解锁了的限定卡背 */
  faces(card: CardInstance, unlockedBacks: readonly string[]): Promise<{ front: FaceArt; back: FaceArt }>;
  haptics: Haptics;
  /** 这次不播动画：设置里开了「跳过开盒动画」，或系统开了「减少动态效果」 */
  skipAnimation(): boolean;
  /** setTimeout，返回取消函数 */
  later(fn: () => void, ms: number): () => void;
  onChange(): void;
}

/** 结果出来后再画多久（τ 3.4 → 4.6 场景亮度恢复），之后暂停舞台，结果页期间不再 60 帧空转 */
export const SETTLE_MS = 1200;

type Obtained = Extract<GameEvent, { type: 'cardObtained' }>;

/**
 * 开一次盒（设计文档 §5.4）：扣费、抽卡、入库、存档都在 store.dispatch 里做完（存档写完才返回），然后才播动画。
 * 开盒期间界面进入 immersive：藏起导航，集齐庆祝等结果页关掉再弹
 */
export class OpeningFlow {
  phase: Phase = 'idle';
  result: OpenResult | null = null;
  /** 结果页出来后舞台已经暂停 */
  settled = false;
  private run: OpeningRun | null = null;
  private cancelSettle: (() => void) | null = null;
  private readonly deps: FlowDeps;

  constructor(deps: FlowDeps) {
    this.deps = deps;
  }

  async open(seriesId: string, tier: BoxTier, useTicket: boolean): Promise<void> {
    if (this.phase !== 'idle') return;
    const { store } = this.deps;
    this.set('busy');
    store.setImmersive(true);
    const r = await store.dispatch({ type: 'openBox', seriesId, tier, useTicket });
    if (!r.ok) {
      store.setImmersive(false);
      this.set('idle');
      return;
    }
    const got = r.events.find((e): e is Obtained => e.type === 'cardObtained')!;
    const base = { card: got.card, isNew: got.isNew, pity: got.pityTriggered, tier, seriesId };
    // 不播动画也先把卡面画好：结果页的大卡直接从缓存里取，翻面时不会翻到一张还在加载的卡
    let faces: { front: FaceArt; back: FaceArt } | null = null;
    try {
      faces = await this.deps.faces(got.card, r.state.cosmetics.cardBacks);
    } catch (err) {
      console.error('卡面画不出来，直接显示结果', err);
    }
    const stage = this.deps.stage();
    const series = getSeries(seriesId);
    if (!faces || !stage || !series || this.deps.skipAnimation()) return this.show({ ...base, veiled: true, rect: null });
    const run = stage.playOpening({
      tier,
      rarity: rarityOf(got.card),
      series: toOpeningSeries(series),
      cardFront: faces.front,
      cardBack: faces.back,
      resultTitle: resultTitle(got.card),
      onCue: cueFeedback(this.deps.haptics, r.state.settings.haptics),
    });
    this.run = run;
    this.set('playing');
    // 播完和被打断（GPU 丢失后舞台会接着在 2D 里播完，这里一般等到的是 completed）都进结果页
    await run.done;
    if (this.run !== run) return;
    this.run = null;
    this.show({ ...base, veiled: false, rect: stage.debugCardRect() });
    this.cancelSettle = this.deps.later(() => {
      stage.setPaused(true);
      this.settled = true;
      this.deps.onChange();
    }, SETTLE_MS);
  }

  /** 播放中点屏幕：直接跳到翻面 */
  skip(): void {
    this.run?.skip();
  }

  /** 关掉结果页回到待机（页面看到 phase 变回 idle 会重新摆好待机的盒子） */
  close(): void {
    if (this.phase !== 'result') return;
    this.cancelSettle?.();
    this.cancelSettle = null;
    this.result = null;
    this.settled = false;
    this.deps.store.setImmersive(false);
    this.set('idle');
  }

  private show(result: OpenResult): void {
    this.result = result;
    this.set('result');
  }

  private set(phase: Phase): void {
    this.phase = phase;
    this.deps.onChange();
  }
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/ui-opening-flow.test.ts`
Expected: PASS，`Tests  11 passed (11)`

- [ ] **Step 6: 写结果页**

`src/ui/screens/open/ResultView.tsx`：

```tsx
import { useEffect, useState } from 'preact/hooks';
import { CardView } from '../../../cards/CardView';
import { backFace, cardFace } from '../../../cards/face';
import { getSeries, getStyle } from '../../../content';
import { useSnapshot } from '../../hooks';
import { rarityOf, resultCardRect, resultTitle, variantLine } from '../../model/result';
import type { OpenResult } from './flow';

interface Props {
  result: OpenResult;
  /** 舞台已经暂停（截图测试等它） */
  settled: boolean;
  stageSize: { width: number; height: number };
  reduced: boolean;
  /** 还能用同一档再开一次（有券或币够） */
  canAgain: boolean;
  onAgain(): void;
  onPlace(): void;
  onDex(): void;
  onClose(): void;
}

/** 开盒结果页（设计文档 §5.4）：大卡盖在舞台卡片的位置上，下面是款式名、版本和三个按钮 */
export function ResultView({ result, settled, stageSize, reduced, canAgain, onAgain, onPlace, onDex, onClose }: Props) {
  const { game } = useSnapshot();
  const { card } = result;
  const style = getStyle(card.styleId)?.style;
  const series = getSeries(result.seriesId);
  const rect = resultCardRect(result.rect, stageSize);
  // 没播动画时大卡自己翻一次面（系统减少动态效果时直接显示正面）
  const [flipped, setFlipped] = useState(result.veiled && !reduced);
  useEffect(() => {
    if (!flipped) return;
    const id = setTimeout(() => setFlipped(false), 80);
    return () => clearTimeout(id);
  }, []);
  const onWall = game.wall.slots.includes(card.id);
  return (
    <div class="mz-result" data-testid="result" data-veiled={String(result.veiled)} data-settled={String(settled)}>
      {result.veiled && <div class={`mz-result-title ${rarityOf(card)}`}>{resultTitle(card)}</div>}
      <button class="mz-result-close" aria-label="关闭" onClick={onClose}>
        ×
      </button>
      <div class="mz-result-card" style={{ left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px` }}>
        <CardView face={cardFace(card)} back={backFace(card, game.cosmetics.cardBacks)} flipped={flipped} interactive gyro />
        {result.isNew && <span class="mz-new">NEW</span>}
      </div>
      <div class="mz-result-info" style={{ top: `${rect.y + rect.height + 14}px` }}>
        <b>
          {style?.name}
          {result.pity && <span class="mz-pity-tag">保底必出</span>}
        </b>
        <span>
          {variantLine(card)} · {series?.name}
        </span>
      </div>
      <div class="mz-result-foot mz-btns">
        <button class="mz-btn pri" disabled={!canAgain} onClick={onAgain}>
          再开一次
        </button>
        <button class="mz-btn" disabled={onWall} onClick={onPlace}>
          {onWall ? '已在展示墙' : '放上展示墙'}
        </button>
        <button class="mz-btn" onClick={onDex}>
          看图鉴
        </button>
      </div>
    </div>
  );
}
```

`src/ui/screens/open/result.css`：

```css
/* 开盒动画和结果页期间（immersive）：藏起开盒页自己的界面，只留舞台 */
.mz-app.immersive .mz-open-ui {
  opacity: 0;
  pointer-events: none;
}
.mz-skip {
  position: absolute;
  inset: 0;
  z-index: 2;
}

.mz-result {
  position: absolute;
  inset: 0;
  z-index: 3;
}
.mz-result-card {
  position: absolute;
}
.mz-new {
  position: absolute;
  top: -10px;
  right: -12px;
  padding: 3px 9px;
  border-radius: 10px;
  background: linear-gradient(180deg, #FF6B5A, #E8432F);
  color: #fff;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.06em;
  transform: rotate(8deg);
  box-shadow: 0 3px 8px rgba(150, 30, 10, 0.35), 0 0 0 2px #fff;
}
.mz-result-info {
  position: absolute;
  left: 16px;
  right: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
}
.mz-result-info b {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.86);
  font-size: 20px;
  font-weight: 900;
}
.mz-result-info span {
  padding: 2px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.7);
  font-size: 14px;
  color: #6A5444;
}
.mz-pity-tag {
  padding: 1px 7px;
  border-radius: 7px;
  background: var(--mz-purple);
  color: #fff;
  font-size: 12px;
  font-weight: 800;
}
.mz-result-foot {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 22px;
}
.mz-result-foot .mz-btn {
  padding: 14px 0;
  font-size: 15px;
}
/* 关闭按钮放在结果标题（舞台 top:4cqh）下面，长标题不会压到它 */
.mz-result-close {
  position: absolute;
  top: 84px;
  right: 14px;
  width: 38px;
  height: 38px;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.85);
  font-size: 24px;
  line-height: 1;
  color: var(--mz-muted);
  box-shadow: 0 2px 6px rgba(60, 30, 0, 0.18);
}

/* 不播动画时结果页自己的标题：位置、字号、颜色同舞台的结果标题（opening.css 的 .mzo-title） */
.mz-result-title {
  position: absolute;
  left: 0;
  right: 0;
  top: 4%;
  text-align: center;
  font-weight: 900;
  font-size: clamp(14px, 4.3vh, 30px);
  letter-spacing: 0.08em;
  pointer-events: none;
}
.mz-result-title.n {
  color: #fff1d6;
  text-shadow: 0 1px 2px rgba(40, 24, 8, 0.7), 0 0 10px rgba(40, 24, 8, 0.55);
}
.mz-result-title.r {
  color: #e09a10;
  text-shadow: 0 0 12px rgba(255, 200, 80, 0.9);
}
.mz-result-title.sp {
  background: linear-gradient(90deg, #ff5fc0, #3fc3ff, #ffc93f, #ff5fc0);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.95));
}
/* 不播动画时舞台没有变暗，给结果页垫一层暗底，暖白的普通款标题才看得清 */
.mz-result[data-veiled="true"] {
  background: radial-gradient(circle at 50% 44%, rgba(40, 24, 10, 0.35), rgba(40, 24, 10, 0.6));
}
```

- [ ] **Step 7: 开盒页接上流程**

`src/ui/screens/open/OpenScreen.tsx` 整个文件换成：

```tsx
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { backFace, cardFace } from '../../../cards/face';
import { getCardFace } from '../../../cards/render';
import { getSeries } from '../../../content';
import type { BoxTier } from '../../../content/types';
import { boxesUntilPity } from '../../../engine/gacha';
import { watchAppVisibility } from '../../../native/lifecycle';
import { AnimalSwitch } from '../../components/AnimalSwitch';
import { SeriesTabs } from '../../components/SeriesTabs';
import { TopBar } from '../../components/TopBar';
import { useReducedMotion, useServices, useSnapshot } from '../../hooks';
import { newPlayerHint, openButton, stepTier, swipeStep } from '../../model/open';
import { firstEmptySlot } from '../../model/result';
import { OpeningFlow, toOpeningSeries } from './flow';
import { ResultView } from './ResultView';
import { TierTabs } from './TierTabs';
import { useStage } from './useStage';
import './open.css';
import './result.css';

/** 开盒页（设计文档 §5.3、§5.4）。一直挂着：切到别的页时藏起来、舞台暂停，回来不用重建 3D */
export function OpenScreen({ active }: { active: boolean }) {
  const { store, haptics, forceFallback } = useServices();
  const { game, seriesId } = useSnapshot();
  const reduced = useReducedMotion();
  const [tier, setTier] = useState<BoxTier>('basic');
  const wrap = useRef<HTMLDivElement>(null);
  const ctl = useStage(wrap, forceFallback);
  const { stage } = ctl;
  const latest = useRef({ stage, reduced });
  latest.current = { stage, reduced };
  const [, rerender] = useState(0);
  const flow = useMemo(
    () =>
      new OpeningFlow({
        store,
        haptics,
        stage: () => latest.current.stage,
        faces: async (card, backs) => {
          const [front, back] = await Promise.all([getCardFace(cardFace(card)), getCardFace(backFace(card, backs))]);
          return { front, back };
        },
        skipAnimation: () => store.snapshot.game.settings.skipAnimation || latest.current.reduced,
        later: (fn, ms) => {
          const id = setTimeout(fn, ms);
          return () => clearTimeout(id);
        },
        onChange: () => rerender(n => n + 1),
      }),
    [],
  );
  const { phase, result } = flow;
  const idle = phase === 'idle';
  const series = getSeries(seriesId)!;

  // 待机的盒子（开完一盒回到待机时也重摆）；系统开了「减少动态效果」时只画一帧静止的盒子
  useEffect(() => {
    if (!stage || !idle) return;
    try {
      if (reduced) stage.renderFrame({ tier, series: toOpeningSeries(series) });
      else stage.setBox(tier, toOpeningSeries(series));
    } catch (err) {
      console.error('盒子建不出来', err);
    }
  }, [stage, tier, seriesId, reduced, idle]);

  // 结果页期间由 flow 在亮度恢复后暂停
  useEffect(() => {
    if (stage && phase !== 'result') stage.setPaused(!active);
  }, [stage, active, phase]);

  // GPU 上下文丢过（舞台自己退到了 2D）：待机时回到开盒页、App 回到前台，重建一次试着回到 3D
  const [shownAt, setShownAt] = useState(0);
  useEffect(() => watchAppVisibility(visible => visible && setShownAt(n => n + 1)), []);
  useEffect(() => {
    if (active && idle && ctl.lost()) ctl.rebuild();
  }, [active, shownAt, idle]);

  const press = useRef<{ x: number; y: number } | null>(null);
  const button = openButton(game, tier);
  const hint = newPlayerHint(game, tier);
  const open = () => {
    if (button.kind !== 'short') void flow.open(seriesId, tier, button.useTicket);
  };
  const again = () => {
    const b = openButton(store.snapshot.game, tier);
    if (b.kind === 'short') return;
    flow.close();
    void flow.open(seriesId, tier, b.useTicket);
  };
  const place = async () => {
    if (!result) return;
    const slot = firstEmptySlot(store.snapshot.game);
    if (slot === null) {
      flow.close();
      store.go({ name: 'wall' });
      store.toast('展示墙没有空格了，先取下一张或解锁新格子');
      return;
    }
    const r = await store.dispatch({ type: 'placeOnWall', slot, cardId: result.card.id });
    if (r.ok) store.toast(`已放上展示墙第 ${slot + 1} 格`);
  };
  const toDex = () => {
    if (!result) return;
    flow.close();
    store.selectSeries(result.seriesId);
    store.go({ name: 'dex' });
  };
  const size = wrap.current ? { width: wrap.current.clientWidth, height: wrap.current.clientHeight } : { width: 390, height: 844 };
  return (
    <section class="mz-screen mz-open" data-screen="open" data-tier={tier} data-phase={phase} hidden={!active}>
      <div class="mz-stage-wrap" ref={wrap} data-stage={ctl.status} data-mode={stage?.mode} />
      <div class="mz-open-ui">
        <TopBar title="开盒" sub={<AnimalSwitch />} />
        <div class="mz-open-tabs">
          <SeriesTabs />
        </div>
        <TierTabs tier={tier} tickets={game.tickets} onChange={setTier} />
        <div
          class="mz-swipe"
          data-testid="swipe"
          onPointerDown={e => (press.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={e => {
            const start = press.current;
            press.current = null;
            const step = start ? swipeStep(e.clientX - start.x, e.clientY - start.y) : 0;
            if (step !== 0) setTier(t => stepTier(t, step));
          }}
          onPointerCancel={() => (press.current = null)}
        >
          {ctl.status === 'error' && (
            <button class="mz-stage-error" onClick={ctl.rebuild}>
              开盒舞台没加载出来，点这里重试
            </button>
          )}
        </div>
        <div class="mz-open-foot">
          <p class="mz-pity">
            隐藏款保底：再开 <b>{boxesUntilPity(game, seriesId)}</b> 盒必出
          </p>
          {hint && <div class="mz-hint">{hint}</div>}
          <button class="mz-btn pri mz-open-btn" data-kind={button.kind} disabled={button.kind === 'short' || !idle} onClick={open}>
            {button.label}
          </button>
        </div>
      </div>
      {phase === 'playing' && <div class="mz-skip" data-testid="skip" onClick={() => flow.skip()} />}
      {phase === 'result' && result && (
        <ResultView
          key={result.card.id}
          result={result}
          settled={flow.settled}
          stageSize={size}
          reduced={reduced}
          canAgain={openButton(game, result.tier).kind !== 'short'}
          onAgain={again}
          onPlace={() => void place()}
          onDex={toDex}
          onClose={() => flow.close()}
        />
      )}
    </section>
  );
}
```

- [ ] **Step 8: 全量单测和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 554 个测试）；类型检查退出码 0

- [ ] **Step 9: 写开盒流程测试 tests/visual/open-flow.spec.ts**

```ts
import { expect, test, type Page } from '@playwright/test';
import { PHONE, cardsReady, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const screen = (page: Page) => page.locator('[data-screen="open"]');
const result = (page: Page) => page.getByTestId('result');

async function openOnce(page: Page): Promise<void> {
  await expect(page.locator('.mz-stage-wrap')).toHaveAttribute('data-stage', 'ready');
  await page.locator('.mz-open-btn').click();
  await expect(result(page)).toBeVisible({ timeout: 10_000 });
}

test('结果页截图（系统减少动态效果：不播动画，大卡直接出来）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new');
  await openOnce(page);
  await expect(result(page)).toHaveAttribute('data-veiled', 'true');
  await expect(page.locator('.mz-app')).toHaveClass(/immersive/);
  await expect(page.locator('.mz-open-ui')).toHaveCSS('opacity', '0');
  const game = (await savedGame(page))!;
  expect(game.cards).toHaveLength(1);
  expect(game.tickets.basic).toBe(2);
  await expect(page.locator('.mz-result-info b')).toContainText(/\S/);
  await expect(page.locator('.mz-new')).toHaveText('NEW');
  await cardsReady(page);
  await expect(page).toHaveScreenshot('app-open-result.png');
  expect(errors).toEqual([]);
});

test('结果页按钮：放上展示墙（之后显示已在展示墙）、看图鉴回到导航', async ({ page }) => {
  await openApp(page, 'save=new');
  await openOnce(page);
  await page.getByRole('button', { name: '放上展示墙' }).click();
  await expect(page.locator('.mz-toast')).toHaveText('已放上展示墙第 1 格');
  await expect(page.getByRole('button', { name: '已在展示墙' })).toBeDisabled();
  const game = (await savedGame(page))!;
  expect(game.wall.slots[0]).toBe(game.cards[0]!.id);
  await page.getByRole('button', { name: '看图鉴' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'dex');
  await expect(page.locator('.mz-app')).not.toHaveClass(/immersive/);
  await page.locator('.mz-nav [data-tab="open"]').click();
  await expect(screen(page)).toHaveAttribute('data-phase', 'idle');
  await expect(page.locator('.mz-open-btn')).toHaveText('用免费券开盒（剩 2）');
});

test('再开一次、关闭：再开一次直接开下一盒，× 回到待机', async ({ page }) => {
  await openApp(page, 'save=new');
  await openOnce(page);
  const first = await page.locator('.mz-result .mz-card').getAttribute('data-face');
  await page.getByRole('button', { name: '再开一次' }).click();
  await expect.poll(async () => (await savedGame(page))!.cards.length).toBe(2);
  await expect(result(page)).toBeVisible();
  expect(await page.locator('.mz-result .mz-card').getAttribute('data-face')).not.toBe(first);
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(result(page)).toHaveCount(0);
  await expect(screen(page)).toHaveAttribute('data-phase', 'idle');
  await expect(page.locator('.mz-app')).not.toHaveClass(/immersive/);
  await expect(page.locator('.mz-open-btn')).toHaveText('用免费券开盒（剩 1）');
});

test('展示墙满了：放上展示墙改成跳到展示墙页，提示先腾格子', async ({ page }) => {
  await openApp(page, 'save=mid');
  // 中期存档解锁了 7 格、放了 6 张，把第 7 格也放上
  await page.evaluate(() => window.__mzApp!.store.dispatch({ type: 'placeOnWall', slot: 6, cardId: 'c1' }));
  await openOnce(page);
  await page.getByRole('button', { name: '放上展示墙' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'wall');
  await expect(page.locator('.mz-toast')).toHaveText('展示墙没有空格了，先取下一张或解锁新格子');
});

test('集齐庆祝等结果页关掉再弹', async ({ page }) => {
  await openApp(page, 'save=new');
  await openOnce(page);
  await page.evaluate(() => window.__mzApp!.store.celebrate({ kind: 'daily', seriesId: 'cat-orange', coins: 500 }));
  await expect(page.getByTestId('celebration')).toBeHidden();
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(page.getByTestId('celebration')).toBeVisible();
});

test.describe('播放开盒动画', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('存档先写好再播；三个时刻震动（普通盒没有开锁）；播完出结果页、舞台随后暂停', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, 'save=new');
    await expect(page.locator('.mz-stage-wrap')).toHaveAttribute('data-stage', 'ready');
    await page.locator('.mz-open-btn').click();
    await expect(screen(page)).toHaveAttribute('data-phase', 'playing');
    expect((await savedGame(page))!.cards).toHaveLength(1);
    await expect(result(page)).toBeVisible({ timeout: 10_000 });
    await expect(result(page)).toHaveAttribute('data-veiled', 'false');
    await expect(result(page)).toHaveAttribute('data-settled', 'true');
    expect(await page.evaluate(() => window.__mzDev!.haptics)).toEqual(['medium', 'heavy']);
    expect(errors).toEqual([]);
  });

  test('豪华盒多一次开锁震动；关了震动反馈就不震', async ({ page }) => {
    await openApp(page, 'save=mid');
    await page.locator('.mz-tiers [data-tier="deluxe"]').click();
    await openOnce(page);
    expect(await page.evaluate(() => window.__mzDev!.haptics)).toEqual(['medium', 'light', 'heavy']);
    await page.getByRole('button', { name: '关闭' }).click();
    await page.evaluate(() => window.__mzApp!.store.dispatch({ type: 'updateSettings', patch: { haptics: false } }));
    await page.locator('.mz-tiers [data-tier="basic"]').click();
    await openOnce(page);
    expect(await page.evaluate(() => window.__mzDev!.haptics)).toHaveLength(3);
  });

  test('播放中点屏幕任意处：直接跳到翻面', async ({ page }) => {
    await openApp(page, 'save=new');
    await expect(page.locator('.mz-stage-wrap')).toHaveAttribute('data-stage', 'ready');
    await page.locator('.mz-open-btn').click();
    await expect(screen(page)).toHaveAttribute('data-phase', 'playing');
    await page.getByTestId('skip').click({ position: { x: 200, y: 300 } });
    await expect(result(page)).toBeVisible({ timeout: 1500 });
    await expect(result(page)).toHaveAttribute('data-veiled', 'false');
  });

  test('设置里跳过开盒动画：直接出结果页，大卡自己翻一次面', async ({ page }) => {
    await openApp(page, 'save=new');
    await page.evaluate(() => window.__mzApp!.store.dispatch({ type: 'updateSettings', patch: { skipAnimation: true } }));
    await page.evaluate(() => {
      const seen: boolean[] = [];
      (window as unknown as { __flips: boolean[] }).__flips = seen;
      new MutationObserver(() => {
        const card = document.querySelector('.mz-result .mz-card');
        if (card && seen.at(-1) !== card.classList.contains('mz-flipped')) seen.push(card.classList.contains('mz-flipped'));
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    });
    await openOnce(page);
    await expect(result(page)).toHaveAttribute('data-veiled', 'true');
    await expect(page.locator('.mz-result .mz-card')).not.toHaveClass(/mz-flipped/);
    expect(await page.evaluate(() => (window as unknown as { __flips: boolean[] }).__flips)).toEqual([true, false]);
    expect(await page.evaluate(() => window.__mzDev!.haptics)).toEqual([]);
  });
});
```

「播放开盒动画」一组用 `reducedMotion: 'no-preference'`，真的播 3D 动画；其余的沿用配置里的 `reduce`，结果页直接出来，截图稳定。

- [ ] **Step 10: 第一次运行，生成基准图**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/open-flow.spec.ts
```
Expected: `1 failed`、`8 passed`。失败的是「结果页截图」，提示 ``A snapshot doesn't exist at …\app-open-result.png, writing actual.``

- [ ] **Step 11: 检查基准图**

用 Read 工具打开 `app-open-result.png`：
- 新玩家存档用免费券开出的第一张卡（`openApp` 带了 `seed=1`，每次都是橘猫 No.01 揣手面包，日常版）。
- 顶部是暖白色的「★ 普通款  揣手面包」，右上角白色圆形 ×。
- 中间是拍立得大卡，右上挂红色「NEW」。
- 卡片下方是白色胶囊里的「揣手面包」和灰色胶囊里的「日常版 · 橘猫系列」。
- 底部三个按钮：橘色「再开一次」，白色「放上展示墙」「看图鉴」。
- 背景是灰褐色蒙版，隐约能看见后面的盒子和展台。
- 没有顶栏和底部导航（沉浸模式）。

- [ ] **Step 12: 第二次运行，确认全部通过**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```
Expected: `100 passed`

- [ ] **Step 13: 提交**

```powershell
git add src/ui/model/result.ts src/ui/screens/open/OpenScreen.tsx src/ui/screens/open/ResultView.tsx src/ui/screens/open/flow.ts src/ui/screens/open/result.css
git add tests/ui-opening-flow.test.ts tests/visual/__screenshots__/win32/app-open-result.png tests/visual/open-flow.spec.ts
git commit -m "feat: 开盒流程和结果页（先存档再播动画、跳过、震动、放上展示墙）"
git status --short
```

---

### Task 7: 图鉴（系列横幅、9 格卡面缩略图、版本小方块和角标）

**Files:**
- Create: `src/ui/model/dex.ts`、`src/ui/screens/dex.css`、`tests/visual/dex.spec.ts`、基准图 `app-dex`
- Modify: `src/ui/screens/DexScreen.tsx`
- Test: `tests/ui-dex.test.ts`

**Interfaces:**
- Consumes：
  - `engine/collection.ts` 的 `seriesProgress`、`breakableCount`；
  - `engine/gacha.ts` 的 `boxesUntilPity`；
  - `cards/` 的 `CardView`、`face.ts` 的 `cardFace`、`text.ts` 的 `styleNoLabel`；
  - `ECONOMY` 的集齐奖励，Task 4 `model/format.ts` 的 `fmt`、`seriesShortName`；
  - Task 4 的 `TopBar`，Task 5 的 `SeriesTabs`、`AnimalSwitch`。
- Produces：
  - `model/dex.ts`：
    - `VARIANT_RANK`、`bestCard(cards)`；
    - `DexCell { style; mystery; owned; best; editions; gold; dup; complete; label }`、`dexCells(state, series)`；
    - `Progress`、`DexBanner { name; summary; daily; full; reward; badge }`、`dexBanner(state, series)`。
  - `DexScreen`：
    - 每格是 `button.mz-dex-cell`（`own | none | hid`），带 `data-style`；没开出的隐藏款 `disabled`。
    - 横幅 `data-testid="dex-banner"`。
    - 角标 `.mz-dex-tag`（稀有 / ×N / 全版本），版本小方块 `.mz-pips`，保底行 `.mz-dex-pity`。
    - 点格子进 `{ name: 'style', styleId, back: 'dex' }`。

- [ ] **Step 1: 写失败的测试 tests/ui-dex.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import { midGame } from '../dev/fixtures';
import { bestCard, dexBanner, dexCells } from '../src/ui/model/dex';
import { T0, card, freshState } from './helpers';

const ORANGE = getSeries('cat-orange')!;

describe('图鉴网格', () => {
  const cells = dexCells(midGame(T0), ORANGE);
  const by = (k: string) => cells.find(c => c.style.id === `cat-orange-${k}`)!;

  it('按编号排 9 格；名字是「No.01 揣手面包」，没开出的隐藏款是「隐藏款 ？？？」', () => {
    expect(cells.map(c => c.label)).toEqual([
      'No.01 揣手面包', 'No.02 歪头杀', 'No.03 粉肉垫击掌', 'No.04 伸懒腰', 'No.05 抱鱼睡', 'No.06 毛线球', 'No.07 晒太阳', 'No.08 翻肚皮', '隐藏款 ？？？',
    ]);
    expect(by('sp')).toMatchObject({ mystery: true, owned: false, best: null });
    expect(by('08')).toMatchObject({ mystery: false, owned: false, best: null });
  });

  it('三个版本小方块、金色闪耀、全版本', () => {
    expect(by('01')).toMatchObject({ editions: { daily: true, shine: true, treasure: true }, complete: true, gold: false });
    expect(by('02')).toMatchObject({ editions: { daily: true, shine: true, treasure: false }, complete: false, gold: true });
    expect(by('03').editions).toEqual({ daily: true, shine: false, treasure: true });
  });

  it('×N 是可分解的重复张数：墙上的那张不算', () => {
    expect(cells.map(c => c.dup)).toEqual([0, 2, 0, 1, 0, 0, 0, 0, 0]);
  });

  it('缩略图用版本最高的一张', () => {
    expect(by('01').best!.variant).toBe('tr_base');
    expect(by('02').best!.variant).toBe('shine_gold');
    expect(by('03').best!.variant).toBe('tr_auto');
    expect(bestCard([card('cat-orange-01', 'tr_fur', { id: 'a' }), card('cat-orange-01', 'tr_auto', { id: 'b' })])!.id).toBe('a');
    expect(bestCard([card('cat-orange-01', 'shine_gold'), card('cat-orange-01', 'tr_one', { id: 'one' })])!.id).toBe('one');
    expect(bestCard([])).toBeNull();
  });

  it('拥有的隐藏款显示名字', () => {
    const owned = dexCells(freshState({ cards: [card('cat-orange-sp')] }), ORANGE).at(-1)!;
    expect(owned).toMatchObject({ mystery: false, owned: true, label: '隐藏款 橘猫小国王' });
  });
});

describe('图鉴横幅', () => {
  it('系列名、款数、两条进度；下一个要拿的集齐奖励', () => {
    const b = dexBanner(midGame(T0), ORANGE);
    expect(b).toMatchObject({ name: '橘猫系列', summary: '8 款 + 1 隐藏 · 每款 3 个版本', daily: { have: 7, total: 9 }, full: { have: 11, total: 27 }, badge: false });
    expect(b.reward).toEqual({ label: '集齐日常版奖励：', value: '500 爪爪币 + 橘猫限定卡背' });
  });

  it('日常版奖励拿过后显示全版本奖励；都拿过显示金色徽章', () => {
    const daily = freshState({ rewards: { dailySet: ['cat-orange'], fullSet: [] } });
    expect(dexBanner(daily, ORANGE).reward).toEqual({ label: '集齐全版本奖励：', value: '5,000 爪爪币 + 金色系列徽章' });
    const both = freshState({ rewards: { dailySet: ['cat-orange'], fullSet: ['cat-orange'] } });
    expect(dexBanner(both, ORANGE)).toMatchObject({ reward: null, badge: true });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/ui-dex.test.ts`
Expected: FAIL，`Cannot find module '../src/ui/model/dex'`（`Tests  no tests`）

- [ ] **Step 3: 写 src/ui/model/dex.ts**

```ts
import { styleNoLabel } from '../../cards/text';
import { ECONOMY } from '../../config/economy';
import { EDITIONS, editionOf, type Edition, type Series, type Style, type Variant } from '../../content/types';
import { breakableCount, seriesProgress } from '../../engine/collection';
import type { CardInstance, SaveState } from '../../engine/state';
import { fmt, seriesShortName } from './format';

/** 图鉴缩略图用拥有的哪一张：版本越高越靠前 */
export const VARIANT_RANK: Record<Variant, number> = { daily: 0, shine_silver: 1, shine_gold: 2, tr_base: 3, tr_fur: 4, tr_auto: 4, tr_one: 5 };

/** 版本最高的一张；一样高时取先拿到的 */
export function bestCard(cards: readonly CardInstance[]): CardInstance | null {
  let best: CardInstance | null = null;
  for (const c of cards) if (!best || VARIANT_RANK[c.variant] > VARIANT_RANK[best.variant]) best = c;
  return best;
}

export interface DexCell {
  style: Style;
  /** 没开出的隐藏款：缩略图是神秘问号，名字写「隐藏款 ？？？」，点不开 */
  mystery: boolean;
  owned: boolean;
  /** 缩略图那一张；没拥有为 null（常规款用灰色的日常版卡面） */
  best: CardInstance | null;
  /** 三个版本小方块 */
  editions: Record<Edition, boolean>;
  /** 闪耀版有金色：「闪」方块是金色 */
  gold: boolean;
  /** 角标「×N」：可分解的重复张数 */
  dup: number;
  /** 角标「全版本」 */
  complete: boolean;
  label: string;
}

/** 图鉴网格（设计文档 §6.1），按款式编号顺序 */
export function dexCells(state: SaveState, series: Series): DexCell[] {
  return series.styles.map(style => {
    const cards = state.cards.filter(c => c.styleId === style.id);
    const has = new Set(cards.map(c => editionOf(c.variant)));
    const owned = cards.length > 0;
    const mystery = !owned && style.rarity === 'sp';
    return {
      style,
      mystery,
      owned,
      best: bestCard(cards),
      editions: { daily: has.has('daily'), shine: has.has('shine'), treasure: has.has('treasure') },
      gold: cards.some(c => c.variant === 'shine_gold'),
      dup: breakableCount(state, style.id),
      complete: has.size === EDITIONS.length,
      label: mystery ? '隐藏款 ？？？' : `${styleNoLabel(style)} ${style.name}`,
    };
  });
}

export interface Progress {
  have: number;
  total: number;
}

export interface DexBanner {
  name: string;
  /** 「8 款 + 1 隐藏 · 每款 3 个版本」 */
  summary: string;
  daily: Progress;
  full: Progress;
  /** 下一个还没拿到的集齐奖励；两个都拿了是 null */
  reward: { label: string; value: string } | null;
  /** 全版本集齐后横幅上的金色系列徽章（设计文档 §6.3） */
  badge: boolean;
}

export function dexBanner(state: SaveState, series: Series): DexBanner {
  const p = seriesProgress(state, series.id);
  const hidden = series.styles.filter(s => s.rarity === 'sp').length;
  const dailyDone = state.rewards.dailySet.includes(series.id);
  const fullDone = state.rewards.fullSet.includes(series.id);
  const reward = !dailyDone
    ? { label: '集齐日常版奖励：', value: `${fmt(ECONOMY.setRewards.dailySet)} 爪爪币 + ${seriesShortName(series)}限定卡背` }
    : !fullDone
      ? { label: '集齐全版本奖励：', value: `${fmt(ECONOMY.setRewards.fullSet)} 爪爪币 + 金色系列徽章` }
      : null;
  return {
    name: series.name,
    summary: `${series.styles.length - hidden} 款 + ${hidden} 隐藏 · 每款 ${EDITIONS.length} 个版本`,
    daily: { have: p.daily, total: p.dailyTotal },
    full: { have: p.full, total: p.fullTotal },
    reward,
    badge: fullDone,
  };
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/ui-dex.test.ts`
Expected: PASS，`Tests  7 passed (7)`

- [ ] **Step 5: 写图鉴页**

`src/ui/screens/DexScreen.tsx` 整个文件换成：

```tsx
import { CardView } from '../../cards/CardView';
import { cardFace, type CardFace } from '../../cards/face';
import { getSeries } from '../../content';
import type { Series } from '../../content/types';
import { boxesUntilPity } from '../../engine/gacha';
import { AnimalSwitch } from '../components/AnimalSwitch';
import { SeriesTabs } from '../components/SeriesTabs';
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { dexBanner, dexCells, type DexBanner, type DexCell, type Progress } from '../model/dex';
import './dex.css';

function ProgressRow({ label, p, alt = false }: { label: string; p: Progress; alt?: boolean }) {
  return (
    <div class="mz-dex-prog">
      <label>{label}</label>
      <div class={`mz-dex-bar${alt ? ' alt' : ''}`}>
        <i style={{ width: `${(p.have / p.total) * 100}%` }} />
      </div>
      <span>
        {p.have}/{p.total}
      </span>
    </div>
  );
}

function Banner({ b }: { b: DexBanner }) {
  return (
    <div class="mz-dex-banner" data-testid="dex-banner">
      <div class="bt">
        <b>{b.name}</b>
        <span>{b.summary}</span>
        {b.badge && <i class="mz-dex-badge">全版本</i>}
      </div>
      <ProgressRow label="日常版" p={b.daily} />
      <ProgressRow label="全版本" p={b.full} alt />
      <p class="reward">
        {b.reward ? (
          <>
            {b.reward.label}
            <b>{b.reward.value}</b>
          </>
        ) : (
          '集齐奖励已全部领取'
        )}
      </p>
    </div>
  );
}

function thumbFace(c: DexCell, series: Series): CardFace {
  if (c.mystery) return { kind: 'locked', seriesId: series.id };
  return c.best ? cardFace(c.best) : { kind: 'card', styleId: c.style.id, variant: 'daily' };
}

function Cell({ c, series, onOpen }: { c: DexCell; series: Series; onOpen(): void }) {
  const state = c.mystery ? 'hid' : c.owned ? 'own' : 'none';
  return (
    <button class={`mz-dex-cell ${state}`} data-style={c.style.id} disabled={c.mystery} onClick={onOpen}>
      <div class="mz-dex-thumb">
        {/* 缩略图不叠动态效果；只有神秘问号保留跳动（设计文档 §6.1） */}
        <CardView face={thumbFace(c, series)} effects={c.mystery} />
        {c.style.rarity === 'r' && <span class="mz-dex-tag rare">稀有</span>}
        {c.dup > 0 && <span class="mz-dex-tag dup">×{c.dup}</span>}
        {c.complete && <span class="mz-dex-tag full">全版本</span>}
        {state === 'none' && <span class="mz-dex-none">未拥有</span>}
      </div>
      <span class="mz-dex-name">{c.label}</span>
      <span class="mz-pips">
        <i class={`d${c.editions.daily ? ' on' : ''}`}>日</i>
        <i class={`s${c.editions.shine ? ' on' : ''}${c.gold ? ' gold' : ''}`}>闪</i>
        <i class={`t${c.editions.treasure ? ' on' : ''}`}>珍</i>
      </span>
    </button>
  );
}

/** 图鉴（设计文档 §6.1） */
export function DexScreen() {
  const { store } = useServices();
  const { game, seriesId } = useSnapshot();
  const series = getSeries(seriesId)!;
  return (
    <section class="mz-screen" data-screen="dex">
      <TopBar title="图鉴" sub={<AnimalSwitch />} />
      <div class="mz-dex-tabs">
        <SeriesTabs />
      </div>
      <div class="mz-scroll">
        <Banner b={dexBanner(game, series)} />
        <div class="mz-dex-grid">
          {dexCells(game, series).map(c => (
            <Cell key={c.style.id} c={c} series={series} onOpen={() => store.go({ name: 'style', styleId: c.style.id, back: 'dex' })} />
          ))}
        </div>
        <p class="mz-dex-pity">
          隐藏款保底：{series.name}再开 <b>{boxesUntilPity(game, series.id)}</b> 盒必出
        </p>
      </div>
    </section>
  );
}
```

`src/ui/screens/dex.css`：

```css
/* 图鉴：照 screens-v1.html 的图鉴，按 390px 宽放大约 1.3 倍；缩略图是卡面（设计文档 §4.5），所以格子是 5:7 */
.mz-dex-tabs {
  flex: none;
  padding: 0 16px;
}
.mz-dex-banner {
  background: linear-gradient(135deg, #FFE3C4, #FFD0A1);
  border-radius: 18px;
  padding: 12px 14px 10px;
  margin-bottom: 12px;
}
.mz-dex-banner .bt {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 6px;
}
.mz-dex-banner .bt b {
  font-size: 18px;
}
.mz-dex-banner .bt span {
  flex: 1;
  text-align: right;
  font-size: 13px;
  color: #A0703F;
}
.mz-dex-badge {
  align-self: center;
  flex: none;
  font-style: normal;
  font-size: 12px;
  font-weight: 900;
  padding: 3px 8px;
  border-radius: 999px;
  color: #5A3A0A;
  background: radial-gradient(circle at 35% 30%, #FFF6C8, #E9B949 55%, #A87420);
  box-shadow: 0 2px 5px rgba(140, 90, 10, 0.35), inset 0 0 0 1.5px rgba(255, 255, 255, 0.55);
}
.mz-dex-prog {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  margin-top: 4px;
}
.mz-dex-prog label {
  width: 44px;
  color: #8A5A2C;
  font-weight: 700;
}
.mz-dex-bar {
  flex: 1;
  height: 9px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.7);
  overflow: hidden;
}
.mz-dex-bar i {
  display: block;
  height: 100%;
  border-radius: 9px;
  background: #F08A38;
}
.mz-dex-bar.alt i {
  background: linear-gradient(90deg, #F08A38, #E9B949, #6A5ACD);
}
.mz-dex-prog span {
  width: 40px;
  text-align: right;
  font-weight: 800;
  color: #8A5A2C;
  font-variant-numeric: tabular-nums;
}
.mz-dex-banner .reward {
  margin: 7px 0 0;
  font-size: 12.5px;
  color: #8A5A2C;
}
.mz-dex-banner .reward b {
  color: #D2691E;
}

.mz-dex-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px 10px;
}
.mz-dex-cell {
  min-width: 0;
  border: 0;
  padding: 0;
  background: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.mz-dex-cell:disabled {
  cursor: default;
}
.mz-dex-thumb {
  position: relative;
  width: 100%;
}
.mz-dex-cell.none .mz-dex-thumb > .mz-card {
  filter: grayscale(1) contrast(0.9);
  opacity: 0.38;
}
.mz-dex-none {
  position: absolute;
  left: 50%;
  bottom: 9px;
  transform: translateX(-50%);
  font-size: 12px;
  color: #8A7A6A;
  background: rgba(255, 255, 255, 0.9);
  padding: 1px 8px;
  border-radius: 99px;
  white-space: nowrap;
}
.mz-dex-tag {
  position: absolute;
  font-size: 11px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 7px;
  color: #fff;
}
.mz-dex-tag.rare {
  left: -3px;
  top: -4px;
  background: #E9A93A;
}
.mz-dex-tag.dup {
  right: -3px;
  top: -4px;
  background: rgba(0, 0, 0, 0.55);
}
.mz-dex-tag.full {
  left: 50%;
  bottom: -6px;
  transform: translateX(-50%);
  background: linear-gradient(90deg, #E9B949, #B07A1C);
  white-space: nowrap;
}
.mz-dex-name {
  max-width: 100%;
  margin-top: 3px;
  font-size: 12.5px;
  font-weight: 700;
  color: #5A4636;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mz-dex-cell.none .mz-dex-name {
  color: #A8988A;
}
.mz-pips {
  display: flex;
  gap: 4px;
}
.mz-pips i {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 800;
  width: 20px;
  height: 17px;
  border-radius: 5px;
  display: grid;
  place-items: center;
  color: #CDBFB1;
  box-shadow: inset 0 0 0 1px #E6D9CB;
}
.mz-pips i.d.on {
  background: #F6C99A;
  color: #8A4A16;
  box-shadow: none;
}
.mz-pips i.s.on {
  background: linear-gradient(135deg, #F4F7FB, #A7B2C0 50%, #E3E8EE);
  color: #3A4350;
  box-shadow: none;
}
.mz-pips i.s.gold {
  background: linear-gradient(135deg, #FFF4C2, #D7A23A 50%, #F5D77E);
  color: #5A3A0A;
}
.mz-pips i.t.on {
  background: linear-gradient(135deg, #2A2462, #4A4392);
  color: #F5D98A;
  box-shadow: none;
}
.mz-dex-pity {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--mz-muted);
  text-align: center;
  background: #fff;
  border-radius: 13px;
  padding: 7px;
  box-shadow: inset 0 0 0 1px var(--mz-line);
}
.mz-dex-pity b {
  color: var(--mz-purple);
}
```

- [ ] **Step 6: 全量单测和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 561 个测试）；类型检查退出码 0

- [ ] **Step 7: 写图鉴测试 tests/visual/dex.spec.ts**

```ts
import { expect, test } from '@playwright/test';
import { PHONE, cardsReady, openApp, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const cell = (id: string) => `.mz-dex-cell[data-style="${id}"]`;

test('图鉴截图（中期存档的橘猫系列）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=dex');
  await expect(page.locator('.mz-dex-cell')).toHaveCount(9);
  await cardsReady(page);
  await expect(page).toHaveScreenshot('app-dex.png');
  expect(errors).toEqual([]);
});

test('横幅、角标、版本小方块和保底', async ({ page }) => {
  await openApp(page, 'save=mid&route=dex');
  const banner = page.getByTestId('dex-banner');
  await expect(banner.locator('.mz-dex-prog span')).toHaveText(['7/9', '11/27']);
  await expect(banner.locator('.reward')).toHaveText('集齐日常版奖励：500 爪爪币 + 橘猫限定卡背');
  await expect(page.locator(`${cell('cat-orange-01')} .mz-dex-tag`)).toHaveText(['全版本']);
  await expect(page.locator(`${cell('cat-orange-02')} .mz-dex-tag`)).toHaveText(['×2']);
  await expect(page.locator(`${cell('cat-orange-03')} .mz-dex-tag`)).toHaveText(['稀有']);
  await expect(page.locator(`${cell('cat-orange-02')} .mz-pips i`)).toHaveClass(['d on', 's on gold', 't']);
  await expect(page.locator(`${cell('cat-orange-08')} .mz-dex-none`)).toHaveText('未拥有');
  await expect(page.locator(cell('cat-orange-sp'))).toBeDisabled();
  await expect(page.locator(`${cell('cat-orange-sp')} .mz-dex-name`)).toHaveText('隐藏款 ？？？');
  await expect(page.locator('.mz-dex-pity')).toHaveText('隐藏款保底：橘猫系列再开 3 盒必出');
});

test('换系列；点一格进款式详情，返回回到图鉴', async ({ page }) => {
  await openApp(page, 'save=mid&route=dex');
  await page.locator('[data-screen="dex"] .mz-series [data-series="cat-ragdoll"]').click();
  await expect(page.getByTestId('dex-banner').locator('.bt b')).toHaveText('布偶猫系列');
  await expect(page.locator('.mz-dex-cell.own')).toHaveCount(1);
  await page.locator(cell('cat-ragdoll-01')).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'style');
  expect(await page.evaluate(() => window.__mzApp!.store.snapshot.route)).toEqual({ name: 'style', styleId: 'cat-ragdoll-01', back: 'dex' });
  await page.getByRole('button', { name: '返回' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'dex');
  await expect(page.locator('[data-screen="dex"] .mz-series [aria-selected="true"]')).toHaveText('布偶猫');
});
```

- [ ] **Step 8: 第一次运行，生成基准图**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/dex.spec.ts
```
Expected: `1 failed`、`2 passed`。失败的是「图鉴截图」，提示 ``A snapshot doesn't exist at …\app-dex.png, writing actual.``

- [ ] **Step 9: 检查基准图**

用 Read 工具打开 `app-dex.png`（中期存档，橘猫系列）：
- 顶栏「图鉴 猫 ▾」、币「12,860」和齿轮，系列标签「橘猫」选中。
- 横幅：
  - 「橘猫系列」「8 款 + 1 隐藏 · 每款 3 个版本」；
  - 两条进度「日常版 7/9」「全版本 11/27」（全版本那条是橘到紫的渐变）；
  - 「集齐日常版奖励：500 爪爪币 + 橘猫限定卡背」。
- 3 列卡面缩略图，每格显示拥有的最高版本：
  - No.01 是珍藏版卡面，底部挂「全版本」；
  - No.02 是闪耀金 23/50，右上挂「×2」；
  - No.03、No.05 是稀有款，左上挂「稀有」；No.04 挂「×1」。
- 每格下面是编号名字和「日 / 闪 / 珍」三个小方块，拥有的点亮，No.02 的「闪」是金色。
- 第三行只露出上半截：第 8 格是灰度（没拥有），第 9 格是紫色星空的隐藏款问号。保底行要往下滚才看得到，不在图里。
- 底部导航「图鉴」高亮，「任务」上有红点。

- [ ] **Step 10: 第二次运行，确认全部通过**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```
Expected: `103 passed`

- [ ] **Step 11: 提交**

```powershell
git add src/ui/model/dex.ts src/ui/screens/DexScreen.tsx src/ui/screens/dex.css tests/ui-dex.test.ts tests/visual/__screenshots__/win32/app-dex.png
git add tests/visual/dex.spec.ts
git commit -m "feat: 图鉴（系列横幅、9 格卡面缩略图、版本小方块和角标）"
git status --short
```

---

### Task 8: 款式详情（版本切换、分解重复、放上和取下展示墙），全局按钮样式不再盖住各处按钮

**Files:**
- Create: `src/ui/model/style.ts`、`src/ui/screens/style.css`、`tests/visual/style.spec.ts`、基准图 `app-style`
- Modify：
  - `src/ui/screens/StyleScreen.tsx`、`src/ui/store.ts`、`src/ui/ui.css`；
  - 重拍 8 张基准图 `app-celebrate-daily`、`app-celebrate-full`、`app-dex`、`app-dialog-corrupt`、`app-home`、`app-open-deluxe`、`app-open-new`、`app-open-result`。
- Test: `tests/ui-style.test.ts`

**Interfaces:**
- Consumes：
  - `engine/collection.ts` 的 `breakdownValue`，`engine/wall.ts` 的 `cardBaseRate`；
  - `cards/text.ts` 的 `EDITION_NAME`、`formatSerial`、`styleNoLabel`；
  - Task 4 的 `fmt`、`TIER_NAME`，Task 6 的 `RARITY_TITLE`、`firstEmptySlot`，Task 7 的 `VARIANT_RANK`；
  - `Store.confirm(title, body, ok)`、`Store.dispatch({ type: 'breakDown', cardIds })`、`placeOnWall` / `removeFromWall`。
- Produces：
  - `model/style.ts`：
    - `VARIANT_SHORT`、`SHOWCASE_VARIANT`、`sortCards(cards)`；
    - `EditionTab { edition; cards; note }`、`editionTabs(state, styleId)`、`defaultEdition(tabs)`；
    - `breakableCards(state, styleId)`、`breakdownTotal(cards)`、`duplicateLine(cards)`；
    - `rateLine(styleId, variant)`。
  - `StyleScreen({ styleId, back })`：
    - 版本格 `.mz-ed[data-edition]`，翻页按钮「上一张 / 下一张」，信息行（稀有度、放上展示墙、重复）；
    - 按钮「分解重复」「放上展示墙 / 从展示墙取下」；
    - 找不到款式时显示「找不到这个款式」。
  - `store.ts`：`feedbackFor` 把一次动作里同一来源的得币合成一条提示。
  - `ui.css`：全局按钮重置改成 `:where(.mz-app) button`，`.mz-animal` 去掉 `!important`。

- [ ] **Step 1: 写失败的测试 tests/ui-style.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { midGame } from '../dev/fixtures';
import { breakableCount } from '../src/engine/collection';
import { mulberry32 } from '../src/engine/rng';
import { breakableCards, defaultEdition, duplicateLine, editionTabs, rateLine, sortCards } from '../src/ui/model/style';
import { Store, feedbackFor } from '../src/ui/store';
import { T0, card, freshState, withWall } from './helpers';

const MID = midGame(T0);

describe('款式详情', () => {
  it('三个版本格：张数、变体和编号；没拥有的写从哪种盒子开', () => {
    expect(editionTabs(MID, 'cat-orange-02').map(t => t.note)).toEqual(['✓ 拥有 ×3', '✓ 金色 23/50', '豪华盒开出']);
    expect(editionTabs(MID, 'cat-orange-03').map(t => t.note)).toEqual(['✓ 拥有', '精品盒开出', '✓ 签名卡 08/25']);
    expect(editionTabs(MID, 'cat-orange-08').map(t => t.note)).toEqual(['普通盒开出', '精品盒开出', '豪华盒开出']);
    const one = freshState({ cards: [card('cat-orange-01', 'tr_one', { serial: 1 })] });
    expect(editionTabs(one, 'cat-orange-01')[2]!.note).toBe('✓ 至尊 1/1');
  });

  it('默认选拥有的最高版本，一张都没有是日常版', () => {
    expect(defaultEdition(editionTabs(MID, 'cat-orange-02'))).toBe('shine');
    expect(defaultEdition(editionTabs(MID, 'cat-orange-03'))).toBe('treasure');
    expect(defaultEdition(editionTabs(MID, 'cat-orange-08'))).toBe('daily');
  });

  it('同一版本的几张：版本高的在前，再按编号', () => {
    const cards = [card('cat-orange-01', 'shine_silver', { id: 's' }), card('cat-orange-01', 'shine_gold', { id: 'g30', serial: 30 }), card('cat-orange-01', 'shine_gold', { id: 'g7', serial: 7 })];
    expect(sortCards(cards).map(c => c.id)).toEqual(['g7', 'g30', 's']);
  });

  it('分解重复：每个变体留一张（墙上那张优先留），张数和 breakableCount 一致', () => {
    expect(breakableCards(MID, 'cat-orange-02').map(c => c.id)).toEqual(['c3', 'c4']);
    expect(breakableCards(MID, 'cat-orange-04').map(c => c.id)).toEqual(['c7']);
    expect(breakableCards(MID, 'cat-orange-01')).toEqual([]);
    for (const id of ['cat-orange-01', 'cat-orange-02', 'cat-orange-04']) expect(breakableCards(MID, id)).toHaveLength(breakableCount(MID, id));
    const mixed = withWall(freshState(), [card('cat-orange-05', 'shine_silver', { id: 'w' })]);
    mixed.cards.push(card('cat-orange-05', 'shine_silver', { id: 'x' }), card('cat-orange-05', 'daily', { id: 'd1' }), card('cat-orange-05', 'daily', { id: 'd2' }));
    expect(breakableCards(mixed, 'cat-orange-05').map(c => c.id).sort()).toEqual(['d2', 'x']);
  });

  it('信息栏文字', () => {
    expect(duplicateLine(breakableCards(MID, 'cat-orange-02'))).toBe('日常版多 2 张 → 分解 +40');
    expect(duplicateLine([])).toBe('没有可分解的重复');
    expect(duplicateLine([card('cat-orange-03'), card('cat-orange-03', 'shine_silver')])).toBe('多 2 张 → 分解 +180');
    expect(rateLine('cat-orange-02', 'shine_gold')).toBe('+30 爪爪币 / 小时');
    expect(rateLine('cat-orange-sp', 'tr_one')).toBe('+800 爪爪币 / 小时');
  });

  it('一次分解好几张：同一来源的得币合成一条提示', async () => {
    expect(feedbackFor([
      { type: 'coinsGained', amount: 20, source: 'breakdown' },
      { type: 'ticketGained', tier: 'basic', source: 'checkin' },
      { type: 'coinsGained', amount: 20, source: 'breakdown' },
    ]).toasts).toEqual(['分解获得 +40 爪爪币', '获得普通盒免费券 ×1']);
    const store = new Store(MID, { now: () => T0, rng: mulberry32(1), save: async () => true });
    await store.dispatch({ type: 'breakDown', cardIds: breakableCards(MID, 'cat-orange-02').map(c => c.id) });
    expect(store.snapshot.toasts.map(t => t.text)).toEqual(['分解获得 +40 爪爪币']);
    expect(store.snapshot.game.coins).toBe(12_900);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/ui-style.test.ts`
Expected: FAIL，`Cannot find module '../src/ui/model/style'`（`Tests  no tests`）

- [ ] **Step 3: 写 src/ui/model/style.ts**

```ts
import { EDITION_NAME, formatSerial } from '../../cards/text';
import { EDITIONS, editionOf, type Edition, type Variant } from '../../content/types';
import { breakdownValue } from '../../engine/collection';
import type { CardInstance, SaveState } from '../../engine/state';
import { cardBaseRate } from '../../engine/wall';
import { VARIANT_RANK } from './dex';
import { fmt, TIER_NAME } from './format';

/** 版本切换格里的变体短名 */
export const VARIANT_SHORT: Record<Variant, string> = {
  daily: '日常',
  shine_silver: '银色',
  shine_gold: '金色',
  tr_base: '烫金',
  tr_fur: '毛毛卡',
  tr_auto: '签名卡',
  tr_one: '至尊 1/1',
};

/** 没拥有的版本用哪个变体的卡面和产量来展示 */
export const SHOWCASE_VARIANT: Record<Edition, Variant> = { daily: 'daily', shine: 'shine_silver', treasure: 'tr_base' };

const EDITION_TIER = { daily: 'basic', shine: 'premium', treasure: 'deluxe' } as const;

/** 同一版本的几张卡的顺序（大卡下面左右切换）：版本高的在前，再按编号、拿到的先后 */
export function sortCards(cards: readonly CardInstance[]): CardInstance[] {
  return [...cards].sort(
    (a, b) => VARIANT_RANK[b.variant] - VARIANT_RANK[a.variant] || (a.serial ?? 0) - (b.serial ?? 0) || a.obtainedAt - b.obtainedAt,
  );
}

export interface EditionTab {
  edition: Edition;
  cards: CardInstance[];
  /** 格子第二行：「✓ 拥有 ×2」「✓ 金色 23/50」；没拥有是「精品盒开出」 */
  note: string;
}

function ownedNote(cards: readonly CardInstance[]): string {
  if (cards.length > 1) return `✓ 拥有 ×${cards.length}`;
  const c = cards[0]!;
  if (c.variant === 'daily') return '✓ 拥有';
  const serial = c.variant === 'tr_one' ? null : formatSerial(c.variant, c.serial);
  return `✓ ${VARIANT_SHORT[c.variant]}${serial ? ` ${serial}` : ''}`;
}

/** 款式详情的三个版本切换格（设计文档 §6.2） */
export function editionTabs(state: SaveState, styleId: string): EditionTab[] {
  const mine = state.cards.filter(c => c.styleId === styleId);
  return EDITIONS.map(edition => {
    const cards = sortCards(mine.filter(c => editionOf(c.variant) === edition));
    return { edition, cards, note: cards.length > 0 ? ownedNote(cards) : `${TIER_NAME[EDITION_TIER[edition]]}开出` };
  });
}

/** 进详情页时选中的版本：拥有的最高版本，一张都没有就是日常版 */
export function defaultEdition(tabs: readonly EditionTab[]): Edition {
  return [...tabs].reverse().find(t => t.cards.length > 0)?.edition ?? 'daily';
}

/**
 * 「分解重复」要分解的卡：每个变体留一张（墙上的那张优先留下，否则留最早拿到的），墙上的卡不分解。
 * 张数和 engine 的 breakableCount 一致
 */
export function breakableCards(state: SaveState, styleId: string): CardInstance[] {
  const groups = new Map<Variant, CardInstance[]>();
  for (const c of state.cards) if (c.styleId === styleId) groups.set(c.variant, [...(groups.get(c.variant) ?? []), c]);
  const out: CardInstance[] = [];
  for (const cards of groups.values()) {
    const onWall = cards.filter(c => state.wall.slots.includes(c.id)).length;
    const off = cards.filter(c => !state.wall.slots.includes(c.id)).sort((a, b) => a.obtainedAt - b.obtainedAt);
    out.push(...off.slice(onWall > 0 ? 0 : 1));
  }
  return out;
}

export function breakdownTotal(cards: readonly CardInstance[]): number {
  return cards.reduce((sum, c) => sum + breakdownValue(c), 0);
}

/** 信息栏「重复」那一行：「日常版多 2 张 → 分解 +40」；不同版本都有重复时不写版本 */
export function duplicateLine(cards: readonly CardInstance[]): string {
  if (cards.length === 0) return '没有可分解的重复';
  const editions = new Set(cards.map(c => editionOf(c.variant)));
  const which = editions.size === 1 ? EDITION_NAME[[...editions][0]!] : '';
  return `${which}多 ${cards.length} 张 → 分解 +${fmt(breakdownTotal(cards))}`;
}

/** 信息栏「放上展示墙」那一行（基础产量，不含系列和集满加成） */
export function rateLine(styleId: string, variant: Variant): string {
  return `+${fmt(cardBaseRate(styleId, variant))} 爪爪币 / 小时`;
}
```

- [ ] **Step 4: 同一来源的得币合成一条提示**

一次分解 3 张会有 3 个 `coinsGained` 事件，原来会弹 3 条提示。`src/ui/store.ts`：

找到：

```ts
  task: '领取',
};

/** 事件该给的反馈：得币、得券弹提示；集齐弹庆祝。抽到卡由开盒页自己显示，不在这里 */
export function feedbackFor(events: readonly GameEvent[]): { toasts: string[]; celebrations: Omit<Celebration, 'id'>[] } {
  const toasts: string[] = [];
  const celebrations: Omit<Celebration, 'id'>[] = [];
  for (const e of events) {
    if (e.type === 'coinsGained') toasts.push(`${COIN_SOURCE[e.source]} +${e.amount} 爪爪币`);
    else if (e.type === 'ticketGained') toasts.push(`获得${TIER_NAME[e.tier]}免费券 ×1`);
    else if (e.type === 'setCompleted') celebrations.push({ kind: e.kind, seriesId: e.seriesId, coins: e.coins });
  }
  return { toasts, celebrations };
```

换成：

```ts
  task: '领取',
};

/** 事件该给的反馈：得币、得券弹提示（一次动作里同一来源的得币合成一条，如一次分解好几张）；集齐弹庆祝。抽到卡由开盒页自己显示，不在这里 */
export function feedbackFor(events: readonly GameEvent[]): { toasts: string[]; celebrations: Omit<Celebration, 'id'>[] } {
  const toasts: string[] = [];
  const celebrations: Omit<Celebration, 'id'>[] = [];
  const coinToast = new Map<keyof typeof COIN_SOURCE, { index: number; amount: number }>();
  for (const e of events) {
    if (e.type === 'coinsGained') {
      const prev = coinToast.get(e.source);
      const index = prev ? prev.index : toasts.push('') - 1;
      const amount = (prev?.amount ?? 0) + e.amount;
      coinToast.set(e.source, { index, amount });
      toasts[index] = `${COIN_SOURCE[e.source]} +${amount} 爪爪币`;
    } else if (e.type === 'ticketGained') toasts.push(`获得${TIER_NAME[e.tier]}免费券 ×1`);
    else if (e.type === 'setCompleted') celebrations.push({ kind: e.kind, seriesId: e.seriesId, coins: e.coins });
  }
  return { toasts, celebrations };
```

- [ ] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/ui-style.test.ts tests/ui-store.test.ts`
Expected: PASS，`Test Files  2 passed (2)`、`Tests  18 passed (18)`（`ui-style` 6 个，`ui-store` 原来的 12 个）

- [ ] **Step 6: 写款式详情页**

`src/ui/screens/StyleScreen.tsx` 整个文件换成：

```tsx
import { useState } from 'preact/hooks';
import { CardView } from '../../cards/CardView';
import { cardFace, type CardFace } from '../../cards/face';
import { EDITION_NAME, styleNoLabel } from '../../cards/text';
import { getStyle } from '../../content';
import type { Edition } from '../../content/types';
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { fmt } from '../model/format';
import { RARITY_TITLE, firstEmptySlot } from '../model/result';
import { SHOWCASE_VARIANT, breakableCards, breakdownTotal, defaultEdition, duplicateLine, editionTabs, rateLine } from '../model/style';
import type { Tab } from '../store';
import './style.css';

/** 款式详情（设计文档 §6.2） */
export function StyleScreen({ styleId, back }: { styleId: string; back: Tab }) {
  const { store } = useServices();
  const { game } = useSnapshot();
  const found = getStyle(styleId);
  const tabs = editionTabs(game, styleId);
  const [edition, setEdition] = useState<Edition>(() => defaultEdition(tabs));
  const [index, setIndex] = useState(0);
  const goBack = () => store.go({ name: back });
  if (!found) {
    return (
      <section class="mz-screen" data-screen="style">
        <TopBar title="款式详情" onBack={goBack} />
        <p class="mz-soon">找不到这个款式</p>
      </section>
    );
  }
  const { style, series } = found;
  const tab = tabs.find(t => t.edition === edition)!;
  const at = Math.min(index, Math.max(0, tab.cards.length - 1));
  const card = tab.cards[at] ?? null;
  const mystery = style.rarity === 'sp' && tabs.every(t => t.cards.length === 0);
  const face: CardFace = mystery
    ? { kind: 'locked', seriesId: series.id }
    : card
      ? cardFace(card)
      : { kind: 'card', styleId, variant: SHOWCASE_VARIANT[edition] };
  const dups = breakableCards(game, styleId);
  const slot = card ? game.wall.slots.indexOf(card.id) : -1;

  const choose = (e: Edition) => {
    setEdition(e);
    setIndex(0);
  };
  const breakDown = async () => {
    const body = `${style.name}的重复卡换成 ${fmt(breakdownTotal(dups))} 爪爪币。每个版本至少留一张，墙上的卡不会被分解。`;
    const ok = await store.confirm(`分解 ${dups.length} 张重复卡？`, body, '分解');
    if (ok) await store.dispatch({ type: 'breakDown', cardIds: dups.map(c => c.id) });
  };
  const toggleWall = async () => {
    if (!card) return;
    if (slot >= 0) {
      const r = await store.dispatch({ type: 'removeFromWall', slot });
      if (r.ok) store.toast('已从展示墙取下');
      return;
    }
    const empty = firstEmptySlot(game);
    if (empty === null) {
      store.go({ name: 'wall' });
      store.toast('展示墙没有空格了，先取下一张或解锁新格子');
      return;
    }
    const r = await store.dispatch({ type: 'placeOnWall', slot: empty, cardId: card.id });
    if (r.ok) store.toast(`已放上展示墙第 ${empty + 1} 格`);
  };

  return (
    <section class="mz-screen" data-screen="style" data-style={styleId}>
      <TopBar title={mystery ? '隐藏款 ？？？' : `${styleNoLabel(style)} ${style.name}`} onBack={goBack} />
      <div class="mz-scroll">
        <div class={`mz-style-stage${card || mystery ? '' : ' none'}`}>
          <div class="mz-style-card">
            <CardView key={styleId} face={face} interactive idle gyro />
            {!card && !mystery && <span class="mz-style-none">未拥有</span>}
          </div>
          {tab.cards.length > 1 && (
            <div class="mz-style-pager">
              <button aria-label="上一张" disabled={at === 0} onClick={() => setIndex(at - 1)}>
                ‹
              </button>
              <span>
                {at + 1} / {tab.cards.length}
              </span>
              <button aria-label="下一张" disabled={at === tab.cards.length - 1} onClick={() => setIndex(at + 1)}>
                ›
              </button>
            </div>
          )}
        </div>
        <div class="mz-eds" role="tablist" aria-label="版本">
          {tabs.map(t => (
            <button
              key={t.edition}
              role="tab"
              aria-selected={t.edition === edition}
              class={`mz-ed${t.edition === edition ? ' on' : ''}${t.cards.length === 0 ? ' lock' : ''}`}
              data-edition={t.edition}
              onClick={() => choose(t.edition)}
            >
              <b>{EDITION_NAME[t.edition]}</b>
              {t.cards.length > 0 ? (
                <>
                  <span class="ok">✓</span>
                  {t.note.slice(1)}
                </>
              ) : (
                t.note
              )}
            </button>
          ))}
        </div>
        <div class="mz-info">
          <div>
            <span>稀有度</span>
            <b>{RARITY_TITLE[style.rarity]}</b>
          </div>
          <div>
            <span>放上展示墙</span>
            <b>{rateLine(styleId, card?.variant ?? SHOWCASE_VARIANT[edition])}</b>
          </div>
          <div>
            <span>重复</span>
            <b>{duplicateLine(dups)}</b>
          </div>
        </div>
        <div class="mz-btns">
          <button class="mz-btn" disabled={dups.length === 0} onClick={() => void breakDown()}>
            分解重复
          </button>
          <button class="mz-btn pri" disabled={!card} onClick={() => void toggleWall()}>
            {slot >= 0 ? '从展示墙取下' : '放上展示墙'}
          </button>
        </div>
      </div>
    </section>
  );
}
```

`src/ui/screens/style.css`：

```css
/* 款式详情：照 screens-v1.html，按 390px 宽放大约 1.3 倍 */
.mz-style-stage {
  position: relative;
  margin: 0 -16px;
  padding: 18px 0 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  background: radial-gradient(circle at 50% 45%, #FFF1D6, #FFF8F0 70%);
}
.mz-style-card {
  position: relative;
  width: 224px;
}
.mz-style-stage.none .mz-style-card > .mz-card {
  filter: grayscale(1) contrast(0.9);
  opacity: 0.45;
}
.mz-style-none {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  font-size: 15px;
  font-weight: 800;
  color: #8A7A6A;
  background: rgba(255, 255, 255, 0.92);
  padding: 4px 14px;
  border-radius: 99px;
  white-space: nowrap;
}
.mz-style-pager {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 14px;
  font-weight: 800;
  color: var(--mz-muted);
  font-variant-numeric: tabular-nums;
}
.mz-style-pager button {
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: #fff;
  font-size: 22px;
  line-height: 1;
  color: #8A5A2C;
  box-shadow: 0 2px 6px rgba(150, 90, 30, 0.16);
}
.mz-style-pager button:disabled {
  color: #D6C8BA;
  cursor: default;
}
.mz-eds {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 12px 0 10px;
}
.mz-ed {
  border: 0;
  border-radius: 14px;
  padding: 8px 4px 7px;
  text-align: center;
  background: #fff;
  box-shadow: inset 0 0 0 1.5px var(--mz-line);
  font-size: 13px;
  color: var(--mz-muted);
  line-height: 1.4;
}
.mz-ed b {
  display: block;
  font-size: 15px;
  color: var(--mz-text);
}
.mz-ed.on {
  box-shadow: inset 0 0 0 2px #E9A93A;
  background: #FFF6E2;
}
.mz-ed.lock b {
  color: #BFAF9F;
}
.mz-ed .ok {
  color: #3BAA6B;
  font-weight: 800;
}
.mz-info {
  background: #fff;
  border-radius: 16px;
  padding: 4px 14px;
  box-shadow: inset 0 0 0 1px var(--mz-line);
}
.mz-info div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
  padding: 9px 0;
  border-bottom: 1px dashed var(--mz-line);
}
.mz-info div:last-child {
  border: 0;
}
.mz-info span {
  color: var(--mz-muted);
  flex: none;
}
.mz-info b {
  font-weight: 800;
  text-align: right;
}
```

- [ ] **Step 7: 全局按钮重置不再盖过各处按钮**

`ui.css` 里的 `.mz-app button`（`font: inherit; color: inherit`）优先级是 (0,1,1)，比 `.mz-btn`、`.mz-ed`、`.mz-result-close` 和档位标签这些单个 class 的规则高。结果是它们自己写的字号和颜色都不生效，比如详情页的版本格字太小；Task 5 的 `.mz-animal` 只好用 `!important` 绕过去。改成 `:where(.mz-app) button` 后优先级只剩元素选择器 (0,0,1)，`!important` 也就不需要了。`src/ui/ui.css`：

第 1 处，找到：

```css
  user-select: none;
}

.mz-app button {
  font: inherit;
  color: inherit;
  cursor: pointer;
```

换成：

```css
  user-select: none;
}

/* :where 不占优先级：各处按钮自己的字号、颜色（.mz-btn、.mz-gear…）都能盖过这里 */
:where(.mz-app) button {
  font: inherit;
  color: inherit;
  cursor: pointer;
```

第 2 处，找到：

```css
  padding: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--mz-soft) !important;
}
.mz-menu-veil {
  position: fixed;
```

换成：

```css
  padding: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--mz-soft);
}
.mz-menu-veil {
  position: fixed;
```

- [ ] **Step 8: 全量单测和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 567 个测试）；类型检查退出码 0

- [ ] **Step 9: 重拍受按钮样式影响的基准图**

按钮的字号和颜色变了，但变化的像素可能不到 1% 的容差，不重拍也能通过。所以要用 `--update-snapshots=all` 有意重拍一次：

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/app.spec.ts tests/visual/open.spec.ts tests/visual/open-flow.spec.ts tests/visual/dex.spec.ts --update-snapshots=all
git status --short tests/visual/__screenshots__
```
Expected:
- `33 passed`。
- `git status` 列出 8 个 ` M`：`app-celebrate-daily`、`app-celebrate-full`、`app-dex`、`app-dialog-corrupt`、`app-home`、`app-open-deluxe`、`app-open-new`、`app-open-result`。
- `app-settings` 重拍出来和原来一模一样，不在列表里。

用 Read 工具打开这 8 张，按钮文字应该用的是各自的字号和颜色：
- 橘色主按钮（开盒页的「用免费券开盒（剩 3）」、庆祝弹窗的「好的」、结果页的「再开一次」）是白色粗体大字；
- 档位标签的「普通盒 / 精品盒 / 豪华盒」是棕色，选中那一档颜色更深，价格是带币图标的小一号数字；
- 动物切换「猫 ▾」是浅棕色小字；
- 结果页的 × 是灰色。

- [ ] **Step 10: 写详情页测试 tests/visual/style.spec.ts**

```ts
import { expect, test, type Page } from '@playwright/test';
import { PHONE, cardsReady, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const screen = (page: Page) => page.locator('[data-screen="style"]');
const edition = (page: Page, e: string) => page.locator(`.mz-ed[data-edition="${e}"]`);

test('款式详情截图（歪头杀：默认选中拥有的闪耀版金色）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await expect(screen(page).locator('.mz-top h1')).toHaveText('No.02 歪头杀');
  await expect(edition(page, 'shine')).toHaveAttribute('aria-selected', 'true');
  await cardsReady(page);
  await expect(page).toHaveScreenshot('app-style.png');
  expect(errors).toEqual([]);
});

test('版本格和同版本的几张：左右切换；没拥有的版本显示灰卡、按钮置灰', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await expect(page.locator('.mz-ed')).toHaveText(['日常版✓ 拥有 ×3', '闪耀版✓ 金色 23/50', '珍藏版豪华盒开出']);
  await expect(page.locator('.mz-info b')).toHaveText(['★ 普通款', '+30 爪爪币 / 小时', '日常版多 2 张 → 分解 +40']);
  await edition(page, 'daily').click();
  await expect(page.locator('.mz-style-pager span')).toHaveText('1 / 3');
  await page.getByRole('button', { name: '下一张' }).click();
  await expect(page.locator('.mz-style-pager span')).toHaveText('2 / 3');
  await expect(page.locator('.mz-info b').nth(1)).toHaveText('+10 爪爪币 / 小时');
  await edition(page, 'treasure').click();
  await expect(page.locator('.mz-style-none')).toHaveText('未拥有');
  await expect(page.locator('.mz-style-pager')).toHaveCount(0);
  await expect(page.locator('.mz-info b').nth(1)).toHaveText('+40 爪爪币 / 小时');
  await expect(page.getByRole('button', { name: '放上展示墙' })).toBeDisabled();
});

test('分解重复：确认后得币、只留一张', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await page.getByRole('button', { name: '分解重复' }).click();
  const dialog = page.getByTestId('dialog');
  await expect(dialog.locator('h2')).toHaveText('分解 2 张重复卡？');
  await expect(dialog.locator('p')).toHaveText('歪头杀的重复卡换成 40 爪爪币。每个版本至少留一张，墙上的卡不会被分解。');
  await dialog.getByRole('button', { name: '分解' }).click();
  await expect(page.locator('.mz-toast')).toHaveText('分解获得 +40 爪爪币');
  await expect(screen(page).getByTestId('coins')).toHaveText('12,900');
  await expect(edition(page, 'daily')).toHaveText('日常版✓ 拥有');
  await expect(page.getByRole('button', { name: '分解重复' })).toBeDisabled();
  const game = (await savedGame(page))!;
  expect(game.cards.filter(c => c.styleId === 'cat-orange-02').map(c => c.id)).toEqual(['c2', 'c13']);
});

test('取消分解什么都不做', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await page.getByRole('button', { name: '分解重复' }).click();
  await page.getByTestId('dialog').getByRole('button', { name: '取消' }).click();
  await expect(page.getByTestId('dialog')).toHaveCount(0);
  await expect(screen(page).getByTestId('coins')).toHaveText('12,860');
});

test('从展示墙取下、再放上（放到第一个空格）', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-02');
  await page.getByRole('button', { name: '从展示墙取下' }).click();
  await expect(page.locator('.mz-toast')).toHaveText('已从展示墙取下');
  expect((await savedGame(page))!.wall.slots[1]).toBeNull();
  await page.getByRole('button', { name: '放上展示墙' }).click();
  await expect(page.locator('.mz-toast').last()).toHaveText('已放上展示墙第 2 格');
  expect((await savedGame(page))!.wall.slots[1]).toBe('c13');
  await expect(page.getByRole('button', { name: '从展示墙取下' })).toBeVisible();
});

test('没拥有的款式、没开出的隐藏款', async ({ page }) => {
  await openApp(page, 'save=mid&route=style:cat-orange-08');
  await expect(page.locator('.mz-ed')).toHaveText(['日常版普通盒开出', '闪耀版精品盒开出', '珍藏版豪华盒开出']);
  await expect(page.locator('.mz-info b').first()).toHaveText('★★ 稀有款');
  await expect(page.getByRole('button', { name: '分解重复' })).toBeDisabled();
  await page.evaluate(() => window.__mzApp!.store.go({ name: 'style', styleId: 'cat-orange-sp', back: 'dex' }));
  await expect(screen(page).locator('.mz-top h1')).toHaveText('隐藏款 ？？？');
  await expect(screen(page).locator('.mz-card')).toHaveAttribute('data-face', 'locked:cat-orange');
});
```

- [ ] **Step 11: 第一次运行，生成基准图**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/style.spec.ts
```
Expected: `1 failed`、`5 passed`。失败的是「款式详情截图」，提示 ``A snapshot doesn't exist at …\app-style.png, writing actual.``

- [ ] **Step 12: 检查基准图**

用 Read 工具打开 `app-style.png`（歪头杀，中期存档）：
- 顶栏「‹ No.02 歪头杀」。
- 大卡是闪耀版金色 23/50（折射纹边框），默认选中的是拥有的最高版本。
- 三个版本格：
  - 「日常版 ✓ 拥有 ×3」；
  - 「闪耀版 ✓ 金色 23/50」，选中，橘色边框；
  - 「珍藏版 豪华盒开出」，灰色。
- 信息行：「稀有度 ★ 普通款」「放上展示墙 +30 爪爪币 / 小时」「重复 日常版多 2 张 → 分解 +40」。
- 按钮：白色「分解重复」，橘色「从展示墙取下」（这张金卡在墙上）。
- 底部导航「图鉴」高亮（`route=style:…` 没带返回页时默认回图鉴）。

- [ ] **Step 13: 第二次运行，确认全部通过**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```
Expected: `109 passed`

- [ ] **Step 14: 提交**

```powershell
git add src/ui/model/style.ts src/ui/screens/StyleScreen.tsx src/ui/screens/style.css src/ui/store.ts src/ui/ui.css
git add tests/ui-style.test.ts tests/visual/__screenshots__/win32/app-celebrate-daily.png tests/visual/__screenshots__/win32/app-celebrate-full.png tests/visual/__screenshots__/win32/app-dex.png tests/visual/__screenshots__/win32/app-dialog-corrupt.png
git add tests/visual/__screenshots__/win32/app-home.png tests/visual/__screenshots__/win32/app-open-deluxe.png tests/visual/__screenshots__/win32/app-open-new.png tests/visual/__screenshots__/win32/app-open-result.png tests/visual/__screenshots__/win32/app-style.png
git add tests/visual/style.spec.ts
git commit -m "feat: 款式详情（版本切换、分解重复、放上和取下展示墙），按钮样式不再被全局规则盖住"
git status --short
```

---

### Task 9: 展示墙（CSS 网格：收益卡、气泡、放卡换卡、解锁格子、加成标签）

**Files:**
- Create: `src/ui/model/wall.ts`、`src/ui/screens/wall.css`、`tests/visual/wall.spec.ts`、基准图 `app-wall`
- Modify: `src/ui/screens/WallScreen.tsx`
- Test: `tests/ui-wall.test.ts`

**Interfaces:**
- Consumes：
  - `engine/wall.ts` 的 `wallView(state, now)`（`rates`、`bank`、`collectable`、`bubbles`、`accruedHours`、`capHours`）、`cardBaseRate`；
  - `ECONOMY.wall`（`initialSlots`、`maxSlots`、`unlockCost`）；
  - Task 4 的 `fmt`、`formatHours`、`Coin`、`Lock`、`TopBar`、`useNow`，Task 7 的 `VARIANT_RANK`；
  - 动作 `collectWall`、`placeOnWall`、`removeFromWall`、`unlockWallSlot`，`Store.confirm`、`Store.toast(text, 'error')`。
- Produces：
  - `model/wall.ts`：
    - `SlotView`（`card` / `empty` / `locked`，锁着的带 `cost`、`next`、`affordable`）、`wallSlots(state, view)`；
    - `BonusTag { label; value }`、`bonusTags(state, view)`、`BONUS_HINT`；
    - `Pickable`、`pickableCards(state)`（不在墙上的卡，一模一样的合成一项，按产量从高到低）；
    - `rateText(total)`（「+342」）。
  - `WallScreen`：
    - 收益卡 `data-testid="income"`，收取按钮 `.mz-collect`；
    - 每格 `[data-slot="i"]`，墙上的卡头顶有 `.mz-bubble`（`aria-label` 是「收取（这张 +N）」）；
    - 选卡面板 `data-testid="slot-sheet"`（`role="dialog"`），候选卡 `.mz-pick[data-card]`；
    - 锁着的格子 `.mz-slot.lock`，只有下一格（`.next`）能点。

- [ ] **Step 1: 写失败的测试 tests/ui-wall.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { fixtureNow, midGame } from '../dev/fixtures';
import { wallView } from '../src/engine/wall';
import { BONUS_HINT, bonusTags, pickableCards, rateText, wallSlots } from '../src/ui/model/wall';
import { card, freshState, withWall } from './helpers';

const NOW = fixtureNow();
const MID = midGame(NOW);
const VIEW = wallView(MID, NOW);

describe('展示墙', () => {
  it('中期存档：每小时 +342，2.5 小时累计 855，气泡加起来等于可收取', () => {
    expect(rateText(VIEW.rates.total)).toBe('+342');
    expect(VIEW.collectable).toBe(855);
    expect(VIEW.accruedHours).toBeCloseTo(2.5);
    expect(Object.values(VIEW.bubbles).reduce((a, b) => a + b, 0)).toBe(855);
  });

  it('12 格：6 张卡、1 个空格、下一个锁着的格子 5,000 能解锁，后面的不能', () => {
    const slots = wallSlots(MID, VIEW);
    expect(slots.map(s => s.kind)).toEqual(['card', 'card', 'card', 'card', 'card', 'card', 'empty', 'locked', 'locked', 'locked', 'locked', 'locked']);
    expect(slots[0]).toMatchObject({ kind: 'card', bubble: 120 });
    expect(slots.slice(7)).toEqual([
      { kind: 'locked', index: 7, cost: 5000, next: true, affordable: true },
      { kind: 'locked', index: 8, cost: 10000, next: false, affordable: true },
      { kind: 'locked', index: 9, cost: 20000, next: false, affordable: false },
      { kind: 'locked', index: 10, cost: 40000, next: false, affordable: false },
      { kind: 'locked', index: 11, cost: 80000, next: false, affordable: false },
    ]);
  });

  it('加成标签：生效的系列加成和集满加成；都没有时是提示', () => {
    expect(bonusTags(MID, VIEW)).toEqual([{ label: '橘猫系列 4 张同墙', value: '产量 +20%' }]);
    const full = withWall(freshState(), ['01', '02', '03', '04', '05', '06'].map(k => card(`cat-ragdoll-${k}`)));
    expect(bonusTags(full, wallView(full, NOW))).toEqual([
      { label: '布偶猫系列 6 张同墙', value: '产量 +20%' },
      { label: '集满 6 格', value: '+10%' },
    ]);
    expect(bonusTags(freshState(), wallView(freshState(), NOW))).toEqual([]);
    expect(BONUS_HINT).toContain('3 张');
  });

  it('能放上墙的卡：不在墙上的，一模一样的合成一项，按产量从高到低', () => {
    expect(pickableCards(MID).map(p => [p.card.id, p.count, p.rate])).toEqual([
      ['c5', 1, 30],
      ['c8', 1, 30],
      ['c12', 1, 20],
      ['c1', 1, 10],
      ['c2', 3, 10],
      ['c7', 1, 10],
      ['c9', 1, 10],
      ['c10', 1, 10],
    ]);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/ui-wall.test.ts`
Expected: FAIL，`Cannot find module '../src/ui/model/wall'`（`Tests  no tests`）

- [ ] **Step 3: 写 src/ui/model/wall.ts**

```ts
import { ECONOMY } from '../../config/economy';
import { SERIES, getStyle } from '../../content';
import type { CardInstance, SaveState } from '../../engine/state';
import { cardBaseRate, type WallView } from '../../engine/wall';
import { VARIANT_RANK } from './dex';
import { fmt } from './format';

export type SlotView =
  | { kind: 'card'; index: number; card: CardInstance; bubble: number }
  | { kind: 'empty'; index: number }
  /** next：下一个能解锁的格子（只能按顺序解锁）；affordable：币够 */
  | { kind: 'locked'; index: number; cost: number; next: boolean; affordable: boolean };

/** 展示墙的 12 格（设计文档 §7.1）：已解锁的放卡或空着，其余锁着并标价 */
export function wallSlots(state: SaveState, view: Pick<WallView, 'bubbles'>): SlotView[] {
  const { initialSlots, maxSlots, unlockCost } = ECONOMY.wall;
  return Array.from({ length: maxSlots }, (_, index): SlotView => {
    if (index >= state.wall.unlocked) {
      const cost = unlockCost[index - initialSlots]!;
      return { kind: 'locked', index, cost, next: index === state.wall.unlocked, affordable: state.coins >= cost };
    }
    const id = state.wall.slots[index];
    const card = id ? state.cards.find(c => c.id === id) : undefined;
    return card ? { kind: 'card', index, card, bubble: view.bubbles[card.id] ?? 0 } : { kind: 'empty', index };
  });
}

export interface BonusTag {
  label: string;
  value: string;
}

/** 墙下面的加成标签：生效中的系列加成和集满加成 */
export function bonusTags(state: SaveState, view: Pick<WallView, 'rates'>): BonusTag[] {
  const tags: BonusTag[] = [];
  const counts = new Map<string, number>();
  for (const id of state.wall.slots.slice(0, state.wall.unlocked)) {
    const card = id ? state.cards.find(c => c.id === id) : undefined;
    const sid = card ? getStyle(card.styleId)?.series.id : undefined;
    if (sid) counts.set(sid, (counts.get(sid) ?? 0) + 1);
  }
  for (const series of SERIES) {
    const bonus = view.rates.seriesBonus[series.id] ?? 0;
    if (bonus > 0) tags.push({ label: `${series.name} ${counts.get(series.id)} 张同墙`, value: `产量 +${Math.round(bonus * 100)}%` });
  }
  if (view.rates.fullBonus > 0) tags.push({ label: `集满 ${state.wall.unlocked} 格`, value: `+${Math.round(view.rates.fullBonus * 100)}%` });
  return tags;
}

/** 没有加成时的提示 */
export const BONUS_HINT = '同系列 3 张同墙产量 +10%、4 张 +20%；放满所有格子再 +10%';

export interface Pickable {
  card: CardInstance;
  /** 一模一样的卡（同款、同变体、同编号）有几张 */
  count: number;
  rate: number;
}

const styleOrder = (styleId: string): number => {
  const found = getStyle(styleId);
  return found ? SERIES.indexOf(found.series) * 100 + found.style.no : 0;
};

/** 能放上墙的卡：不在墙上，一模一样的合成一项；按基础产量从高到低，再按版本、系列和编号 */
export function pickableCards(state: SaveState): Pickable[] {
  const groups = new Map<string, Pickable>();
  for (const card of state.cards) {
    if (state.wall.slots.includes(card.id)) continue;
    const key = `${card.styleId}:${card.variant}:${card.serial ?? '-'}`;
    const g = groups.get(key);
    if (g) g.count++;
    else groups.set(key, { card, count: 1, rate: cardBaseRate(card.styleId, card.variant) });
  }
  return [...groups.values()].sort(
    (a, b) => b.rate - a.rate || VARIANT_RANK[b.card.variant] - VARIANT_RANK[a.card.variant] || styleOrder(a.card.styleId) - styleOrder(b.card.styleId),
  );
}

/** 每小时总产出（收益卡大字）：「+342」 */
export function rateText(total: number): string {
  return `+${fmt(total)}`;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/ui-wall.test.ts`
Expected: PASS，`Tests  4 passed (4)`

- [ ] **Step 5: 写展示墙页**

`src/ui/screens/WallScreen.tsx` 整个文件换成：

```tsx
import { useState } from 'preact/hooks';
import { CardView } from '../../cards/CardView';
import { cardFace } from '../../cards/face';
import { getStyle } from '../../content';
import { wallView } from '../../engine/wall';
import { Coin } from '../components/CoinPill';
import { Lock } from '../components/icons';
import { TopBar } from '../components/TopBar';
import { useNow, useServices, useSnapshot } from '../hooks';
import { fmt, formatHours } from '../model/format';
import { BONUS_HINT, bonusTags, pickableCards, rateText, wallSlots, type SlotView } from '../model/wall';
import './wall.css';

/** 点一格弹出的底部面板：空格选一张放上；有卡的格子可以取下、看详情或换一张 */
function SlotSheet({ index, onClose }: { index: number; onClose(): void }) {
  const { store } = useServices();
  const { game } = useSnapshot();
  const id = game.wall.slots[index];
  const current = id ? game.cards.find(c => c.id === id) : undefined;
  const name = current ? getStyle(current.styleId)?.style.name : undefined;
  const options = pickableCards(game);
  const place = async (cardId: string) => {
    const r = await store.dispatch({ type: 'placeOnWall', slot: index, cardId });
    if (r.ok) onClose();
  };
  const remove = async () => {
    const r = await store.dispatch({ type: 'removeFromWall', slot: index });
    if (r.ok) onClose();
  };
  return (
    <div class="mz-veil mz-sheet-veil" onClick={onClose}>
      <div class="mz-sheet" role="dialog" aria-label={`第 ${index + 1} 格`} data-testid="slot-sheet" onClick={e => e.stopPropagation()}>
        <h2>{current ? `第 ${index + 1} 格 · ${name}` : `放一张卡到第 ${index + 1} 格`}</h2>
        {current && (
          <div class="mz-btns">
            <button class="mz-btn" onClick={() => void remove()}>
              取下
            </button>
            <button
              class="mz-btn"
              onClick={() => {
                onClose();
                store.go({ name: 'style', styleId: current.styleId, back: 'wall' });
              }}
            >
              看详情
            </button>
          </div>
        )}
        <p class="mz-sheet-sub">{current ? '换成另一张' : '选一张'}（按产量从高到低）</p>
        {options.length === 0 ? (
          <p class="mz-sheet-empty">没有能放的卡了，去开盒吧</p>
        ) : (
          <div class="mz-pick-grid">
            {options.map(o => (
              <button key={o.card.id} class="mz-pick" data-card={o.card.id} onClick={() => void place(o.card.id)}>
                <CardView face={cardFace(o.card)} effects={false} />
                <span>+{fmt(o.rate)} / 时</span>
                {o.count > 1 && <i>×{o.count}</i>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Slot({ s, onOpen, onCollect, onUnlock }: { s: SlotView; onOpen(): void; onCollect(): void; onUnlock(): void }) {
  switch (s.kind) {
    case 'card':
      return (
        <div class="mz-slot" data-slot={s.index}>
          <div class="lamp" />
          <button class="mz-slot-card" aria-label={`第 ${s.index + 1} 格`} onClick={onOpen}>
            <CardView face={cardFace(s.card)} effects={false} />
          </button>
          {s.bubble > 0 && (
            <button class="mz-bubble" aria-label={`收取（这张 +${s.bubble}）`} onClick={onCollect}>
              <Coin />+{fmt(s.bubble)}
            </button>
          )}
        </div>
      );
    case 'empty':
      return (
        <button class="mz-slot empty" data-slot={s.index} onClick={onOpen}>
          <span>
            <b>+</b>放一张卡
          </span>
        </button>
      );
    case 'locked':
      return (
        <button class={`mz-slot lock${s.next ? ' next' : ''}`} data-slot={s.index} disabled={!s.next} onClick={onUnlock}>
          <span>
            <Lock />
            解锁
            <br />
            {fmt(s.cost)}
          </span>
        </button>
      );
  }
}

/** 展示墙（设计文档 §7.1）。第 5 阶段换成 3D 墙面之前是 CSS 网格；每秒按 wallView 重画，不派发动作 */
export function WallScreen() {
  const { store } = useServices();
  const { game } = useSnapshot();
  const now = useNow(1000);
  const view = wallView(game, now);
  const [sheet, setSheet] = useState<number | null>(null);
  const tags = bonusTags(game, view);
  const collect = () => void store.dispatch({ type: 'collectWall' });
  const unlock = async (cost: number) => {
    if (game.coins < cost) {
      store.toast(`还差 ${fmt(cost - game.coins)} 爪爪币`, 'error');
      return;
    }
    const ok = await store.confirm('解锁新格子？', `花 ${fmt(cost)} 爪爪币解锁第 ${game.wall.unlocked + 1} 格。`, '解锁');
    if (ok) await store.dispatch({ type: 'unlockWallSlot' });
  };
  return (
    <section class="mz-screen" data-screen="wall">
      <TopBar title="展示墙" />
      <div class="mz-scroll">
        <div class="mz-income" data-testid="income">
          <div class="r1">
            <div class="rate">
              每小时产出<b>{rateText(view.rates.total)}</b>
            </div>
            <button class="mz-collect" disabled={view.collectable < 1} onClick={collect}>
              <Coin />
              收取 {fmt(view.collectable)}
            </button>
          </div>
          <div class="offl">
            <span>离线已累计 {formatHours(view.accruedHours)}</span>
            <div class="bar">
              <i style={{ width: `${(view.accruedHours / view.capHours) * 100}%` }} />
            </div>
            <span>上限 {view.capHours} 小时</span>
          </div>
        </div>
        <div class="mz-wall">
          <div class="mz-wall-grid">
            {wallSlots(game, view).map(s => (
              <Slot key={s.index} s={s} onOpen={() => setSheet(s.index)} onCollect={collect} onUnlock={() => s.kind === 'locked' && void unlock(s.cost)} />
            ))}
          </div>
        </div>
        <div class="mz-bonus">
          {tags.length > 0 ? (
            tags.map(t => (
              <span key={t.label}>
                {t.label} <b>{t.value}</b>
              </span>
            ))
          ) : (
            <span class="hint">{BONUS_HINT}</span>
          )}
        </div>
      </div>
      {sheet !== null && <SlotSheet key={sheet} index={sheet} onClose={() => setSheet(null)} />}
    </section>
  );
}
```

`src/ui/screens/wall.css`：

```css
/* 展示墙（CSS 网格版，第 5 阶段换成 3D）：照 screens-v1.html，按 390px 宽放大约 1.3 倍 */
.mz-income {
  border-radius: 18px;
  padding: 12px 15px;
  background: linear-gradient(135deg, #FFB45E, #F08A38);
  color: #fff;
  margin-bottom: 12px;
  box-shadow: 0 4px 10px rgba(240, 138, 56, 0.3);
}
.mz-income .r1 {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.mz-income .rate {
  font-size: 14px;
  opacity: 0.92;
}
.mz-income .rate b {
  display: block;
  font-size: 26px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.mz-collect {
  display: flex;
  align-items: center;
  gap: 6px;
  border: 0;
  background: #fff;
  color: var(--mz-accent-dark);
  font-weight: 900;
  font-size: 17px;
  padding: 7px 15px 7px 7px;
  border-radius: 999px;
  box-shadow: 0 3px 8px rgba(120, 50, 0, 0.25);
  font-variant-numeric: tabular-nums;
}
.mz-collect:disabled {
  color: #C9A88A;
  box-shadow: none;
  cursor: default;
}
.mz-income .offl {
  margin-top: 8px;
  font-size: 12.5px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.mz-income .offl .bar {
  flex: 1;
  height: 8px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.35);
  overflow: hidden;
}
.mz-income .offl .bar i {
  display: block;
  height: 100%;
  background: #fff;
  border-radius: 9px;
}

.mz-wall {
  position: relative;
  border-radius: 20px;
  padding: 28px 13px 14px;
  background: repeating-linear-gradient(90deg, #F6E7D6 0 18px, #F2DFCB 18px 36px);
  box-shadow: inset 0 0 0 1px #EAD3BA, inset 0 -18px 26px rgba(150, 100, 60, 0.08);
}
.mz-wall::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 10px;
  height: 8px;
  background: linear-gradient(180deg, #B07A4A, #8A5A30);
  box-shadow: 0 2px 3px rgba(80, 40, 10, 0.3);
}
.mz-wall-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px 13px;
}
.mz-slot {
  position: relative;
  box-sizing: border-box;
  aspect-ratio: 5 / 7;
  min-width: 0;
}
.mz-slot .lamp {
  position: absolute;
  left: -10%;
  right: -10%;
  top: -22%;
  height: 70%;
  background: radial-gradient(ellipse at 50% 0%, rgba(255, 240, 200, 0.9), transparent 70%);
  pointer-events: none;
}
.mz-slot-card {
  position: relative;
  display: block;
  width: 100%;
  border: 0;
  padding: 0;
  background: none;
  filter: drop-shadow(0 4px 6px rgba(80, 40, 10, 0.3));
}
.mz-bubble {
  position: absolute;
  right: -8px;
  top: -15px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 3px;
  border: 0;
  background: #fff;
  border-radius: 999px;
  padding: 2px 8px 2px 3px;
  font-size: 12.5px;
  font-weight: 900;
  color: var(--mz-accent-dark);
  box-shadow: 0 2px 5px rgba(120, 60, 10, 0.25);
  animation: mz-bob 2s ease-in-out infinite;
}
.mz-bubble .mz-ci {
  width: 17px;
  height: 17px;
}
.mz-bubble .mz-ci svg {
  width: 10px;
  height: 10px;
}
@keyframes mz-bob {
  50% {
    transform: translateY(-4px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .mz-bubble {
    animation: none;
  }
}
.mz-slot.empty,
.mz-slot.lock {
  border: 0;
  border-radius: 8px;
  display: grid;
  place-items: center;
  text-align: center;
  font-size: 12.5px;
  line-height: 1.4;
  padding: 0;
}
.mz-slot.empty {
  border: 2px dashed #D9B994;
  background: rgba(255, 255, 255, 0.35);
  color: var(--mz-soft);
}
.mz-slot.empty b {
  display: block;
  font-size: 29px;
  line-height: 1;
  font-weight: 400;
}
.mz-slot.lock {
  background: rgba(120, 90, 60, 0.12);
  color: #A08060;
  box-shadow: inset 0 0 0 1px rgba(150, 110, 70, 0.2);
}
.mz-slot.lock.next {
  background: rgba(255, 255, 255, 0.5);
  color: var(--mz-accent-dark);
  font-weight: 800;
  box-shadow: inset 0 0 0 1.5px #F0C9A0;
}
.mz-slot.lock:disabled {
  cursor: default;
}
.mz-slot.lock svg {
  width: 23px;
  height: 23px;
  display: block;
  margin: 0 auto 3px;
}
.mz-bonus {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  flex-wrap: wrap;
}
.mz-bonus span {
  font-size: 13px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--mz-line);
  color: #8A5A2C;
}
.mz-bonus span b {
  color: var(--mz-accent);
}
.mz-bonus span.hint {
  font-weight: 500;
  color: var(--mz-muted);
  border-radius: 12px;
  line-height: 1.5;
}

/* 选卡面板 */
.mz-veil.mz-sheet-veil {
  place-items: end stretch;
  padding: 0;
}
.mz-sheet {
  max-height: 78%;
  overflow-y: auto;
  box-sizing: border-box;
  border-radius: 22px 22px 0 0;
  background: #fff;
  padding: 18px 16px 22px;
  box-shadow: 0 -10px 30px rgba(60, 30, 0, 0.25);
}
.mz-sheet h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
}
.mz-sheet .mz-btns {
  margin-top: 12px;
}
.mz-sheet-sub {
  margin: 14px 0 8px;
  font-size: 13px;
  color: var(--mz-muted);
}
.mz-sheet-empty {
  margin: 18px 0 8px;
  text-align: center;
  color: var(--mz-muted);
}
.mz-pick-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px 8px;
}
.mz-pick {
  position: relative;
  min-width: 0;
  border: 0;
  padding: 0;
  background: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}
.mz-pick span {
  font-size: 12px;
  font-weight: 800;
  color: var(--mz-accent-dark);
}
.mz-pick i {
  position: absolute;
  right: -3px;
  top: -4px;
  font-style: normal;
  font-size: 11px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 7px;
  color: #fff;
  background: rgba(0, 0, 0, 0.55);
}
```

- [ ] **Step 6: 全量单测和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 571 个测试）；类型检查退出码 0

- [ ] **Step 7: 写展示墙测试 tests/visual/wall.spec.ts**

```ts
import { expect, test, type Page } from '@playwright/test';
import { PHONE, cardsReady, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const screen = (page: Page) => page.locator('[data-screen="wall"]');
const slot = (page: Page, i: number) => page.locator(`[data-screen="wall"] [data-slot="${i}"]`);
const sheet = (page: Page) => page.getByTestId('slot-sheet');

test('展示墙截图（中期存档：6 张卡、气泡、空格和锁着的格子）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=wall');
  await expect(page.locator('.mz-bubble')).toHaveCount(6);
  await cardsReady(page);
  await expect(page).toHaveScreenshot('app-wall.png');
  expect(errors).toEqual([]);
});

test('收益卡和加成标签', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  const income = page.getByTestId('income');
  await expect(income.locator('.rate b')).toHaveText('+342');
  await expect(income.locator('.mz-collect')).toHaveText('收取 855');
  await expect(income.locator('.offl span').first()).toHaveText('离线已累计 2 小时 30 分');
  await expect(page.locator('.mz-bubble')).toHaveText(['+120', '+90', '+540', '+30', '+25', '+50']);
  await expect(page.locator('.mz-bonus span')).toHaveText(['橘猫系列 4 张同墙 产量 +20%']);
});

test('收取：点按钮或任意气泡都一次收完', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await page.locator('.mz-bubble').nth(2).click();
  await expect(page.locator('.mz-toast')).toHaveText('收取 +855 爪爪币');
  await expect(screen(page).getByTestId('coins')).toHaveText('13,715');
  await expect(page.locator('.mz-bubble')).toHaveCount(0);
  await expect(page.locator('.mz-collect')).toBeDisabled();
  const game = (await savedGame(page))!;
  expect(game.coins).toBe(13_715);
  expect(game.daily.collected).toBe(2);
});

test('空格放一张卡：放满后出现集满加成', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await slot(page, 6).click();
  await expect(sheet(page).locator('h2')).toHaveText('放一张卡到第 7 格');
  await expect(sheet(page).locator('.mz-pick')).toHaveCount(8);
  await expect(sheet(page).locator('.mz-pick').first().locator('span')).toHaveText('+30 / 时');
  await sheet(page).locator('[data-card="c5"]').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator('.mz-bonus span')).toHaveText(['橘猫系列 5 张同墙 产量 +20%', '集满 7 格 +10%']);
  expect((await savedGame(page))!.wall.slots[6]).toBe('c5');
});

test('有卡的格子：取下、换一张、看详情', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await slot(page, 3).locator('.mz-slot-card').click();
  await expect(sheet(page).locator('h2')).toHaveText('第 4 格 · 伸懒腰');
  await sheet(page).locator('[data-card="c12"]').click();
  expect((await savedGame(page))!.wall.slots[3]).toBe('c12');
  await slot(page, 3).locator('.mz-slot-card').click();
  await expect(sheet(page).locator('h2')).toHaveText('第 4 格 · 揣手面包');
  await sheet(page).getByRole('button', { name: '取下' }).click();
  await expect(slot(page, 3)).toHaveClass(/empty/);
  await slot(page, 0).locator('.mz-slot-card').click();
  await sheet(page).getByRole('button', { name: '看详情' }).click();
  expect(await page.evaluate(() => window.__mzApp!.store.snapshot.route)).toEqual({ name: 'style', styleId: 'cat-orange-01', back: 'wall' });
});

test('点面板外面关掉', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await slot(page, 6).click();
  await page.locator('.mz-sheet-veil').click({ position: { x: 200, y: 60 } });
  await expect(sheet(page)).toHaveCount(0);
});

test('解锁格子：确认后扣币、多一格；币不够时提示还差多少', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await expect(slot(page, 8)).toBeDisabled();
  await slot(page, 7).click();
  await expect(page.getByTestId('dialog').locator('p')).toHaveText('花 5,000 爪爪币解锁第 8 格。');
  await page.getByTestId('dialog').getByRole('button', { name: '解锁' }).click();
  await expect(slot(page, 7)).toHaveClass(/empty/);
  await expect(screen(page).getByTestId('coins')).toHaveText('7,860');
  await expect(slot(page, 8)).toHaveText('解锁10,000');

  await openApp(page, 'save=new&route=wall');
  await slot(page, 6).click();
  await expect(page.locator('.mz-toast')).toHaveText('还差 1,400 爪爪币');
  await expect(page.getByTestId('dialog')).toHaveCount(0);
});
```

- [ ] **Step 8: 第一次运行，生成基准图**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/wall.spec.ts
```
Expected: `1 failed`、`6 passed`。失败的是「展示墙截图」，提示 ``A snapshot doesn't exist at …\app-wall.png, writing actual.``

- [ ] **Step 9: 检查基准图**

用 Read 工具打开 `app-wall.png`（中期存档）：
- 顶栏「展示墙」、币「12,860」和齿轮。
- 橘色收益卡：
  - 「每小时产出」「+342」；
  - 右边白色按钮「收取 855」；
  - 「离线已累计 2 小时 30 分」，后面是进度条和「上限 8 小时」。
- 墙纸底的 3 列相框：
  - 第一行：揣手面包珍藏版（气泡 +120）、歪头杀闪耀金 23/50（+90）、粉肉垫击掌珍藏版（+540）；
  - 第二行：伸懒腰日常版（+30）、纸箱探头日常版（+25）、抬头等零食闪耀版（+50）；
  - 第三行：虚线框「+ 放一张卡」，橘色锁「解锁 5,000」（下一个能解锁的格子），灰色「解锁 10,000」；
  - 第四行露出一半：灰色「解锁 20,000 / 40,000 / 80,000」。
- 加成标签在墙下面，要滚动才看得到，不在图里。
- 底部导航「展示墙」高亮。

- [ ] **Step 10: 第二次运行，确认全部通过**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```
Expected: `116 passed`

- [ ] **Step 11: 提交**

```powershell
git add src/ui/model/wall.ts src/ui/screens/WallScreen.tsx src/ui/screens/wall.css tests/ui-wall.test.ts tests/visual/__screenshots__/win32/app-wall.png
git add tests/visual/wall.spec.ts
git commit -m "feat: 展示墙（CSS 网格：收益卡、气泡收取、放卡和换卡、解锁格子、加成标签）"
git status --short
```

---

### Task 10: 任务页（7 天签到、每日任务、全勤奖励、去完成）

**Files:**
- Create: `src/ui/screens/tasks.css`、`tests/visual/tasks.spec.ts`、基准图 `app-tasks`
- Modify: `src/ui/model/tasks.ts`、`src/ui/screens/TasksScreen.tsx`
- Test: `tests/ui-tasks.test.ts`

**Interfaces:**
- Consumes：
  - Task 3 的 `nextCheckinIndex`，`engine/daily.ts` 的 `ALL_BONUS_ID`、`canCheckin`、`dailyTasks`；
  - `ECONOMY.checkin`（`CheckinReward`：`{ coins }` 或 `{ ticket }`）；
  - Task 4 的 `fmt`、`TIER_NAME`、`Coin`、`TopBar`、`useNow`；
  - 动作 `checkin`、`claimDailyTask`、`claimDailyAllBonus`，`Store.go`。
- Produces：
  - `model/tasks.ts`（Task 4 已有 `allBonusClaimed`、`taskAttention`）新增：
    - `rewardText(r)`（「+250 爪爪币」「精品盒免费券」）；
    - `CheckinDay { day; reward; state: 'done' | 'today' | 'tomorrow' | 'later' }`、`checkinDays(state, now)`；
    - `checkinButton(state, now)`（「签到领 +250 爪爪币」/「今天已签到」）；
    - `TASK_GOTO`（`open3` → 开盒「去开盒」，`collect1` → 展示墙「去收取」，`breakdown1` → 图鉴「去分解」）；
    - `TaskRow`、`taskRows(state, now)`（三个每日任务加「三项都完成」一行）。
  - `TasksScreen`：签到格 `.mz-day[data-day]`，任务行 `.mz-task[data-task]`。

- [ ] **Step 1: 写失败的测试 tests/ui-tasks.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { fixtureNow, midGame } from '../dev/fixtures';
import { localDateKey } from '../src/engine/time';
import { checkinButton, checkinDays, rewardText, taskRows } from '../src/ui/model/tasks';
import { freshState } from './helpers';

const NOW = fixtureNow();
const MID = midGame(NOW);
const states = (s: ReturnType<typeof checkinDays>) => s.map(d => d.state);

describe('任务页', () => {
  it('签到格：签过的、今天的、之后的；第 7 天是精品盒免费券', () => {
    const days = checkinDays(MID, NOW);
    expect(states(days)).toEqual(['done', 'done', 'done', 'today', 'later', 'later', 'later']);
    expect(days.map(d => rewardText(d.reward))).toEqual(['+100 爪爪币', '+150 爪爪币', '+200 爪爪币', '+250 爪爪币', '+300 爪爪币', '+400 爪爪币', '精品盒免费券']);
    expect(checkinButton(MID, NOW)).toEqual({ label: '签到领 +250 爪爪币', enabled: true });
  });

  it('今天签过：按钮置灰，下一格标成明天', () => {
    const signed = { ...MID, checkin: { lastDate: localDateKey(NOW), dayIndex: 4 } };
    expect(states(checkinDays(signed, NOW))).toEqual(['done', 'done', 'done', 'done', 'tomorrow', 'later', 'later']);
    expect(checkinButton(signed, NOW)).toEqual({ label: '今天已签到', enabled: false });
    const day7 = { ...MID, checkin: { lastDate: null, dayIndex: 6 } };
    expect(checkinButton(day7, NOW).label).toBe('签到领 精品盒免费券');
  });

  it('每日任务三行加全勤一行；跨天后进度清零', () => {
    expect(taskRows(MID, NOW).map(t => [t.id, t.progress, t.target, t.done, t.claimed])).toEqual([
      ['open3', 2, 3, false, false],
      ['collect1', 1, 1, true, true],
      ['breakdown1', 0, 1, false, false],
      ['all', 1, 3, false, false],
    ]);
    const tomorrow = NOW + 24 * 3600_000;
    expect(taskRows(MID, tomorrow).map(t => [t.progress, t.claimed])).toEqual([[0, false], [0, false], [0, false], [0, false]]);
    expect(taskRows(freshState(), NOW).at(-1)).toMatchObject({ label: '三项都完成', reward: 150 });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/ui-tasks.test.ts`
Expected: FAIL，`Tests  3 failed (3)`：两个是 `checkinDays is not a function`，一个是 `taskRows is not a function`

- [ ] **Step 3: 补 src/ui/model/tasks.ts**

整个文件换成：

```ts
import { ECONOMY, type CheckinReward } from '../../config/economy';
import { ALL_BONUS_ID, canCheckin, dailyTasks, nextCheckinIndex } from '../../engine/daily';
import type { SaveState } from '../../engine/state';
import { localDateKey } from '../../engine/time';
import { fmt, TIER_NAME } from './format';

/** 今天的全勤奖励领过没有（跨天后存档里的 claimed 还是昨天的，不算） */
export function allBonusClaimed(state: SaveState, now: number): boolean {
  return state.daily.date === localDateKey(now) && state.daily.claimed.includes(ALL_BONUS_ID);
}

/** 任务入口要不要亮红点：今天还没签到，或者有做完没领的任务、全勤奖励 */
export function taskAttention(state: SaveState, now: number): boolean {
  if (canCheckin(state, now)) return true;
  const tasks = dailyTasks(state, now);
  if (tasks.some(t => t.done && !t.claimed)) return true;
  return tasks.every(t => t.done) && !allBonusClaimed(state, now);
}

/** 签到奖励的文字：「+250 爪爪币」「精品盒免费券」 */
export function rewardText(r: CheckinReward): string {
  return 'coins' in r ? `+${fmt(r.coins)} 爪爪币` : `${TIER_NAME[r.ticket]}免费券`;
}

export interface CheckinDay {
  day: number;
  reward: CheckinReward;
  /** done 这一轮已签；today 今天能签的这一格；tomorrow 今天签过了，明天签这一格；later 之后 */
  state: 'done' | 'today' | 'tomorrow' | 'later';
}

/** 7 天签到的格子（设计文档 §7.4：漏签不重置，第 7 天后回到第 1 天） */
export function checkinDays(state: SaveState, now: number): CheckinDay[] {
  const next = nextCheckinIndex(state);
  const can = canCheckin(state, now);
  return ECONOMY.checkin.map((reward, i) => ({
    day: i + 1,
    reward,
    state: i < next ? 'done' : i > next ? 'later' : can ? 'today' : 'tomorrow',
  }));
}

export function checkinButton(state: SaveState, now: number): { label: string; enabled: boolean } {
  if (!canCheckin(state, now)) return { label: '今天已签到', enabled: false };
  return { label: `签到领 ${rewardText(ECONOMY.checkin[nextCheckinIndex(state)]!)}`, enabled: true };
}

/** 每日任务没做完时「去完成」去哪一页 */
export const TASK_GOTO: Record<string, { tab: 'open' | 'wall' | 'dex'; label: string }> = {
  open3: { tab: 'open', label: '去开盒' },
  collect1: { tab: 'wall', label: '去收取' },
  breakdown1: { tab: 'dex', label: '去分解' },
};

export interface TaskRow {
  id: string;
  label: string;
  progress: number;
  target: number;
  reward: number;
  done: boolean;
  claimed: boolean;
}

/** 三个每日任务，最后一行是「三项都完成」的全勤奖励 */
export function taskRows(state: SaveState, now: number): TaskRow[] {
  const tasks = dailyTasks(state, now);
  const doneCount = tasks.filter(t => t.done).length;
  return [
    ...tasks.map(t => ({ id: t.id, label: t.label, progress: t.progress, target: t.target, reward: t.reward, done: t.done, claimed: t.claimed })),
    {
      id: ALL_BONUS_ID,
      label: '三项都完成',
      progress: doneCount,
      target: tasks.length,
      reward: ECONOMY.dailyAllBonus,
      done: doneCount === tasks.length,
      claimed: allBonusClaimed(state, now),
    },
  ];
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/ui-tasks.test.ts`
Expected: PASS，`Tests  3 passed (3)`

- [ ] **Step 5: 写任务页**

`src/ui/screens/TasksScreen.tsx` 整个文件换成：

```tsx
import { ALL_BONUS_ID } from '../../engine/daily';
import { Coin } from '../components/CoinPill';
import { TopBar } from '../components/TopBar';
import { useNow, useServices, useSnapshot } from '../hooks';
import { fmt } from '../model/format';
import { TASK_GOTO, checkinButton, checkinDays, taskRows, type TaskRow } from '../model/tasks';
import './tasks.css';

function Row({ t, onClaim, onGo }: { t: TaskRow; onClaim(): void; onGo(): void }) {
  const go = TASK_GOTO[t.id];
  return (
    <div class={`mz-task${t.id === ALL_BONUS_ID ? ' all' : ''}`} data-task={t.id}>
      <div class="main">
        <b>{t.label}</b>
        <div class="mz-bar">
          <i style={{ width: `${(t.progress / t.target) * 100}%` }} />
        </div>
      </div>
      <span class="count">
        {t.progress}/{t.target}
      </span>
      <span class="reward">
        <Coin />+{fmt(t.reward)}
      </span>
      {t.claimed ? (
        <button class="mz-task-btn" disabled>
          已领
        </button>
      ) : t.done ? (
        <button class="mz-task-btn pri" onClick={onClaim}>
          领取
        </button>
      ) : go ? (
        <button class="mz-task-btn" onClick={onGo}>
          {go.label}
        </button>
      ) : (
        <button class="mz-task-btn" disabled>
          领取
        </button>
      )}
    </div>
  );
}

/** 任务：7 天签到和每日任务（设计文档 §7.4），奖励手动领取 */
export function TasksScreen() {
  const { store } = useServices();
  const { game } = useSnapshot();
  const now = useNow(60_000);
  const button = checkinButton(game, now);
  const claim = (id: string) =>
    void store.dispatch(id === ALL_BONUS_ID ? { type: 'claimDailyAllBonus' } : { type: 'claimDailyTask', taskId: id });
  return (
    <section class="mz-screen" data-screen="tasks">
      <TopBar title="任务" />
      <div class="mz-scroll">
        <div class="mz-checkin" data-testid="checkin">
          <h2>
            7 天签到<small>漏签不重置，第 7 天后从头再来</small>
          </h2>
          <div class="mz-days">
            {checkinDays(game, now).map(d => (
              <div key={d.day} class={`mz-day ${d.state}`} data-day={d.day}>
                <span>第 {d.day} 天</span>
                {'coins' in d.reward ? (
                  <b>
                    <Coin />
                    {fmt(d.reward.coins)}
                  </b>
                ) : (
                  <b class="ticket">精品券</b>
                )}
                {d.state === 'done' && <i>✓</i>}
              </div>
            ))}
          </div>
          <button class="mz-btn pri" disabled={!button.enabled} onClick={() => void store.dispatch({ type: 'checkin' })}>
            {button.label}
          </button>
        </div>
        <h3 class="mz-section-title">每日任务（零点重置）</h3>
        <div class="mz-tasks">
          {taskRows(game, now).map(t => (
            <Row key={t.id} t={t} onClaim={() => claim(t.id)} onGo={() => TASK_GOTO[t.id] && store.go({ name: TASK_GOTO[t.id]!.tab })} />
          ))}
        </div>
      </div>
    </section>
  );
}
```

`src/ui/screens/tasks.css`：

```css
/* 任务页：screens-v1.html 没有画，沿用图鉴和展示墙的卡片、进度条和按钮 */
.mz-checkin {
  border-radius: 18px;
  padding: 14px 14px 14px;
  background: linear-gradient(135deg, #FFE3C4, #FFD0A1);
}
.mz-checkin h2 {
  margin: 0 0 10px;
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 18px;
  font-weight: 900;
}
.mz-checkin h2 small {
  font-size: 12.5px;
  font-weight: 500;
  color: #A0703F;
}
.mz-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 5px;
}
.mz-day {
  position: relative;
  border-radius: 12px;
  padding: 7px 0 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.7);
  font-size: 11px;
  color: #8A5A2C;
}
.mz-day b {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  font-weight: 900;
  color: var(--mz-accent-dark);
}
.mz-day b .mz-ci {
  width: 20px;
  height: 20px;
}
.mz-day b .mz-ci svg {
  width: 12px;
  height: 12px;
}
.mz-day b.ticket {
  height: 36px;
  justify-content: center;
  padding: 0 4px;
  border-radius: 6px;
  background: linear-gradient(135deg, #CFF3EC, #8FD9CB);
  color: #1F6B5E;
  font-size: 11px;
}
.mz-day.today {
  background: #fff;
  box-shadow: inset 0 0 0 2px var(--mz-accent);
}
.mz-day.tomorrow {
  background: #fff;
  box-shadow: inset 0 0 0 1.5px #F0C9A0;
}
.mz-day.done {
  opacity: 0.55;
}
.mz-day i {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-style: normal;
  font-size: 26px;
  font-weight: 900;
  color: #3BAA6B;
}
.mz-checkin .mz-btn {
  width: 100%;
  margin-top: 12px;
}
.mz-tasks {
  background: #fff;
  border-radius: 16px;
  padding: 2px 14px;
  box-shadow: inset 0 0 0 1px var(--mz-line);
}
.mz-task {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 62px;
  border-bottom: 1px dashed var(--mz-line);
}
.mz-task:last-child {
  border: 0;
}
.mz-task .main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.mz-task .main b {
  font-size: 15px;
}
/* .mz-bar 在横排里是 flex: 1；这里是竖排，不能让它按 flex 算高度 */
.mz-task .mz-bar {
  flex: none;
}
.mz-task.all .main b {
  color: var(--mz-purple);
}
.mz-task .count {
  width: 30px;
  text-align: right;
  font-size: 13px;
  font-weight: 800;
  color: var(--mz-muted);
  font-variant-numeric: tabular-nums;
}
.mz-task .reward {
  display: flex;
  align-items: center;
  gap: 3px;
  width: 58px;
  font-size: 14px;
  font-weight: 900;
  color: var(--mz-accent-dark);
}
.mz-task .reward .mz-ci {
  width: 18px;
  height: 18px;
}
.mz-task .reward .mz-ci svg {
  width: 11px;
  height: 11px;
}
.mz-task-btn {
  flex: none;
  width: 66px;
  border: 0;
  border-radius: 12px;
  padding: 8px 0;
  font-size: 14px;
  font-weight: 800;
  background: #fff;
  color: #8A5A2C;
  box-shadow: inset 0 0 0 1.5px #F0C9A0;
}
.mz-task-btn.pri {
  background: linear-gradient(180deg, #FFA858, #F08A38);
  color: #fff;
  box-shadow: 0 3px 8px rgba(240, 138, 56, 0.35);
}
.mz-task-btn:disabled {
  background: #F4ECE3;
  color: #B9A999;
  box-shadow: none;
  cursor: default;
}
```

- [ ] **Step 6: 全量单测和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 574 个测试）；类型检查退出码 0

- [ ] **Step 7: 写任务页测试 tests/visual/tasks.spec.ts**

```ts
import { expect, test, type Page } from '@playwright/test';
import { PHONE, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const task = (page: Page, id: string) => page.locator(`.mz-task[data-task="${id}"]`);
const dot = (page: Page) => page.locator('.mz-nav [data-tab="tasks"] .mz-dot');

test('任务页截图（中期存档：今天还没签到，开了 2 盒、收取过 1 次）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=tasks');
  await expect(page.locator('.mz-day')).toHaveCount(7);
  await expect(page).toHaveScreenshot('app-tasks.png');
  expect(errors).toEqual([]);
});

test('签到：得币、按钮置灰，导航上的红点消失', async ({ page }) => {
  await openApp(page, 'save=mid&route=tasks');
  await expect(dot(page)).toHaveCount(1);
  await page.getByRole('button', { name: '签到领 +250 爪爪币' }).click();
  await expect(page.locator('.mz-toast')).toHaveText('签到 +250 爪爪币');
  await expect(page.locator('[data-screen="tasks"]').getByTestId('coins')).toHaveText('13,110');
  await expect(page.getByRole('button', { name: '今天已签到' })).toBeDisabled();
  await expect(page.locator('.mz-day[data-day="4"]')).toHaveClass(/done/);
  await expect(page.locator('.mz-day[data-day="5"]')).toHaveClass(/tomorrow/);
  await expect(dot(page)).toHaveCount(0);
  expect((await savedGame(page))!.checkin.dayIndex).toBe(4);
});

test('做完任务领奖励，三项都完成再领全勤', async ({ page }) => {
  await openApp(page, 'save=mid&route=tasks');
  await page.evaluate(async () => {
    const store = window.__mzApp!.store;
    await store.dispatch({ type: 'checkin' });
    await store.dispatch({ type: 'openBox', seriesId: 'cat-orange', tier: 'premium', useTicket: true });
  });
  await expect(task(page, 'all').getByRole('button')).toBeDisabled();
  await page.evaluate(() => window.__mzApp!.store.dispatch({ type: 'breakDown', cardIds: ['c3'] }));
  await expect(page.locator('.mz-task-btn')).toHaveText(['领取', '已领', '领取', '领取']);
  await expect(dot(page)).toHaveCount(1);
  await task(page, 'open3').getByRole('button', { name: '领取' }).click();
  await expect(page.locator('.mz-toast').last()).toHaveText('领取 +100 爪爪币');
  await task(page, 'breakdown1').getByRole('button', { name: '领取' }).click();
  await task(page, 'all').getByRole('button', { name: '领取' }).click();
  await expect(page.locator('.mz-toast').last()).toHaveText('领取 +150 爪爪币');
  await expect(page.locator('.mz-task-btn')).toHaveText(['已领', '已领', '已领', '已领']);
  await expect(dot(page)).toHaveCount(0);
  expect((await savedGame(page))!.daily.claimed).toEqual(['collect1', 'open3', 'breakdown1', 'all']);
});

test('没做完的任务：去开盒、去分解', async ({ page }) => {
  await openApp(page, 'save=mid&route=tasks');
  await task(page, 'open3').getByRole('button', { name: '去开盒' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'open');
  await page.locator('.mz-nav [data-tab="tasks"]').click();
  await task(page, 'breakdown1').getByRole('button', { name: '去分解' }).click();
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'dex');
});
```

- [ ] **Step 8: 第一次运行，生成基准图**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/tasks.spec.ts
```
Expected: `1 failed`、`3 passed`。失败的是「任务页截图」，提示 ``A snapshot doesn't exist at …\app-tasks.png, writing actual.``

- [ ] **Step 9: 检查基准图**

用 Read 工具打开 `app-tasks.png`（中期存档，今天还没签到）：
- 顶栏「任务」、币「12,860」和齿轮。
- 橘色签到卡：
  - 「7 天签到」「漏签不重置，第 7 天后从头再来」；
  - 7 格：第 1～3 天是绿勾和 100 / 150 / 200（已签，淡一些），第 4 天橘色边框 250（今天），第 5、6 天 300、400，第 7 天是青色的「精品券」；
  - 橘色按钮「签到领 +250 爪爪币」。
- 「每日任务（零点重置）」：
  - 「开 3 个盒子」2/3、+100、「去开盒」；
  - 「收取展示墙 1 次」1/1、+50、灰色「已领」；
  - 「分解 1 张重复卡」0/1、+50、「去分解」；
  - 紫色的「三项都完成」1/3、+150、灰色「领取」。
- 底部导航「任务」高亮，带红点。

- [ ] **Step 10: 第二次运行，确认全部通过**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```
Expected: `120 passed`

- [ ] **Step 11: 提交**

```powershell
git add src/ui/model/tasks.ts src/ui/screens/TasksScreen.tsx src/ui/screens/tasks.css tests/ui-tasks.test.ts tests/visual/__screenshots__/win32/app-tasks.png
git add tests/visual/tasks.spec.ts
git commit -m "feat: 任务页（7 天签到、每日任务和全勤奖励）"
git status --short
```

---

### Task 11: 生产包截图测试、README、设计文档 §8.3，阶段收尾检查

**Files:**
- Create: `scripts/visual-preview.mjs`
- Modify：
  - `vite.config.ts`、`playwright.config.ts`、`package.json`、`.gitignore`；
  - `README.md`；
  - `docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`（只改 §8.3 一句）。

**Interfaces:**
- Produces：
  - `MZ_BUILD_DEV_PAGES=1` 时 `vite build` 把 `index.html` 和三个开发页打包到 `dist-dev/`；不设时 `npm run build` 和 `dist/` 跟原来一样。
  - `MZ_VISUAL_PREVIEW=1` 时 Playwright 的 webServer 是 `npx vite preview --outDir dist-dev --port <端口> --strictPort`，并且不复用已有的服务器（免得测到开发服务器）。
  - `npm run test:visual:preview [playwright 参数]`：先打包 `dist-dev/`，再跑全部截图测试（第 2 阶段终审 M-7「第一次让生产包包含 CardView 时用 vite build + preview 跑一遍截图测试」）。

- [ ] **Step 1: 生产包截图测试的配置**

`vite.config.ts` 改完是：

```ts
import preact from '@preact/preset-vite';
import { configDefaults, defineConfig } from 'vitest/config';

/** MZ_BUILD_DEV_PAGES=1：连开发页一起打包到 dist-dev/，给生产包截图测试用（npm run test:visual:preview） */
const devPages = process.env.MZ_BUILD_DEV_PAGES === '1';

export default defineConfig({
  plugins: [preact()],
  build: {
    // scripts/check-bundle.mjs 读它，确认 three 不在入口包里
    manifest: true,
    // 开盒舞台的按需包里是整个 three（压缩后约 610 KB），只在开盒页加载
    chunkSizeWarningLimit: 700,
    ...(devPages && {
      outDir: 'dist-dev',
      rollupOptions: { input: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html'] },
    }),
  },
  optimizeDeps: {
    // 开发页也是入口：启动时一起扫描它们的依赖，免得第一次打开时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'tests/visual/**'],
    environment: 'node',
    passWithNoTests: true,
  },
});
```

`playwright.config.ts` 改完是：

```ts
import { defineConfig } from '@playwright/test';

/**
 * 截图测试用的 Vite 端口。reuseExistingServer 会直接复用已经占着这个端口的服务器（可能是另一份检出），
 * 所以同时开着别的开发服务器时用 MZ_VISUAL_PORT 换一个端口
 */
const port = Number(process.env.MZ_VISUAL_PORT ?? 5199);
/** MZ_VISUAL_PREVIEW=1：对 dist-dev/ 里的生产包跑（npm run test:visual:preview 先打包再设它）；不复用已有的服务器，免得测到开发服务器 */
const preview = process.env.MZ_VISUAL_PREVIEW === '1';

/** 卡面截图测试：用本机 Chrome 打开开发画廊的单卡模式，和 tests/visual/__screenshots__ 里的基准图比对 */
export default defineConfig({
  testDir: 'tests/visual',
  testMatch: '**/*.spec.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{arg}{ext}',
  fullyParallel: true,
  reporter: 'list',
  timeout: 60_000,
  expect: {
    timeout: 15_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, threshold: 0.2, animations: 'disabled', caret: 'hide' },
  },
  use: {
    baseURL: `http://localhost:${port}`,
    channel: 'chrome',
    viewport: { width: 420, height: 560 },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    locale: 'zh-CN',
    // 无限循环的 CSS 动画（边框旋转、锁定卡脉动）不能让截图时有时无
    reducedMotion: 'reduce',
  },
  webServer: {
    command: preview ? `npx vite preview --outDir dist-dev --port ${port} --strictPort` : `npx vite --port ${port} --strictPort`,
    url: `http://localhost:${port}/dev/gallery.html`,
    reuseExistingServer: !preview,
    timeout: 60_000,
  },
});
```

`scripts/visual-preview.mjs`：

```js
// 生产包截图测试（npm run test:visual:preview）：连开发页一起 vite build 到 dist-dev/，再对 vite preview 跑全部截图测试。
// 后面的参数原样交给 playwright，比如只跑一个文件：npm run test:visual:preview -- tests/visual/app.spec.ts
import { spawnSync } from 'node:child_process';

function run(args, env) {
  // Windows 上 npx 是 npx.cmd，要经过 shell；拼成一条命令，带空格的参数加引号
  const command = ['npx', ...args].map(a => (/\s/.test(a) ? `"${a}"` : a)).join(' ');
  const r = spawnSync(command, { stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

run(['vite', 'build'], { MZ_BUILD_DEV_PAGES: '1' });
run(['playwright', 'test', ...process.argv.slice(2)], { MZ_VISUAL_PREVIEW: '1' });
```

`package.json` 改完是：

```json
{
  "name": "mengzhua-kahe",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build && node scripts/check-bundle.mjs",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:visual": "playwright test",
    "test:visual:update": "playwright test --update-snapshots",
    "test:visual:preview": "node scripts/visual-preview.mjs"
  },
  "devDependencies": {
    "@playwright/test": "^1.65.1",
    "@preact/preset-vite": "^2.10.6",
    "@types/node": "^26.6.11",
    "@types/three": "^0.187.0",
    "typescript": "^7.0.2",
    "vite": "^8.4.0",
    "vitest": "^5.1.2"
  },
  "dependencies": {
    "preact": "^11.2.0",
    "three": "^0.187.0"
  }
}
```

`.gitignore`：

找到：

```text
.gstack/
node_modules/
dist/
.superpowers/
test-results/
playwright-report/
```

换成：

```text
.gstack/
node_modules/
dist/
dist-dev/
.superpowers/
test-results/
playwright-report/
```

- [ ] **Step 2: 在生产包上跑全部截图测试**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual:preview
git status --short
netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '
```
Expected:
- 先打印 `vite build` 的输出，文件都在 `dist-dev/` 下：`dist-dev/index.html`、`dist-dev/dev/gallery.html`、`dist-dev/dev/opening.html`、`dist-dev/dev/app.html` 和 `dist-dev/assets/*`。
- 然后 `120 passed`：生产包和开发服务器上的截图一致。
- `git status --short` 里没有 `dist-dev/`。
- `netstat` 什么都不打印（Playwright 跑完会关掉 `vite preview`）。

5287 被占着时这一步会报端口被占，不会复用别的服务器。先确认占着的是不是自己之前起的进程，是的话按 PID 停掉再跑。

- [ ] **Step 3: 设计文档 §8.3 同步 `done` 的类型**

Task 2 把 `playOpening` 的 `done` 改成了 `Promise<'completed' | 'interrupted'>`，设计文档 §8.3 还写着 `Promise<void>`。这里照第 3 阶段终审 M-8 的做法，把 §8.3 换成实际接口。只改这一句，不改别的设计决定。`docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`：

找到：

```markdown
- **engine/** 只依赖 `content/` 和 `config/`。时间（`now`）和随机源（`rng`）通过 `ctx` 传入，便于测试。
- **save/** 只负责把 `SaveState` 存取到 Capacitor Preferences（浏览器开发时退化为 localStorage），以及校验和版本迁移。
- **cards/** 输入卡片实例，输出卡面图和带效果的组件。只能 import `content/`、`config/economy.ts`（只用 `ECONOMY.serialMax`）、`engine/state.ts` 里的类型（只能 `import type`）、`preact` 和 `preact/hooks`；由 `tests/cards-boundary.test.ts` 检查。`src/` 下任何文件都不 import `dev/`（开发画廊），同一个测试也检查。
- **three/** 只接收卡面图和动画参数，不读存档。开盒模块通过舞台对象提供：`createOpeningStage(host, options)` 返回带 `mode`（`'webgl'` / `'2d'`）、`setBox`、`playOpening`、`reset`、`setPaused`、`renderFrame`、`dispose` 的对象（另有开发页用的 `debugCardRect`）。`playOpening({ tier, rarity, series: { name, color, colorDark }, cardFront, cardBack, resultTitle, onCue? }) → { done: Promise<void>, skip(): void }`；`colorDark` 是普通盒的问号和盖侧字用的系列深色。`onCue(cue)` 是震动等触感的时刻回调，每次开盒每个最多一次：`shake`（τ 0）、`unlock`（τ 0.5，只有豪华盒）、`flash`（τ 2.97）。`skip()` 把动画直接跳到 τ = 2.97（翻面闪爆）并补发 `flash`。
- **pets/** 只能 import `content/`、`engine/state.ts` 的类型（只能 `import type`）、`preact` 和 `preact/hooks`，由 `tests/pets-boundary.test.ts` 检查（补充设计文档 8.4）。
- **ui/** 通过 `store.ts` 调用 `engine/actions.ts`，拿到新状态后交给 `save/` 存档，再刷新界面。

```

换成：

```markdown
- **engine/** 只依赖 `content/` 和 `config/`。时间（`now`）和随机源（`rng`）通过 `ctx` 传入，便于测试。
- **save/** 只负责把 `SaveState` 存取到 Capacitor Preferences（浏览器开发时退化为 localStorage），以及校验和版本迁移。
- **cards/** 输入卡片实例，输出卡面图和带效果的组件。只能 import `content/`、`config/economy.ts`（只用 `ECONOMY.serialMax`）、`engine/state.ts` 里的类型（只能 `import type`）、`preact` 和 `preact/hooks`；由 `tests/cards-boundary.test.ts` 检查。`src/` 下任何文件都不 import `dev/`（开发画廊），同一个测试也检查。
- **three/** 只接收卡面图和动画参数，不读存档。开盒模块通过舞台对象提供：`createOpeningStage(host, options)` 返回带 `mode`（`'webgl'` / `'2d'`）、`setBox`、`playOpening`、`reset`、`setPaused`、`renderFrame`、`dispose` 的对象（另有开发页用的 `debugCardRect`）。`playOpening({ tier, rarity, series: { name, color, colorDark }, cardFront, cardBack, resultTitle, onCue? }) → { done: Promise<'completed' | 'interrupted'>, skip(): void }`；`done` 不会 reject：播到 τ ≥ 3.4 是 `'completed'`，被 `setBox`、`reset`、`renderFrame`、下一次开盒、`dispose` 打断或者根本没开起来是 `'interrupted'`，`playOpening` 本身不抛错；`colorDark` 是普通盒的问号和盖侧字用的系列深色。`onCue(cue)` 是震动等触感的时刻回调，每次开盒每个最多一次：`shake`（τ 0）、`unlock`（τ 0.5，只有豪华盒）、`flash`（τ 2.97）。`skip()` 把动画直接跳到 τ = 2.97（翻面闪爆）并补发 `flash`。
- **pets/** 只能 import `content/`、`engine/state.ts` 的类型（只能 `import type`）、`preact` 和 `preact/hooks`，由 `tests/pets-boundary.test.ts` 检查（补充设计文档 8.4）。
- **ui/** 通过 `store.ts` 调用 `engine/actions.ts`，拿到新状态后交给 `save/` 存档，再刷新界面。

```

- [ ] **Step 4: README 写第 4 阶段的进度和试玩说明**

改了这几处：
- 开头的状态说明和「开发阶段」表第 4 行：「已完成」，新增 128 个单测（共 574 个）、18 张截图比对和 38 项检查；
- 新的「试玩」一节：`dev/app.html` 的用法和 URL 参数；
- 命令表：`test:visual:preview`，以及 `--update-snapshots=all` 什么时候用；
- 目录说明：`ui/`、`native/`。

`README.md` 改完是：

````markdown
# 萌爪卡盒

原创动物卡片盲盒 Android 单机游戏：花爪爪币开盲盒，收集真实感萌猫卡片和 Q 版漫画卡片，把喜欢的卡摆上展示墙产出爪爪币；集齐一个系列就能领养一只 Q 版宠物，在家里养。

> **开发中。** 第 1～4 阶段（游戏逻辑、卡面渲染、3D 开盒动画、界面）已完成，可以在电脑浏览器里玩（见「试玩」）；展示墙暂时是平面网格（第 5 阶段换成 3D），宠物之家还是占位页（第 6 阶段）。「卡面画廊」和「开盒动画」两节是程序实际渲染的截图（桌面 Chrome 里的开发页面，不是 Android 真机截图）；「预览（设计稿）」里是设计阶段的效果图，图里的名称、价格和数字有的还是占位，以设计文档为准。卡片里的猫咪照片由 AI 生成。

## 试玩

第 4 阶段的成果：开盒、图鉴、款式详情、展示墙、任务、设置都接上了游戏逻辑和存档，底部导航五个入口（开盒、图鉴、展示墙、家、任务），设置在每页右上角的齿轮里。运行 `npm run dev` 后打开 http://localhost:5173/dev/app.html ，用的是设计稿里的照片和一份玩了一阵的存档（1 万多爪爪币、展示墙上 6 张卡）；存档只在内存里，刷新就回到开头。

地址后面可以加参数换存档和环境（多个参数用 `&` 连起来）：

- `?save=new` 新玩家（第一次打开），`?save=corrupt` 主存档和备份都坏了、`?save=backup` 主存档坏了但备份完好、`?save=future` 存档来自更新的版本
- `?kv=local` 用浏览器真正的 localStorage 存档，刷新后还在（这时忽略 `save`）
- `?route=dex`、`wall`、`tasks`、`settings`、`style:cat-orange-01` 直接打开某一页
- `?gl=0` 开盒舞台用 2D 版本，`?seed=1` 固定开盒结果，`?now=fixed` 把时间固定在 2026-12-01 10:00

`npm run dev` 后直接打开 http://localhost:5173/ 是正式入口：存档在 localStorage 里，但正式的猫咪照片第 7 阶段才有，卡面先显示系列色占位。

## 卡面画廊（程序实际渲染，桌面 Chrome 里的开发画廊）

第 2 阶段的成果：卡面用 Canvas 画成静态图，再在上面叠反光、镭射、折射纹、金箔流光和毛发视差几层动态效果，跟着鼠标、陀螺仪或自动摆动倾斜。照片暂时用设计稿里的 AI 图；暹罗猫系列还没有照片，显示系列色占位。

![卡面画廊](docs/images/gallery.jpg)

运行 `npm run dev` 后打开 http://localhost:5173/dev/gallery.html ，能看到全部变体、卡背、锁定隐藏款、缺图占位和不同显示尺寸。

## 开盒动画（程序实际渲染，桌面 Chrome 里的开盒实验室）

第 3 阶段的成果：three.js 搭的开盒舞台，三档盒子各有自己的开法（纸盒弹盖、礼盒拆蝴蝶结、宝箱开锁掀盖），光的颜色预示稀有度，卡背朝前飞出后翻面揭晓。下图是豪华盒开出隐藏款的四个时刻。不支持 WebGL（或 WebGL 中途丢失）时自动换成 2D 版本，用同一条时间轴接着播完。

![开盒动画](docs/images/opening.jpg)

运行 `npm run dev` 后打开 http://localhost:5173/dev/opening.html ，可以选系列、盒子和稀有度，开盒、跳过（点舞台）、暂停、强制 2D、模拟 WebGL 上下文丢失，旁边记录每个触感时刻。

## 预览（设计稿）

### 三档盲盒

越贵的盒子越华丽：米白纸盒、薄荷色礼盒、宝石锁扣的皮面宝箱。盒子不带动物元素，以后的狗、小宠物系列共用。

![三档盲盒](docs/images/boxes.png)

开盒时盒盖打开、冒出光柱，卡背朝上升起，最后翻面揭晓。光的颜色是预兆：暖白光普通款，金光稀有款，彩虹光隐藏款。

![开盒瞬间](docs/images/boxes-opening.png)

### 卡框按稀有度分三档

普通款是拍立得，稀有款是系列色收藏闪卡，隐藏款是圆角全图加彩虹流光边；没开出的隐藏款在图鉴里只显示问号。

![稀有度卡框](docs/images/cards.jpg)

### 卡片版本：盒子越贵，版本越华丽

参考球星卡，同一款猫有三个版本，共用一张照片。普通盒开日常版，精品盒开闪耀版（银色折射，少数是带编号的金色限量），豪华盒开珍藏版（烫金厚卡，少数是毛毛卡、爪印签名卡，极少数是全游戏只有一张的至尊 1/1）。

![卡片版本](docs/images/editions.jpg)

### 主要页面

图鉴、款式详情、展示墙。

![主要页面](docs/images/screens.jpg)

### 宠物之家

宠物用代码画成矢量 Q 版形象，所有品种共用同一套动作模板，衣服按挂点穿上，换哪只、做什么动作都对得齐。下图是确认画法时的示意稿。

![宠物之家示意](docs/superpowers/specs/2026-12-01-mengzhua-pets-prototypes/pet-mockup.png)

## 玩法

- **开盒**：普通盒 100、精品盒 300、豪华盒 800 爪爪币，每盒开一张卡。新手送 600 爪爪币和 3 张普通盒券。
- **款式和概率**：每个系列 8 个常规款加 1 个隐藏款。普通款 80%、稀有款 17%、隐藏款 3%；同一系列连续 40 盒必出隐藏款。
- **图鉴**：集齐一个系列的日常版奖励 500 爪爪币和系列限定卡背；三个版本全部集齐奖励 5000 爪爪币。
- **展示墙**：起始 6 格，用爪爪币最多解锁到 12 格。墙上每张卡每小时产币（普通款 10、稀有款 30、隐藏款 80，再乘版本倍率 1～10 倍）；同系列 3 张加 10%、4 张加 20%，格子摆满再加 10%；离线最多累计 8 小时。
- **其他收入**：分解重复卡、7 天循环签到（第 7 天送精品盒券）、每日任务。
- **宠物之家**：集齐一个系列的日常版，就能领养这个系列的宠物，在家里摸摸、喂零食、玩玩具、换装来提升亲密度。亲密度只升不降，共 10 级，每级送爪爪币或免费盒券，满级解锁这只宠物的专属装扮。宠物商店卖衣服（头饰、颈饰、身体）、玩具和零食。
- **第一季**：橘猫、布偶猫、英短蓝猫、暹罗猫 4 个写实系列，加上喵喵甜品屋（日系软萌厚涂）、喵侠传（国风水墨）、喵喵上班族（美式卡通）3 个 Q 版漫画系列，共 7 个系列 63 款；狗和小宠物系列之后上。

## 开发进度

| 阶段 | 内容 | 状态 |
|---|---|---|
| 1 | 工程脚手架和全部游戏逻辑（抽卡、图鉴、展示墙经济、签到和任务、存档），122 个单测 | 已完成 |
| 2 | 卡面渲染：Canvas 绘制各版本卡面和卡背，反光、折射、金箔、毛发等效果层，开发画廊；新增 151 个单测（现共 273 个）、16 张卡面截图比对 + 2 项检查 | 已完成 |
| 3 | 3D 开盒：三档盒子的 three.js 场景（光柱、粒子、卡片翻面），不支持 WebGL 或上下文丢失时降级为 2D，开盒实验室；新增 173 个单测（现共 446 个）、43 张开盒截图比对 + 3 项检查 | 已完成 |
| 4 | 界面：Preact 外壳和五个入口，开盒（结果页、跳过、震动）、图鉴、款式详情、展示墙（先用 CSS 网格）、任务、设置、集齐庆祝弹窗，接上存档，浏览器里可玩；家是占位页；新增 128 个单测（现共 574 个）、18 张页面和卡面截图比对 + 38 项检查 | 已完成 |
| 5 | 3D 展示墙 | 未开始 |
| 6 | 宠物之家：Q 版系列数据、领养和亲密度、宠物商店、矢量 Q 版宠物、家和换装页面 | 未开始 |
| 7 | 内容生产：全部款式图（含 Q 版插画）、毛发图和花纹特写、字体子集 | 未开始 |
| 8 | Android 打包：Capacitor 生成 APK | 未开始 |

## 技术栈

- TypeScript + Vite，单测用 Vitest，卡面、开盒和页面截图测试用 Playwright（本机 Chrome）
- 界面 Preact（第 4 阶段），3D 场景 three.js（第 3 阶段开盒，第 5 阶段展示墙；只在开盒页按需加载，不进入口包），宠物是 SVG + CSS 动画（第 6 阶段）
- Android 用 Capacitor 打包（第 8 阶段）

游戏逻辑是不依赖界面的纯函数：每个动作接收当前存档、参数和 `{ now, rng }`，返回新存档和事件，不修改传入的存档，所以时间和随机结果在测试里都能固定。所有数值集中在 `src/config/economy.ts`。

## 本地开发

开发环境是 Node 26、npm 11。

```bash
npm install
npm test                    # 单元测试
npm run typecheck           # 类型检查
npm run dev                 # 浏览器预览；开发版 App 在 /dev/app.html，卡面画廊在 /dev/gallery.html，开盒实验室在 /dev/opening.html
npm run test:visual         # 卡面、开盒和页面截图测试（需要本机装有 Chrome）
npm run test:visual:update  # 有意改了卡面、开盒或页面后重拍基准图
npm run test:visual:preview # 同一套截图测试跑在生产包上：连开发页一起打包到 dist-dev/，再用 vite preview 起服务
npm run build               # 类型检查 + 构建到 dist/，最后检查 three 不在入口包里
```

`test:visual:update` 只重拍超过容差的图；改了样式想让基准图完全跟上时用 `npx playwright test --update-snapshots=all`，看过新图再提交。

本平台还没有基准图时（`tests/visual/__screenshots__/{平台}/`），`npm run test:visual` 第一次运行会写入基准图并报失败；看过图确认没问题后，再运行一次（或运行 `npm run test:visual:update`）。

截图测试默认在 5199 端口起 Vite，端口已经被占着时会直接复用那个服务器（可能是另一份检出；`test:visual:preview` 不复用，端口被占就报错）。同时开着别的开发服务器时换一个端口：PowerShell 里先 `$env:MZ_VISUAL_PORT = 5287`，再运行上面的命令。Vite 8 同一个项目同时只能开一个开发服务器，跑截图测试前先关掉这份检出里自己开着的 `npm run dev`。

重新生成 README 里的画廊图 `docs/images/gallery.jpg`（PowerShell；先在 5288 端口起 Vite，等所有卡都画好再截图，拍完关掉服务）：

```powershell
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', '5288', '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest http://localhost:5288/dev/gallery.html -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
npx playwright screenshot --channel chrome --viewport-size "1240, 660" --wait-for-selector "[data-all-ready='true']" "http://localhost:5288/dev/gallery.html?view=readme" docs/images/gallery.jpg
taskkill /PID $server.Id /T /F
```

开盒动画图 `docs/images/opening.jpg` 同理（用 5288 端口，被占用时把 `$port` 换成别的）：

```powershell
$port = 5288
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', $port, '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest "http://localhost:$port/dev/opening.html" -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
npx playwright screenshot --channel chrome --viewport-size "1040, 430" --wait-for-selector "[data-all-ready='true']" "http://localhost:$port/dev/opening.html?view=readme" docs/images/opening.jpg
taskkill /PID $server.Id /T /F
```

## 目录结构

```
src/
  cards/        卡面渲染：Canvas 画家、效果层、卡片组件
  content/      动物、系列、款式数据（第一季 4 个猫系列）
  config/       economy.ts：价格、概率、产量、奖励等全部数值
  engine/       纯逻辑：抽卡、图鉴、展示墙、每日、玩家动作
  save/         存档校验、版本迁移、主存档 + 备份 + 恢复位读写
  three/        3D 场景：opening/ 是开盒舞台（three.js）和不支持 WebGL 时的 2D 降级
  ui/           界面：store（状态和存档队列）、model（页面数据的纯函数）、components、screens
  native/       震动、存储、前后台切换的封装（第 8 阶段换成 Capacitor 插件）
dev/            开发版 App、开发画廊和开盒实验室（npm run dev 下使用；只有 test:visual:preview 会把它们打包到 dist-dev/）
tests/          Vitest 单测
  visual/       Playwright 卡面、开盒和页面截图测试和基准图
docs/
  images/       README 用图
  superpowers/  设计文档、各阶段实现计划、设计稿源文件
```

## 文档

- [设计文档](docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md)：玩法、数值、卡面和盒子设计、技术架构、错误处理
- [宠物之家与 Q 版系列设计文档](docs/superpowers/specs/2026-12-01-mengzhua-pets-design.md)：Q 版系列、领养和亲密度、宠物商店、矢量宠物画法、存档第 2 版
- [实现计划](docs/superpowers/plans/)：每个阶段一份
- [设计稿源文件](docs/superpowers/specs/2026-11-30-mengzhua-prototypes/)：上面效果图的 HTML 和 AI 生成的猫咪照片
````

- [ ] **Step 5: 阶段收尾检查**

Run:
```powershell
npm test
npm run typecheck
npm run build
```
Expected:
- `npm test`：`Tests  574 passed (574)`。
- `npm run typecheck`：退出码 0。
- `npm run build` 最后打印：

```
入口包  assets/index-<hash>.js  102.8 KB
按需包  assets/opening-<hash>.js  609.3 KB  （含 three）
✓ three 只在按需加载的包里
```

入口包比 Task 5 大了约 20 KB（开盒流程、图鉴、详情、展示墙、任务页），three 仍然只在按需包里。

Run（连跑两次）：
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
npm run test:visual
```
Expected: 两次都是 `120 passed`。

Run（本阶段新增的基准图）：
```powershell
$new = git diff --name-only --diff-filter=A 0037fea HEAD -- '*.png'
$new.Count
($new | ForEach-Object { (Get-Item $_).Length } | Measure-Object -Sum).Sum
(git diff --name-only --diff-filter=M 0037fea HEAD -- '*.png').Count
git status --short -- '*.png'
```
Expected:
- 新增 `18` 张：
  - 卡面 6 张：`dpr3-tr-one`、`error`、`flip-daily-n`、`flip-shine-gold`、`nofx-shine-gold`、`nofx-tr-one`；
  - 页面 12 张：`app-celebrate-daily`、`app-celebrate-full`、`app-dex`、`app-dialog-corrupt`、`app-home`、`app-open-deluxe`、`app-open-new`、`app-open-result`、`app-settings`、`app-style`、`app-tasks`、`app-wall`。
- 合计约 1.83 MB（演练时是 1,829,817 字节）。
- 改动过的旧基准图 `0` 张（Task 8 重拍的是本阶段新增的图）。
- `git status` 不列任何 PNG。这一步在提交前跑，所以统计的是 Task 10 及以前的提交；Task 11 不改基准图，结果一样。

Run:
```powershell
netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '
```
Expected: 什么都不打印。有输出就是自己起的服务器没关，按 PID 停掉。

- [ ] **Step 6: 提交**

```powershell
git add .gitignore README.md docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md package.json playwright.config.ts
git add scripts/visual-preview.mjs vite.config.ts
git commit -m "chore: 生产包截图测试（dist-dev + vite preview），README 第 4 阶段进度和试玩说明，设计文档 8.3 的 done 类型"
git status --short
```

---

## 和设计文档不一致的地方

下面几处按这里的写法做，需要用户确认。

1. **图鉴缩略图：** 主设计文档 §6.1 和 `screens-v1.html` 是方形照片，§4.5 写的是图鉴缩略图用卡面（不开效果层）。按 §4.5 做卡面缩略图（Task 7）。
2. **系列标签文字：** §5.3 写「橘猫 / 布偶 / 英短蓝猫 / 暹罗」，内容数据里的系列名是「布偶猫系列」「暹罗猫系列」。标签用系列名去掉「系列」：橘猫 / 布偶猫 / 英短蓝猫 / 暹罗猫（Task 5）。
3. **导航入口数：** `screens-v1.html` 只有 4 个入口，宠物设计文档 §6.1 要 5 个（加「家」）。按宠物设计文档做 5 个（Task 4）。
4. **§8.3 `done` 的类型：** 设计文档写的是 `Promise<void>`，第 3 阶段终审 M-5 要求改成区分完成和打断。Task 2 改了接口，Task 11 Step 3 同步设计文档（照第 3 阶段 M-8 的先例）。不想在本阶段改设计文档的话，跳过这一步，README 和代码不受影响。
5. **任务页：** `screens-v1.html` 没有这一页，按它的卡片、按钮和进度条样式新设计（Task 10）。
6. **结果页和 §5.5 的亮度恢复：** §5.5 说 3.4～4.6 场景亮度恢复，§5.4 说 3.4 显示结果页。这里结果页是透明叠在舞台上的，亮度照常恢复，1.2 秒后才暂停舞台（Task 6）。这不算真的冲突，记在这里方便核对。
7. **§9「爪爪币不够：按钮置灰，显示还差多少」：** 开盒按钮照做（Task 5）。展示墙下一个能解锁的格子不管币够不够都显示成橘色，点了以后币不够就提示「还差 N 爪爪币」（Task 9），因为后面的锁格本来就是灰的，再置灰就看不出哪一格能解锁。

## 自检

**设计文档覆盖：**

| 设计文档 | 内容 | Task |
|---|---|---|
| 主文档 §4.5 | DOM 大卡、缩略图不开效果层、可滚动列表不开 `interactive` | 1、7 |
| §5.3 | 开盒页：系列标签、舞台、档位标签和左右滑动、开盒按钮三种状态、保底小字 | 5 |
| §5.4 | 先存档再播、点任意处跳过、结果页三个按钮和 NEW、跳过开盒动画时大卡翻一次面 | 6 |
| §5.5 | 三个时刻震动（可关）、3.4～4.6 亮度恢复 | 6 |
| §6.1 | 图鉴：动物切换、系列标签、横幅、3 列网格、版本小方块、角标、隐藏款、保底 | 5、7 |
| §6.2 | 款式详情：版本格、同版本左右切换、信息行、分解重复、放上 / 取下展示墙 | 8 |
| §6.3 | 集齐自动发放并弹庆祝、横幅上的金色徽章 | 4、7 |
| §7.1 | 展示墙（CSS 网格版）：收益卡、气泡、一次收全部、放一张卡、锁格和价格、加成标签 | 9 |
| §7.3 | 离线累计时长和上限显示；切后台先结算再存档 | 9、3 |
| §7.4 | 签到、每日任务、全勤、分解规则、新玩家「免费开 3 盒」 | 10、8、5 |
| §8.2 | `src/ui/`、`src/native/` | 3、4 |
| §8.3 | 界面模块边界测试；`done` 类型同步 | 3、4、11 |
| §8.5 | 算新状态 → 存档 → 刷新界面；切后台先结算再存档 | 3 |
| §9 | 保存失败提示、启动说明（备份 / 新开局 / 新版本）、WebView 检测、币不够、舞台加载失败可重试、WebGL 降级 | 3、4、5、9 |
| §10.2 | 图鉴、详情、展示墙、任务页用固定存档截图；生产包上也跑一遍 | 4～11 |
| 宠物文档 §6.1 | 五个入口、「家」占位、设置在齿轮 | 4 |
| 宠物文档 §10 | 系列标签按 7 个以上设计并留「Q版」角标位、可复用的庆祝弹窗 | 4、5 |

**遗留项（`.superpowers/sdd/progress.md` 里「第 4 阶段须带上」和第 3 阶段终审 Phase 4 readiness）：**

| 来源 | 遗留项 | 去处 |
|---|---|---|
| 第 1 阶段终审 | R-1 签到下标取模 | Task 3 `nextCheckinIndex` |
| 第 1 阶段终审 | M-6 单飞存档队列 | Task 3 `SaveQueue` |
| 第 1 阶段终审 | 恢复位入口 | 不做：要不要做、放在哪需要用户定 |
| 第 2 阶段决定 | 金箔遮罩挂载期间不释放；超过 64 张时遮罩被撤销 | Task 1 `retainCardFace` |
| 第 2 阶段 | 减少动态效果关掉摆动和陀螺仪、陀螺仪慢校准、命中缓存同步取卡面 | Task 1 |
| 第 2 阶段终审 | WebView 检测（§9 四项） | Task 4 |
| 第 2 阶段终审 | `FACE_CACHE_CAPACITY` 上限 | 第 8 阶段真机测内存 |
| 第 2 阶段终审 | M-7 生产包 build + preview 跑截图；DPR 3、翻面、关效果层、出错截图 | Task 11、Task 1 |
| 第 2 阶段终审 | M-10 `data-state`、M-9 无卡背时不翻面、`aria-label`、`touch-action`、`img.decode()` | Task 1 |
| 第 2 阶段 Minor | 卡面在 effect 前被淘汰、「生成 URL → 淘汰 → 再取」 | Task 1（挂载期间占住，不会被淘汰） |
| 第 2 阶段用户决定 | 高 DPR 下 DOM 大卡偏软 | Task 1 加 DPR 3 截图；第 8 阶段真机再看 |
| 第 3 阶段终审 I-3 | 一个长期舞台还是每页一个；GPU 丢失后重建 | Task 5 |
| 第 3 阶段终审 I-3 | 「建 / 销毁约 10 次」实验室检查 | 不需要：只有一个长期舞台 |
| 第 3 阶段终审 I-3 | 预热着色器和贴图、三档盒子缓存（顺带 M-3） | Task 2 |
| 第 3 阶段终审 I-3 | 结果页出来后暂停舞台 | Task 6 `SETTLE_MS` |
| 第 3 阶段终审 | 懒加载、子宿主、宿主有明确尺寸 | Task 5 |
| 第 3 阶段终审 | M-1 时钟、M-2 停着重画、M-4 不抛错、M-5 `done` 原因 | Task 2 |
| 第 3 阶段终审 | M-6 第一次 `setBox` 前等字体 | Task 5 |
| 第 3 阶段终审 | `updateMatrixWorld`、resize 重取像素比 | Task 2 |
| 第 3 阶段终审 | 卡面延迟 | Task 6 在 `playOpening` 前画好；真机延迟第 8 阶段量 |
| 第 3 阶段终审 | `onCue` 接震动设置、跳过点哪都行、减少动态效果当作跳过 | Task 6、Task 5 |
| 第 3 阶段终审 | 结果标题可能撞页面标题 | Task 6（沉浸模式藏顶栏，× 在 84px） |
| 第 3 阶段终审 | 相机测试补开盖、摇晃、卡片飞行中途 | Task 5 `three-camera` |
| 第 3 阶段终审 | 近景脚本报错处理 | 不需要：结果卡大小按舞台卡片位置定，没有复用这个脚本 |
| 宠物设计 | 五个入口、「家」占位、系列标签 7 个以上和角标位、可复用庆祝弹窗 | Task 4、Task 5 |
| 第 6 / 7 阶段须带上 | 同源卡图、2D 画布释放、光环、MSAA 等 | 留在各自阶段 |

**占位检查：** 全文搜过「TBD」「TODO」「待定」「类似 Task」「同上」，没有。每个代码步骤都是完整文件或「找到 / 换成」。

**名称一致性：** 后面的 Task 用到的名字都和前面产出的一致：
- `retainCardFace` / `peekCardFace`（Task 1）；
- `OpeningEnd`、`TierShelf`（Task 2）；
- `nextCheckinIndex`、`SaveQueue`、`cueFeedback`、`Store.dispatch` / `confirm` / `toast` / `setImmersive`（Task 3）；
- `TopBar`、`CelebrationModal`、`fmt`、`TIER_NAME`、`seriesShortName`（Task 4）；
- `useStage`、`openButton`、`SeriesTabs`、`AnimalSwitch`（Task 5）；
- `OpeningFlow`、`SETTLE_MS`、`RARITY_TITLE`、`firstEmptySlot`（Task 6）；
- `VARIANT_RANK`（Task 7）。

**测试数：**
- Vitest：446 → 467 → 478 → 508 → 533 → 543 → 554 → 561 → 567 → 571 → 574 → 574。
- Playwright：64 → 70 → 70 → 70 → 83 → 91 → 100 → 103 → 109 → 116 → 120 → 120。
- 每个 Task 的数字都在本计划里按顺序完整演练过一遍。
