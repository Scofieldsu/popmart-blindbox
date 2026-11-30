# 萌爪卡盒 第 3 阶段：3D 开盒 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用 three.js 把设计稿 `box-v2.html` 的开盒动画做成可复用的开盒舞台 `createOpeningStage`：三档盒子各有待机摆动和自己的开法，盒缝漏光、光柱、光晕和两团粒子的颜色预示稀有度，卡背朝前飞出后翻面揭晓第 2 阶段画好的卡面；不支持 WebGL 或上下文中途丢失时换成 2D 版本，用同一条时间轴接着播完。另外做开盒实验室页面、43 张固定 τ 的截图测试和一次手机尺寸下的卡面分辨率检查。

**Architecture:** `src/three/opening/` 分四层。① 纯逻辑：`timeline.ts`（时间轴、缓动、触感时刻）、`look.ts`（背景、灯光、预兆色）、`camera.ts`（按宽高比定视角）、`tiers/pose.ts`（三档开盖姿态）、`burst.ts` 的粒子规格和数据、`fallback2d.ts` 的帧计算。开盒的每个量都只是 τ（开盒后的秒数）和舞台时钟的函数，全部单测。② Canvas 画家：`textures.ts` 画盒面和特效贴图，用第 2 阶段的假 context 测试。③ three.js 模型：`tiers/*`、`burst.ts`、`card3d.ts`、`boxTextures.ts`，在 Node 里直接建场景图测试（不需要 WebGL）。④ 舞台：`stage.ts` 是外壳，管时钟、τ、触感时刻、`done`、截图帧和上下文丢失时的切换；渲染实现（`StageImpl`）只按给定的帧画，`boxViewer.ts` 是 WebGL 版，`fallback2d.ts` 是 2D 版；闪白和结果标题是两者共用的 DOM 层（`overlay.ts` + `opening.css`）。`index.ts` 接上浏览器依赖，导出 `createOpeningStage`。开盒实验室 `dev/opening.html` 只在开发服务器上跑；Playwright 用本机 Chrome 按固定 τ 截图比对。

**Tech Stack:** Node 26、npm 11、TypeScript 7、Vite 8、Vitest 5、Preact 11、Playwright 1.65（本机 Chrome）都已有；本阶段新增 three 0.187 和 @types/three 0.187。

本计划是 7 个阶段中的第 3 个。第 1 阶段（游戏逻辑）和第 2 阶段（卡面渲染）已完成，当前 273 个单测、18 个截图测试全绿。后续阶段：4 界面（开盒页在那时接上本阶段的舞台）→ 5 3D 展示墙 → 6 内容生产 → 7 Android 打包，都不在本计划范围内。

设计文档：`docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`（盒子外观 §5.1，开盒流程 §5.4，动画时间轴 §5.5，`three/` 的边界和开盒接口 §8.3，WebGL 降级 §9，开盒截图 §10.2，像素比、阴影和不可见时暂停 §10.3）。设计稿 `docs/superpowers/specs/2026-11-30-mengzhua-prototypes/box-v2.html` 是画面的标准：本计划里的盒子尺寸、材质、灯光、缓动和时间都照搬它的 `buildTextures`、`buildT1/T2/T3`、`BoxViewer` 和 `update()`。效果图：`docs/images/boxes.png`、`docs/images/boxes-opening.png`。

## Global Constraints

- 游戏名「萌爪卡盒」；代码注释和用户可见文案用中文。盒面品牌统一印「萌爪卡盒」「MENGZHUA KAHE」，不出现原型的「萌宠盲盒 / PET BOX」（设计文档 §5.1）。
- `src/three/` 只能 import：`three` 和 `three/addons/…`（或 `three/examples/jsm/…`）、`src/three/` 内部文件、`src/content/`、`src/engine/rng.ts` 的 `mulberry32`（只能单独 import 这一个名字）、`src/cards/fonts.ts`、`src/cards/color.ts`，以及 `src/cards/` 其他文件的类型（必须写 `import type`）。不得 import `src/save/`、`src/engine/` 的其他内容、`src/cards/render.ts` 等文件的值、`preact`、`dev/`，也不用动态 `import(` / `require(`。`tests/three-boundary.test.ts` 检查这一条。
- `src/cards/` 仍然不能 import `three`（第 2 阶段的 `tests/cards-boundary.test.ts` 已经检查）。卡面画布只当贴图或复制：舞台不往 `FaceArt.canvas` 上画，也不释放它（画布归第 2 阶段的卡面缓存）。
- 第 1、2 阶段的约束仍然有效：`src/engine/` 不访问 DOM、不调用 `Date.now()` / `Math.random()`。本阶段不改 `src/engine/`、`src/save/`、`src/content/`、`src/config/`。`src/three/` 里时间只来自渲染循环的时间戳（`requestAnimationFrame` 给的 `performance.now()`），随机只来自 `options.random`（默认值 `Math.random` 只在 `stage.ts` 出现这一次）和 `mulberry32` 种子。
- 动画的每个量都是 τ 和舞台时钟 `time` 的纯函数（`timeline.ts`、`tiers/pose.ts`），渲染实现不自己计时。截图帧完全确定：`time = 1.2 + τ`、待机相位 0、粒子种子 7。
- 设计文档 §10.3：像素比上限默认 2，只在盒子场景开阴影，舞台不可见或页面在后台时停掉渲染循环。
- 舞台建的每个 three.js 几何体、材质、贴图都要在 `dispose` 里释放；模型和卡片的单测检查这一条。
- 测试命令：`npm test`（Vitest）、`npm run typecheck`、`npm run build`、`npm run test:visual`（Playwright，本机 Chrome）。
- 端口：执行本计划时起的服务器都不用 5173 和 5199（用户可能开着别的开发服务器，Playwright 会直接复用占着 5199 的那个）。截图测试前先 `$env:MZ_VISUAL_PORT = '5287'`（Task 1 加的配置），手动检查和截图用 5288；用完都关掉，最后用 `netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '` 确认没有残留（没有输出才对）。
- 环境：Windows + PowerShell，Node 26、npm 11。每条 `npm` 命令都会打印 `npm warn Unknown env config "devdir"`，忽略。直接在 `main` 分支上提交（用户已同意）。

## 本阶段的决定

- **金箔遮罩 URL 改成按需生成（Task 1，先做）：** 开盒舞台每次开盒都要取卡面，但只把画布当贴图；原来 `renderCardFace` 给每张金箔卡都编码一次 PNG blob URL，开盒时是白费的。改成：`FaceArt` 去掉 `goldMaskUrl` 字段，改带 `goldMask` 画布；`goldMaskUrl(art)` 第一次调用时才编码，之后返回同一个 Promise（结果 `string | null`）；编码失败得到 null，不抛错也不打日志（只是没有流光层）；卡面被缓存淘汰或 `clearCardFaces` 时释放已经生成的 URL，正在编码的等编码完立刻释放，已淘汰的卡面不再生成新 URL。`CardView` 只在挂流光层时请求 URL，`data-ready` 要等遮罩有了结果（截图不会拍到缺流光层的一帧）。第 2 阶段的 18 张截图基准图不变。卡面的引用计数（retain / release，防止正在显示的卡面被淘汰）留到第 4 阶段。
- **模块边界：** 规则见 Global Constraints。`tests/three-boundary.test.ts` 和 `cards-boundary` 一样扫描源码里的 import，并要求扫描到的数量不少于下限（防止正则坏了也"通过"）：Task 2 时至少 4 个文件、6 条 import；Task 7 加上 WebGL 实现后提高到至少 20 个文件、80 条 import、其中 10 条来自 three。
- **对外接口（`src/three/opening/index.ts`）：** `createOpeningStage(host, options?) → OpeningStage`。`OpeningStage` 有 `mode`（`'webgl' | '2d'`，上下文丢失后变成 `'2d'`）、`setBox(tier, series)`、`playOpening(params) → { done, skip }`、`reset()`、`setPaused(paused)`、`renderFrame(frame)`、`debugCardRect()`、`dispose()`。`OpeningParams { tier, rarity, series: OpeningSeries { name, color, colorDark }, cardFront, cardBack, resultTitle, onCue? }`（设计文档 §8.3 写的是 `series: { name, color }`，加 `colorDark` 是因为普通盒的问号和盖侧字用系列深色）。触感时刻 `onCue`：`'shake'` 在 τ = 0、`'unlock'` 在 τ = 0.5（只有豪华盒）、`'flash'` 在 τ = 2.97，每次开盒每个最多一次。`skip()` 把 τ 直接设成 2.97 并补发 `'flash'`（跳过的 `'unlock'` 不补，不会重复发），τ 已经过了 2.97 就什么都不做。`done` 在 τ ≥ 3.4 时完成，之后场景继续恢复亮度到 4.6。`options { forceFallback?, pixelRatioCap? = 2, random? }`。截图钩子：`renderFrame({ tier, series, time? })` 画待机，`renderFrame({ …OpeningParams 去掉 onCue, tau, time? })` 画开盒的某一帧；画完渲染循环不再画（尺寸变了重画同一帧），直到下一次 `setBox` / `playOpening` / `reset`。`debugCardRect()` 返回卡片在舞台上的 CSS 像素矩形（近景分辨率检查用）。
- **纯时间轴（Task 2）：** 原型 `update()` 里的每个量都拆成纯函数并单测：场景变暗、摇晃、盒缝漏光、盒内光、光柱、光晕、卡片姿态、镭射偏移、闪白、标题、触感时刻。常量 `TAU_UNLOCK = 0.5`、`TAU_CARD = 1.45`、`TAU_FLASH = 2.97`、`TAU_DONE = 3.4`、`TAU_SETTLED = 4.6`、`MAX_STEP = 0.1`、`FRAME_TIME = 1.2`、`FRAME_SEED = 7`，卡片停住的位置 `CARD_REST = [0, 1.45, 2.4]`。`CueTracker` 保证每个时刻只发一次，`skipTo` 把跳过的时刻标成已发。
- **场景照原型移植（Task 3–5、7）：** 三档盒子（`tiers/basic|premium|deluxe.ts`，即原型的 `buildT1/T2/T3`）、盒缝漏光、盒内点光源、光柱、光晕、两团带种子的粒子、展台（豪华盒带金圈）、背景变暗。盒面贴图是可测的 Canvas 2D 画家（`textures.ts`）；随系列变的贴图（`SERIES_TEXTURES`）只在换系列时重画，同一档同一系列再 `setBox` 什么都不重建。卡片（`card3d.ts`）：圆角半径 = 卡面版式圆角 / 600 × 卡宽；卡面贴图是 SRGB，属于这次开盒（开盒结束释放贴图，不动画布）；稀有款和隐藏款叠镭射罩，珍藏版厚卡加金色厚边。渲染器：抗锯齿、`NeutralToneMapping`、PCF 阴影、像素比上限、`RoomEnvironment` 的 PMREM 环境图只建一次。相机由纯函数 `fitCamera(aspect)` 定（竖屏窄舞台加大竖直视角，三档盒子摆到哪都完整在画面里）。闪白和结果标题是 DOM 层，样式在 `opening.css`。
- **一个渲染循环（Task 6）：** `RenderLoop` 只在舞台可见（`IntersectionObserver`）、页面在前台（`visibilitychange`）并且没暂停时跑 `requestAnimationFrame`，`dispose` 取消它；尺寸变化用 `ResizeObserver`。
- **2D 降级（Task 6，`fallback2d.ts`）：** WebGL 建不起来、`forceFallback` 或上下文丢失时用。盒子是用同一套盒面画家拼出的正面图（盖子和盒身分两层），光柱和光晕是 CSS 渐变，粒子画在一张 canvas 上，卡片用 CSS 3D 翻面；所有量来自同一条时间轴。上下文丢失时舞台把盒子和这次开盒原样交给 2D 实现，从当前 τ 接着播，已经发过的触感时刻不再发。
- **开盒实验室（Task 8，`dev/opening.html` + `dev/opening.tsx`）：** 选系列、盒子、稀有度；按钮「开盒」「跳过」「重置」「模拟 WebGL 上下文丢失」，勾选「强制 2D 降级」「暂停」；旁边记录触感时刻（每行「秒数  时刻名」，最后一行 `done`）；点舞台等于跳过。`?shot=…&tau=…` 是截图模式，`?view=readme` 是 README 展示图。开出的卡：每个系列取该稀有度的第一款（橘猫：普通款 01、稀有款 03、隐藏款 sp）。每档开出的版本：普通盒 → 日常版；精品盒 → 闪耀银，稀有款用闪耀金（固定编号 23/50）；豪华盒 → 烫金厚卡 `tr_base`、稀有款爪印签名卡 `tr_auto`（固定编号 08/25）、隐藏款至尊 `tr_one`（1/1）。
- **截图测试（Task 9，`tests/visual/opening.spec.ts`）：** 三档 × 三种稀有度 × τ = 0.6 / 1.2 / 1.9 / 3.6 共 36 张，加三档待机 3 张、2D 降级 4 张（普通款 0.6、稀有款 1.2、隐藏款 1.9 和 3.6），共 43 张；视口 270×400（竖屏小图，43 张基准图合计约 2 MB）。第一个测试核对 spec 里的列表和实验室的 `OPENING_SHOTS` 一致。每张都等 `#shot[data-ready="true"]`（卡面、字体、两帧 rAF 都好了）再拍，并核对渲染方式。控制台报错让测试失败，只放过 URL 是 `/assets/content/….webp` 的加载失败（缺图是正常路径）。另有两项实验室检查：上下文丢失后换 2D 播完、暂停时跳过。
- **近景分辨率检查（Task 9 最后一步）：** 竖屏手机 390×844、DPR 2 下拍翻面后的日常版卡和珍藏版卡，存到 `%TEMP%`，算卡面纹素和设备像素之比；拍完停下，交给 controller 给用户看。
- **README（Task 9）：** 开头状态改成第 3 阶段已完成，开发进度表第 3 行写测试数量，写上开盒实验室的路径，加一节「开盒动画」放一张程序实际渲染的开盒截图（豪华盒开出隐藏款的四个时刻），并注明是桌面 Chrome 里的实际渲染。
- **不在本阶段：** 开盒页界面（第 4 阶段）、震动（第 4 阶段接 Capacitor Haptics，本阶段只提供 `onCue`）、「跳过开盒动画」设置、3D 展示墙（第 5 阶段）。**留给第 4 阶段：** three.js 按需加载（开盒页第一次打开时再动态 import `src/three/opening`，首屏不带 three）。本阶段占位页 `src/main.ts` 不 import 开盒舞台，所以构建产物里还没有 three。

本计划补充的决定：

- **截图测试可换端口：** `playwright.config.ts` 读环境变量 `MZ_VISUAL_PORT`（默认 5199）。`reuseExistingServer` 会直接复用已经占着端口的服务器，它可能是另一份检出，所以同时开着别的开发服务器时要换端口。
- **普通盒配色：** 腰封用系列主色 `color`，问号和盖侧字用系列深色 `colorDark`。豪华盒的金色徽章和精品盒一样加一行「<系列名> · 萌爪卡盒」（原型的豪华盒徽章上没有系列名，设计文档 §5.1 要求盒面印系列名）。
- **豪华盒锁片大小：** 原型建模时把锁片放大到 1.25，但 `update()` 每帧又把它设成 `1 + click × 0.12`，实际显示的静止大小是 1；这里照实际显示的写。
- **隐藏款彩虹色：** 原型用 three 的 `Color.setHSL`，它算出的是线性颜色值；`omenColor` 返回同一个颜色的 sRGB 写法（τ = 0 时是 `#FB9090`），3D 和 2D 都直接用，显示出来和原型一样。
- **τ 怎么走：** 只在渲染循环跑的时候前进，每帧最多走 0.1 秒（切后台回来不会一下跳到结尾）；4.6 以后不封顶，卡片继续浮动、光柱继续转（同原型）。
- **`done` 一定会完成：** 被 `reset`、`setBox`、下一次 `playOpening`、`renderFrame` 或 `dispose` 打断时也完成，界面不会一直等。
- **闪白和标题只由 τ 决定：** 不用 CSS 过渡，截图和跳过都不会停在过渡半路。
- **`'shake'` 在 `playOpening` 里同步发出**（τ = 0 那一刻），不等第一帧。
- **待机相位和粒子种子：** 相位 = `random() × 6`，建舞台时取（第一次调用 `random`）；每次开盒的种子 = `Math.floor(random() × 1e6)`。
- **外壳和渲染实现分开：** 时钟、τ、触感时刻、`done`、截图帧都在 `stage.ts`，`StageImpl` 只按 `FrameInput { time, phase, tau }` 画，所以上下文丢失时换实现不影响时间轴，外壳的 27 个单测用假实现在 Node 里跑。WebGL 实现自己建 canvas、调用 `getContext('webgl2')`，拿不到就返回 null，不打日志（交给 three 自己建上下文的话，失败时它会 `console.error`）。
- **任务顺序：** 2D 降级（Task 6）在 WebGL（Task 7）前面。外壳和 2D 实现都能在 Node 里测，WebGL 实现进来时外壳已经测好，Task 7 只管画面。
- **2D 降级截图用哪档盒子：** 普通款 → 普通盒、稀有款 → 精品盒、隐藏款 → 豪华盒，4 张就覆盖了三档盒子的 2D 开盖。盒子正面图上盖子和盒身的分界、盖子转动的中心见 `textures.ts` 的 `FALLBACK_LID`。
- **相机测试的盒子范围从实际模型量：** 豪华盒最宽（金脚低到 0.11，宝石凸到前面 0.57），精品盒的蝴蝶结最高到 1.5；测试按这个范围、在待机摆动的两头和中间检查盒子完整在画面里。
- **实验室页面加 `<link rel="icon" href="data:," />`：** 不然浏览器请求 `/favicon.ico` 得到 404，截图测试会把它当报错。
- **2D 粒子大小：** three 的点大小按视口高度算，换成世界尺寸约乘 tan(视角 / 2)；光点贴图只有中间一块是亮的，2D 只画这一块（`SPARK_CORE = 0.6`），否则粒子会叠成一大团白。
- **截图文件名：** 加前缀 `opening-`；Playwright 会把名字里的点换成横线（如 `opening-basic-n-0-6.png`）。
- **近景脚本 `dev/opening-closeup.mjs` 提交进仓库：** 第 4 阶段定开盒页卡片尺寸时还能再用。

---

## File Structure

| 文件 | 职责 |
|---|---|
| `src/cards/render.ts`、`src/cards/art-state.ts`、`src/cards/CardView.tsx` | （修改）卡面带金箔遮罩画布；遮罩 URL 按需生成；卡片组件挂流光层时才请求 |
| `src/three/opening/types.ts` | 对外类型：`OpeningSeries`、`OpeningCue`、`OpeningParams`、`OpeningRun`、`StageMode`、`OpeningOptions`、`IdleFrame`、`RunFrame`、`ScreenRect`、`OpeningStage` |
| `src/three/opening/timeline.ts` | 时间轴常量、缓动、各个量的纯函数、卡片姿态、触感时刻和 `CueTracker` |
| `src/three/opening/look.ts` | 各档背景和展台颜色、变暗后的背景和灯光强度、稀有度预兆色 |
| `src/three/opening/camera.ts` | 相机位置和 `fitCamera(aspect)` |
| `src/three/opening/textures.ts` | 盒面、光点、光柱、镭射贴图和 2D 盒子图的 Canvas 画家 |
| `src/three/opening/boxTextures.ts` | 画家 → three 贴图；每档盒子的贴图集（换系列只重画该换的）；共用特效贴图 |
| `src/three/opening/tiers/pose.ts` | 三档盒子的尺寸常量和开盖姿态（纯函数） |
| `src/three/opening/tiers/common.ts` | `TierModel` 接口、资源记录、建模小工具 |
| `src/three/opening/tiers/basic.ts`、`premium.ts`、`deluxe.ts`、`index.ts` | 普通纸盒、精品礼盒、豪华宝箱；`buildTier` |
| `src/three/opening/burst.ts` | 两团粒子的规格、按种子撒粒子、`Burst` 点云 |
| `src/three/opening/card3d.ts` | 开盒里的卡片：正反面、镭射罩、金色厚边 |
| `src/three/opening/loop.ts` | 渲染循环（可见、前台、没暂停时才跑） |
| `src/three/opening/overlay.ts`、`src/three/opening/opening.css` | 闪白和结果标题的 DOM 层；舞台和 2D 降级的样式 |
| `src/three/opening/impl.ts` | 渲染实现接口 `StageImpl`、`ImplRun`、`FrameInput` |
| `src/three/opening/stage.ts` | 舞台外壳 `createStage(host, options, deps)` |
| `src/three/opening/fallback2d.ts` | 2D 降级：帧计算（纯函数）和 DOM 实现 |
| `src/three/opening/boxViewer.ts` | WebGL 实现 |
| `src/three/opening/index.ts` | `createOpeningStage` 和对外类型 |
| `dev/opening.html`、`dev/opening.tsx`、`dev/opening.css` | 开盒实验室（实验、截图、README 展示图三种模式） |
| `dev/openingShots.ts` | 实验室开出的卡、结果标题、截图列表、`?shot=` 解析 |
| `dev/opening-closeup.mjs` | 近景分辨率检查脚本 |
| `tests/three-*.test.ts` | 各模块单测和模块边界检查 |
| `tests/visual/opening.spec.ts`、`tests/visual/__screenshots__/win32/opening-*.png` | 开盒截图测试和 43 张基准图 |
| `playwright.config.ts`、`vite.config.ts`、`package.json`、`README.md`、`docs/images/opening.jpg` | （修改 / 新增）截图端口、three 依赖、实验室入口、README 和展示图 |

---

### Task 1: 金箔遮罩 URL 按需生成

**Files:**
- Modify: `src/cards/render.ts`、`src/cards/art-state.ts`、`src/cards/CardView.tsx`、`playwright.config.ts`
- Test: `tests/cards-render.test.ts`、`tests/cards-view-state.test.ts`

**Interfaces:**
- Consumes（第 2 阶段已有）：`renderCardFace(face, deps): Promise<FaceArt>`、`RenderDeps`（其中 `toUrl(canvas): Promise<string>`）、`getCardFace(face, deps?)`、`clearCardFaces()`、`FACE_CACHE_CAPACITY`（64）、`FaceCache<T>(capacity, onEvict)`；`art-state.ts` 的 `type ArtState = FaceArt | 'loading' | 'error'`、`StoredArt`、`artFor`、`forgetError`；`tests/canvas-fake.ts` 的 `fakeCanvas`、`fakeImage`、`fakeTarget`、`expectHygiene`
- Produces:
  - `render.ts`：`FaceArt` 去掉 `goldMaskUrl`，加 `readonly goldMask: HTMLCanvasElement | null`（金箔元素的白色剪影，600×840，只有带金箔流光的卡有；第 3 阶段不用它，第 4 阶段以后的 DOM 卡片用）；`goldMaskUrl(art: FaceArt): Promise<string | null>`（第一次调用才编码、记忆化、失败为 null、已淘汰为 null、不 reject 不打日志）
  - `art-state.ts`：`needsMask(art: ArtState | null, effects: boolean): art is FaceArt`、`interface StoredMask { art: FaceArt; url: string | null }`、`maskFor(stored: StoredMask | null, art: ArtState | null, effects: boolean): { url: string | null; settled: boolean }`
  - `playwright.config.ts`：端口来自 `process.env.MZ_VISUAL_PORT`，默认 5199

- [ ] **Step 1: 写失败的测试 tests/cards-render.test.ts**

整个文件换成：

```ts
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { CardImage } from '../src/cards/assets';
import { backLayout, layoutOf } from '../src/cards/layout';
import { paintBack, paintLocked } from '../src/cards/paint';
import type { CardFace } from '../src/cards/face';
import { FACE_CACHE_CAPACITY, clearCardFaces, getCardFace, goldMaskUrl, renderCardFace, type RenderDeps } from '../src/cards/render';
import { SERIES } from '../src/content';
import { EDITIONS, VARIANTS, type Edition, type Rarity, type Variant } from '../src/content/types';
import { expectHygiene, fakeCanvas, fakeImage, fakeTarget, type FakeContext } from './canvas-fake';

const ORANGE: Record<string, CardImage> = {
  '/assets/content/cat/orange/01.webp': fakeImage(),
  '/assets/content/cat/orange/03.webp': fakeImage(),
  '/assets/content/cat/orange/sp.webp': fakeImage(),
  '/assets/content/cat/orange/fur.webp': fakeImage(768, 768),
};
const SERIAL: Partial<Record<Variant, number>> = { shine_gold: 23, tr_fur: 12, tr_auto: 8, tr_one: 1 };
const photoUrl = (styleId: string) => `/assets/content/cat/orange/${styleId.split('-').pop()}.webp`;
const joined = (fake: FakeContext) => fake.texts().join('');

function fakeDeps(images: Record<string, CardImage> = {}, overrides: Partial<RenderDeps> = {}) {
  const canvases: FakeContext[] = [];
  const asked: string[] = [];
  const deps: RenderDeps = {
    createCanvas: (width, height) => {
      const { canvas, fake } = fakeCanvas(width, height);
      canvases.push(fake);
      return canvas;
    },
    loadImage: async url => {
      asked.push(url);
      return images[url] ?? null;
    },
    waitFonts: async () => {},
    toUrl: async () => 'blob:gold-mask',
    ...overrides,
  };
  return { deps, canvases, asked };
}

beforeEach(() => clearCardFaces());

describe('卡面渲染', () => {
  it('每个变体的普通、稀有、隐藏款都画成 600×840，照片贴上，毛发图 URL 只给有毛发窗的卡', async () => {
    for (const v of VARIANTS) {
      for (const id of ['cat-orange-01', 'cat-orange-03', 'cat-orange-sp']) {
        const { deps, canvases } = fakeDeps(ORANGE);
        const art = await renderCardFace({ kind: 'card', styleId: id, variant: v, serial: SERIAL[v] }, deps);
        expect([art.canvas.width, art.canvas.height]).toEqual([600, 840]);
        expect(art.placeholder).toBe(false);
        expect(canvases[0]!.images()).toContain(ORANGE[photoUrl(id)]!.source);
        expect(art.furUrl).toBe(art.layout.fur ? '/assets/content/cat/orange/fur.webp' : null);
      }
    }
  });

  it('照片和毛发图都缺失时画占位，不报错', async () => {
    const { deps, canvases, asked } = fakeDeps();
    const art = await renderCardFace({ kind: 'card', styleId: 'cat-siamese-03', variant: 'tr_fur', serial: 5 }, deps);
    expect(art.placeholder).toBe(true);
    expect(art.furUrl).toBeNull();
    expect(asked).toEqual(['/assets/content/cat/siamese/03.webp', '/assets/content/cat/siamese/fur.webp']);
    expect(canvases[0]!.images()).toEqual([]);
    expect(canvases[0]!.texts()).toContain('傲娇回头');
  });

  it('只有带金箔流光的卡才另画金箔遮罩；URL 要到 goldMaskUrl 时才编码', async () => {
    for (const v of VARIANTS) {
      const encoded: unknown[] = [];
      const { deps, canvases } = fakeDeps(ORANGE, {
        toUrl: async canvas => {
          encoded.push(canvas);
          return 'blob:gold-mask';
        },
      });
      const art = await renderCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: v, serial: SERIAL[v] }, deps);
      expect(canvases.length).toBe(art.effects.shimmer ? 2 : 1);
      if (art.effects.shimmer) {
        expect([art.goldMask?.width, art.goldMask?.height]).toEqual([600, 840]);
        expect(canvases[1]!.texts().length).toBeGreaterThan(0);
      } else {
        expect(art.goldMask).toBeNull();
      }
      // 画完卡面时还没有编码
      expect(encoded).toEqual([]);
      expect(await goldMaskUrl(art)).toBe(art.effects.shimmer ? 'blob:gold-mask' : null);
      expect(encoded).toEqual(art.effects.shimmer ? [art.goldMask] : []);
    }
  });

  it('收藏编号画在卡面上，没有编号的变体不画', async () => {
    const cases: [string, Variant, number | undefined, string][] = [
      ['cat-orange-02', 'shine_gold', 23, '23/50'],
      ['cat-orange-03', 'tr_auto', 8, '08/25'],
      ['cat-orange-sp', 'tr_one', 1, '1 / 1'],
    ];
    for (const [styleId, variant, serial, text] of cases) {
      const { deps, canvases } = fakeDeps(ORANGE);
      await renderCardFace({ kind: 'card', styleId, variant, serial }, deps);
      expect(canvases[0]!.texts()).toContain(text);
    }
    const { deps, canvases } = fakeDeps(ORANGE);
    await renderCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: 'tr_base' }, deps);
    expect(joined(canvases[0]!)).not.toMatch(/\d\s?\/\s?\d/);
  });

  it('卡背：通用卡背按版本，限定卡背写系列名，圆角和正面一致', async () => {
    const daily = fakeDeps();
    const a = await renderCardFace({ kind: 'back', edition: 'daily', rarity: 'r' }, daily.deps);
    expect([a.frame, a.layout.radius, a.effects.thick]).toEqual([null, 40, false]);
    expect(joined(daily.canvases[0]!)).toContain('萌爪卡盒');
    expect(joined(daily.canvases[0]!)).toContain('日常版');
    expect(daily.asked).toEqual([]);
    // 卡背没有金箔遮罩：只建一张画布
    expect([a.goldMask, daily.canvases.length]).toEqual([null, 1]);

    const treasure = fakeDeps();
    const b = await renderCardFace({ kind: 'back', edition: 'treasure', rarity: 'n' }, treasure.deps);
    expect([b.layout.radius, b.effects.thick]).toEqual([31, true]);
    expect(joined(treasure.canvases[0]!)).toContain('珍藏版');

    const limited = fakeDeps();
    const c = await renderCardFace({ kind: 'back', edition: 'shine', rarity: 'n', seriesId: 'cat-orange' }, limited.deps);
    expect(c.layout.radius).toBe(37);
    for (const t of ['橘猫系列', '限定卡背', '闪耀版']) expect(joined(limited.canvases[0]!)).toContain(t);
    expect([b.goldMask, treasure.canvases.length, c.goldMask, limited.canvases.length]).toEqual([null, 1, null, 1]);
  });

  it('锁定隐藏款：不加载图片，画问号和系列名，带问号光晕', async () => {
    const { deps, canvases, asked } = fakeDeps(ORANGE);
    const art = await renderCardFace({ kind: 'locked', seriesId: 'cat-ragdoll' }, deps);
    expect(asked).toEqual([]);
    expect([art.frame, art.placeholder, art.effects.pulse]).toEqual([null, false, true]);
    // 锁定卡没有金箔遮罩：只建一张画布
    expect([art.goldMask, canvases.length]).toEqual([null, 1]);
    expect(canvases[0]!.texts()).toEqual(expect.arrayContaining(['?', '？？？', '开出后才会揭晓', '布偶猫系列', '隐藏款']));
  });

  it('款式不存在时 reject', async () => {
    await expect(renderCardFace({ kind: 'card', styleId: 'cat-orange-99', variant: 'daily' }, fakeDeps().deps)).rejects.toThrow('unknown style');
  });

  it('getCardFace 按卡面 key 缓存，并发请求只画一次', async () => {
    const { deps, canvases } = fakeDeps(ORANGE);
    const [a, b] = await Promise.all([
      getCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily' }, deps),
      getCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily' }, deps),
    ]);
    expect(a).toBe(b);
    expect(canvases.length).toBe(1);
    const c = await getCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: 'shine_silver' }, deps);
    expect(c).not.toBe(a);
    expect(canvases.length).toBe(2);
  });
});

describe('金箔遮罩 blob URL：按需生成、只编码一次、淘汰时释放', () => {
  const CAPACITY = FACE_CACHE_CAPACITY;
  const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0));
  const foil = (serial: number): CardFace => ({ kind: 'card', styleId: 'cat-orange-01', variant: 'shine_gold', serial });
  /** 没有金箔的日常款；serial 不同 key 就不同，用来填满缓存 */
  const plain = (serial: number): CardFace => ({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily', serial });

  /** 每次 toUrl 返回不同的 URL，并记下发出过哪些 */
  function urlDeps(overrides: Partial<RenderDeps> = {}) {
    const made: string[] = [];
    const d = fakeDeps(ORANGE, {
      toUrl: async () => {
        const url = `blob:gold-mask-${made.length + 1}`;
        made.push(url);
        return url;
      },
      ...overrides,
    });
    return { ...d, made };
  }

  let revoke: MockInstance<(url: string) => void>;
  beforeEach(() => {
    revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });
  afterEach(async () => {
    clearCardFaces();
    await flush();
    revoke.mockRestore();
  });

  it('取卡面不编码遮罩；第一次请求 URL 才编码，再请求返回同一个 Promise，不重复编码', async () => {
    const { deps, made } = urlDeps();
    const art = await getCardFace(foil(1), deps);
    expect(made).toEqual([]);
    const first = goldMaskUrl(art);
    expect(goldMaskUrl(art)).toBe(first);
    expect(await first).toBe('blob:gold-mask-1');
    expect(await goldMaskUrl(art)).toBe('blob:gold-mask-1');
    expect(made).toEqual(['blob:gold-mask-1']);
  });

  it('没有金箔流光的卡面（日常款、卡背、锁定卡）得到 null，不编码', async () => {
    const { deps, made } = urlDeps();
    const faces: CardFace[] = [plain(1), { kind: 'back', edition: 'treasure', rarity: 'n' }, { kind: 'locked', seriesId: 'cat-ragdoll' }];
    for (const face of faces) expect(await goldMaskUrl(await getCardFace(face, deps))).toBeNull();
    expect(made).toEqual([]);
  });

  it('编码失败得到 null：不抛错、不打日志，卡面照常进缓存，之后也不再重试', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let calls = 0;
    const { deps } = urlDeps({ toUrl: async () => { calls++; throw new Error('toBlob failed'); } });
    const art = await getCardFace(foil(1), deps);
    expect([art.canvas.width, art.canvas.height]).toEqual([600, 840]);
    expect(await goldMaskUrl(art)).toBeNull();
    expect(await goldMaskUrl(art)).toBeNull();
    expect(calls).toBe(1);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    // 已缓存：换成好的依赖也直接命中，不会重画
    const good = urlDeps();
    expect(await getCardFace(foil(1), good.deps)).toBe(art);
    expect(good.canvases.length).toBe(0);
    clearCardFaces();
    await flush();
    expect(revoke).not.toHaveBeenCalled();
  });

  it('clearCardFaces 只释放已经生成过的 URL：没请求过 URL 的金箔卡面没有东西可释放', async () => {
    const { deps, made } = urlDeps();
    const gold1 = await getCardFace(foil(1), deps);
    const gold2 = await getCardFace(foil(2), deps);
    await getCardFace(foil(3), deps); // 从没请求过 URL
    await getCardFace(plain(4), deps);
    expect([await goldMaskUrl(gold1), await goldMaskUrl(gold2)]).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);
    expect(revoke).not.toHaveBeenCalled();

    clearCardFaces();
    await flush();
    expect(made).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);
    expect(revoke.mock.calls.map(c => c[0]).sort()).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);

    // 缓存已清空：再清一次不会重复释放
    clearCardFaces();
    await flush();
    expect(revoke).toHaveBeenCalledTimes(2);
  });

  it('被淘汰的卡面不再生成 URL（否则没人释放），得到 null', async () => {
    const { deps, made } = urlDeps();
    const art = await getCardFace(foil(1), deps);
    clearCardFaces();
    await flush();
    expect(await goldMaskUrl(art)).toBeNull();
    expect(made).toEqual([]);
    expect(revoke).not.toHaveBeenCalled();
  });

  it('编码还没完成时被淘汰：编码完成后立刻释放', async () => {
    let finish: (url: string) => void = () => {};
    const { deps } = urlDeps({ toUrl: () => new Promise<string>(resolve => { finish = resolve; }) });
    const art = await getCardFace(foil(1), deps);
    const pending = goldMaskUrl(art);
    clearCardFaces();
    await flush();
    expect(revoke).not.toHaveBeenCalled();
    finish('blob:late');
    expect(await pending).toBe('blob:late');
    await flush();
    expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:late']);
  });

  it(`缓存超过 ${CAPACITY} 张时淘汰最久没用的，只释放被淘汰那张已生成的 URL`, async () => {
    const { deps, made } = urlDeps();
    const gold1 = await getCardFace(foil(1), deps); // 最老
    const gold2 = await getCardFace(foil(2), deps);
    await goldMaskUrl(gold1); // blob:gold-mask-1
    await goldMaskUrl(gold2); // blob:gold-mask-2
    for (let i = 0; i < CAPACITY - 3; i++) await getCardFace(plain(100 + i), deps);
    // 此时缓存里 CAPACITY - 1 张，再放一张刚好凑满，还没有淘汰
    await getCardFace(plain(999), deps);
    await flush();
    expect(revoke).not.toHaveBeenCalled();

    await getCardFace(plain(1000), deps); // 第 65 张：淘汰最老的 foil(1)
    await flush();
    expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1']);

    // 用过一次的 foil(2) 移到最新，下一次淘汰轮到别的卡面，而不是它
    await getCardFace(foil(2), deps);
    await getCardFace(plain(1001), deps);
    await flush();
    expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1']);

    // 一直把 foil(2) 挤到最老再淘汰它，它的 URL 才被释放
    for (let i = 0; i < CAPACITY; i++) await getCardFace(plain(2000 + i), deps);
    await flush();
    expect(made).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);
    expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);
  });

  describe('渲染失败：不缓存，也不会有 URL', () => {
    const failures: [string, () => Partial<RenderDeps>][] = [
      ['照片加载器 reject', () => ({ loadImage: async () => { throw new Error('load boom'); } })],
      ['等字体 reject', () => ({ waitFonts: async () => { throw new Error('fonts boom'); } })],
      ['画布拿不到 2d context（画家画不了）', () => ({
        createCanvas: (width, height) => ({ width, height, getContext: () => null }) as unknown as HTMLCanvasElement,
      })],
    ];

    it.each(failures)('%s', async (_name, make) => {
      const broken = urlDeps(make());
      await expect(getCardFace(foil(1), broken.deps)).rejects.toThrow();
      expect(broken.made).toEqual([]);

      // 失败没有进缓存：用好的依赖再请求会重新画，请求 URL 时只编码这一次
      const good = urlDeps();
      const art = await getCardFace(foil(1), good.deps);
      expect(good.canvases.length).toBe(2);
      expect(await goldMaskUrl(art)).toBe('blob:gold-mask-1');
      expect(good.made).toEqual(['blob:gold-mask-1']);

      clearCardFaces();
      await flush();
      expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1']);
    });

    it('一张失败不影响别的金箔卡面的释放', async () => {
      const { deps, made } = urlDeps();
      await goldMaskUrl(await getCardFace(foil(1), deps));
      const broken = urlDeps({ waitFonts: async () => { throw new Error('fonts boom'); } });
      await expect(getCardFace(foil(2), broken.deps)).rejects.toThrow();
      clearCardFaces();
      await flush();
      expect(made).toEqual(['blob:gold-mask-1']);
      expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1']);
    });
  });
});

describe('锁定卡和卡背的画布卫生', () => {
  /** 卡背版式只有日常版按稀有度分圆角，闪耀版、珍藏版各一种 */
  const BACKS: [string, [Edition, Rarity]][] = [
    ['日常版 n', ['daily', 'n']], ['日常版 r', ['daily', 'r']], ['日常版 sp', ['daily', 'sp']],
    ['闪耀版', ['shine', 'n']], ['珍藏版', ['treasure', 'n']],
  ];

  /** save/restore 成对、状态回到默认；锁定卡和卡背没有金箔流光（设计文档 4.4/4.5 节），金箔遮罩画布不该有任何调用 */
  function expectClean(face: FakeContext, gold: FakeContext): void {
    expectHygiene(face);
    expect(gold.calls).toEqual([]);
  }

  it.each(SERIES.map(s => [s.name, s] as const))('锁定隐藏款（%s）', (_name, series) => {
    const { target, face, gold } = fakeTarget();
    paintLocked(target, { series, layout: layoutOf('hidden') });
    expect(face.texts()).toEqual(expect.arrayContaining(['?', series.name]));
    expectClean(face, gold);
  });

  it.each(BACKS)('通用卡背（%s）', (_name, [edition, rarity]) => {
    const { target, face, gold } = fakeTarget();
    paintBack(target, { edition, series: null, layout: backLayout(edition, rarity) });
    expect(joined(face)).toContain('萌爪卡盒');
    expectClean(face, gold);
  });

  it.each(SERIES.flatMap(s => EDITIONS.map(e => [`${s.name} ${e}`, s, e] as const)))('限定卡背（%s）', (_name, series, edition) => {
    const { target, face, gold } = fakeTarget();
    paintBack(target, { edition, series, layout: backLayout(edition, 'n') });
    expect(joined(face)).toContain(series.name);
    expectClean(face, gold);
  });
});
```

- [ ] **Step 2: 写失败的测试 tests/cards-view-state.test.ts**

整个文件换成：

```ts
import { describe, expect, it } from 'vitest';
import { artFor, forgetError, maskFor, needsMask, type StoredArt } from '../src/cards/art-state';
import type { FaceArt } from '../src/cards/render';

// 只测纯派生逻辑：不需要 DOM，也不引入 CSS
const art = { key: 'a' } as never;
const other = { key: 'b' } as never;

describe('artFor', () => {
  it('键一致时返回已存的结果', () => {
    expect(artFor({ key: 'a', value: art }, 'a')).toBe(art);
  });

  it('键不一致时视为加载中，不能把旧卡面当成新卡面', () => {
    expect(artFor({ key: 'a', value: art }, 'b')).toBe('loading');
    expect(artFor({ key: 'b', value: other }, 'a')).toBe('loading');
  });

  it('没有卡面时返回 null', () => {
    expect(artFor({ key: 'a', value: art }, null)).toBeNull();
    expect(artFor(null, null)).toBeNull();
  });

  it('还没有任何结果时是加载中', () => {
    expect(artFor(null, 'a')).toBe('loading');
  });

  it('当前键的失败结果显示为 error', () => {
    expect(artFor({ key: 'a', value: 'error' }, 'a')).toBe('error');
  });

  it('旧键的失败结果不影响当前卡面', () => {
    expect(artFor({ key: 'a', value: 'error' }, 'b')).toBe('loading');
  });
});

// 模拟 hook：结果到达 = 写入；换键时 effect 清理 = forgetError
describe('换卡序列', () => {
  it('forgetError 只丢弃失败结果，成功的卡面保留', () => {
    expect(forgetError(null)).toBeNull();
    expect(forgetError({ key: 'a', value: 'error' })).toBeNull();
    const ok: StoredArt = { key: 'a', value: art };
    expect(forgetError(ok)).toBe(ok);
  });

  it('A 失败 → 换到 B（未返回）→ 换回 A：从 loading 开始，不复用旧错误', () => {
    let stored: StoredArt | null = { key: 'a', value: 'error' };
    expect(artFor(stored, 'a')).toBe('error');
    expect(artFor(stored, 'b')).toBe('loading'); // 切到 B 的第一帧
    stored = forgetError(stored); // A 的 effect 清理
    expect(artFor(stored, 'a')).toBe('loading'); // 换回 A
  });

  it('A 的成功结果换回 A 时可以复用', () => {
    let stored: StoredArt | null = { key: 'a', value: art };
    expect(artFor(stored, 'b')).toBe('loading');
    stored = forgetError(stored);
    expect(artFor(stored, 'a')).toBe(art);
  });

  it('A 的迟到结果在已切到 B 时不会显示在 B 上', () => {
    const late: StoredArt = { key: 'a', value: art };
    expect(artFor(late, 'b')).toBe('loading');
    expect(artFor({ key: 'a', value: 'error' }, 'b')).toBe('loading');
  });
});

// 金箔遮罩 URL：挂了流光层才要；结果属于当前卡面才算就绪
describe('金箔遮罩状态', () => {
  const mask = {} as HTMLCanvasElement;
  const shimmer = (goldMask: HTMLCanvasElement | null = mask) =>
    ({ key: 'gold', goldMask, effects: { shimmer: true } }) as unknown as FaceArt;
  const plain = { key: 'plain', goldMask: null, effects: { shimmer: false } } as unknown as FaceArt;

  it('只有画好的、带金箔流光、有遮罩画布、并且挂了效果层的卡面才需要遮罩', () => {
    const gold = shimmer();
    expect(needsMask(gold, true)).toBe(true);
    expect(needsMask(gold, false)).toBe(false);
    expect(needsMask(plain, true)).toBe(false);
    expect(needsMask(shimmer(null), true)).toBe(false);
    expect(needsMask('loading', true)).toBe(false);
    expect(needsMask('error', true)).toBe(false);
    expect(needsMask(null, true)).toBe(false);
  });

  it('不需要遮罩时直接就绪，没有 URL', () => {
    expect(maskFor(null, plain, true)).toEqual({ url: null, settled: true });
    expect(maskFor(null, shimmer(), false)).toEqual({ url: null, settled: true });
    expect(maskFor(null, 'loading', true)).toEqual({ url: null, settled: true });
  });

  it('需要遮罩但还没有结果时没就绪', () => {
    expect(maskFor(null, shimmer(), true)).toEqual({ url: null, settled: false });
  });

  it('结果属于当前卡面时就绪；编码失败（url 为 null）也算就绪', () => {
    const gold = shimmer();
    expect(maskFor({ art: gold, url: 'blob:x' }, gold, true)).toEqual({ url: 'blob:x', settled: true });
    expect(maskFor({ art: gold, url: null }, gold, true)).toEqual({ url: null, settled: true });
  });

  it('换了一张卡面后，旧卡面的遮罩结果不算数', () => {
    const a = shimmer();
    const b = shimmer();
    expect(maskFor({ art: a, url: 'blob:a' }, b, true)).toEqual({ url: null, settled: false });
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/cards-render.test.ts tests/cards-view-state.test.ts`
Expected: FAIL，19 个失败、36 个通过。`cards-render` 里 14 个测试失败（如 `expected undefined to be null`：`art.goldMask` 还不存在；或 `goldMaskUrl is not a function`）；`cards-view-state` 里新加的 5 个「金箔遮罩状态」测试失败（`… needsMask) is not a function` / `… maskFor) is not a function`）

- [ ] **Step 4: 改 src/cards/render.ts**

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

/** 卡面缓存容量；每张约 1.9 MiB 画布，预算在第 4 阶段定 */
export const FACE_CACHE_CAPACITY = 64;

const cache = new FaceCache<FaceArt>(FACE_CACHE_CAPACITY, releaseMask);

/**
 * 取一面（带缓存）：同一张卡并发请求只画一次，最多缓存 FACE_CACHE_CAPACITY 张。
 * 缓存只按卡面 key，所以 `deps` 只在缓存未命中时才用到
 */
export function getCardFace(face: CardFace, deps: RenderDeps = browserDeps): Promise<FaceArt> {
  return cache.get(faceKey(face), () => renderCardFace(face, deps));
}

/** 清空卡面缓存并释放已生成的金箔遮罩 URL */
export function clearCardFaces(): void {
  cache.clear();
}
```

- [ ] **Step 5: 改 src/cards/art-state.ts**

改完是：

```ts
import type { FaceArt } from './render';

export type ArtState = FaceArt | 'loading' | 'error';

/** 结果连同它所属的卡面键一起存，换卡后旧结果就不会被误认成新卡面 */
export interface StoredArt {
  key: string;
  value: FaceArt | 'error';
}

/** 渲染时派生：没有卡面 → null；键对得上 → 存的结果；否则一律视为加载中 */
export function artFor(stored: StoredArt | null, key: string | null): ArtState | null {
  if (key === null) return null;
  return stored !== null && stored.key === key ? stored.value : 'loading';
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
```

- [ ] **Step 6: 运行测试确认通过**

Run: `npx vitest run tests/cards-render.test.ts tests/cards-view-state.test.ts`
Expected: PASS（55 个测试：`cards-render` 40 个、`cards-view-state` 15 个）

- [ ] **Step 7: 改 src/cards/CardView.tsx**

卡片组件改用 `useMaskUrl`：只在这一面挂流光层（`needsMask`）时请求 URL，`ready` 等遮罩有了结果。共 8 处替换。

第 1 处，找到：

```tsx
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './effects.css';
import { artFor, forgetError, type ArtState, type StoredArt } from './art-state';
import { faceKey, type CardFace } from './face';
import { PX_PER_CQW, STICKER_RADIUS, maskHole, pctRadius, pctRect, type Rect } from './layout';
import { getCardFace, type FaceArt } from './render';
import { idlePoint, phaseOf, pointFromOrientation, tiltFromPoint, tiltVars, type Point } from './tilt';
```

换成：

```tsx
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './effects.css';
import { artFor, forgetError, maskFor, needsMask, type ArtState, type StoredArt, type StoredMask } from './art-state';
import { faceKey, type CardFace } from './face';
import { PX_PER_CQW, STICKER_RADIUS, maskHole, pctRadius, pctRect, type Rect } from './layout';
import { getCardFace, goldMaskUrl, type FaceArt } from './render';
import { idlePoint, phaseOf, pointFromOrientation, tiltFromPoint, tiltVars, type Point } from './tilt';
```

第 2 处，找到：

```tsx
}

interface TiltOptions {
  key: string;
```

换成：

```tsx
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
```

第 3 处，找到：

```tsx
}

/** 按 EffectSpec 叠动态效果层（顺序就是叠放顺序） */
function Layers({ art }: { art: FaceArt }) {
  const { effects: fx, layout } = art;
  const prizm: CSSProperties = { opacity: fx.prizm };
```

换成：

```tsx
}

/** 按 EffectSpec 叠动态效果层（顺序就是叠放顺序）；maskUrl 是金箔遮罩，还没生成或生成失败时为 null */
function Layers({ art, maskUrl }: { art: FaceArt; maskUrl: string | null }) {
  const { effects: fx, layout } = art;
  const prizm: CSSProperties = { opacity: fx.prizm };
```

第 4 处，找到：

```tsx
      {fx.fur && layout.fur && <div class="mz-rect mz-fur-sheen" style={box(layout.fur, layout.photoRadius)} />}
      {fx.sticker && layout.sticker && <div class="mz-rect mz-sticker" style={box(layout.sticker, STICKER_RADIUS)} />}
      {fx.shimmer && art.goldMaskUrl && <div class="mz-full mz-shimmer" style={{ '--mz-gold-mask': `url("${art.goldMaskUrl}")` }} />}
      {fx.holo > 0 && <div class="mz-full mz-holo" style={{ opacity: fx.holo }} />}
      {fx.edge && <div class={`mz-full mz-edge mz-edge-${fx.edge.palette}`} style={{ '--mz-edge': `${+(fx.edge.width / PX_PER_CQW).toFixed(3)}cqw` }} />}
```

换成：

```tsx
      {fx.fur && layout.fur && <div class="mz-rect mz-fur-sheen" style={box(layout.fur, layout.photoRadius)} />}
      {fx.sticker && layout.sticker && <div class="mz-rect mz-sticker" style={box(layout.sticker, STICKER_RADIUS)} />}
      {fx.shimmer && maskUrl && <div class="mz-full mz-shimmer" style={{ '--mz-gold-mask': `url("${maskUrl}")` }} />}
      {fx.holo > 0 && <div class="mz-full mz-holo" style={{ opacity: fx.holo }} />}
      {fx.edge && <div class={`mz-full mz-edge mz-edge-${fx.edge.palette}`} style={{ '--mz-edge': `${+(fx.edge.width / PX_PER_CQW).toFixed(3)}cqw` }} />}
```

第 5 处，找到：

```tsx
}

function FaceSide({ art, effects, back = false }: { art: ArtState | null; effects: boolean; back?: boolean }) {
  const side = back ? ' mz-back' : '';
  if (!isArt(art)) {
```

换成：

```tsx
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
```

第 6 处，找到：

```tsx
    <div class={`mz-face${side}${art.effects.thick ? ' mz-thick' : ''}`} style={{ borderRadius: pctRadius(art.layout.radius) }} data-face={art.key}>
      <ArtCanvas art={art} />
      {effects && <Layers art={art} />}
    </div>
  );
```

换成：

```tsx
    <div class={`mz-face${side}${art.effects.thick ? ' mz-thick' : ''}`} style={{ borderRadius: pctRadius(art.layout.radius) }} data-face={art.key}>
      <ArtCanvas art={art} />
      {effects && <Layers art={art} maskUrl={maskUrl} />}
    </div>
  );
```

第 7 处，找到：

```tsx
  const front = useFaceArt(face);
  const rear = useFaceArt(back);
  const root = useRef<HTMLDivElement>(null);
  useTilt(root, { key, interactive, idle, gyro, fixedPoint });
  const ready = isArt(front) && (back === undefined || isArt(rear));
  const classes = `mz-card${interactive ? ' mz-interactive' : ''}${flipped ? ' mz-flipped' : ''}`;
  return (
```

换成：

```tsx
  const front = useFaceArt(face);
  const rear = useFaceArt(back);
  const frontMask = useMaskUrl(front, effects);
  const rearMask = useMaskUrl(rear, effects);
  const root = useRef<HTMLDivElement>(null);
  useTilt(root, { key, interactive, idle, gyro, fixedPoint });
  // 带流光的卡要等遮罩 URL 有了结果才算画好，截图不会拍到还没有流光层的一帧
  const ready = isArt(front) && frontMask.settled && (back === undefined || (isArt(rear) && rearMask.settled));
  const classes = `mz-card${interactive ? ' mz-interactive' : ''}${flipped ? ' mz-flipped' : ''}`;
  return (
```

第 8 处，找到：

```tsx
      <div class="mz-tilt">
        <div class="mz-flip">
          <FaceSide art={front} effects={effects} />
          {back && <FaceSide art={rear} effects={effects} back />}
        </div>
      </div>
```

换成：

```tsx
      <div class="mz-tilt">
        <div class="mz-flip">
          <FaceSide art={front} effects={effects} maskUrl={frontMask.url} />
          {back && <FaceSide art={rear} effects={effects} maskUrl={rearMask.url} back />}
        </div>
      </div>
```

- [ ] **Step 8: 改 playwright.config.ts**

改完是：

```ts
import { defineConfig } from '@playwright/test';

/**
 * 截图测试用的 Vite 端口。reuseExistingServer 会直接复用已经占着这个端口的服务器（可能是另一份检出），
 * 所以同时开着别的开发服务器时用 MZ_VISUAL_PORT 换一个端口
 */
const port = Number(process.env.MZ_VISUAL_PORT ?? 5199);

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
    command: `npx vite --port ${port} --strictPort`,
    url: `http://localhost:${port}/dev/gallery.html`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
```

- [ ] **Step 9: 全量测试和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 281 个测试）；类型检查退出码 0

- [ ] **Step 10: 截图测试确认第 2 阶段的基准图不变**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
git status --short tests/visual
```
Expected: `18 passed`；`git status` 没有输出（基准图没有变化，也没有新文件）

- [ ] **Step 11: 提交**

```powershell
git add src/cards/render.ts src/cards/art-state.ts src/cards/CardView.tsx playwright.config.ts tests/cards-render.test.ts tests/cards-view-state.test.ts
git commit -m "feat: lazy gold mask URL"
```

---

### Task 2: 安装 three.js、模块边界、纯时间轴和相机

**Files:**
- Modify: `package.json`、`package-lock.json`（npm 自动改）
- Create: `src/three/opening/types.ts`、`src/three/opening/timeline.ts`、`src/three/opening/look.ts`、`src/three/opening/camera.ts`
- Test: `tests/three-boundary.test.ts`、`tests/three-timeline.test.ts`、`tests/three-camera.test.ts`

**Interfaces:**
- Consumes: `src/content/types.ts` 的 `BoxTier`（`'basic' | 'premium' | 'deluxe'`）、`Rarity`（`'n' | 'r' | 'sp'`）；`src/cards/color.ts` 的 `mix(a, b, w)`；`src/cards/render.ts` 的 `FaceArt`（只用类型）
- Produces:
  - `types.ts`：`OpeningSeries { name; color; colorDark }`、`type OpeningCue = 'shake' | 'unlock' | 'flash'`、`OpeningParams { tier; rarity; series; cardFront: FaceArt; cardBack: FaceArt; resultTitle; onCue? }`、`OpeningRun { done: Promise<void>; skip(): void }`、`type StageMode = 'webgl' | '2d'`、`OpeningOptions { forceFallback?; pixelRatioCap?; random? }`、`IdleFrame { tier; series; time? }`、`RunFrame extends Omit<OpeningParams, 'onCue'> { tau; time? }`、`ScreenRect { x; y; width; height }`、`OpeningStage { readonly mode; setBox; playOpening; reset; setPaused; renderFrame(frame: IdleFrame | RunFrame); debugCardRect(): ScreenRect | null; dispose }`
  - `timeline.ts`：`clamp01`、`smooth(e0, e1, x)`、`easeOutCubic(x)`、`easeOutBack(x)`（两端精确是 0 和 1）；常量 `TAU_UNLOCK`、`TAU_CARD`、`TAU_FLASH`、`TAU_DONE`、`TAU_SETTLED`、`MAX_STEP`、`FRAME_TIME`、`FRAME_SEED`、`SHAKE_AMP: Record<Rarity, number>`、`FLASH_PEAK: Record<Rarity, number>`、`CARD_REST: readonly [number, number, number]`；`frameTime(tau: number | null, time?: number): number`；`idleSway(time, phase): { yaw; bob }`、`sceneDim(tau)`、`boxShake(tau, rarity): { idleYaw; roll; lift }`、`seamGlow(tau)`、`innerLight(tau)`、`beam(tau, rarity): { opacity; radius; height }`、`beamSpin(time)`、`halo(tau, beamOpacity, glowOpacity): { rise; opacity }`；`interface CardPose { visible; rise; flip; x; y; z; rx; ry; rz; scale }`、`cardPose(tau, boxTop): CardPose`、`holoOffset(cardRotY, time): [number, number]`、`flashOpacity(tau, rarity)`、`titlePose(tau): { visible; opacity; scale }`；`cueSchedule(tier): readonly { cue: OpeningCue; tau: number }[]`、`cuesBetween(from, to, tier): OpeningCue[]`（区间 (from, to]）、`class CueTracker { constructor(tier); advance(tau): OpeningCue[]; skipTo(tau): OpeningCue[] }`
  - `look.ts`：`STAGE_LOOK: Record<BoxTier, { bg; pedestal; ring }>`、`DARK_BG = '#1B1426'`、`stageBackground(tier, dim): string`、`lightLevels(dim): { sun; ambient; environment }`、`hslToHex(h, s, l)`、`linearToSrgb(c)`、`omenColor(rarity, time): string`（`#RRGGBB` 大写）
  - `camera.ts`：`BASE_FOV = 28`、`CAMERA_POSITION = [0, 2.6, 7]`、`CAMERA_TARGET = [0, 0.95, 0]`、`MIN_HALF_WIDTH_TAN = 0.165`、`interface CameraFit { fov; position; target }`、`fitCamera(aspect): CameraFit`

- [ ] **Step 1: 安装 three.js**

Run:
```powershell
npm install three@^0.187.0
npm install -D @types/three@^0.187.0
```
Expected: 两条命令都成功；`package.json` 的 `dependencies` 出现 `"three": "^0.187.0"`，`devDependencies` 出现 `"@types/three": "^0.187.0"`

- [ ] **Step 2: 写失败的测试 tests/three-boundary.test.ts**

```ts
import { describe, expect, it } from 'vitest';

const files = import.meta.glob<string>('../src/three/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
/** 静态 import / export … from：单双引号都认（\3 回引开头的引号），支持多行、import type、CRLF、裸 import 'x'；第 2 组是导入的名字 */
const IMPORT = /^(?:import|export)\s+(type\s+)?(?:([^'";]*?)\s+from\s+)?(['"])([^'"\r\n]+)\3/gm;
/** 动态 import( 和 require( 一律不允许，它们能绕过上面的静态检查 */
const DYNAMIC = /(?<![\w$.])(?:import|require)\s*\(/;

/** 把相对 import 换成相对本测试文件的路径，如 ../src/content/types */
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
  typeOnly: boolean;
  /** 导入的名字（如 `{ mulberry32 }`），裸 import 为空串 */
  names: string;
  spec: string;
}

function specifiers(source: string): Spec[] {
  return [...source.matchAll(IMPORT)].map(m => ({ typeOnly: Boolean(m[1]), names: (m[2] ?? '').replace(/\s+/g, ' ').trim(), spec: m[4]! }));
}

/**
 * src/three 只能 import：three（含 addons / examples/jsm）、src/three 自己、内容数据、
 * engine/rng 的 mulberry32、卡面的纯工具 fonts 和 color，以及卡面模块的类型（必须 import type）
 */
function allowed(target: string, s: Spec): boolean {
  return target === 'three' || target.startsWith('three/addons/') || target.startsWith('three/examples/jsm/')
    || target.startsWith('../src/three/')
    || target === '../src/content' || target.startsWith('../src/content/')
    || (target === '../src/engine/rng' && !s.typeOnly && s.names === '{ mulberry32 }')
    || target === '../src/cards/fonts' || target === '../src/cards/color'
    || (s.typeOnly && target.startsWith('../src/cards/'));
}

describe('3D 模块边界', () => {
  it('src/three 只依赖 three、自己、内容数据、mulberry32、卡面的 fonts / color 和卡面类型', () => {
    const bad: string[] = [];
    let total = 0;
    for (const [file, source] of Object.entries(files)) {
      for (const s of specifiers(source)) {
        total++;
        const target = resolve(file, s.spec);
        if (!allowed(target, s)) bad.push(`${file} → ${s.spec} (${s.typeOnly ? 'type ' : ''}${s.names})`);
      }
    }
    expect(bad).toEqual([]);
    // 防空转：扫描必须真的看到了文件和 import，否则正则坏了也会"通过"
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(4);
    expect(total).toBeGreaterThanOrEqual(6);
  });

  it('src/three 不用动态 import( 和 require(', () => {
    const bad = Object.entries(files)
      .filter(([, source]) => DYNAMIC.test(source))
      .map(([file]) => file);
    expect(bad).toEqual([]);
  });

  it('扫描规则本身：单双引号、多行、import type、导入的名字都能识别', () => {
    const sample = [
      `import * as THREE from 'three';`,
      `import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";`,
      `import {\r\n  mulberry32,\r\n} from '../../engine/rng';`,
      `import type { FaceArt } from "../../cards/render";`,
      `export { cardPose } from './timeline';`,
      `import './opening.css';`,
      `const h = 1; // import x from 'not-at-line-start'`,
    ].join('\n');
    expect(specifiers(sample)).toEqual([
      { typeOnly: false, names: '* as THREE', spec: 'three' },
      { typeOnly: false, names: '{ RoomEnvironment }', spec: 'three/addons/environments/RoomEnvironment.js' },
      { typeOnly: false, names: '{ mulberry32, }', spec: '../../engine/rng' },
      { typeOnly: true, names: '{ FaceArt }', spec: '../../cards/render' },
      { typeOnly: false, names: '{ cardPose }', spec: './timeline' },
      { typeOnly: false, names: '', spec: './opening.css' },
    ]);
  });

  it('规则本身：允许的和不允许的 import', () => {
    const file = '../src/three/opening/stage.ts';
    const check = (line: string) => specifiers(line).map(s => allowed(resolve(file, s.spec), s))[0];
    for (const ok of [
      `import * as THREE from 'three';`,
      `import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';`,
      `import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';`,
      `import { cardPose } from './timeline';`,
      `import { paintBasicFront } from '../textures';`,
      `import type { BoxTier } from '../../content/types';`,
      `import { SERIES } from '../../content';`,
      `import { mulberry32 } from '../../engine/rng';`,
      `import { canvasFont } from '../../cards/fonts';`,
      `import { mix } from '../../cards/color';`,
      `import type { FaceArt } from '../../cards/render';`,
      `import './opening.css';`,
    ]) expect(check(ok), ok).toBe(true);
    for (const bad of [
      `import { readSave } from '../../save/storage';`,
      `import { openBox } from '../../engine/actions';`,
      `import type { SaveState } from '../../engine/state';`,
      `import { cryptoRng } from '../../engine/rng';`,
      `import { mulberry32, cryptoRng } from '../../engine/rng';`,
      `import { getCardFace } from '../../cards/render';`,
      `import { drawText } from '../../cards/paint/common';`,
      `import { render } from 'preact';`,
      `import { useState } from 'preact/hooks';`,
      `import { App } from '../../ui/app';`,
      `import { devResolve } from '../../../dev/devAssets';`,
      `import { Pass } from 'postprocessing';`,
    ]) expect(check(bad), bad).toBe(false);
    for (const s of [`import('three')`, `await import ( "./x" )`, `require('three')`]) expect(DYNAMIC.test(s), s).toBe(true);
    for (const s of [`import a from 'b'`, `foo.import('x')`, `reimport(1)`]) expect(DYNAMIC.test(s), s).toBe(false);
  });
});
```

- [ ] **Step 3: 写失败的测试 tests/three-timeline.test.ts**

```ts
import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { DARK_BG, STAGE_LOOK, hslToHex, lightLevels, omenColor, stageBackground } from '../src/three/opening/look';
import {
  CueTracker, FLASH_PEAK, FRAME_TIME, SHAKE_AMP, TAU_DONE, TAU_FLASH,
  beam, boxShake, cardPose, cueSchedule, cuesBetween, easeOutBack, easeOutCubic, flashOpacity, frameTime,
  halo, holoOffset, idleSway, innerLight, sceneDim, seamGlow, smooth, titlePose,
} from '../src/three/opening/timeline';
import type { OpeningCue } from '../src/three/opening/types';

const RARITIES = ['n', 'r', 'sp'] as const;
/** 在 [a, b] 里每 1/240 秒取一个 τ */
const samples = (a: number, b: number): number[] => Array.from({ length: Math.round((b - a) * 240) + 1 }, (_, i) => a + i / 240);
const maxAbs = (values: number[]): number => Math.max(...values.map(Math.abs));

describe('缓动函数', () => {
  it('smooth 同 smoothstep：两端夹住，中点 0.5', () => {
    expect([smooth(0, 1, -1), smooth(0, 1, 0), smooth(0, 1, 0.5), smooth(0, 1, 1), smooth(0, 1, 2)]).toEqual([0, 0, 0.5, 1, 1]);
    expect(smooth(0.15, 0.9, 0.525)).toBeCloseTo(0.5);
  });

  it('easeOutCubic 0 → 1，easeOutBack 先冲过 1 再回到 1', () => {
    expect([easeOutCubic(0), easeOutCubic(1), easeOutCubic(2)]).toEqual([0, 1, 1]);
    expect(easeOutBack(0)).toBeCloseTo(0);
    expect(easeOutBack(1)).toBeCloseTo(1);
    expect(Math.max(...samples(0, 1).map(easeOutBack))).toBeGreaterThan(1.09);
  });
});

describe('开盒时间轴（设计文档 §5.5）', () => {
  it('场景 0.15 起变暗，0.9 全暗，3.4–4.6 恢复到 45%', () => {
    expect(sceneDim(0)).toBe(0);
    expect(sceneDim(0.15)).toBe(0);
    expect(sceneDim(0.9)).toBe(1);
    expect(sceneDim(TAU_DONE)).toBe(1);
    expect(sceneDim(4.6)).toBeCloseTo(0.45);
    expect(sceneDim(6)).toBeCloseTo(0.45);
  });

  it('0–0.9 摇晃，幅度随稀有度（0.035 / 0.055 / 0.085），0.92 以后不再晃', () => {
    for (const r of RARITIES) {
      expect(maxAbs(samples(0.25, 0.78).map(t => boxShake(t, r).roll))).toBeCloseTo(SHAKE_AMP[r], 2);
      expect(maxAbs(samples(0.92, 4).map(t => boxShake(t, r).roll))).toBe(0);
      expect(maxAbs(samples(0.92, 4).map(t => boxShake(t, r).lift))).toBe(0);
    }
    expect(SHAKE_AMP).toEqual({ n: 0.035, r: 0.055, sp: 0.085 });
    expect(boxShake(0, 'sp')).toEqual({ idleYaw: 1, roll: 0, lift: 0 });
    // 待机转角 0.5 秒内收回
    expect(boxShake(0.5, 'n').idleYaw).toBe(0);
    expect(maxAbs(samples(0, 1).map(t => boxShake(t, 'n').lift))).toBeLessThanOrEqual(0.035);
  });

  it('盒缝漏光 0.05 起亮，1.2 熄灭', () => {
    expect(seamGlow(0.05)).toBe(0);
    expect(seamGlow(0.5)).toBeGreaterThan(0.5);
    expect(seamGlow(1.2)).toBe(0);
    expect(seamGlow(3)).toBe(0);
  });

  it('盒内光 0.95 起亮到 8，3.2–4 降到一半', () => {
    expect(innerLight(0.95)).toBe(0);
    expect(innerLight(1.4)).toBe(8);
    expect(innerLight(3.2)).toBe(8);
    expect(innerLight(4)).toBe(4);
  });

  it('光柱 1.05 起升起（普通款 0.55，稀有和隐藏 0.85），3.1–3.9 减弱到 45%', () => {
    expect(beam(1.05, 'r')).toEqual({ opacity: 0, radius: 0.6, height: 0 });
    expect(beam(1.6, 'n')).toEqual({ opacity: 0.55, radius: 1, height: 1 });
    expect(beam(3.1, 'r').opacity).toBeCloseTo(0.85);
    expect(beam(3.1, 'sp').opacity).toBeCloseTo(0.85);
    expect(beam(3.9, 'sp').opacity).toBeCloseTo(0.85 * 0.45);
  });

  it('光晕 0.9–1.3 从盒缝升到盒顶上方，亮度取光柱和漏光里较亮的', () => {
    expect(halo(0.9, 0, 0).rise).toBe(0);
    expect(halo(1.3, 0, 0).rise).toBe(1);
    expect(halo(1, 0.5, 0.2).opacity).toBeCloseTo(0.45);
    expect(halo(1, 0.1, 0.8).opacity).toBeCloseTo(0.36);
  });

  it('卡片 1.45 起背面朝前从盒顶升起、在卡面内旋转，2.6 飞到镜头前', () => {
    const boxTop = 1.24;
    expect(cardPose(1.44, boxTop).visible).toBe(false);
    const start = cardPose(1.45, boxTop);
    expect(start.visible).toBe(true);
    expect([start.y, start.z, start.scale, start.rise]).toEqual([boxTop - 0.4, 0, 0.55, 0]);
    expect(start.rz).toBeCloseTo(3 * Math.PI);
    const front = cardPose(2.6, boxTop);
    expect(front.y).toBeCloseTo(1.45);
    expect([front.z, front.scale, front.rz]).toEqual([2.4, 1, 0]);
  });

  it('2.75 之前一直背面朝前（ry = π），不提前露出正面', () => {
    for (const t of samples(1.45, 2.75)) {
      expect(cardPose(t, 1.24).ry).toBe(Math.PI);
      expect(cardPose(t, 1.24).flip).toBe(0);
    }
  });

  it('2.75–3.2 回弹翻面：先转过头再回到正面，3.2 正好转完一圈半到 2π', () => {
    const flips = samples(2.75, 3.2).map(t => cardPose(t, 1.24).flip);
    expect(flips[0]).toBe(0);
    expect(Math.max(...flips)).toBeGreaterThan(1.05);
    expect(cardPose(3.2, 1.24).flip).toBeCloseTo(1);
    expect(cardPose(3.2, 1.24).ry).toBeCloseTo(2 * Math.PI);
  });

  it('3.2 以后轻轻浮动，偏离最终姿态不超过一点点', () => {
    for (const t of samples(3.2, 6)) {
      const p = cardPose(t, 1.24);
      expect(Math.abs(p.y - 1.45)).toBeLessThanOrEqual(0.03);
      expect(Math.abs(p.ry - 2 * Math.PI)).toBeLessThanOrEqual(0.2);
      expect(Math.abs(p.rx + 0.2)).toBeLessThanOrEqual(0.05);
    }
  });

  it('翻面闪爆 2.97 达到峰值（0.45 / 0.7 / 0.95），前后 0.22 秒内亮灭', () => {
    expect(FLASH_PEAK).toEqual({ n: 0.45, r: 0.7, sp: 0.95 });
    for (const r of RARITIES) {
      expect(flashOpacity(TAU_FLASH, r)).toBeCloseTo(FLASH_PEAK[r]);
      expect(flashOpacity(2.74, r)).toBe(0);
      expect(flashOpacity(2.86, r)).toBeCloseTo(FLASH_PEAK[r] / 2);
      expect(flashOpacity(3.2, r)).toBe(0);
      expect(flashOpacity(3.6, r)).toBe(0);
    }
  });

  it('结果标题 2.97 之后出现，0.3 秒淡入，回弹放大到 1 倍', () => {
    expect(titlePose(TAU_FLASH)).toEqual({ visible: false, opacity: 0, scale: 0.6 });
    expect(titlePose(2.98).visible).toBe(true);
    expect(titlePose(3.27).opacity).toBeCloseTo(1);
    expect(titlePose(3.6)).toEqual({ visible: true, opacity: 1, scale: 1 });
    expect(Math.max(...samples(2.98, 3.32).map(t => titlePose(t).scale))).toBeGreaterThan(1);
  });

  it('待机摆动和镭射偏移只由时钟决定', () => {
    expect(idleSway(FRAME_TIME, 0).yaw).toBeCloseTo(Math.sin(0.84) * 0.42);
    expect(idleSway(0, Math.PI / 2)).toEqual({ yaw: 0.42, bob: Math.sin(Math.PI / 2) * 0.008 });
    expect(holoOffset(Math.PI, 2)).toEqual([Math.PI * 0.25 + 0.1, 0.06]);
  });

  it('截图帧时钟：time = 1.2 + τ，待机帧按 τ = 0；给了 time 就用它', () => {
    expect(frameTime(null)).toBe(FRAME_TIME);
    expect(frameTime(0.6)).toBeCloseTo(1.8);
    expect(frameTime(2, 5)).toBe(5);
  });
});

describe('触感时刻', () => {
  it('摇晃 0、豪华盒开锁 0.5、翻面闪爆 2.97', () => {
    expect(cueSchedule('basic')).toEqual([{ cue: 'shake', tau: 0 }, { cue: 'flash', tau: 2.97 }]);
    expect(cueSchedule('premium')).toEqual([{ cue: 'shake', tau: 0 }, { cue: 'flash', tau: 2.97 }]);
    expect(cueSchedule('deluxe')).toEqual([{ cue: 'shake', tau: 0 }, { cue: 'unlock', tau: 0.5 }, { cue: 'flash', tau: 2.97 }]);
  });

  it('cuesBetween 取左开右闭区间', () => {
    expect(cuesBetween(-Infinity, 0, 'deluxe')).toEqual(['shake']);
    expect(cuesBetween(0, 0.5, 'deluxe')).toEqual(['unlock']);
    expect(cuesBetween(0.5, 2.97, 'deluxe')).toEqual(['flash']);
    expect(cuesBetween(0, 4, 'basic')).toEqual(['flash']);
    expect(cuesBetween(2.97, 9, 'deluxe')).toEqual([]);
  });

  it('按 60 帧逐帧前进：每个时刻正好发一次，按顺序', () => {
    for (const tier of ['basic', 'premium', 'deluxe'] as const) {
      const tracker = new CueTracker(tier);
      const fired: OpeningCue[] = [];
      for (let f = 0; f <= 300; f++) fired.push(...tracker.advance(f / 60));
      expect(fired).toEqual(cueSchedule(tier).map(c => c.cue));
    }
  });

  it('τ 不前进（暂停、同一帧画两次）不会重复发', () => {
    const tracker = new CueTracker('deluxe');
    expect(tracker.advance(0)).toEqual(['shake']);
    expect(tracker.advance(0)).toEqual([]);
    expect(tracker.advance(0.6)).toEqual(['unlock']);
    expect(tracker.advance(0.4)).toEqual([]);
  });

  it('跳过：中间的开锁不补发，只发翻面闪爆，之后也不再发', () => {
    const tracker = new CueTracker('deluxe');
    expect(tracker.advance(0)).toEqual(['shake']);
    expect(tracker.advance(0.2)).toEqual([]);
    expect(tracker.skipTo(TAU_FLASH)).toEqual(['flash']);
    expect(tracker.advance(3)).toEqual([]);
    expect(tracker.advance(5)).toEqual([]);
    expect(tracker.skipTo(TAU_FLASH)).toEqual([]);
  });
});

describe('舞台配色', () => {
  it('三档舞台底色和展台色同原型，只有豪华盒展台带金圈', () => {
    expect(STAGE_LOOK).toEqual({
      basic: { bg: '#F6F1EA', pedestal: '#E6DCCB', ring: false },
      premium: { bg: '#E6F6F3', pedestal: '#C6E9E3', ring: false },
      deluxe: { bg: '#ECE8F8', pedestal: '#3B356E', ring: true },
    });
  });

  it('变暗时背景在 sRGB 里混向深紫，最多 90%', () => {
    expect(stageBackground('basic', 0)).toBe('#F6F1EA');
    expect(stageBackground('basic', 1)).toBe('#312A3A');
    expect(stageBackground('deluxe', 0)).toBe('#ECE8F8');
    expect(DARK_BG).toBe('#1B1426');
  });

  it('变暗时灯光减弱', () => {
    expect(lightLevels(0)).toEqual({ sun: 1.7, ambient: 0.5, environment: 0.55 });
    const dark = lightLevels(1);
    expect(dark.sun).toBeCloseTo(0.68);
    expect(dark.ambient).toBeCloseTo(0.2);
    expect(dark.environment).toBeCloseTo(0.275);
  });

  it('hslToHex 同 CSS hsl()', () => {
    expect(hslToHex(0, 1, 0.5)).toBe('#FF0000');
    expect(hslToHex(1 / 3, 1, 0.5)).toBe('#00FF00');
    expect(hslToHex(2 / 3, 1, 0.5)).toBe('#0000FF');
    expect(hslToHex(0, 0, 1)).toBe('#FFFFFF');
    expect(hslToHex(1.25, 1, 0.5)).toBe(hslToHex(0.25, 1, 0.5));
  });

  it('预兆色：普通款暖白、稀有款金色、隐藏款彩虹（色相随时钟转）', () => {
    expect(omenColor('n', 3)).toBe('#FFF1D6');
    expect(omenColor('r', 3)).toBe('#FFC53D');
    expect(omenColor('sp', 0)).toBe('#FB9090');
    expect(omenColor('sp', 1)).not.toBe(omenColor('sp', 2));
  });

  it('隐藏款彩虹和原型一样：three 的 setHSL（线性）显示出来的颜色', () => {
    for (const time of [0, 0.7, 1, 2.2, 4.1]) {
      const proto = new Color().setHSL((time * 0.35) % 1, 0.9, 0.62);
      expect(omenColor('sp', time)).toBe(`#${proto.getHexString().toUpperCase()}`);
    }
  });
});
```

- [ ] **Step 4: 写失败的测试 tests/three-camera.test.ts**

```ts
import { Object3D, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BASE_FOV, CAMERA_POSITION, CAMERA_TARGET, fitCamera } from '../src/three/opening/camera';
import { cardPose } from '../src/three/opening/timeline';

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
```

- [ ] **Step 5: 运行测试确认失败**

Run: `npx vitest run tests/three-boundary.test.ts tests/three-timeline.test.ts tests/three-camera.test.ts`
Expected: FAIL。`three-timeline` 报 `Cannot find module '../src/three/opening/look'`，`three-camera` 报 `Cannot find module '../src/three/opening/camera'`；`three-boundary` 的第一个测试失败（扫描到 0 个文件，`expected 0 to be greater than or equal to 4`），另外 3 个通过

- [ ] **Step 6: 写 src/three/opening/types.ts**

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

export interface OpeningRun {
  /** τ ≥ 3.4（界面该显示按钮了）时完成；被 reset、下一次开盒或 dispose 打断时也完成 */
  done: Promise<void>;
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
  /** 换成某一档、某个系列的待机盒子（在展台上轻轻摆动） */
  setBox(tier: BoxTier, series: OpeningSeries): void;
  /** 播放一次开盒；正在播的上一次直接结束 */
  playOpening(params: OpeningParams): OpeningRun;
  /** 回到待机的盒子 */
  reset(): void;
  /** 暂停时不渲染，开盒的 τ 也不前进 */
  setPaused(paused: boolean): void;
  /** 截图用：只画这一帧。时间相关的效果全部由 τ、time 和固定种子决定；之后渲染循环不再画，直到下一次 setBox、playOpening 或 reset */
  renderFrame(frame: IdleFrame | RunFrame): void;
  /** 卡片当前在舞台上占的矩形；没有卡片时为 null。开发页显示卡面分辨率用 */
  debugCardRect(): ScreenRect | null;
  dispose(): void;
}
```

- [ ] **Step 7: 写 src/three/opening/timeline.ts**

```ts
import type { BoxTier, Rarity } from '../../content/types';
import type { OpeningCue } from './types';

/**
 * 开盒时间轴（设计文档 §5.5，数值全部来自原型 box-v2.html）。τ 是开盒后的秒数，time 是舞台时钟（待机摆动、
 * 宝石呼吸、彩虹色相这些一直在动的效果用它）。这里只算数字，3D 场景和 2D 降级都照着用
 */

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** 同 GLSL smoothstep */
export function smooth(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

export const easeOutCubic = (x: number): number => 1 - Math.pow(1 - clamp01(x), 3);

/** 回弹缓动：先冲过 1 再回到 1（两端精确取 0 和 1，翻面前卡片的转角正好是 π） */
export function easeOutBack(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/** 豪华盒开锁（宝石一闪 +「咔哒」） */
export const TAU_UNLOCK = 0.5;
/** 卡片从盒里升起 */
export const TAU_CARD = 1.45;
/** 翻面闪爆、结果标题出现；skip() 跳到这里 */
export const TAU_FLASH = 2.97;
/** 动画结束，界面显示按钮（done 完成） */
export const TAU_DONE = 3.4;
/** 场景亮度恢复完，之后卡片停在最终姿态轻轻浮动 */
export const TAU_SETTLED = 4.6;

/** 开盒时 τ 每帧最多前进这么多秒：卡顿或切回前台时动画从原处继续，不会一下跳到结尾 */
export const MAX_STEP = 0.1;

/** 截图帧的时钟：time = FRAME_TIME + τ（待机帧 τ 按 0 算）；粒子用固定种子 */
export const FRAME_TIME = 1.2;
export const FRAME_SEED = 7;

export function frameTime(tau: number | null, time?: number): number {
  return time ?? FRAME_TIME + Math.max(0, tau ?? 0);
}

/** 摇晃幅度（弧度）随稀有度 */
export const SHAKE_AMP: Record<Rarity, number> = { n: 0.035, r: 0.055, sp: 0.085 };
/** 翻面闪爆的峰值不透明度 */
export const FLASH_PEAK: Record<Rarity, number> = { n: 0.45, r: 0.7, sp: 0.95 };

/** 待机：绕竖轴来回转（弧度）和上下轻浮（世界单位） */
export function idleSway(time: number, phase: number): { yaw: number; bob: number } {
  return { yaw: Math.sin(time * 0.7 + phase) * 0.42, bob: Math.sin(time * 2 + phase) * 0.008 };
}

/** 场景变暗程度 0–1：0.15 起变暗，3.4–4.6 恢复到 45% */
export function sceneDim(tau: number): number {
  return smooth(0.15, 0.9, tau) * (1 - 0.55 * smooth(TAU_DONE, TAU_SETTLED, tau));
}

/** 摇晃：待机转角还保留多少、绕 z 轴的摆角、上跳高度 */
export function boxShake(tau: number, rarity: Rarity): { idleYaw: number; roll: number; lift: number } {
  const env = smooth(0, 0.25, tau) * (1 - smooth(0.78, 0.92, tau));
  return {
    idleYaw: 1 - smooth(0, 0.5, tau),
    roll: Math.sin(tau * 42) * SHAKE_AMP[rarity] * env,
    lift: Math.abs(Math.sin(tau * 21)) * 0.035 * env,
  };
}

/** 盒缝漏光的不透明度：0.05–0.5 亮起、带闪烁，0.95–1.2 熄灭 */
export function seamGlow(tau: number): number {
  return smooth(0.05, 0.5, tau) * (1 - smooth(0.95, 1.2, tau)) * (0.75 + 0.25 * Math.sin(tau * 18));
}

/** 盒内点光源强度 */
export function innerLight(tau: number): number {
  return smooth(0.95, 1.4, tau) * (1 - 0.5 * smooth(3.2, 4, tau)) * 8;
}

/** 光柱：不透明度、半径缩放、高度缩放 */
export function beam(tau: number, rarity: Rarity): { opacity: number; radius: number; height: number } {
  const bk = smooth(1.05, 1.6, tau);
  return { opacity: bk * (1 - 0.55 * smooth(3.1, 3.9, tau)) * (rarity === 'n' ? 0.55 : 0.85), radius: 0.6 + 0.4 * bk, height: bk };
}

/** 光柱转速（弧度） */
export const beamSpin = (time: number): number => time * 0.8;

/** 光晕：rise 是从盒缝升到盒顶上方的进度，亮度跟光柱和漏光走 */
export function halo(tau: number, beamOpacity: number, glowOpacity: number): { rise: number; opacity: number } {
  return { rise: smooth(0.9, 1.3, tau), opacity: Math.max(beamOpacity * 0.9, glowOpacity * 0.45) };
}

export interface CardPose {
  visible: boolean;
  /** 升起进度 0–1（2D 降级用） */
  rise: number;
  /** 翻面进度：0 背面朝前，1 正面朝前；回弹时会略超过 1 */
  flip: number;
  /** 世界坐标位置、欧拉角（XYZ 顺序）、缩放 */
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
}

/** 卡片升起后停在镜头前的位置（世界坐标）；翻面的那团粒子也在这里炸开 */
export const CARD_REST: readonly [number, number, number] = [0, 1.45, 2.4];

/**
 * 卡片：1.45 起背面朝前从盒里升起（只在卡面内旋转 3 圈半，不提前露出正面）、飞到镜头前；
 * 2.75–3.2 回弹翻面；3.2 以后轻轻浮动。boxTop 是盒顶的世界高度
 */
export function cardPose(tau: number, boxTop: number): CardPose {
  const k = easeOutCubic((tau - TAU_CARD) / 1.15);
  const fl = smooth(3.2, 3.7, tau);
  const start = boxTop - 0.4;
  const flip = easeOutBack((tau - 2.75) / 0.45);
  return {
    visible: tau >= TAU_CARD,
    rise: k,
    flip,
    x: CARD_REST[0],
    y: start + (CARD_REST[1] - start) * k + Math.sin((tau - 3.2) * 2) * 0.03 * fl,
    z: CARD_REST[2] * k,
    rx: -0.2 + Math.sin((tau - 3.2) * 1.1) * 0.05 * fl,
    ry: Math.PI + flip * Math.PI + Math.sin((tau - 3.2) * 1.3) * 0.2 * fl,
    rz: (1 - k) * 3 * Math.PI,
    scale: 0.55 + 0.45 * k,
  };
}

/** 镭射贴图的偏移：跟着卡片转角和时钟慢慢流动 */
export function holoOffset(cardRotY: number, time: number): [number, number] {
  return [cardRotY * 0.25 + time * 0.05, time * 0.03];
}

/** 翻面闪爆：2.97 前后 0.22 秒线性亮起又熄灭 */
export function flashOpacity(tau: number, rarity: Rarity): number {
  return Math.max(0, 1 - Math.abs(tau - TAU_FLASH) / 0.22) * FLASH_PEAK[rarity];
}

/** 结果标题：2.97 之后 0.3 秒淡入、0.35 秒从 0.6 倍回弹放大到 1 倍 */
export function titlePose(tau: number): { visible: boolean; opacity: number; scale: number } {
  if (tau <= TAU_FLASH) return { visible: false, opacity: 0, scale: 0.6 };
  return { visible: true, opacity: clamp01((tau - TAU_FLASH) / 0.3), scale: 0.6 + 0.4 * easeOutBack((tau - TAU_FLASH) / 0.35) };
}

/** 每一档的触感时刻：摇晃开始、豪华盒开锁、翻面闪爆 */
export function cueSchedule(tier: BoxTier): readonly { cue: OpeningCue; tau: number }[] {
  return [
    { cue: 'shake', tau: 0 },
    ...(tier === 'deluxe' ? [{ cue: 'unlock' as const, tau: TAU_UNLOCK }] : []),
    { cue: 'flash', tau: TAU_FLASH },
  ];
}

/** (from, to] 区间里经过的时刻 */
export function cuesBetween(from: number, to: number, tier: BoxTier): OpeningCue[] {
  return cueSchedule(tier).filter(c => c.tau > from && c.tau <= to).map(c => c.cue);
}

/** 一次开盒的触感时刻：每个只发一次；跳过时中间的时刻不补发，只补翻面闪爆 */
export class CueTracker {
  private last = -Infinity;
  private readonly fired = new Set<OpeningCue>();
  private readonly tier: BoxTier;

  constructor(tier: BoxTier) {
    this.tier = tier;
  }

  /** τ 前进到 tau：返回这次该发的时刻 */
  advance(tau: number): OpeningCue[] {
    if (tau <= this.last) return [];
    const due = cuesBetween(this.last, tau, this.tier).filter(c => !this.fired.has(c));
    for (const c of due) this.fired.add(c);
    this.last = tau;
    return due;
  }

  /** 跳到 tau：tau 之前没发的时刻作废，正好在 tau 的照常发 */
  skipTo(tau: number): OpeningCue[] {
    for (const c of cueSchedule(this.tier)) if (c.tau < tau) this.fired.add(c.cue);
    return this.advance(tau);
  }
}
```

- [ ] **Step 8: 写 src/three/opening/look.ts**

```ts
import { mix } from '../../cards/color';
import type { BoxTier, Rarity } from '../../content/types';

/** 每一档的舞台：背景色、展台颜色、展台金圈（只有豪华盒有） */
export const STAGE_LOOK: Record<BoxTier, { bg: string; pedestal: string; ring: boolean }> = {
  basic: { bg: '#F6F1EA', pedestal: '#E6DCCB', ring: false },
  premium: { bg: '#E6F6F3', pedestal: '#C6E9E3', ring: false },
  deluxe: { bg: '#ECE8F8', pedestal: '#3B356E', ring: true },
};

/** 开盒时背景变暗的目标色 */
export const DARK_BG = '#1B1426';

/** 变暗 dim（0–1）时的背景色：在 sRGB 里从舞台底色混向深紫，最多混到 90% */
export function stageBackground(tier: BoxTier, dim: number): string {
  return mix(DARK_BG, STAGE_LOOK[tier].bg, dim * 0.9);
}

/** 变暗时的灯光：平行光、环境光、环境贴图强度 */
export function lightLevels(dim: number): { sun: number; ambient: number; environment: number } {
  return { sun: 1.7 * (1 - 0.6 * dim), ambient: 0.5 * (1 - 0.6 * dim), environment: 0.55 * (1 - 0.5 * dim) };
}

const hex2 = (v: number): string => Math.round(Math.min(255, Math.max(0, v * 255))).toString(16).padStart(2, '0');

/** HSL（0–1）→ RGB（0–1），同 CSS hsl() */
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 1) + 1) % 1;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + hue * 12) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

const toHex = ([r, g, b]: readonly number[]): string => `#${hex2(r!)}${hex2(g!)}${hex2(b!)}`.toUpperCase();

/** HSL（0–1）→ #RRGGBB，同 CSS hsl() */
export function hslToHex(h: number, s: number, l: number): string {
  return toHex(hslToRgb(h, s, l));
}

/** 线性亮度 → sRGB 编码 */
export function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/**
 * 预兆色（盒缝漏光、盒内光、光柱、光晕）：暖白 = 普通款，金 = 稀有款，彩虹 = 隐藏款（色相随时钟转）。
 * 原型的彩虹色用 three 的 setHSL，HSL 算出的是线性值；这里换成同一个颜色的 sRGB 写法，3D 和 2D 都直接用
 */
export function omenColor(rarity: Rarity, time: number): string {
  if (rarity === 'sp') return toHex(hslToRgb((time * 0.35) % 1, 0.9, 0.62).map(linearToSrgb));
  return rarity === 'r' ? '#FFC53D' : '#FFF1D6';
}
```

- [ ] **Step 9: 写 src/three/opening/camera.ts**

```ts
/** 原型舞台（约 400×440）的相机：竖直视角 28°，从斜上方看展台 */
export const BASE_FOV = 28;
export const CAMERA_POSITION: readonly [number, number, number] = [0, 2.6, 7.0];
export const CAMERA_TARGET: readonly [number, number, number] = [0, 0.95, 0];

/**
 * 水平方向至少要看到的半宽（视角一半的正切）。原型舞台在这个值以上；竖屏手机（宽高比 0.46–0.75）
 * 按它加大竖直视角，盒子和翻面后的卡片左右都不出画
 */
export const MIN_HALF_WIDTH_TAN = 0.165;

export interface CameraFit {
  /** 竖直视角（度） */
  fov: number;
  position: readonly [number, number, number];
  target: readonly [number, number, number];
}

/** 按舞台宽高比定相机：宽舞台用原型视角，窄舞台加大竖直视角保住水平视野 */
export function fitCamera(aspect: number): CameraFit {
  const needed = (2 * Math.atan(MIN_HALF_WIDTH_TAN / Math.max(aspect, 0.01)) * 180) / Math.PI;
  return { fov: Math.max(BASE_FOV, needed), position: CAMERA_POSITION, target: CAMERA_TARGET };
}
```

- [ ] **Step 10: 运行测试确认通过**

Run: `npx vitest run tests/three-boundary.test.ts tests/three-timeline.test.ts tests/three-camera.test.ts`
Expected: PASS（50 个测试：边界 4 个、时间轴 27 个、相机 19 个）

- [ ] **Step 11: 全量测试和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 331 个测试）；类型检查退出码 0

- [ ] **Step 12: 提交**

```powershell
git add package.json package-lock.json src/three tests/three-boundary.test.ts tests/three-timeline.test.ts tests/three-camera.test.ts
git commit -m "feat: three.js, boundary test, pure opening timeline and camera fit"
```

---

### Task 3: 盒面贴图画家

**Files:**
- Create: `src/three/opening/textures.ts`
- Test: `tests/three-textures.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `OpeningSeries`；`src/cards/color.ts` 的 `lighten(hex, amount)`、`rgba(hex, alpha)`；`src/cards/fonts.ts` 的 `canvasFont(weight, size, family?)`；`src/engine/rng.ts` 的 `mulberry32(seed)`；`tests/canvas-fake.ts` 的 `fakeCanvas(w, h)`（返回 `{ canvas, fake }`）、`expectHygiene(fake)`、`fake.texts()`、`fake.calls`
- Produces:
  - `type TextureName = 'basicFront' | 'basicSide' | 'basicLidTop' | 'basicLidSide' | 'premiumBody' | 'premiumEmblem' | 'deluxeEmblem' | 'spark' | 'beam' | 'holo' | 'fallbackBox'`
  - `TEXTURE_SIZE: Record<TextureName, readonly [number, number]>`、`BRAND = '萌爪卡盒'`、`BRAND_LATIN = 'MENGZHUA KAHE'`
  - 画家（都是 `(ctx: CanvasRenderingContext2D, …) => void`，只在自己的尺寸里画、开头 save 结尾 restore）：`paintBasicFront(ctx, series)`、`paintBasicSide(ctx, series)`、`paintBasicLidTop(ctx, series)`、`paintBasicLidSide(ctx, series)`、`paintPremiumBody(ctx)`、`paintPremiumEmblem(ctx, series)`、`paintDeluxeEmblem(ctx, series)`、`paintSpark(ctx)`、`paintBeam(ctx)`、`paintHolo(ctx)`、`paintFallbackBox(ctx, tier, series)`
  - `FALLBACK_LID: Record<BoxTier, { split: number; origin: number }>`（2D 盒子图里盖子的下沿和转动中心，画布像素）
  - `SERIES_TEXTURES: Record<BoxTier, readonly TextureName[]>`（随系列变的贴图）、`paintTexture(ctx, name, tier, series)`（按名字分派）

- [ ] **Step 1: 写失败的测试 tests/three-textures.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { SERIES } from '../src/content';
import { BOX_TIERS, type BoxTier } from '../src/content/types';
import {
  BRAND, BRAND_LATIN, SERIES_TEXTURES, TEXTURE_SIZE, paintBasicFront, paintBasicLidSide, paintFallbackBox, paintTexture,
  type TextureName,
} from '../src/three/opening/textures';
import type { OpeningSeries } from '../src/three/opening/types';
import { expectHygiene, fakeContext, type FakeContext } from './canvas-fake';

const series = (id: string): OpeningSeries => {
  const s = SERIES.find(x => x.id === id)!;
  return { name: s.name, color: s.color, colorDark: s.colorDark };
};
const ORANGE = series('cat-orange');
const RAGDOLL = series('cat-ragdoll');
const ALL = SERIES.map(s => series(s.id));
const NAMES = Object.keys(TEXTURE_SIZE) as TextureName[];

function paint(name: TextureName, tier: BoxTier, s: OpeningSeries): FakeContext {
  const fake = fakeContext();
  paintTexture(fake.ctx, name, tier, s);
  return fake;
}

const joined = (fake: FakeContext) => fake.texts().join('');
const styles = (fake: FakeContext) => fake.calls.filter(c => c.op === 'set:fillStyle' || c.op === 'set:strokeStyle').map(c => c.args[0]);

describe('盒子贴图画家', () => {
  it.each(NAMES)('%s：save / restore 成对，画完绘图状态回到默认，只在自己的尺寸里画', name => {
    for (const tier of BOX_TIERS) {
      const fake = paint(name, tier, ORANGE);
      expectHygiene(fake);
      const [w, h] = TEXTURE_SIZE[name];
      // 开头先裁到自己的尺寸
      expect(fake.calls.slice(0, 4).map(c => c.op)).toEqual(['save', 'beginPath', 'rect', 'clip']);
      expect(fake.calls[2]!.args).toEqual([0, 0, w, h]);
    }
  });

  it('普通盒正面：大问号、「普通盒」、系列名 · 萌爪卡盒；腰封用系列主色，徽章用系列深色', () => {
    for (const s of ALL) {
      const fake = fakeContext();
      paintBasicFront(fake.ctx, s);
      expect(fake.texts()).toEqual(['?', '普通盒', `${s.name} · ${BRAND}`]);
      expect(styles(fake)).toEqual(expect.arrayContaining([s.color, s.colorDark]));
    }
  });

  it('普通盒盖侧：品牌名「萌爪卡盒 · MENGZHUA KAHE」逐字画（带字间距）', () => {
    const fake = fakeContext();
    paintBasicLidSide(fake.ctx, ORANGE);
    expect(joined(fake)).toBe(`${BRAND} · ${BRAND_LATIN}`);
    expect(fake.texts().length).toBe([...`${BRAND} · ${BRAND_LATIN}`].length);
    expect(styles(fake)[0]).toBe(ORANGE.colorDark);
  });

  it('精品盒、豪华盒徽章印「精品盒」「豪华盒」和系列名', () => {
    for (const s of ALL) {
      expect(paint('premiumEmblem', 'premium', s).texts()).toEqual(['?', '精品盒', `${s.name} · ${BRAND}`]);
      expect(paint('deluxeEmblem', 'deluxe', s).texts()).toEqual(['豪华盒', `${s.name} · ${BRAND}`]);
    }
  });

  it('所有贴图都不再出现原型的占位品牌「萌宠盲盒 / PET BOX」', () => {
    for (const name of NAMES) for (const tier of BOX_TIERS) {
      const text = joined(paint(name, tier, ORANGE));
      expect(text).not.toMatch(/萌宠|PET/);
    }
  });

  it('光点、光柱、镭射、精品盒盒身不画字', () => {
    for (const name of ['spark', 'beam', 'holo', 'premiumBody', 'basicSide'] as const) {
      const texts = paint(name, 'basic', ORANGE).texts();
      expect(texts.every(t => t === '?'), name).toBe(true);
    }
    expect(paint('holo', 'basic', ORANGE).texts()).toEqual([]);
  });

  it('镭射的亮点用固定种子：画两次完全一样', () => {
    expect(JSON.stringify(paint('holo', 'basic', ORANGE).calls)).toBe(JSON.stringify(paint('holo', 'basic', RAGDOLL).calls));
    expect(paint('holo', 'basic', ORANGE).calls.filter(c => c.op === 'arc').length).toBe(60);
  });

  it('SERIES_TEXTURES 正好列出随系列变的贴图：换系列时只有它们（和 2D 降级的盒子）画得不一样', () => {
    const bySeries = new Set(Object.values(SERIES_TEXTURES).flat());
    for (const name of NAMES) {
      const calls = (s: OpeningSeries) => JSON.stringify(paint(name, 'basic', s).calls);
      expect(calls(ORANGE) !== calls(RAGDOLL), name).toBe(name === 'fallbackBox' || bySeries.has(name));
    }
    // 每档只列自己的贴图
    expect(SERIES_TEXTURES).toEqual({
      basic: ['basicFront', 'basicSide', 'basicLidTop', 'basicLidSide'],
      premium: ['premiumEmblem'],
      deluxe: ['deluxeEmblem'],
    });
  });

  it('2D 降级的盒子：每档拼出自己的盒面，写着档位名和系列名', () => {
    const TIER_NAME: Record<BoxTier, string> = { basic: '普通盒', premium: '精品盒', deluxe: '豪华盒' };
    for (const tier of BOX_TIERS) {
      for (const s of ALL) {
        const fake = fakeContext();
        paintFallbackBox(fake.ctx, tier, s);
        expectHygiene(fake);
        expect(fake.texts()).toEqual(expect.arrayContaining([TIER_NAME[tier], `${s.name} · ${BRAND}`]));
      }
    }
    // 普通盒的盖侧品牌也在
    expect(joined(paint('fallbackBox', 'basic', ORANGE))).toContain(`${BRAND} · ${BRAND_LATIN}`);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/three-textures.test.ts`
Expected: FAIL，报 `Cannot find module '../src/three/opening/textures'`

- [ ] **Step 3: 写 src/three/opening/textures.ts**

```ts
import { lighten, rgba } from '../../cards/color';
import { canvasFont } from '../../cards/fonts';
import type { BoxTier } from '../../content/types';
import { mulberry32 } from '../../engine/rng';
import type { OpeningSeries } from './types';

/**
 * 盒子和特效贴图的 Canvas 2D 画家（原型 box-v2.html 的 buildTextures，不含卡面和卡背）。
 * 每个画家只在自己的尺寸（TEXTURE_SIZE）里画，开头 save、结尾 restore；3D 贴图和 2D 降级的盒子都用它们
 */
export type TextureName =
  | 'basicFront' | 'basicSide' | 'basicLidTop' | 'basicLidSide'
  | 'premiumBody' | 'premiumEmblem' | 'deluxeEmblem'
  | 'spark' | 'beam' | 'holo' | 'fallbackBox';

export const TEXTURE_SIZE: Record<TextureName, readonly [number, number]> = {
  basicFront: [512, 563],
  basicSide: [512, 563],
  basicLidTop: [512, 512],
  basicLidSide: [512, 102],
  premiumBody: [512, 512],
  premiumEmblem: [512, 512],
  deluxeEmblem: [512, 512],
  spark: [64, 64],
  beam: [8, 256],
  holo: [256, 256],
  fallbackBox: [512, 640],
};

/** 盒面上的品牌（设计文档 §5.1：原型的「萌宠盲盒 / PET BOX」统一改成「萌爪卡盒」，拉丁字同卡背） */
export const BRAND = '萌爪卡盒';
export const BRAND_LATIN = 'MENGZHUA KAHE';

const CREAM = '#FBF6EE';
const MINT = '#9ADCD3';
const LEATHER = '#2A2462';
const GOLD_METAL = '#F2C14E';
const SATIN = '#F6A9BD';
const GEM = '#FF4FA3';

type Ctx = CanvasRenderingContext2D;

interface LabelStyle {
  size: number;
  weight: number;
  color: string | CanvasGradient;
  /** 字间距（像素），有字间距时逐字画 */
  spacing?: number;
  /** 放不下时按 1px 缩小字号，最小到 size 的 60% */
  maxWidth?: number;
}

function labelWidth(ctx: Ctx, text: string, spacing: number): number {
  if (!spacing) return ctx.measureText(text).width;
  const chars = [...text];
  return chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1);
}

/** 以 (x, y) 为中心画一行字 */
function label(ctx: Ctx, text: string, x: number, y: number, s: LabelStyle): void {
  const spacing = s.spacing ?? 0;
  let size = s.size;
  ctx.font = canvasFont('sans', size, s.weight);
  while (s.maxWidth !== undefined && size > s.size * 0.6 && labelWidth(ctx, text, spacing) > s.maxWidth) {
    size -= 1;
    ctx.font = canvasFont('sans', size, s.weight);
  }
  const width = labelWidth(ctx, text, spacing);
  ctx.fillStyle = s.color;
  ctx.textBaseline = 'middle';
  if (!spacing) {
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y);
    return;
  }
  ctx.textAlign = 'left';
  let cx = x - width / 2;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** 四角星（加进当前路径，不 beginPath） */
function sparklePath(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
}

function sparkle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  sparklePath(ctx, x, y, r);
  ctx.fill();
}

/** 原型的金色渐变：从上到下浅金 → 金 → 深金 */
function goldGradient(ctx: Ctx, h = 512): CanvasGradient {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#FFF6CC');
  g.addColorStop(0.45, '#F5CE62');
  g.addColorStop(1, '#D79A2B');
  return g;
}

/** 开始画一张贴图：save + 裁到自己的尺寸 */
function begin(ctx: Ctx, name: TextureName): readonly [number, number] {
  const size = TEXTURE_SIZE[name];
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, size[0], size[1]);
  ctx.clip();
  return size;
}

/** 普通盒的系列色：腰封用主色，问号徽章、盖侧色带、盖顶问号用深色（白字在 4 个系列上都清楚） */
function basicColors(series: OpeningSeries): { band: string; ink: string } {
  return { band: series.color, ink: series.colorDark };
}

/** 普通盒下半截的波浪腰封 */
function waveBand(ctx: Ctx, w: number, h: number, y0: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, y0);
  for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y0 + Math.sin((x / w) * Math.PI * 3) * 10);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
}

/** 普通盒正面：米白纸盒、系列色波浪腰封、大问号、「普通盒」和系列名 */
export function paintBasicFront(ctx: Ctx, series: OpeningSeries): void {
  const [w, h] = begin(ctx, 'basicFront');
  const c = basicColors(series);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  waveBand(ctx, w, h, 360, c.band);
  ctx.fillStyle = c.ink;
  circle(ctx, 256, 240, 104);
  ctx.fill();
  label(ctx, '?', 256, 250, { size: 150, weight: 900, color: '#FFFFFF' });
  ctx.fillStyle = c.band;
  sparkle(ctx, 120, 150, 22);
  sparkle(ctx, 400, 300, 16);
  label(ctx, '普通盒', 256, 432, { size: 46, weight: 900, color: '#FFFFFF' });
  label(ctx, `${series.name} · ${BRAND}`, 256, 492, { size: 22, weight: 700, color: 'rgba(255, 255, 255, 0.92)', maxWidth: 440 });
  ctx.restore();
}

/** 普通盒侧面：腰封 + 淡淡的问号花纹 */
export function paintBasicSide(ctx: Ctx, series: OpeningSeries): void {
  const [w, h] = begin(ctx, 'basicSide');
  const c = basicColors(series);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  waveBand(ctx, w, h, 360, c.band);
  for (let i = 0; i < 6; i++) {
    label(ctx, '?', 70 + (i % 3) * 186, 160 + Math.floor(i / 3) * 120, { size: 70, weight: 900, color: rgba(c.ink, 0.16) });
  }
  ctx.restore();
}

/** 普通盒盖顶：系列色圆角框 + 大问号 */
export function paintBasicLidTop(ctx: Ctx, series: OpeningSeries): void {
  const [w, h] = begin(ctx, 'basicLidTop');
  const c = basicColors(series);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = c.band;
  ctx.lineWidth = 14;
  roundRect(ctx, 30, 30, w - 60, h - 60, 30);
  ctx.stroke();
  label(ctx, '?', w / 2, h / 2 + 8, { size: 230, weight: 900, color: c.ink });
  ctx.restore();
}

/** 普通盒盖侧：深色色带 + 品牌名 */
export function paintBasicLidSide(ctx: Ctx, series: OpeningSeries): void {
  const [w, h] = begin(ctx, 'basicLidSide');
  ctx.fillStyle = basicColors(series).ink;
  ctx.fillRect(0, 0, w, h);
  label(ctx, `${BRAND} · ${BRAND_LATIN}`, w / 2, h / 2 + 2, { size: 30, weight: 800, color: '#FFFFFF', spacing: 6, maxWidth: 470 });
  ctx.restore();
}

/** 精品盒盒身：薄荷底 + 同色星星暗纹（不随系列变） */
export function paintPremiumBody(ctx: Ctx): void {
  const [w, h] = begin(ctx, 'premiumBody');
  ctx.fillStyle = MINT;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let y = 32, row = 0; y < h + 64; y += 64, row++) {
    for (let x = (row % 2) * 32; x < w + 64; x += 64) sparkle(ctx, x, y, row % 2 ? 9 : 13);
  }
  ctx.restore();
}

/** 精品盒正面的烫金徽章（透明底）：双圈问号、星星、「精品盒」和系列名 */
export function paintPremiumEmblem(ctx: Ctx, series: OpeningSeries): void {
  begin(ctx, 'premiumEmblem');
  const gold = goldGradient(ctx);
  ctx.fillStyle = gold;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 14;
  circle(ctx, 256, 200, 165);
  ctx.stroke();
  ctx.lineWidth = 4;
  circle(ctx, 256, 200, 140);
  ctx.stroke();
  label(ctx, '?', 256, 212, { size: 210, weight: 900, color: gold });
  sparkle(ctx, 72, 70, 26);
  sparkle(ctx, 448, 92, 20);
  sparkle(ctx, 430, 330, 16);
  label(ctx, '精品盒', 256, 432, { size: 60, weight: 900, color: gold });
  label(ctx, `${series.name} · ${BRAND}`, 256, 486, { size: 24, weight: 700, color: gold, maxWidth: 440 });
  ctx.restore();
}

/** 豪华盒盖顶的金冠徽章（透明底）：皇冠、星星、「豪华盒」和系列名 */
export function paintDeluxeEmblem(ctx: Ctx, series: OpeningSeries): void {
  begin(ctx, 'deluxeEmblem');
  const gold = goldGradient(ctx);
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(116, 300);
  for (const [x, y] of [[96, 140], [176, 210], [256, 96], [336, 210], [416, 140], [396, 300]] as const) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, 110, 318, 292, 40, 10);
  ctx.fill();
  for (const [x, y] of [[96, 130], [256, 84], [416, 130]] as const) {
    circle(ctx, x, y, 20);
    ctx.fill();
  }
  ctx.fillStyle = LEATHER;
  for (const x of [176, 256, 336]) {
    circle(ctx, x, 270, 14);
    ctx.fill();
  }
  ctx.fillStyle = gold;
  sparkle(ctx, 60, 250, 22);
  sparkle(ctx, 452, 250, 22);
  label(ctx, '豪华盒', 256, 432, { size: 58, weight: 900, color: gold });
  label(ctx, `${series.name} · ${BRAND}`, 256, 486, { size: 24, weight: 700, color: gold, maxWidth: 440 });
  ctx.restore();
}

/** 光点（粒子、光晕、宝石闪光共用）：白色径向渐变 */
export function paintSpark(ctx: Ctx): void {
  const [w] = begin(ctx, 'spark');
  const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.25, 'rgba(255, 255, 255, 0.8)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, w);
  ctx.restore();
}

/** 光柱：从下往上变透明 */
export function paintBeam(ctx: Ctx): void {
  const [w, h] = begin(ctx, 'beam');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)');
  g.addColorStop(0.6, 'rgba(255, 255, 255, 0.35)');
  g.addColorStop(1, 'rgba(255, 255, 255, 1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** 镭射：彩虹斜向渐变 + 60 个白色小亮点（固定种子 3，同原型） */
export function paintHolo(ctx: Ctx): void {
  const [w, h] = begin(ctx, 'holo');
  const g = ctx.createLinearGradient(0, 0, w, h);
  ['#FF5FC0', '#FFE15F', '#5FFFB0', '#5FC8FF', '#B45FFF', '#FF5FC0'].forEach((c, i) => g.addColorStop(i / 5, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rnd = mulberry32(3);
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 60; i++) {
    ctx.globalAlpha = 0.4 + rnd() * 0.6;
    circle(ctx, rnd() * w, rnd() * h, 0.8 + rnd() * 1.6);
    ctx.fill();
  }
  ctx.restore();
}

/** 在 (x, y) 处按 (w, h) 缩放画另一张贴图 */
function placed(ctx: Ctx, name: TextureName, x: number, y: number, w: number, h: number, paint: () => void): void {
  const [sw, sh] = TEXTURE_SIZE[name];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / sw, h / sh);
  paint();
  ctx.restore();
}

/**
 * 2D 降级盒子图里盖子的位置（画布像素）：split 以上是盖子（连蝴蝶结 / 箱盖徽章），以下是盒身；
 * origin 是盖子转动的中心高度（普通盒、精品盒绕盖子中间飞走，豪华盒绕后沿翻开）
 */
export const FALLBACK_LID: Record<BoxTier, { split: number; origin: number }> = {
  basic: { split: 100, origin: 50 },
  premium: { split: 208, origin: 140 },
  deluxe: { split: 266, origin: 100 },
};

/** 2D 降级的盒子正面（512×640，透明底）：用上面同一套盒面画家拼出盖子和盒身 */
export function paintFallbackBox(ctx: Ctx, tier: BoxTier, series: OpeningSeries): void {
  begin(ctx, 'fallbackBox');
  if (tier === 'basic') fallbackBasic(ctx, series);
  else if (tier === 'premium') fallbackPremium(ctx, series);
  else fallbackDeluxe(ctx, series);
  ctx.restore();
}

function fallbackBasic(ctx: Ctx, series: OpeningSeries): void {
  placed(ctx, 'basicFront', 12, 80, 488, 560, () => paintBasicFront(ctx, series));
  placed(ctx, 'basicLidSide', 0, 0, 512, 100, () => paintBasicLidSide(ctx, series));
}

function fallbackPremium(ctx: Ctx, series: OpeningSeries): void {
  ctx.save();
  roundRect(ctx, 12, 190, 488, 450, 10);
  ctx.clip();
  placed(ctx, 'premiumBody', 12, 190, 488, 488, () => paintPremiumBody(ctx));
  ctx.restore();
  placed(ctx, 'premiumEmblem', 106, 270, 300, 300, () => paintPremiumEmblem(ctx, series));
  // 盖子：比盒身宽一点、颜色浅一点，中间一道竖缎带
  ctx.save();
  roundRect(ctx, 0, 72, 512, 136, 10);
  ctx.clip();
  placed(ctx, 'premiumBody', 0, 72, 512, 512, () => paintPremiumBody(ctx));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(0, 72, 512, 136);
  ctx.fillStyle = SATIN;
  ctx.fillRect(222, 72, 68, 136);
  ctx.restore();
  // 蝴蝶结：两个环 + 结
  ctx.fillStyle = SATIN;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(256 + s * 62, 46);
    ctx.rotate(s * 0.35);
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = lighten(SATIN, 0.25);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(256 + s * 62, 46, 30, 13, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = SATIN;
  circle(ctx, 256, 56, 26);
  ctx.fill();
}

function fallbackDeluxe(ctx: Ctx, series: OpeningSeries): void {
  // 金球脚
  ctx.fillStyle = GOLD_METAL;
  for (const x of [70, 442]) {
    circle(ctx, x, 612, 24);
    ctx.fill();
  }
  // 盒身：靛蓝皮面、金色上下包边、两条竖金条
  ctx.fillStyle = LEATHER;
  roundRect(ctx, 12, 260, 488, 350, 22);
  ctx.fill();
  ctx.fillStyle = GOLD_METAL;
  ctx.fillRect(12, 262, 488, 18);
  ctx.fillRect(12, 584, 488, 20);
  for (const x of [96, 392]) ctx.fillRect(x, 280, 24, 304);
  // 箱盖：靛蓝、金色下沿，正面贴金冠徽章
  ctx.fillStyle = LEATHER;
  roundRect(ctx, 0, 100, 512, 168, 26);
  ctx.fill();
  ctx.fillStyle = GOLD_METAL;
  ctx.fillRect(0, 246, 512, 18);
  placed(ctx, 'deluxeEmblem', 186, 92, 140, 140, () => paintDeluxeEmblem(ctx, series));
  // 金锁扣 + 宝石
  ctx.fillStyle = goldGradient(ctx, 640);
  ctx.beginPath();
  ctx.moveTo(206, 270);
  ctx.lineTo(306, 270);
  ctx.lineTo(306, 330);
  ctx.quadraticCurveTo(306, 370, 256, 395);
  ctx.quadraticCurveTo(206, 370, 206, 330);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = GEM;
  ctx.beginPath();
  ctx.moveTo(256, 296);
  ctx.lineTo(282, 330);
  ctx.lineTo(256, 366);
  ctx.lineTo(230, 330);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  sparkle(ctx, 248, 318, 9);
}

/** 3D 贴图里随系列变的那几张（换系列时只重画它们） */
export const SERIES_TEXTURES: Record<BoxTier, readonly TextureName[]> = {
  basic: ['basicFront', 'basicSide', 'basicLidTop', 'basicLidSide'],
  premium: ['premiumEmblem'],
  deluxe: ['deluxeEmblem'],
};

/** 按名字画一张贴图 */
export function paintTexture(ctx: Ctx, name: TextureName, tier: BoxTier, series: OpeningSeries): void {
  switch (name) {
    case 'basicFront': return paintBasicFront(ctx, series);
    case 'basicSide': return paintBasicSide(ctx, series);
    case 'basicLidTop': return paintBasicLidTop(ctx, series);
    case 'basicLidSide': return paintBasicLidSide(ctx, series);
    case 'premiumBody': return paintPremiumBody(ctx);
    case 'premiumEmblem': return paintPremiumEmblem(ctx, series);
    case 'deluxeEmblem': return paintDeluxeEmblem(ctx, series);
    case 'spark': return paintSpark(ctx);
    case 'beam': return paintBeam(ctx);
    case 'holo': return paintHolo(ctx);
    case 'fallbackBox': return paintFallbackBox(ctx, tier, series);
  }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/three-textures.test.ts`
Expected: PASS（19 个测试）

- [ ] **Step 5: 全量测试和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 350 个测试）；类型检查退出码 0

- [ ] **Step 6: 提交**

```powershell
git add src/three/opening/textures.ts tests/three-textures.test.ts
git commit -m "feat: box texture painters"
```

---

### Task 4: 三档盒子模型和开盖姿态

**Files:**
- Create: `src/three/opening/boxTextures.ts`、`src/three/opening/tiers/pose.ts`、`src/three/opening/tiers/common.ts`、`src/three/opening/tiers/basic.ts`、`src/three/opening/tiers/premium.ts`、`src/three/opening/tiers/deluxe.ts`、`src/three/opening/tiers/index.ts`
- Test: `tests/three-tiers.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `smooth`、`easeOutCubic`、`easeOutBack`、`OpeningSeries`；Task 3 的 `TextureName`、`TEXTURE_SIZE`、`SERIES_TEXTURES`、`paintTexture`；`tests/canvas-fake.ts` 的 `fakeCanvas`
- Produces:
  - `boxTextures.ts`：`type CanvasFactory = (width, height) => HTMLCanvasElement`、`browserCanvas: CanvasFactory`、`ANISOTROPY = 8`、`makeTexture(name, tier, series, createCanvas): THREE.CanvasTexture`（SRGB）、`class TierTextures { constructor(tier, series, createCanvas); get(name); use(name, material): material; setSeries(series); dispose() }`（`setSeries` 只重画 `SERIES_TEXTURES[tier]`、把材质换到新贴图、释放旧贴图）、`interface FxTextures { spark; beam; holo; dispose() }`、`createFxTextures(createCanvas): FxTextures`（holo 是重复贴图，repeat 1.4）
  - `tiers/pose.ts`：`PEDESTAL_H = 0.14`、`interface TierDims { topY; seam: [w, h, d, y]; lightY }`、`TIER_DIMS: Record<BoxTier, TierDims>`、`interface LidOffset { x; y; z; rx; ry; rz }`、`basicLid(tau): LidOffset`、`premiumOpen(tau): { bowScale; bowSpin; lid: LidOffset }`、`interface DeluxePose { lidAngle; plateScale; gemGlow; flare: { opacity; scale; rotation }; auraOpacity }`、`deluxeOpen(tau, time): DeluxePose`、`AURA_COUNT = 46`、`auraPoint(i, time): [x, y, z]`
  - `tiers/common.ts`：`interface TierModel { readonly tier; readonly group: THREE.Group; readonly dims: TierDims; pose(tau, time); setSeries(series); dispose() }`、`interface TierDeps { createCanvas: CanvasFactory; spark: THREE.Texture }`、`class Disposables { add(item); dispose() }`、建模工具 `shadowed`、`at`、`named`、`matte`、`mesh`、`roundedBox`、`decalMaterial`
  - `tiers/index.ts`：`buildTier(tier, series, deps: TierDeps): TierModel`，并转出 `PEDESTAL_H`、`TIER_DIMS`、`TierDeps`、`TierModel`。模型里有名字的节点：`'lid'`（普通盒、精品盒的盖子；豪华盒箱盖的转轴）、`'bow'`、`'lockPlate'`、`'gem'`、`'flare'`、`'aura'`

- [ ] **Step 1: 写失败的测试 tests/three-tiers.test.ts**

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SERIES } from '../src/content';
import { BOX_TIERS, type BoxTier } from '../src/content/types';
import { createFxTextures, type CanvasFactory } from '../src/three/opening/boxTextures';
import { SERIES_TEXTURES } from '../src/three/opening/textures';
import { PEDESTAL_H, TIER_DIMS, buildTier, type TierModel } from '../src/three/opening/tiers';
import { AURA_COUNT, auraPoint, basicLid, deluxeOpen, premiumOpen } from '../src/three/opening/tiers/pose';
import type { OpeningSeries } from '../src/three/opening/types';
import { fakeCanvas } from './canvas-fake';

const series = (id: string): OpeningSeries => {
  const s = SERIES.find(x => x.id === id)!;
  return { name: s.name, color: s.color, colorDark: s.colorDark };
};
const ORANGE = series('cat-orange');
const RAGDOLL = series('cat-ragdoll');
const createCanvas: CanvasFactory = (w, h) => fakeCanvas(w, h).canvas;

function build(tier: BoxTier, spark = new THREE.Texture()): TierModel {
  return buildTier(tier, ORANGE, { createCanvas, spark });
}

/** 模型里所有网格的材质（材质数组摊平） */
function materials(root: THREE.Object3D): THREE.Material[] {
  const out = new Set<THREE.Material>();
  root.traverse(o => {
    const m = (o as THREE.Mesh).material;
    if (m) for (const x of Array.isArray(m) ? m : [m]) out.add(x);
  });
  return [...out];
}

function maps(root: THREE.Object3D): Set<THREE.Texture> {
  return new Set(materials(root).map(m => (m as THREE.MeshStandardMaterial).map).filter((t): t is THREE.Texture => !!t));
}

/** 模型自己的几何体（Sprite 共用 three 内部的一份，不归模型管） */
function geometries(root: THREE.Object3D): Set<THREE.BufferGeometry> {
  const out = new Set<THREE.BufferGeometry>();
  root.traverse(o => {
    const g = (o as THREE.Mesh).geometry;
    if (g && !(o as THREE.Sprite).isSprite) out.add(g);
  });
  return out;
}

function watchDispose(items: Iterable<THREE.EventDispatcher<{ dispose: object }>>): Set<unknown> {
  const disposed = new Set<unknown>();
  for (const item of items) item.addEventListener('dispose', () => disposed.add(item));
  return disposed;
}

describe('开盖姿态（原型 open / tick）', () => {
  it('普通盒：0.9 前盖子不动，1.5 弹到最终位置', () => {
    for (const tau of [0, 0.5, 0.9]) expect(basicLid(tau)).toEqual({ x: -0, y: 0, z: -0, rx: -0, ry: 0, rz: 0 });
    expect(basicLid(1.5)).toEqual({ x: -0.8, y: 3.2, z: -1.4, rx: -1.6, ry: 0, rz: 0.7 });
    expect(basicLid(3)).toEqual(basicLid(1.5));
    let last = 0;
    for (let tau = 0.9; tau <= 1.5; tau += 0.05) {
      expect(basicLid(tau).y).toBeGreaterThanOrEqual(last);
      last = basicLid(tau).y;
    }
  });

  it('精品盒：0.8–1.1 蝴蝶结转三弧度缩没，1.0–1.7 盖子飘走', () => {
    expect(premiumOpen(0.8)).toMatchObject({ bowScale: 1, bowSpin: 0 });
    expect(premiumOpen(1.1)).toMatchObject({ bowScale: 0.001, bowSpin: 3 });
    expect(premiumOpen(1.0).lid.y).toBe(0);
    expect(premiumOpen(1.7).lid).toEqual({ x: -0.6, y: 3.2, z: -1.2, rx: -1.3, ry: 0, rz: 0.5 });
  });

  it('豪华盒：0.9 前箱盖合着，翻开时转过头再回到 -1.85', () => {
    expect(deluxeOpen(0.9, 0).lidAngle).toBe(-0);
    expect(deluxeOpen(1.8, 0).lidAngle).toBe(-1.85);
    let min = 0;
    for (let tau = 0.9; tau <= 1.8; tau += 0.01) min = Math.min(min, deluxeOpen(tau, 0).lidAngle);
    expect(min).toBeLessThan(-1.9);
  });

  it('豪华盒开锁：0.5 前和 0.95 后锁片不动、没有闪光；0.62–0.66 锁片放大 12%、宝石最亮', () => {
    for (const tau of [0, 0.5, 0.95, 2]) {
      const p = deluxeOpen(tau, 0);
      expect(p.plateScale).toBe(1);
      expect(p.flare.opacity).toBe(0);
      expect(p.gemGlow).toBeCloseTo(0.4, 10);
    }
    const peak = deluxeOpen(0.64, 0);
    expect(peak.plateScale).toBeCloseTo(1.12, 10);
    expect(peak.gemGlow).toBeCloseTo(6.4, 10);
    expect(peak.flare.opacity).toBe(1);
    expect(peak.flare.scale).toBeCloseTo(0.6, 10);
    expect(peak.flare.rotation).toBeCloseTo(1.2, 10);
  });

  it('豪华盒的宝石一直呼吸，金粉 1.0–1.6 消失', () => {
    expect(deluxeOpen(0, Math.PI / 6).gemGlow).toBeCloseTo(0.7, 10);
    expect(deluxeOpen(0, Math.PI / 2).gemGlow).toBeCloseTo(0.1, 10);
    expect(deluxeOpen(1.0, 0).auraOpacity).toBe(0.9);
    expect(deluxeOpen(1.6, 0).auraOpacity).toBe(0);
  });

  it('金粉绕着盒子转：半径 0.8–1.1，高度 0.09–1.46，只由 time 决定', () => {
    for (let i = 0; i < AURA_COUNT; i++) {
      for (const time of [0, 1.2, 7.7, 40]) {
        const [x, y, z] = auraPoint(i, time);
        expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(0.8 - 1e-9);
        expect(Math.hypot(x, z)).toBeLessThanOrEqual(1.1 + 1e-9);
        expect(y).toBeGreaterThanOrEqual(0.09 - 1e-9);
        expect(y).toBeLessThanOrEqual(1.46 + 1e-9);
        expect(auraPoint(i, time)).toEqual([x, y, z]);
      }
    }
  });

  it('盒缝漏光在盒顶附近，盒内光在盒顶以下', () => {
    for (const tier of BOX_TIERS) {
      const d = TIER_DIMS[tier];
      expect(d.seam[3]).toBeGreaterThan(d.topY - 0.2);
      expect(d.seam[3]).toBeLessThanOrEqual(d.topY + 0.01);
      expect(d.lightY).toBeLessThan(d.topY);
    }
  });
});

describe('盒子模型', () => {
  it.each(BOX_TIERS)('%s：有投影的网格和可以动的盖子；τ 推进时盖子离开', tier => {
    const model = build(tier);
    expect(model.tier).toBe(tier);
    expect(model.dims).toBe(TIER_DIMS[tier]);
    let casters = 0;
    model.group.traverse(o => { if ((o as THREE.Mesh).isMesh && o.castShadow) casters++; });
    expect(casters).toBeGreaterThan(0);
    const lid = model.group.getObjectByName('lid')!;
    model.pose(0, 1.2);
    const closed = lid.matrix.clone().compose(lid.position, lid.quaternion, lid.scale);
    model.pose(2.5, 3.7);
    const open = lid.matrix.clone().compose(lid.position, lid.quaternion, lid.scale);
    expect(open.equals(closed)).toBe(false);
    if (tier === 'deluxe') expect(lid.rotation.x).toBeCloseTo(-1.85, 10);
    else expect(lid.position.y).toBeGreaterThan(3);
  });

  it('精品盒：开盒后蝴蝶结缩没；豪华盒：开锁时宝石发亮、闪光出现，金粉跟着 time 动', () => {
    const premium = build('premium');
    premium.pose(1.2, 0);
    expect(premium.group.getObjectByName('bow')!.scale.x).toBe(0.001);

    const deluxe = build('deluxe');
    const gem = deluxe.group.getObjectByName('gem') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
    const flare = deluxe.group.getObjectByName('flare') as THREE.Sprite;
    const aura = deluxe.group.getObjectByName('aura') as THREE.Points;
    deluxe.pose(0.64, 0);
    expect(gem.material.emissiveIntensity).toBeCloseTo(6.4, 10);
    expect(flare.material.opacity).toBe(1);
    const pos = aura.geometry.getAttribute('position');
    expect([pos.getX(5), pos.getY(5), pos.getZ(5)].map(v => +v.toFixed(5))).toEqual(auraPoint(5, 0).map(v => +v.toFixed(5)));
    deluxe.pose(0.64, 2);
    expect(pos.getX(5)).toBeCloseTo(auraPoint(5, 2)[0], 5);
  });

  it.each(BOX_TIERS)('%s：合着时（摆到哪）都在相机测试用的外框里（和 three-camera.test.ts 的 BOX 一致）', tier => {
    const model = build(tier);
    model.group.position.y = PEDESTAL_H;
    model.pose(0, 1.2);
    model.group.updateMatrixWorld(true);
    const box = new THREE.Box3();
    model.group.traverse(o => { if ((o as THREE.Mesh).isMesh) box.expandByObject(o); });
    expect(box.max.x).toBeLessThanOrEqual(0.61 + 1e-3);
    expect(box.max.z).toBeLessThanOrEqual(0.58 + 1e-3);
    expect(-box.min.z).toBeLessThanOrEqual(0.58 + 1e-3);
    expect(box.min.y).toBeGreaterThanOrEqual(0.11 - 1e-3);
    expect(box.max.y).toBeLessThanOrEqual(1.5 + 1e-3);
  });

  it.each(BOX_TIERS)('%s：换系列只重画随系列变的贴图，旧贴图释放，材质换上新的', tier => {
    const model = build(tier);
    const before = maps(model.group);
    const disposed = watchDispose(before);
    model.setSeries(RAGDOLL);
    const after = maps(model.group);
    const replaced = [...before].filter(t => !after.has(t));
    expect(replaced.length).toBe(SERIES_TEXTURES[tier].length);
    expect([...disposed]).toEqual(expect.arrayContaining(replaced));
    expect(disposed.size).toBe(replaced.length);
    expect(after.size).toBe(before.size);
  });

  it.each(BOX_TIERS)('%s：dispose 释放模型自己的几何体、材质、贴图，共用的光点贴图不动', tier => {
    const spark = new THREE.Texture();
    const model = build(tier, spark);
    const own = [...geometries(model.group), ...materials(model.group), ...[...maps(model.group)].filter(t => t !== spark)];
    const disposed = watchDispose([...own, spark]);
    model.dispose();
    for (const item of own) expect(disposed.has(item)).toBe(true);
    expect(disposed.has(spark)).toBe(false);
  });
});

describe('共用特效贴图', () => {
  it('光点、光柱、镭射都是 sRGB；镭射平铺 1.4 倍；dispose 一起释放', () => {
    const fx = createFxTextures(createCanvas);
    for (const t of [fx.spark, fx.beam, fx.holo]) expect(t.colorSpace).toBe(THREE.SRGBColorSpace);
    expect([fx.holo.wrapS, fx.holo.wrapT]).toEqual([THREE.RepeatWrapping, THREE.RepeatWrapping]);
    expect(fx.holo.repeat.toArray()).toEqual([1.4, 1.4]);
    const disposed = watchDispose([fx.spark, fx.beam, fx.holo]);
    fx.dispose();
    expect(disposed.size).toBe(3);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/three-tiers.test.ts`
Expected: FAIL，报 `Cannot find module '../src/three/opening/boxTextures'`

- [ ] **Step 3: 写 src/three/opening/boxTextures.ts**

```ts
import * as THREE from 'three';
import type { BoxTier } from '../../content/types';
import { SERIES_TEXTURES, TEXTURE_SIZE, paintTexture, type TextureName } from './textures';
import type { OpeningSeries } from './types';

/** 建一张 2D 画布；测试时换成假画布 */
export type CanvasFactory = (width: number, height: number) => HTMLCanvasElement;

export const browserCanvas: CanvasFactory = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

/** 原型所有贴图都开 8 倍各向异性过滤（显卡不支持时 three 自动降到上限） */
export const ANISOTROPY = 8;

/** 画一张贴图并包成 three.js 贴图（sRGB） */
export function makeTexture(name: TextureName, tier: BoxTier, series: OpeningSeries, createCanvas: CanvasFactory): THREE.CanvasTexture {
  const [w, h] = TEXTURE_SIZE[name];
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d unavailable');
  paintTexture(ctx, name, tier, series);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = ANISOTROPY;
  return texture;
}

/** 有贴图的材质 */
type Mapped = THREE.MeshStandardMaterial | THREE.SpriteMaterial | THREE.PointsMaterial | THREE.MeshBasicMaterial;

/** 一个盒子模型的贴图：按名字懒加载，记下哪些材质在用；换系列时只重画随系列变的几张，旧的释放 */
export class TierTextures {
  private readonly textures = new Map<TextureName, THREE.CanvasTexture>();
  private readonly users = new Map<TextureName, Mapped[]>();
  private readonly tier: BoxTier;
  private series: OpeningSeries;
  private readonly createCanvas: CanvasFactory;

  constructor(tier: BoxTier, series: OpeningSeries, createCanvas: CanvasFactory) {
    this.tier = tier;
    this.series = series;
    this.createCanvas = createCanvas;
  }

  get(name: TextureName): THREE.CanvasTexture {
    let t = this.textures.get(name);
    if (!t) {
      t = makeTexture(name, this.tier, this.series, this.createCanvas);
      this.textures.set(name, t);
    }
    return t;
  }

  /** 让材质用这张贴图当 map；换系列时跟着换 */
  use<M extends Mapped>(name: TextureName, material: M): M {
    material.map = this.get(name);
    const list = this.users.get(name) ?? [];
    list.push(material);
    this.users.set(name, list);
    return material;
  }

  setSeries(series: OpeningSeries): void {
    this.series = series;
    for (const name of SERIES_TEXTURES[this.tier]) {
      const old = this.textures.get(name);
      if (!old) continue;
      const next = makeTexture(name, this.tier, series, this.createCanvas);
      this.textures.set(name, next);
      for (const m of this.users.get(name) ?? []) m.map = next;
      old.dispose();
    }
  }

  dispose(): void {
    for (const t of this.textures.values()) t.dispose();
    this.textures.clear();
    this.users.clear();
  }
}

/** 整个舞台共用、不随盒子变的特效贴图：光点、光柱、镭射 */
export interface FxTextures {
  spark: THREE.CanvasTexture;
  beam: THREE.CanvasTexture;
  holo: THREE.CanvasTexture;
  dispose(): void;
}

export function createFxTextures(createCanvas: CanvasFactory): FxTextures {
  // 特效贴图不印系列信息，随便给一个系列即可
  const none: OpeningSeries = { name: '', color: '#000000', colorDark: '#000000' };
  const spark = makeTexture('spark', 'basic', none, createCanvas);
  const beam = makeTexture('beam', 'basic', none, createCanvas);
  const holo = makeTexture('holo', 'basic', none, createCanvas);
  holo.wrapS = THREE.RepeatWrapping;
  holo.wrapT = THREE.RepeatWrapping;
  holo.repeat.set(1.4, 1.4);
  return {
    spark,
    beam,
    holo,
    dispose() {
      spark.dispose();
      beam.dispose();
      holo.dispose();
    },
  };
}
```

- [ ] **Step 4: 写 src/three/opening/tiers/pose.ts**

```ts
import type { BoxTier } from '../../../content/types';
import { easeOutBack, easeOutCubic, smooth } from '../timeline';

/**
 * 三档盒子的尺寸和开盖姿态（原型 buildT1 / buildT2 / buildT3 里的 open / tick），只算数字。
 * 长度是世界单位，盒子立在展台顶面（y = PEDESTAL_H）上
 */

/** 展台高度 */
export const PEDESTAL_H = 0.14;

export interface TierDims {
  /** 盒顶（不含盖子）离展台顶面的高度；卡片从这里升起 */
  topY: number;
  /** 盒缝漏光那一圈：宽、高、深、离展台顶面的高度 */
  seam: readonly [number, number, number, number];
  /** 盒内点光源离展台顶面的高度 */
  lightY: number;
}

export const TIER_DIMS: Record<BoxTier, TierDims> = {
  // 普通盒：盒身 1 × 1.1 × 1，盖子罩住顶上 0.14
  basic: { topY: 1.1, seam: [1.04, 0.03, 1.04, 0.96], lightY: 0.8 },
  // 精品盒：盒身 1.05 × 0.95 × 1.05，盖子 1.1 宽、罩住顶上 0.16
  premium: { topY: 0.95, seam: [1.12, 0.03, 1.12, 0.79], lightY: 0.65 },
  // 豪华盒：箱身 1.15 × 0.78 × 0.95，底下金球脚 0.07
  deluxe: { topY: 0.85, seam: [1.19, 0.035, 0.99, 0.855], lightY: 0.75 },
};

/** 相对合盖时的位移和转角 */
export interface LidOffset {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}

/** 普通盒：0.9–1.5 盖子向左后上方弹飞 */
export function basicLid(tau: number): LidOffset {
  const p = easeOutCubic((tau - 0.9) / 0.6);
  return { x: -p * 0.8, y: p * 3.2, z: -p * 1.4, rx: -p * 1.6, ry: 0, rz: p * 0.7 };
}

/** 精品盒：0.8–1.1 蝴蝶结边转边缩没，1.0–1.7 盖子飘走 */
export function premiumOpen(tau: number): { bowScale: number; bowSpin: number; lid: LidOffset } {
  const u = smooth(0.8, 1.1, tau);
  const q = easeOutCubic((tau - 1.0) / 0.7);
  return {
    bowScale: Math.max(0.001, 1 - u),
    bowSpin: u * 3,
    lid: { x: -q * 0.6, y: q * 3.2, z: -q * 1.2, rx: -q * 1.3, ry: 0, rz: q * 0.5 },
  };
}

export interface DeluxePose {
  /** 箱盖绕后沿的转角（负数是向后翻开），回弹时会转过头 */
  lidAngle: number;
  /** 开锁时锁片弹一下 */
  plateScale: number;
  /** 宝石自发光强度：一直呼吸，开锁时一闪 */
  gemGlow: number;
  /** 宝石前的闪光 */
  flare: { opacity: number; scale: number; rotation: number };
  /** 周围金粉的不透明度：1.0–1.6 消失 */
  auraOpacity: number;
}

/** 豪华盒：0.5–0.95 开锁（锁片弹一下、宝石一闪），0.9–1.8 箱盖向后翻开；time 驱动宝石呼吸 */
export function deluxeOpen(tau: number, time: number): DeluxePose {
  const q = easeOutBack((tau - 0.9) / 0.9);
  const click = smooth(0.5, 0.62, tau) * (1 - smooth(0.66, 0.95, tau));
  return {
    lidAngle: -q * 1.85,
    plateScale: 1 + click * 0.12,
    gemGlow: 0.4 + 0.3 * Math.sin(time * 3) + click * 6,
    flare: { opacity: click, scale: 0.05 + click * 0.55, rotation: click * 1.2 },
    auraOpacity: 0.9 * (1 - smooth(1.0, 1.6, tau)),
  };
}

/** 金粉颗数 */
export const AURA_COUNT = 46;

/** 第 i 颗金粉在 time 时的位置（相对箱身底面中心）：绕着盒子转、上下浮 */
export function auraPoint(i: number, time: number): [number, number, number] {
  const a = time * (0.35 + (i % 5) * 0.04) + i * 2.399;
  const r = 0.95 + 0.15 * Math.sin(time * 0.7 + i);
  return [Math.cos(a) * r, 0.15 + (i / AURA_COUNT) * 1.25 + 0.06 * Math.sin(time * 1.3 + i), Math.sin(a) * r];
}
```

- [ ] **Step 5: 写 src/three/opening/tiers/common.ts**

```ts
import * as THREE from 'three';
import type { BoxTier } from '../../../content/types';
import type { CanvasFactory } from '../boxTextures';
import type { OpeningSeries } from '../types';
import type { TierDims } from './pose';

/** 一个盒子模型：立在展台上的一组网格，开盖姿态由 τ 决定 */
export interface TierModel {
  readonly tier: BoxTier;
  /** 盒子的根节点；舞台把它放到展台顶面上，并在上面加摇晃 */
  readonly group: THREE.Group;
  readonly dims: TierDims;
  /** τ 时刻的开盖姿态（τ = 0 是合着的待机盒子）；time 是舞台时钟 */
  pose(tau: number, time: number): void;
  /** 换系列：重画随系列变的贴图，释放旧贴图 */
  setSeries(series: OpeningSeries): void;
  /** 释放这个模型自己建的几何体、材质、贴图（共用的特效贴图不动） */
  dispose(): void;
}

export interface TierDeps {
  createCanvas: CanvasFactory;
  /** 舞台共用的光点贴图（豪华盒的宝石闪光和金粉用） */
  spark: THREE.Texture;
}

/** 记下模型建的几何体和材质，dispose 时一起释放 */
export class Disposables {
  private readonly items = new Set<{ dispose(): void }>();

  add<T extends { dispose(): void }>(item: T): T {
    this.items.add(item);
    return item;
  }

  dispose(): void {
    for (const item of this.items) item.dispose();
    this.items.clear();
  }
}

/** 投影子的网格 */
export function shadowed<T extends THREE.Object3D>(o: T): T {
  o.castShadow = true;
  return o;
}

export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

export function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 纸质、哑光的材质（原型 paper / flat） */
export function matte(bag: Disposables, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return bag.add(new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...o }));
}

/** 网格：几何体登记到 bag，材质由调用方登记 */
export function mesh(bag: Disposables, geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]): THREE.Mesh {
  return new THREE.Mesh(bag.add(geometry), material);
}

/** 圆角盒（原型 roundedBox）：底面在 -h/2，倒角半径 r */
export function roundedBox(w: number, h: number, d: number, r: number): THREE.ExtrudeGeometry {
  const b = r * 0.8;
  const rc = r * 0.25;
  const W = w - 2 * b;
  const D = d - 2 * b;
  const s = new THREE.Shape();
  s.moveTo(-W / 2 + rc, -D / 2);
  s.lineTo(W / 2 - rc, -D / 2);
  s.quadraticCurveTo(W / 2, -D / 2, W / 2, -D / 2 + rc);
  s.lineTo(W / 2, D / 2 - rc);
  s.quadraticCurveTo(W / 2, D / 2, W / 2 - rc, D / 2);
  s.lineTo(-W / 2 + rc, D / 2);
  s.quadraticCurveTo(-W / 2, D / 2, -W / 2, D / 2 - rc);
  s.lineTo(-W / 2, -D / 2 + rc);
  s.quadraticCurveTo(-W / 2, -D / 2, -W / 2 + rc, -D / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, b - h / 2, 0);
  return g;
}

/** 贴花（徽章）：透明贴图贴在平面上，略带金属感 */
export function decalMaterial(bag: Disposables): THREE.MeshStandardMaterial {
  return bag.add(new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.02, depthWrite: false, roughness: 0.3, metalness: 0.45 }));
}
```

- [ ] **Step 6: 写 src/three/opening/tiers/basic.ts**

```ts
import * as THREE from 'three';
import { TierTextures } from '../boxTextures';
import type { OpeningSeries } from '../types';
import { Disposables, matte, mesh, named, shadowed, type TierDeps, type TierModel } from './common';
import { TIER_DIMS, basicLid } from './pose';

/** 普通盒：米白纸盒，下半截系列色波浪腰封，正面大问号，盖侧印品牌名；开盒时盖子弹飞 */
export function buildBasic(series: OpeningSeries, deps: TierDeps): TierModel {
  const W = 1.0;
  const H = 1.1;
  const D = 1.0;
  const LH = 0.2;
  const LO = 0.14;
  const bag = new Disposables();
  const tex = new TierTextures('basic', series, deps.createCanvas);
  const group = new THREE.Group();

  const side = tex.use('basicSide', matte(bag));
  const front = tex.use('basicFront', matte(bag));
  const cream = matte(bag, { color: '#FBF6EE' });
  // BoxGeometry 的材质顺序：+x、-x、+y、-y、+z（正面）、-z
  const body = shadowed(mesh(bag, new THREE.BoxGeometry(W, H, D), [side, side, cream, cream, front, side]));
  body.position.y = H / 2;
  group.add(body);

  const lidSide = tex.use('basicLidSide', matte(bag));
  const lidTop = tex.use('basicLidTop', matte(bag));
  const lid = named(shadowed(mesh(bag, new THREE.BoxGeometry(W + 0.03, LH, D + 0.03), [lidSide, lidSide, lidTop, cream, lidSide, lidSide])), 'lid');
  const lidY = H - LO + LH / 2;
  lid.position.y = lidY;
  group.add(lid);

  return {
    tier: 'basic',
    group,
    dims: TIER_DIMS.basic,
    pose(tau) {
      const p = basicLid(tau);
      lid.position.set(p.x, lidY + p.y, p.z);
      lid.rotation.set(p.rx, p.ry, p.rz);
    },
    setSeries: s => tex.setSeries(s),
    dispose() {
      bag.dispose();
      tex.dispose();
    },
  };
}
```

- [ ] **Step 7: 写 src/three/opening/tiers/premium.ts**

```ts
import * as THREE from 'three';
import { TierTextures } from '../boxTextures';
import type { OpeningSeries } from '../types';
import { Disposables, at, decalMaterial, mesh, named, shadowed, type TierDeps, type TierModel } from './common';
import { TIER_DIMS, premiumOpen } from './pose';

/** 精品盒：薄荷色亮面礼盒，缎带十字绑好、顶上一个蝴蝶结，正面金色徽章；开盒时蝴蝶结转着缩没，盖子飘走 */
export function buildPremium(series: OpeningSeries, deps: TierDeps): TierModel {
  const W = 1.05;
  const H = 0.95;
  const D = 1.05;
  const LH = 0.28;
  const LO = 0.16;
  const LW = W + 0.05;
  const LD = D + 0.05;
  const rw = 0.14;
  const bag = new Disposables();
  const tex = new TierTextures('premium', series, deps.createCanvas);
  const group = new THREE.Group();

  const gloss = tex.use('premiumBody', bag.add(new THREE.MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.25 })));
  const glossLid = tex.use('premiumBody', bag.add(new THREE.MeshPhysicalMaterial({ color: '#E2F1EE', roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.25 })));
  const satin = bag.add(new THREE.MeshPhysicalMaterial({ color: '#F6A9BD', roughness: 0.32, sheen: 1, sheenColor: new THREE.Color('#FFFFFF'), sheenRoughness: 0.3, clearcoat: 0.3 }));
  const box = (w: number, h: number, d: number) => mesh(bag, new THREE.BoxGeometry(w, h, d), satin);

  group.add(shadowed(at(mesh(bag, new THREE.BoxGeometry(W, H, D), gloss), 0, H / 2, 0)));
  const emblem = tex.use('premiumEmblem', decalMaterial(bag));
  group.add(at(mesh(bag, new THREE.PlaneGeometry(0.66, 0.66), emblem), 0, (H - LO) / 2 + 0.02, D / 2 + 0.002));

  const lid = named(new THREE.Group(), 'lid');
  lid.position.y = H - LO;
  group.add(lid);
  lid.add(shadowed(at(mesh(bag, new THREE.BoxGeometry(LW, LH, LD), glossLid), 0, LH / 2, 0)));
  lid.add(at(box(LW + 0.012, 0.008, rw), 0, LH + 0.002, 0));
  lid.add(at(box(rw, 0.008, LD + 0.012), 0, LH + 0.002, 0));
  for (const s of [-1, 1]) {
    lid.add(at(box(rw, LH, 0.008), 0, LH / 2, s * (LD / 2 + 0.004)));
    lid.add(at(box(0.008, LH, rw), s * (LW / 2 + 0.004), LH / 2, 0));
  }

  const bow = named(new THREE.Group(), 'bow');
  bow.position.y = LH + 0.006;
  lid.add(bow);
  for (const s of [-1, 1]) {
    const loop = shadowed(mesh(bag, new THREE.TorusGeometry(0.15, 0.045, 16, 40), satin));
    loop.scale.set(1, 0.62, 0.5);
    loop.position.set(s * 0.15, 0.1, 0);
    loop.rotation.set(0, s * 0.35, -s * 0.35);
    bow.add(loop);
    const tail = box(0.09, 0.008, 0.34);
    tail.position.set(s * 0.1, 0.004, 0.17);
    tail.rotation.y = s * 0.45;
    bow.add(tail);
  }
  const knot = shadowed(mesh(bag, new THREE.SphereGeometry(0.07, 24, 16), satin));
  knot.scale.set(1, 0.8, 0.8);
  knot.position.y = 0.07;
  bow.add(knot);

  return {
    tier: 'premium',
    group,
    dims: TIER_DIMS.premium,
    pose(tau) {
      const p = premiumOpen(tau);
      bow.scale.setScalar(p.bowScale);
      bow.rotation.y = p.bowSpin;
      lid.position.set(p.lid.x, H - LO + p.lid.y, p.lid.z);
      lid.rotation.set(p.lid.rx, p.lid.ry, p.lid.rz);
    },
    setSeries: s => tex.setSeries(s),
    dispose() {
      bag.dispose();
      tex.dispose();
    },
  };
}
```

- [ ] **Step 8: 写 src/three/opening/tiers/deluxe.ts**

```ts
import * as THREE from 'three';
import { TierTextures } from '../boxTextures';
import type { OpeningSeries } from '../types';
import { Disposables, at, decalMaterial, mesh, named, roundedBox, shadowed, type TierDeps, type TierModel } from './common';
import { AURA_COUNT, TIER_DIMS, auraPoint, deluxeOpen } from './pose';

/** 豪华盒：靛蓝皮革宝箱，金边金脚、盾形金锁嵌粉宝石，箱盖印徽章，周围飘金粉；开盒时先开锁一闪，再向后翻开箱盖 */
export function buildDeluxe(series: OpeningSeries, deps: TierDeps): TierModel {
  const W = 1.15;
  const H = 0.78;
  const D = 0.95;
  const LH = 0.3;
  const LW = 1.19;
  const LD = 0.99;
  const FT = 0.07;
  const bag = new Disposables();
  const tex = new TierTextures('deluxe', series, deps.createCanvas);
  const root = new THREE.Group();
  const g = new THREE.Group();
  g.position.y = FT;
  root.add(g);

  const leather = bag.add(new THREE.MeshPhysicalMaterial({ color: '#2A2462', roughness: 0.5, clearcoat: 0.7, clearcoatRoughness: 0.3 }));
  const gold = bag.add(new THREE.MeshStandardMaterial({ color: '#F2C14E', metalness: 1, roughness: 0.26 }));
  const velvet = bag.add(new THREE.MeshPhysicalMaterial({ color: '#7A1E46', roughness: 1, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#FF9AC8') }));
  const gem = bag.add(new THREE.MeshPhysicalMaterial({ color: '#FF4FA3', emissive: '#FF4FA3', emissiveIntensity: 0.4, roughness: 0.08, clearcoat: 1, flatShading: true }));
  const goldBox = (w: number, h: number, d: number, r: number) => mesh(bag, roundedBox(w, h, d, r), gold);
  const goldStrap = (w: number, h: number, d: number) => mesh(bag, new THREE.BoxGeometry(w, h, d), gold);

  // 箱身：皮革、丝绒内衬、上下金边、四条金带
  g.add(shadowed(at(mesh(bag, roundedBox(W, H, D, 0.06), leather), 0, H / 2, 0)));
  const vel = mesh(bag, new THREE.PlaneGeometry(W - 0.1, D - 0.1), velvet);
  vel.rotation.x = -Math.PI / 2;
  vel.position.y = H + 0.002;
  g.add(vel);
  g.add(at(goldBox(W + 0.02, 0.045, D + 0.02, 0.02), 0, H - 0.035, 0));
  g.add(at(goldBox(W + 0.02, 0.05, D + 0.02, 0.02), 0, 0.03, 0));
  for (const s of [-1, 1]) for (const z of [1, -1]) g.add(at(goldStrap(0.06, H - 0.1, 0.012), s * (W / 2 - 0.13), H / 2, z * (D / 2 + 0.004)));

  // 盾形金锁片和宝石
  const shield = new THREE.Shape();
  shield.moveTo(-0.1, 0.1);
  shield.lineTo(0.1, 0.1);
  shield.lineTo(0.1, -0.02);
  shield.quadraticCurveTo(0.1, -0.1, 0, -0.15);
  shield.quadraticCurveTo(-0.1, -0.1, -0.1, -0.02);
  shield.closePath();
  const plate = named(shadowed(mesh(bag, new THREE.ExtrudeGeometry(shield, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3 }), gold)), 'lockPlate');
  plate.position.set(0, H - 0.16, D / 2 + 0.004);
  g.add(plate);
  const jewel = named(mesh(bag, new THREE.OctahedronGeometry(0.075), gem), 'gem');
  jewel.scale.set(1, 1.25, 0.55);
  jewel.position.set(0, H - 0.19, D / 2 + 0.056);
  g.add(jewel);
  const flareMaterial = bag.add(new THREE.SpriteMaterial({ map: deps.spark, color: '#FFD6F0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const flare = named(new THREE.Sprite(flareMaterial), 'flare');
  flare.position.set(0, H - 0.19, D / 2 + 0.1);
  g.add(flare);

  // 金球脚和金护角
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    root.add(shadowed(at(mesh(bag, new THREE.SphereGeometry(0.065, 20, 14), gold), sx * (W / 2 - 0.1), FT * 0.6, sz * (D / 2 - 0.1))));
    g.add(at(goldBox(0.12, 0.17, 0.12, 0.03), sx * (W / 2 - 0.045), 0.085, sz * (D / 2 - 0.045)));
  }

  // 箱盖：绕后沿翻开
  const pv = named(new THREE.Group(), 'lid');
  pv.position.set(0, H, -LD / 2);
  g.add(pv);
  pv.add(shadowed(at(mesh(bag, roundedBox(LW, LH, LD, 0.07), leather), 0, LH / 2, LD / 2)));
  pv.add(at(goldBox(LW + 0.02, 0.045, LD + 0.02, 0.02), 0, 0.03, LD / 2));
  for (const s of [-1, 1]) pv.add(at(goldStrap(0.06, LH - 0.08, 0.012), s * (LW / 2 - 0.13), LH / 2 + 0.01, LD + 0.004));
  for (const sx of [-1, 1]) for (const sz of [0, 1]) pv.add(at(goldBox(0.12, 0.13, 0.12, 0.03), sx * (LW / 2 - 0.045), LH - 0.065, 0.045 + sz * (LD - 0.09)));
  const emblem = mesh(bag, new THREE.PlaneGeometry(0.56, 0.56), tex.use('deluxeEmblem', decalMaterial(bag)));
  emblem.rotation.x = -Math.PI / 2;
  emblem.position.set(0, LH + 0.003, LD / 2);
  pv.add(emblem);
  const under = mesh(bag, new THREE.PlaneGeometry(LW - 0.1, LD - 0.1), velvet);
  under.rotation.x = Math.PI / 2;
  under.position.set(0, -0.002, LD / 2);
  pv.add(under);

  // 周围的金粉
  const auraGeometry = bag.add(new THREE.BufferGeometry());
  const positions = new THREE.BufferAttribute(new Float32Array(AURA_COUNT * 3), 3);
  auraGeometry.setAttribute('position', positions);
  const auraMaterial = bag.add(new THREE.PointsMaterial({ size: 0.045, map: deps.spark, color: '#FFD873', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const aura = named(new THREE.Points(auraGeometry, auraMaterial), 'aura');
  aura.frustumCulled = false;
  g.add(aura);

  return {
    tier: 'deluxe',
    group: root,
    dims: TIER_DIMS.deluxe,
    pose(tau, time) {
      const p = deluxeOpen(tau, time);
      pv.rotation.x = p.lidAngle;
      plate.scale.setScalar(p.plateScale);
      gem.emissiveIntensity = p.gemGlow;
      flareMaterial.opacity = p.flare.opacity;
      flareMaterial.rotation = p.flare.rotation;
      flare.scale.setScalar(p.flare.scale);
      for (let i = 0; i < AURA_COUNT; i++) {
        const [x, y, z] = auraPoint(i, time);
        positions.setXYZ(i, x, y, z);
      }
      positions.needsUpdate = true;
      auraMaterial.opacity = p.auraOpacity;
    },
    setSeries: s => tex.setSeries(s),
    dispose() {
      bag.dispose();
      tex.dispose();
    },
  };
}
```

- [ ] **Step 9: 写 src/three/opening/tiers/index.ts**

```ts
import type { BoxTier } from '../../../content/types';
import type { OpeningSeries } from '../types';
import { buildBasic } from './basic';
import type { TierDeps, TierModel } from './common';
import { buildDeluxe } from './deluxe';
import { buildPremium } from './premium';

export type { TierDeps, TierModel } from './common';
export { PEDESTAL_H, TIER_DIMS } from './pose';

const BUILDERS: Record<BoxTier, (series: OpeningSeries, deps: TierDeps) => TierModel> = {
  basic: buildBasic,
  premium: buildPremium,
  deluxe: buildDeluxe,
};

export function buildTier(tier: BoxTier, series: OpeningSeries, deps: TierDeps): TierModel {
  return BUILDERS[tier](series, deps);
}
```

- [ ] **Step 10: 运行测试确认通过**

Run: `npx vitest run tests/three-tiers.test.ts`
Expected: PASS（21 个测试）

- [ ] **Step 11: 全量测试和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 371 个测试）；类型检查退出码 0

- [ ] **Step 12: 提交**

```powershell
git add src/three/opening/boxTextures.ts src/three/opening/tiers tests/three-tiers.test.ts
git commit -m "feat: tier box models with pure poses"
```

---

### Task 5: 粒子和开盒里的卡片

**Files:**
- Create: `src/three/opening/burst.ts`、`src/three/opening/card3d.ts`
- Test: `tests/three-card.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `TAU_FLASH`、`CardPose`、`holoOffset`；Task 4 的 `ANISOTROPY`；`src/engine/rng.ts` 的 `mulberry32`；第 2 阶段 `FaceArt` 的 `canvas`、`layout.radius`、`effects.thick`（只用类型）
- Produces:
  - `burst.ts`：`BURST_SIZE = 260`、`GRAVITY = 1.9`、`BURST_LIFE = 2.2`、`interface BurstSpec { at; origin: [x, y, z]; count; speed; seed }`、`burstSpecs(rarity, boxTop, cardAt, seed): [BurstSpec, BurstSpec]`（第一团 τ = 1.35 从盒口冒出，数量 普通 90 / 稀有 160 / 隐藏 260；第二团 τ = 2.97 在卡片位置，0 / 120 / 260，种子 + 1）、`interface Particles { p0; v; colors: Float32Array }`（颜色是线性值）、`particles(spec, rarity): Particles`、`burstOpacity(dt): number`、`class Burst { readonly points: THREE.Points; constructor(spark); setup(spec, rarity); clear(); update(tau); dispose() }`
  - `card3d.ts`：`CARD_SIZE = { w: 0.9, h: 1.26 }`、`FACE_LAYOUT_W = 600`、`HOLO_OPACITY: Record<Rarity, number>`（0 / 0.09 / 0.2）、`THICK_DEPTH = 0.016`、`cardRadius(art): number`、`roundedRectGeometry(w, h, r): THREE.ShapeGeometry`、`interface CardParams { front; back; rarity; holo: THREE.Texture }`、`class Card3D { readonly group: THREE.Group; constructor(params); pose(p: CardPose, time); dispose() }`（`dispose` 释放自己建的几何体、材质、贴图，不动卡面画布和共用的镭射贴图）

- [ ] **Step 1: 写失败的测试 tests/three-card.test.ts**

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { FaceArt } from '../src/cards/render';
import type { Rarity } from '../src/content/types';
import { BURST_LIFE, BURST_SIZE, Burst, GRAVITY, burstOpacity, burstSpecs, particles } from '../src/three/opening/burst';
import { CARD_SIZE, Card3D, HOLO_OPACITY, cardRadius, roundedRectGeometry } from '../src/three/opening/card3d';
import { cardPose, holoOffset } from '../src/three/opening/timeline';

/** 假卡面：画布一被拿去画就报错（开盒只能读卡面画布，不能在上面画） */
function art(radius: number, thick = false): FaceArt {
  const canvas = { width: 600, height: 840, getContext: () => { throw new Error('不许在卡面画布上画'); } } as unknown as HTMLCanvasElement;
  return { key: `face-${radius}-${thick}`, canvas, layout: { radius }, effects: { thick }, goldMask: null } as unknown as FaceArt;
}

const holo = () => new THREE.Texture();

function card(rarity: Rarity, front = art(13), back = art(13), shared = holo()): Card3D {
  return new Card3D({ front, back, rarity, holo: shared });
}

describe('两团粒子', () => {
  it('1.35 从盒口冒出、2.97 在卡片前炸开；颗数按稀有度，普通款没有第二团', () => {
    const [a, b] = burstSpecs('n', 1.24, [0, 1.45, 2.4], 100);
    expect(a).toEqual({ at: 1.35, origin: [0, 1.24, 0], count: 90, speed: 1, seed: 100 });
    expect(b).toEqual({ at: 2.97, origin: [0, 1.45, 2.4], count: 0, speed: 0.8, seed: 101 });
    expect(burstSpecs('r', 1, [0, 0, 0], 0).map(s => s.count)).toEqual([160, 120]);
    expect(burstSpecs('sp', 1, [0, 0, 0], 0).map(s => s.count)).toEqual([260, 260]);
  });

  it('同一个种子撒出同样的粒子，换种子就不同', () => {
    const spec = burstSpecs('r', 1, [0, 0, 0], 42)[0];
    expect(particles(spec, 'r')).toEqual(particles(spec, 'r'));
    expect(particles({ ...spec, seed: 43 }, 'r').v).not.toEqual(particles(spec, 'r').v);
  });

  it('粒子向上向外飞：起点在中心 ±0.15 内，向上速度 0.96–2.24 × speed', () => {
    const spec = { ...burstSpecs('sp', 1, [0, 1, 0], 9)[0], speed: 0.8 };
    const p = particles(spec, 'sp');
    for (let i = 0; i < BURST_SIZE; i++) {
      expect(Math.abs(p.p0[i * 3]!)).toBeLessThanOrEqual(0.15);
      expect(p.p0[i * 3 + 1]).toBe(1);
      expect(p.v[i * 3 + 1]!).toBeGreaterThanOrEqual(0.96 * 0.8 - 1e-6);
      expect(p.v[i * 3 + 1]!).toBeLessThanOrEqual(2.24 * 0.8 + 1e-6);
    }
  });

  it('颜色：普通款奶油色，稀有金色，隐藏款彩虹', () => {
    const linear = (hex: string) => new THREE.Color(hex).toArray().map(v => +v.toFixed(4)).join();
    const colorsOf = (r: Rarity) => {
      const c = particles(burstSpecs(r, 1, [0, 0, 0], 5)[0], r).colors;
      return new Set(Array.from({ length: BURST_SIZE }, (_, i) => [...c.slice(i * 3, i * 3 + 3)].map(v => +v.toFixed(4)).join()));
    };
    expect([...colorsOf('n')].every(c => ['#FFF5DD', '#FFE2B0', '#FFFFFF'].map(linear).includes(c))).toBe(true);
    expect([...colorsOf('r')].every(c => ['#FFD34D', '#FFE9A0', '#FFB830'].map(linear).includes(c))).toBe(true);
    expect(colorsOf('sp').size).toBeGreaterThan(200);
  });

  it('炸开前和 2.2 秒后看不见；0.9 秒后开始变淡，2 秒时完全透明', () => {
    const b = new Burst(new THREE.Texture());
    b.setup(burstSpecs('r', 1, [0, 0, 0], 1)[0], 'r');
    for (const [tau, visible] of [[1.34, false], [1.35, true], [1.35 + BURST_LIFE - 0.01, true], [1.35 + BURST_LIFE, false]] as const) {
      b.update(tau);
      expect(b.points.visible, String(tau)).toBe(visible);
    }
    expect(burstOpacity(0.9)).toBe(1);
    expect(burstOpacity(2)).toBe(0);
    b.clear();
    b.update(2);
    expect(b.points.visible).toBe(false);
  });

  it('位置 = 起点 + 速度 × dt − 重力；用不到的粒子藏到下面', () => {
    const spec = burstSpecs('r', 1, [0, 1, 0], 3)[0];
    const b = new Burst(new THREE.Texture());
    b.setup(spec, 'r');
    b.update(spec.at + 0.5);
    const p = particles(spec, 'r');
    const pos = b.points.geometry.getAttribute('position');
    expect(pos.getY(0)).toBeCloseTo(p.p0[1]! + p.v[1]! * 0.5 - GRAVITY * 0.25, 5);
    expect(pos.getY(spec.count)).toBe(-50);
  });

  it('普通款的第二团一颗也不显示', () => {
    const b = new Burst(new THREE.Texture());
    b.setup(burstSpecs('n', 1, [0, 0, 0], 1)[1], 'n');
    b.update(3);
    expect(b.points.visible).toBe(false);
  });
});

describe('开盒里的卡片', () => {
  it('圆角和卡面画布一致：拍立得 13、珍藏版 31（卡面 600 宽对应卡片 0.9）', () => {
    expect(cardRadius(art(13))).toBeCloseTo(0.0195, 10);
    expect(cardRadius(art(31))).toBeCloseTo(0.0465, 10);
  });

  it('圆角矩形的 UV 铺满整张卡面', () => {
    const g = roundedRectGeometry(CARD_SIZE.w, CARD_SIZE.h, 0.05);
    const uv = g.getAttribute('uv');
    const us = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
    const vs = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
    expect([Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)].map(v => +v.toFixed(6))).toEqual([0, 1, 0, 1]);
  });

  it('正反面用卡面画布当 sRGB 贴图，只读不画；背面转 180°', () => {
    const front = art(13);
    const back = art(13);
    const c = card('n', front, back);
    const f = c.group.getObjectByName('front') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    const b = c.group.getObjectByName('back') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    expect(f.material.map!.image).toBe(front.canvas);
    expect(b.material.map!.image).toBe(back.canvas);
    expect(f.material.map!.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(f.material.toneMapped).toBe(false);
    expect(b.rotation.y).toBe(Math.PI);
    expect(f.position.z).toBeGreaterThan(b.position.z);
  });

  it('镭射罩只有稀有和隐藏款：不透明度 0.09 / 0.2，自己复制一份镭射贴图', () => {
    const shared = holo();
    expect(card('n', art(13), art(13), shared).group.getObjectByName('holo')).toBeUndefined();
    for (const r of ['r', 'sp'] as const) {
      const m = card(r, art(40), art(13), shared).group.getObjectByName('holo') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      expect(m.material.opacity).toBe(HOLO_OPACITY[r]);
      expect(m.material.map).not.toBe(shared);
      expect(m.material.blending).toBe(THREE.AdditiveBlending);
    }
  });

  it('珍藏版厚卡有金色侧边，正反面隔得更开；别的卡没有', () => {
    expect(card('n').group.getObjectByName('edge')).toBeUndefined();
    const thick = card('r', art(31, true), art(31, true));
    const edge = thick.group.getObjectByName('edge') as THREE.Mesh<THREE.BufferGeometry, THREE.Material[]>;
    expect(edge.material[0]!.visible).toBe(false);
    expect((edge.material[1] as THREE.MeshStandardMaterial).metalness).toBe(1);
    expect((thick.group.getObjectByName('front') as THREE.Mesh).position.z).toBeCloseTo(0.008, 10);
    expect((card('n').group.getObjectByName('front') as THREE.Mesh).position.z).toBeCloseTo(0.004, 10);
  });

  it('pose 摆上时间轴的姿态，镭射罩跟着卡片转角和时钟流动', () => {
    const c = card('sp');
    expect(c.group.visible).toBe(false);
    const pose = cardPose(3.6, 1.24);
    c.pose(pose, 4.8);
    expect(c.group.visible).toBe(true);
    expect(c.group.position.toArray()).toEqual([pose.x, pose.y, pose.z]);
    expect(c.group.rotation.y).toBeCloseTo(pose.ry, 10);
    expect(c.group.scale.x).toBe(pose.scale);
    const m = c.group.getObjectByName('holo') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    const [u, v] = holoOffset(pose.ry, 4.8);
    expect(m.material.map!.offset.x).toBeCloseTo(u, 5);
    expect(m.material.map!.offset.y).toBeCloseTo(v, 5);
  });

  it('dispose 释放卡片自己的几何体、材质、贴图；共用的镭射贴图不动', () => {
    const shared = holo();
    const c = card('sp', art(31, true), art(31, true), shared);
    const own = new Set<THREE.EventDispatcher<{ dispose: object }>>();
    c.group.traverse(o => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      own.add(mesh.geometry);
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        own.add(m);
        const map = (m as THREE.MeshBasicMaterial).map;
        if (map) own.add(map);
      }
    });
    const disposed = new Set<unknown>();
    for (const x of [...own, shared]) x.addEventListener('dispose', () => disposed.add(x));
    c.dispose();
    for (const x of own) expect(disposed.has(x)).toBe(true);
    expect(disposed.has(shared)).toBe(false);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/three-card.test.ts`
Expected: FAIL，报 `Cannot find module '../src/three/opening/burst'`

- [ ] **Step 3: 写 src/three/opening/burst.ts**

```ts
import * as THREE from 'three';
import type { Rarity } from '../../content/types';
import { mulberry32 } from '../../engine/rng';
import { TAU_FLASH, smooth } from './timeline';

/** 一团粒子最多几颗 */
export const BURST_SIZE = 260;
/** 粒子下落的重力（世界单位 / 秒²） */
export const GRAVITY = 1.9;
/** 一团粒子从炸开到消失的时长 */
export const BURST_LIFE = 2.2;

export interface BurstSpec {
  /** 炸开的 τ */
  at: number;
  origin: readonly [number, number, number];
  /** 这次用几颗（其余藏起来） */
  count: number;
  speed: number;
  seed: number;
}

/** 一次开盒的两团粒子：1.35 从盒口冒出，2.97 翻面时在卡片前炸开（普通款没有第二团）；cardAt 是卡片停住的位置 */
export function burstSpecs(rarity: Rarity, boxTop: number, cardAt: readonly [number, number, number], seed: number): [BurstSpec, BurstSpec] {
  return [
    { at: 1.35, origin: [0, boxTop, 0], count: { n: 90, r: 160, sp: 260 }[rarity], speed: 1, seed },
    { at: TAU_FLASH, origin: cardAt, count: { n: 0, r: 120, sp: 260 }[rarity], speed: 0.8, seed: seed + 1 },
  ];
}

const GOLDS = ['#FFD34D', '#FFE9A0', '#FFB830'];
const CREAMS = ['#FFF5DD', '#FFE2B0', '#FFFFFF'];

export interface Particles {
  /** 起点 xyz */
  p0: Float32Array;
  /** 初速度 xyz */
  v: Float32Array;
  /** 颜色 rgb（线性） */
  colors: Float32Array;
}

/** 按种子撒粒子：起点在 origin 周围 ±0.15，向上向外飞；稀有金色、隐藏彩虹、普通奶油色 */
export function particles(spec: BurstSpec, rarity: Rarity): Particles {
  const rnd = mulberry32(spec.seed);
  const out: Particles = { p0: new Float32Array(BURST_SIZE * 3), v: new Float32Array(BURST_SIZE * 3), colors: new Float32Array(BURST_SIZE * 3) };
  const c = new THREE.Color();
  const [ox, oy, oz] = spec.origin;
  for (let i = 0; i < BURST_SIZE; i++) {
    const a = rnd() * Math.PI * 2;
    const up = 0.6 + rnd() * 0.8;
    const outward = 0.4 + rnd() * 0.9;
    out.p0.set([ox + (rnd() - 0.5) * 0.3, oy, oz + (rnd() - 0.5) * 0.3], i * 3);
    out.v.set([Math.cos(a) * outward * spec.speed, up * spec.speed * 1.6, Math.sin(a) * outward * spec.speed], i * 3);
    if (rarity === 'sp') c.setHSL(rnd(), 1, 0.65);
    else c.set((rarity === 'r' ? GOLDS : CREAMS)[Math.floor(rnd() * 3)]!);
    out.colors.set([c.r, c.g, c.b], i * 3);
  }
  return out;
}

/** 炸开 dt 秒后的不透明度 */
export function burstOpacity(dt: number): number {
  return 1 - smooth(0.9, 2.0, dt);
}

/** 一团粒子（原型 Burst）：位置只由 τ 决定 */
export class Burst {
  readonly points: THREE.Points;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material: THREE.PointsMaterial;
  private readonly position = new THREE.BufferAttribute(new Float32Array(BURST_SIZE * 3), 3);
  private readonly color = new THREE.BufferAttribute(new Float32Array(BURST_SIZE * 3), 3);
  private spec: BurstSpec | null = null;
  private data: Particles | null = null;

  constructor(spark: THREE.Texture) {
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('color', this.color);
    this.material = new THREE.PointsMaterial({ size: 0.07, map: spark, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  setup(spec: BurstSpec, rarity: Rarity): void {
    this.spec = spec;
    this.data = particles(spec, rarity);
    this.color.copyArray(this.data.colors);
    this.color.needsUpdate = true;
    this.material.size = rarity === 'sp' ? 0.085 : 0.065;
  }

  /** 收起来（待机、重置时） */
  clear(): void {
    this.spec = null;
    this.data = null;
    this.points.visible = false;
  }

  update(tau: number): void {
    const { spec, data } = this;
    const dt = spec ? tau - spec.at : -1;
    this.points.visible = !!spec && spec.count > 0 && dt >= 0 && dt < BURST_LIFE;
    if (!this.points.visible || !spec || !data) return;
    for (let i = 0; i < BURST_SIZE; i++) {
      if (i >= spec.count) {
        this.position.setXYZ(i, 0, -50, 0);
        continue;
      }
      const k = i * 3;
      this.position.setXYZ(i, data.p0[k]! + data.v[k]! * dt, data.p0[k + 1]! + data.v[k + 1]! * dt - GRAVITY * dt * dt, data.p0[k + 2]! + data.v[k + 2]! * dt);
    }
    this.position.needsUpdate = true;
    this.material.opacity = burstOpacity(dt);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
```

- [ ] **Step 4: 写 src/three/opening/card3d.ts**

```ts
import * as THREE from 'three';
import type { FaceArt } from '../../cards/render';
import type { Rarity } from '../../content/types';
import { holoOffset, type CardPose } from './timeline';

/** 卡片的世界尺寸（同原型） */
export const CARD_SIZE = { w: 0.9, h: 1.26 } as const;
/** 卡面排版的宽度（cards/layout 的 CARD_W，圆角半径用这个单位） */
export const FACE_LAYOUT_W = 600;
/** 镭射罩的不透明度：普通款没有 */
export const HOLO_OPACITY: Record<Rarity, number> = { n: 0, r: 0.09, sp: 0.2 };
/** 珍藏版厚卡的厚度（世界单位）；普通卡正反面只隔 0.008 */
export const THICK_DEPTH = 0.016;

/** 卡片圆角半径（世界单位）：和卡面画布的圆角一致 */
export function cardRadius(art: FaceArt): number {
  return (art.layout.radius / FACE_LAYOUT_W) * CARD_SIZE.w;
}

function roundedShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** 圆角矩形平面（原型 roundedRectGeo）：UV 铺满整张卡面画布 */
export function roundedRectGeometry(w: number, h: number, r: number): THREE.ShapeGeometry {
  const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 8);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
  return g;
}

/** 卡面贴图：直接拿卡面画布当图（只读不画），sRGB */
function faceTexture(art: FaceArt): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(art.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export interface CardParams {
  front: FaceArt;
  back: FaceArt;
  rarity: Rarity;
  /** 舞台共用的镭射贴图；卡片复制一份自己调偏移 */
  holo: THREE.Texture;
}

/** 开盒里的那张卡：正反两面 + 稀有 / 隐藏款的镭射罩 + 珍藏版的金色厚边。几何体、材质、贴图都归这张卡，dispose 时释放 */
export class Card3D {
  readonly group = new THREE.Group();
  private readonly owned: { dispose(): void }[] = [];
  private readonly holoTexture: THREE.Texture | null;

  constructor({ front, back, rarity, holo }: CardParams) {
    const own = <T extends { dispose(): void }>(x: T): T => {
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
    frontMesh.position.z = half;
    const backMesh = new THREE.Mesh(geometry, face(back));
    backMesh.name = 'back';
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -half;
    this.group.add(frontMesh, backMesh);

    if (thick) {
      // 只露侧面：挤出体的两个端面藏起来，正反面贴图盖在上面
      const edgeGeometry = own(new THREE.ExtrudeGeometry(roundedShape(CARD_SIZE.w - 0.002, CARD_SIZE.h - 0.002, r), { depth: half * 2 - 0.002, bevelEnabled: false, curveSegments: 8 }));
      edgeGeometry.translate(0, 0, -half + 0.001);
      const hidden = own(new THREE.MeshBasicMaterial({ visible: false }));
      const gold = own(new THREE.MeshStandardMaterial({ color: '#E8B64A', metalness: 1, roughness: 0.3 }));
      const edge = new THREE.Mesh(edgeGeometry, [hidden, gold]);
      edge.name = 'edge';
      this.group.add(edge);
    }

    this.holoTexture = null;
    if (HOLO_OPACITY[rarity] > 0) {
      const t = own(holo.clone());
      t.needsUpdate = true;
      this.holoTexture = t;
      const material = own(new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: HOLO_OPACITY[rarity], blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'holo';
      mesh.position.z = half + 0.002;
      this.group.add(mesh);
    }
    this.group.visible = false;
  }

  pose(p: CardPose, time: number): void {
    this.group.visible = p.visible;
    this.group.position.set(p.x, p.y, p.z);
    this.group.rotation.set(p.rx, p.ry, p.rz);
    this.group.scale.setScalar(p.scale);
    if (this.holoTexture) this.holoTexture.offset.set(...holoOffset(p.ry, time));
  }

  dispose(): void {
    for (const x of this.owned) x.dispose();
    this.owned.length = 0;
  }
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/three-card.test.ts`
Expected: PASS（14 个测试）

- [ ] **Step 6: 全量测试和类型检查**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 385 个测试）；类型检查退出码 0

- [ ] **Step 7: 提交**

```powershell
git add src/three/opening/burst.ts src/three/opening/card3d.ts tests/three-card.test.ts
git commit -m "feat: particle bursts and 3D card"
```

---

### Task 6: 舞台外壳、渲染循环、闪白标题层和 2D 降级

**Files:**
- Create: `src/three/opening/loop.ts`、`src/three/opening/impl.ts`、`src/three/opening/overlay.ts`、`src/three/opening/opening.css`、`src/three/opening/stage.ts`、`src/three/opening/fallback2d.ts`、`src/three/opening/index.ts`
- Test: `tests/three-loop.test.ts`、`tests/three-stage.test.ts`、`tests/three-fallback.test.ts`

**Interfaces:**
- Consumes: Task 2 的全部类型、`CueTracker`、`frameTime`、`FRAME_SEED`、`MAX_STEP`、`TAU_DONE`、`TAU_FLASH`、`CARD_REST`、`cardPose`、`flashOpacity`、`titlePose`、`sceneDim`、`boxShake`、`seamGlow`、`innerLight`、`beam`、`halo`、`idleSway`、`stageBackground`、`omenColor`、`BASE_FOV`；Task 3 的 `paintFallbackBox`、`FALLBACK_LID`、`TEXTURE_SIZE`；Task 4 的 `PEDESTAL_H`、`TIER_DIMS`、`basicLid`、`premiumOpen`、`deluxeOpen`；Task 5 的 `burstSpecs`、`particles`、`burstOpacity`、`GRAVITY`、`BurstSpec`、`Particles`、`HOLO_OPACITY`；`src/cards/fonts.ts` 的 `FONT_STACK`
- Produces:
  - `loop.ts`：`interface LoopDeps { requestFrame(cb); cancelFrame(id); watchVisible(host, onChange): () => void }`、`browserLoopDeps`、`type Tick = (dt: number, now: number) => void`（dt 秒、now 毫秒；重新开始后的第一帧 dt = 0）、`class RenderLoop { constructor(host, tick, deps?); get running(); setPaused(paused); dispose() }`
  - `impl.ts`：`interface ImplRun { tier; rarity; series; cardFront; cardBack; seed }`、`interface FrameInput { time; phase; tau: number | null }`、`interface StageImpl { readonly mode; setBox(tier, series); startRun(run); clearRun(); render(frame); resize(width, height); cardRect(): ScreenRect | null; dispose() }`
  - `overlay.ts`：`interface OverlayState { tau; rarity; title }`、`interface OverlayStyle { flash; title: { visible; opacity; scale } }`、`overlayStyle(state | null): OverlayStyle`、`interface Overlay { update(state | null); dispose() }`、`createOverlay(host): Overlay`（类名 `mzo-flash`（隐藏款加 `sp`）、`mzo-title`（加 `n` / `r` / `sp`））
  - `opening.css`：类名 `mzo-stage`、`mzo-gl`、`mzo-flash`、`mzo-title`、`mzo-2d`、`mzo-2d-pedestal`、`mzo-2d-box`、`mzo-2d-glow`、`mzo-2d-beam`、`mzo-2d-fx`、`mzo-2d-card`
  - `stage.ts`：`interface ImplOptions { pixelRatioCap }`、`interface StageDeps { createWebGL(host, options, onLost): StageImpl | null; createFallback(host, options): StageImpl; createOverlay(host): Overlay; createLoop(host, tick): { setPaused; dispose }; watchSize(host, onResize): () => void }`、`createStage(host, options: OpeningOptions, deps: StageDeps): OpeningStage`
  - `fallback2d.ts`：`UNIT = 26`、`FLOOR = 74`、`BOX_TOP = 44`、`BOX_HEIGHT = 30`（单位 cqh：舞台高度的百分之一）、`screenY(y)`、`depthScale(z)`、`boxTopCqh(tier)`、`boxTopWorld(tier)`、`interface FallbackFrame`、`fallbackFrame(tier, rarity | null, frame: FrameInput): FallbackFrame`、`interface Dot { x; y; r; color; alpha }`、`POINT_SCALE`、`SPARK_CORE = 0.6`、`burstDots(spec, data, colors, rarity, tau): Dot[]`、`dotColors(data): string[]`、`createFallbackImpl(host, pixelRatioCap): StageImpl`
  - `index.ts`：`createOpeningStage(host, options = {}): OpeningStage` 和全部对外类型。本任务里 `createWebGL` 先一律返回 null（舞台总是 2D），Task 7 接上 WebGL

- [ ] **Step 1: 写失败的测试 tests/three-loop.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { RenderLoop, type LoopDeps } from '../src/three/opening/loop';

/** 假 rAF：手动推进；可见性由测试切换 */
function fakeDeps() {
  let next = 1;
  const frames = new Map<number, (now: number) => void>();
  let setVisible: (v: boolean) => void = () => {};
  let unwatched = 0;
  const deps: LoopDeps = {
    requestFrame(cb) {
      frames.set(next, cb);
      return next++;
    },
    cancelFrame(id) {
      frames.delete(id);
    },
    watchVisible(_host, onChange) {
      setVisible = onChange;
      onChange(true);
      return () => void unwatched++;
    },
  };
  return {
    deps,
    /** 跑一帧：把当前排着的回调都调一遍 */
    frame(now: number) {
      const due = [...frames.values()];
      frames.clear();
      for (const cb of due) cb(now);
    },
    pending: () => frames.size,
    visible: (v: boolean) => setVisible(v),
    unwatched: () => unwatched,
  };
}

const host = {} as Element;

describe('渲染循环', () => {
  it('可见时一直跑；dt 是秒，第一帧是 0', () => {
    const f = fakeDeps();
    const ticks: [number, number][] = [];
    const loop = new RenderLoop(host, (dt, now) => ticks.push([dt, now]), f.deps);
    expect(loop.running).toBe(true);
    f.frame(1000);
    f.frame(1016);
    f.frame(1050);
    expect(ticks.map(([dt]) => +dt.toFixed(3))).toEqual([0, 0.016, 0.034]);
    expect(ticks.map(([, now]) => now)).toEqual([1000, 1016, 1050]);
    expect(f.pending()).toBe(1);
  });

  it('看不见时停下、不排帧；恢复后第一帧 dt 又是 0（τ 不会因为后台时间猛跳）', () => {
    const f = fakeDeps();
    const dts: number[] = [];
    const loop = new RenderLoop(host, dt => dts.push(dt), f.deps);
    f.frame(0);
    f.frame(16);
    f.visible(false);
    expect(loop.running).toBe(false);
    expect(f.pending()).toBe(0);
    f.visible(true);
    f.frame(60_000);
    f.frame(60_016);
    expect(dts.map(d => +d.toFixed(3))).toEqual([0, 0.016, 0, 0.016]);
  });

  it('暂停时停下，取消暂停后继续', () => {
    const f = fakeDeps();
    let ticks = 0;
    const loop = new RenderLoop(host, () => ticks++, f.deps);
    loop.setPaused(true);
    expect(f.pending()).toBe(0);
    f.frame(0);
    expect(ticks).toBe(0);
    loop.setPaused(false);
    f.frame(16);
    expect(ticks).toBe(1);
  });

  it('看不见又暂停，变可见也不跑，取消暂停才跑', () => {
    const f = fakeDeps();
    const loop = new RenderLoop(host, () => {}, f.deps);
    f.visible(false);
    loop.setPaused(true);
    f.visible(true);
    expect(loop.running).toBe(false);
    loop.setPaused(false);
    expect(loop.running).toBe(true);
  });

  it('dispose 取消排着的帧、取消订阅，之后什么都不再跑；可以重复调用', () => {
    const f = fakeDeps();
    let ticks = 0;
    const loop = new RenderLoop(host, () => ticks++, f.deps);
    loop.dispose();
    loop.dispose();
    expect(f.pending()).toBe(0);
    expect(f.unwatched()).toBe(1);
    loop.setPaused(false);
    f.visible(true);
    f.frame(0);
    expect(ticks).toBe(0);
    expect(loop.running).toBe(false);
  });
});
```

- [ ] **Step 2: 写失败的测试 tests/three-stage.test.ts**

外壳用假的渲染实现、假循环和假尺寸测试，`random` 依次返回 0.25、0.5、0.75……（第一次给待机相位，之后每次开盒取一个种子）。

```ts
import { describe, expect, it } from 'vitest';
import type { FaceArt } from '../src/cards/render';
import type { BoxTier, Rarity } from '../src/content/types';
import type { FrameInput, ImplRun, StageImpl } from '../src/three/opening/impl';
import type { Tick } from '../src/three/opening/loop';
import type { OverlayState } from '../src/three/opening/overlay';
import { createStage, type StageDeps } from '../src/three/opening/stage';
import { FRAME_SEED, FRAME_TIME, TAU_FLASH } from '../src/three/opening/timeline';
import type { OpeningCue, OpeningOptions, OpeningParams, OpeningSeries, StageMode } from '../src/three/opening/types';

const ORANGE: OpeningSeries = { name: '橘猫系列', color: '#F29340', colorDark: '#B8621F' };
const RAGDOLL: OpeningSeries = { name: '布偶猫系列', color: '#E58DB0', colorDark: '#B85C82' };
const front = { key: 'front' } as unknown as FaceArt;
const back = { key: 'back' } as unknown as FaceArt;

type Call = [string, ...unknown[]];

class FakeImpl implements StageImpl {
  calls: Call[] = [];
  frames: FrameInput[] = [];
  disposed = false;
  constructor(readonly mode: StageMode) {}
  setBox(tier: BoxTier, series: OpeningSeries) { this.calls.push(['setBox', tier, series.name]); }
  startRun(run: ImplRun) { this.calls.push(['startRun', run.tier, run.rarity, run.seed]); }
  clearRun() { this.calls.push(['clearRun']); }
  render(frame: FrameInput) { this.frames.push(frame); }
  resize(w: number, h: number) { this.calls.push(['resize', w, h]); }
  cardRect() { return { x: 1, y: 2, width: 3, height: 4 }; }
  dispose() { this.disposed = true; }
}

interface Harness {
  stage: ReturnType<typeof createStage>;
  gl: FakeImpl | null;
  fallbacks: FakeImpl[];
  overlay: (OverlayState | null)[];
  /** 推进 seconds 秒，每帧 dt（默认 60fps） */
  run(seconds: number, dt?: number): void;
  tick(dt: number): void;
  paused: boolean[];
  resize(w: number, h: number): void;
  lose(): void;
  loopDisposed: () => boolean;
  overlayDisposed: () => boolean;
  unwatched: () => boolean;
  host: { classList: Set<string> };
}

function harness(options: OpeningOptions = {}, webgl = true): Harness {
  let tick: Tick = () => {};
  let onResize: (w: number, h: number) => void = () => {};
  let lost: () => void = () => {};
  let now = 0;
  let loopDisposed = false;
  let overlayDisposed = false;
  let unwatched = false;
  const h = {
    gl: null as FakeImpl | null,
    fallbacks: [] as FakeImpl[],
    overlay: [] as (OverlayState | null)[],
    paused: [] as boolean[],
  };
  const classes = new Set<string>();
  const host = { classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } } as unknown as HTMLElement;
  const deps: StageDeps = {
    createWebGL(_host, _o, onLost) {
      if (!webgl) return null;
      lost = onLost;
      h.gl = new FakeImpl('webgl');
      return h.gl;
    },
    createFallback() {
      const f = new FakeImpl('2d');
      h.fallbacks.push(f);
      return f;
    },
    createOverlay: () => ({ update: s => h.overlay.push(s), dispose: () => void (overlayDisposed = true) }),
    createLoop(_host, t) {
      tick = t;
      return { setPaused: p => h.paused.push(p), dispose: () => void (loopDisposed = true) };
    },
    watchSize(_host, cb) {
      onResize = cb;
      cb(270, 400);
      return () => void (unwatched = true);
    },
  };
  let rnd = 0;
  const stage = createStage(host, { random: () => (rnd = (rnd + 0.25) % 1), ...options }, deps);
  const step = (dt: number) => {
    now += dt * 1000;
    tick(dt, now);
  };
  return {
    stage,
    ...h,
    get gl() { return h.gl; },
    run(seconds, dt = 1 / 60) {
      for (let t = 0; t < seconds - 1e-9; t += dt) step(dt);
    },
    tick: step,
    resize: (w, hh) => onResize(w, hh),
    lose: () => lost(),
    loopDisposed: () => loopDisposed,
    overlayDisposed: () => overlayDisposed,
    unwatched: () => unwatched,
    host: { classList: classes },
  };
}

function params(tier: BoxTier, rarity: Rarity, cues: OpeningCue[] = [], series = ORANGE): OpeningParams {
  return { tier, rarity, series, cardFront: front, cardBack: back, resultTitle: '★★ 稀有款  测试', onCue: c => cues.push(c) };
}

const settled = async (p: Promise<void>) => {
  let done = false;
  void p.then(() => (done = true));
  await Promise.resolve();
  await Promise.resolve();
  return done;
};

const lastTau = (impl: FakeImpl) => impl.frames[impl.frames.length - 1]!.tau;

describe('开盒舞台：选择渲染方式', () => {
  it('默认用 WebGL；forceFallback 或建不了 WebGL 时用 2D', () => {
    expect(harness().stage.mode).toBe('webgl');
    const forced = harness({ forceFallback: true });
    expect(forced.stage.mode).toBe('2d');
    expect(forced.gl).toBeNull();
    expect(harness({}, false).stage.mode).toBe('2d');
  });

  it('宿主加上 mzo-stage；一开始就按宿主尺寸设一次', () => {
    const h = harness();
    expect(h.host.classList.has('mzo-stage')).toBe(true);
    expect(h.gl!.calls).toContainEqual(['resize', 270, 400]);
  });
});

describe('开盒舞台：一次开盒', () => {
  it('playOpening 立刻发 shake；豪华盒 0.5 发 unlock；2.97 发 flash；每个只发一次', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    h.stage.playOpening(params('deluxe', 'sp', cues));
    expect(cues).toEqual(['shake']);
    h.run(0.49);
    expect(cues).toEqual(['shake']);
    h.run(0.03);
    expect(cues).toEqual(['shake', 'unlock']);
    h.run(3);
    expect(cues).toEqual(['shake', 'unlock', 'flash']);
    h.run(5);
    expect(cues).toEqual(['shake', 'unlock', 'flash']);
  });

  it('普通盒、精品盒没有 unlock', () => {
    for (const tier of ['basic', 'premium'] as const) {
      const h = harness();
      const cues: OpeningCue[] = [];
      h.stage.playOpening(params(tier, 'n', cues));
      h.run(4);
      expect(cues).toEqual(['shake', 'flash']);
    }
  });

  it('done 在 τ ≥ 3.4 时完成；之后场景继续画（恢复亮度、卡片浮动）', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.run(3.38);
    expect(await settled(run.done)).toBe(false);
    h.run(0.05);
    expect(await settled(run.done)).toBe(true);
    const before = h.gl!.frames.length;
    h.run(2);
    expect(h.gl!.frames.length).toBeGreaterThan(before + 100);
    expect(lastTau(h.gl!)).toBeGreaterThan(5);
  });

  it('卡顿时 τ 每帧最多前进 0.1 秒', () => {
    const h = harness();
    h.stage.playOpening(params('basic', 'n'));
    h.tick(2);
    expect(lastTau(h.gl!)).toBeCloseTo(0.1, 10);
  });

  it('每次开盒用 random 定粒子种子；舞台先换上这一档盒子', () => {
    const h = harness();
    h.stage.playOpening(params('premium', 'r', [], RAGDOLL));
    expect(h.gl!.calls.slice(-2)).toEqual([['setBox', 'premium', '布偶猫系列'], ['startRun', 'premium', 'r', 500000]]);
  });

  it('同一档同一系列不重建盒子', () => {
    const h = harness();
    h.stage.setBox('basic', ORANGE);
    h.stage.playOpening(params('basic', 'n'));
    expect(h.gl!.calls.filter(c => c[0] === 'setBox').length).toBe(1);
  });

  it('叠加层每帧拿到 τ、稀有度和标题；待机时是 null', () => {
    const h = harness();
    h.run(0.1);
    expect(h.overlay[h.overlay.length - 1]).toBeNull();
    h.stage.playOpening(params('basic', 'sp'));
    h.run(0.5);
    expect(h.overlay[h.overlay.length - 1]).toMatchObject({ rarity: 'sp', title: '★★ 稀有款  测试' });
  });
});

describe('开盒舞台：跳过', () => {
  it('跳到 2.97：补发 flash，跳过的 unlock 不再发；再跳没有用', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening(params('deluxe', 'r', cues));
    h.run(0.2);
    run.skip();
    expect(cues).toEqual(['shake', 'flash']);
    run.skip();
    h.run(1);
    expect(cues).toEqual(['shake', 'flash']);
    expect(lastTau(h.gl!)).toBeGreaterThan(TAU_FLASH);
  });

  it('2.97 以后跳过什么都不做', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening(params('basic', 'n', cues));
    h.run(3.1);
    const tau = lastTau(h.gl!)!;
    run.skip();
    h.tick(0);
    expect(lastTau(h.gl!)).toBeCloseTo(tau, 10);
    expect(cues).toEqual(['shake', 'flash']);
  });

  it('跳过后约 0.43 秒 done 完成', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'n'));
    run.skip();
    h.run(0.41);
    expect(await settled(run.done)).toBe(false);
    h.run(0.03);
    expect(await settled(run.done)).toBe(true);
  });

  it('上一次开盒的 skip 不影响这一次', () => {
    const h = harness();
    const first = h.stage.playOpening(params('basic', 'n'));
    const cues: OpeningCue[] = [];
    h.stage.playOpening(params('basic', 'n', cues));
    first.skip();
    expect(cues).toEqual(['shake']);
  });
});

describe('开盒舞台：打断', () => {
  it('reset：done 完成，卡片收起，回到待机', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.run(1);
    h.stage.reset();
    expect(await settled(run.done)).toBe(true);
    expect(h.gl!.calls[h.gl!.calls.length - 1]).toEqual(['clearRun']);
    h.run(0.1);
    expect(lastTau(h.gl!)).toBeNull();
  });

  it('再开一次：上一次的 done 完成，新的一次从 τ = 0 开始', async () => {
    const h = harness();
    const first = h.stage.playOpening(params('basic', 'r'));
    h.run(1);
    h.stage.playOpening(params('basic', 'r'));
    expect(await settled(first.done)).toBe(true);
    h.tick(1 / 60);
    expect(lastTau(h.gl!)).toBeCloseTo(1 / 60, 10);
  });

  it('setBox 会结束正在进行的开盒', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.stage.setBox('deluxe', ORANGE);
    expect(await settled(run.done)).toBe(true);
    h.run(0.1);
    expect(lastTau(h.gl!)).toBeNull();
  });

  it('onCue 里再开一次也安全：旧的一次不再推进', () => {
    const h = harness();
    const second: OpeningCue[] = [];
    h.stage.playOpening({ ...params('basic', 'n'), onCue: c => { if (c === 'flash') h.stage.playOpening(params('basic', 'n', second)); } });
    h.run(3.2);
    expect(second).toEqual(['shake']);
    expect(lastTau(h.gl!)).toBeLessThan(0.3);
  });

  it('setPaused 交给渲染循环', () => {
    const h = harness();
    h.stage.setPaused(true);
    h.stage.setPaused(false);
    expect(h.paused).toEqual([true, false]);
  });
});

describe('开盒舞台：截图帧', () => {
  it('开盒帧：固定种子、相位 0、time = 1.2 + τ；不发触感时刻；之后循环不再画', () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    h.stage.renderFrame({ ...params('premium', 'sp', cues), tau: 1.9 });
    expect(h.gl!.calls.slice(-2)).toEqual([['setBox', 'premium', '橘猫系列'], ['startRun', 'premium', 'sp', FRAME_SEED]]);
    expect(h.gl!.frames[h.gl!.frames.length - 1]).toEqual({ time: FRAME_TIME + 1.9, phase: 0, tau: 1.9 });
    expect(h.overlay[h.overlay.length - 1]).toEqual({ tau: 1.9, rarity: 'sp', title: '★★ 稀有款  测试' });
    const count = h.gl!.frames.length;
    h.run(1);
    expect(h.gl!.frames.length).toBe(count);
    expect(cues).toEqual([]);
  });

  it('待机帧：time 默认 1.2，可以指定', () => {
    const h = harness();
    h.stage.renderFrame({ tier: 'deluxe', series: ORANGE });
    expect(h.gl!.frames[h.gl!.frames.length - 1]).toEqual({ time: FRAME_TIME, phase: 0, tau: null });
    h.stage.renderFrame({ tier: 'deluxe', series: ORANGE, time: 3 });
    expect(h.gl!.frames[h.gl!.frames.length - 1]).toEqual({ time: 3, phase: 0, tau: null });
  });

  it('尺寸变了重画同一帧', () => {
    const h = harness();
    h.stage.renderFrame({ ...params('basic', 'r'), tau: 3.6 });
    h.resize(390, 844);
    expect(h.gl!.calls[h.gl!.calls.length - 1]).toEqual(['resize', 390, 844]);
    expect(h.gl!.frames[h.gl!.frames.length - 1]).toEqual({ time: FRAME_TIME + 3.6, phase: 0, tau: 3.6 });
  });

  it('截图帧会结束正在进行的开盒；reset 或 playOpening 后循环接着画', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.stage.renderFrame({ tier: 'basic', series: ORANGE });
    expect(await settled(run.done)).toBe(true);
    h.stage.reset();
    const count = h.gl!.frames.length;
    h.run(0.1);
    expect(h.gl!.frames.length).toBeGreaterThan(count);
  });
});

describe('开盒舞台：WebGL 上下文丢失', () => {
  it('换成 2D：盒子和这次开盒原样交过去，τ 接着走，触感时刻不重发，done 照常完成', async () => {
    const h = harness();
    const cues: OpeningCue[] = [];
    const run = h.stage.playOpening(params('deluxe', 'sp', cues));
    h.run(1);
    h.lose();
    expect(h.stage.mode).toBe('2d');
    expect(h.gl!.disposed).toBe(true);
    const fb = h.fallbacks[0]!;
    expect(fb.calls).toEqual([['resize', 270, 400], ['setBox', 'deluxe', '橘猫系列'], ['startRun', 'deluxe', 'sp', 500000]]);
    h.tick(1 / 60);
    expect(fb.frames[0]!.tau).toBeGreaterThan(1);
    h.run(3);
    expect(cues).toEqual(['shake', 'unlock', 'flash']);
    expect(await settled(run.done)).toBe(true);
  });

  it('截图帧时丢失：2D 立刻重画同一帧', () => {
    const h = harness();
    h.stage.renderFrame({ ...params('basic', 'r'), tau: 3.6 });
    h.lose();
    const fb = h.fallbacks[0]!;
    expect(fb.calls[fb.calls.length - 1]).toEqual(['startRun', 'basic', 'r', FRAME_SEED]);
    expect(fb.frames).toEqual([{ time: FRAME_TIME + 3.6, phase: 0, tau: 3.6 }]);
  });

  it('已经是 2D 时再报丢失不做事', () => {
    const h = harness();
    h.lose();
    h.lose();
    expect(h.fallbacks.length).toBe(1);
  });
});

describe('开盒舞台：dispose', () => {
  it('done 完成；循环、尺寸订阅、叠加层、渲染实现都释放；宿主去掉 mzo-stage；之后的调用不做事', async () => {
    const h = harness();
    const run = h.stage.playOpening(params('basic', 'r'));
    h.stage.dispose();
    h.stage.dispose();
    expect(await settled(run.done)).toBe(true);
    expect([h.loopDisposed(), h.unwatched(), h.overlayDisposed(), h.gl!.disposed]).toEqual([true, true, true, true]);
    expect(h.host.classList.has('mzo-stage')).toBe(false);
    const after = h.stage.playOpening(params('basic', 'r'));
    expect(await settled(after.done)).toBe(true);
    h.stage.reset();
    h.stage.renderFrame({ tier: 'basic', series: ORANGE });
    expect(h.stage.debugCardRect()).toBeNull();
    h.lose();
    expect(h.fallbacks.length).toBe(0);
  });

  it('debugCardRect 交给渲染实现', () => {
    expect(harness().stage.debugCardRect()).toEqual({ x: 1, y: 2, width: 3, height: 4 });
  });
});
```

- [ ] **Step 3: 写失败的测试 tests/three-fallback.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { burstSpecs, particles } from '../src/three/opening/burst';
import { BOX_TOP, FLOOR, UNIT, boxTopCqh, boxTopWorld, burstDots, depthScale, dotColors, fallbackFrame, screenY } from '../src/three/opening/fallback2d';
import { stageBackground } from '../src/three/opening/look';
import { overlayStyle } from '../src/three/opening/overlay';
import { CARD_REST, FRAME_TIME, flashOpacity, sceneDim, titlePose } from '../src/three/opening/timeline';
import { BOX_TIERS } from '../src/content/types';

const at = (tau: number | null, time = FRAME_TIME + (tau ?? 0)) => ({ time, phase: 0, tau });

describe('2D 降级的舞台比例', () => {
  it('展台顶面在 74cqh，世界 1 单位 26cqh；卡片停住时放大 1.5 倍', () => {
    expect(screenY(0.14)).toBe(FLOOR);
    expect(screenY(1.14)).toBe(FLOOR - UNIT);
    expect(depthScale(0)).toBe(1);
    expect(depthScale(CARD_REST[2])).toBe(1.5);
  });

  it('盒顶取盒子图里盖子的下沿：普通盒最高，豪华盒最低；世界高度和舞台位置一一对应', () => {
    const tops = BOX_TIERS.map(boxTopCqh);
    expect(tops[0]).toBeGreaterThan(BOX_TOP);
    expect(tops[0]!).toBeLessThan(tops[1]!);
    expect(tops[1]!).toBeLessThan(tops[2]!);
    for (const tier of BOX_TIERS) expect(screenY(boxTopWorld(tier))).toBeCloseTo(boxTopCqh(tier), 10);
  });
});

describe('2D 降级的一帧', () => {
  it('待机：只有盒子摆动，没有光、没有卡片，背景不变暗', () => {
    const f = fallbackFrame('basic', null, at(null));
    expect(f.background).toBe(stageBackground('basic', 0));
    expect(f.lid).toBe('none');
    expect([f.seam.opacity, f.inner.opacity, f.beam.opacity, f.halo.opacity]).toEqual([0, 0, 0, 0]);
    expect(f.card).toBeNull();
    expect(f.box).toMatch(/^translateY\(-?[\d.]+cqh\) rotateY\(-?[\d.]+rad\)$/);
  });

  it('同一组输入画出同一帧；τ 为 null 时 rarity 不起作用', () => {
    expect(fallbackFrame('deluxe', 'sp', at(1.9))).toEqual(fallbackFrame('deluxe', 'sp', at(1.9)));
    expect(fallbackFrame('deluxe', 'sp', at(null))).toEqual(fallbackFrame('deluxe', null, at(null)));
  });

  it('0.6：摇晃、盒缝发光、场景变暗，盖子还没动', () => {
    const f = fallbackFrame('premium', 'r', at(0.6));
    expect(f.seam.opacity).toBeGreaterThan(0.4);
    expect(f.brightness).toBeLessThan(1);
    expect(f.background).toBe(stageBackground('premium', sceneDim(0.6)));
    expect(f.lid).toBe('translate(0cqh, 0cqh) rotate(0rad)');
    expect(f.card).toBeNull();
  });

  it('1.2：普通盒、精品盒盖子往上飞，豪华盒箱盖向后翻；光柱亮起', () => {
    const basic = fallbackFrame('basic', 'sp', at(1.2));
    expect(basic.lid).toMatch(/^translate\(-[\d.]+cqh, -[\d.]+cqh\) rotate\(-[\d.]+rad\)$/);
    expect(fallbackFrame('deluxe', 'sp', at(1.2)).lid).toMatch(/^rotateX\(-[\d.]+rad\)$/);
    expect(basic.beam.opacity).toBeGreaterThan(0);
    expect(basic.beam.height).toBeGreaterThan(0);
    expect(basic.beam.top).toBeGreaterThan(basic.beam.base);
  });

  it('3.6：卡片正面朝前停在镜头前，完全不透明；场景开始恢复', () => {
    const f = fallbackFrame('deluxe', 'sp', at(3.6));
    expect(f.card!.opacity).toBe(1);
    const ry = Number(/rotateY\((-?[\d.]+)rad\)/.exec(f.card!.transform)![1]);
    expect(Math.cos(ry)).toBeGreaterThan(0.95);
    const scale = Number(/scale\(([\d.]+)\)/.exec(f.card!.transform)![1]);
    expect(scale).toBeCloseTo(1.5, 1);
  });

  it('1.5：卡片背面朝前刚升起，半透明', () => {
    const f = fallbackFrame('basic', 'n', at(1.5));
    expect(f.card!.opacity).toBeGreaterThan(0);
    expect(f.card!.opacity).toBeLessThan(0.2);
    const ry = Number(/rotateY\((-?[\d.]+)rad\)/.exec(f.card!.transform)![1]);
    expect(ry).toBeCloseTo(Math.PI, 3);
  });
});

describe('2D 降级的粒子', () => {
  const spec = burstSpecs('sp', boxTopWorld('basic'), CARD_REST, 7)[0];
  const data = particles(spec, 'sp');
  const colors = dotColors(data);

  it('颜色转成 sRGB 的 CSS 颜色', () => {
    expect(colors.length).toBe(260);
    for (const c of colors) expect(c).toMatch(/^rgb\(\d+,\d+,\d+\)$/);
  });

  it('炸开前、熄灭后没有点；炸开时从盒顶出来', () => {
    expect(burstDots(spec, data, colors, 'sp', 1.3)).toEqual([]);
    expect(burstDots(spec, data, colors, 'sp', spec.at + 2.2)).toEqual([]);
    const dots = burstDots(spec, data, colors, 'sp', spec.at);
    expect(dots.length).toBe(260);
    for (const d of dots) expect(d.y).toBeCloseTo(screenY(boxTopWorld('basic')), 6);
  });

  it('普通款的第二团没有点', () => {
    const second = burstSpecs('n', 1, CARD_REST, 7)[1];
    expect(burstDots(second, particles(second, 'n'), colors, 'n', 3)).toEqual([]);
  });
});

describe('闪爆和标题', () => {
  it('待机什么都不显示；开盒时由 τ 决定', () => {
    expect(overlayStyle(null)).toEqual({ flash: 0, title: { visible: false, opacity: 0, scale: 0.6 } });
    for (const tau of [2.9, 2.97, 3.1, 3.6]) {
      expect(overlayStyle({ tau, rarity: 'r', title: 'x' })).toEqual({ flash: flashOpacity(tau, 'r'), title: titlePose(tau) });
    }
  });
});
```

- [ ] **Step 4: 运行测试确认失败**

Run: `npx vitest run tests/three-loop.test.ts tests/three-stage.test.ts tests/three-fallback.test.ts`
Expected: FAIL，三个文件分别报 `Cannot find module '../src/three/opening/loop'`、`…/stage'`、`…/fallback2d'`

- [ ] **Step 5: 写 src/three/opening/loop.ts**

```ts
/** 渲染循环用到的浏览器能力；测试时换成假的 */
export interface LoopDeps {
  requestFrame(cb: (now: number) => void): number;
  cancelFrame(id: number): void;
  /** 订阅「舞台在不在屏幕上、页面是不是在前台」，立刻回调一次当前状态；返回取消订阅 */
  watchVisible(host: Element, onChange: (visible: boolean) => void): () => void;
}

export const browserLoopDeps: LoopDeps = {
  requestFrame: cb => requestAnimationFrame(cb),
  cancelFrame: id => cancelAnimationFrame(id),
  watchVisible(host, onChange) {
    let inView = true;
    const report = () => onChange(inView && document.visibilityState === 'visible');
    const io = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1]!.isIntersecting;
      report();
    });
    io.observe(host);
    document.addEventListener('visibilitychange', report);
    report();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', report);
    };
  },
};

/** 每帧回调：dt 是距上一帧的秒数（刚开始或刚恢复时是 0），now 是 rAF 时间戳（毫秒） */
export type Tick = (dt: number, now: number) => void;

/**
 * 舞台唯一的 rAF 循环：只在舞台可见、页面在前台、没有暂停时跑。
 * 停下再恢复时第一帧 dt 为 0，开盒的 τ 不会因为后台时间猛跳
 */
export class RenderLoop {
  private frame: number | null = null;
  private last: number | null = null;
  private visible = false;
  private paused = false;
  private disposed = false;
  private readonly unwatch: () => void;
  private readonly tick: Tick;
  private readonly deps: LoopDeps;

  constructor(host: Element, tick: Tick, deps: LoopDeps = browserLoopDeps) {
    this.tick = tick;
    this.deps = deps;
    this.unwatch = deps.watchVisible(host, v => {
      this.visible = v;
      this.update();
    });
  }

  get running(): boolean {
    return this.frame !== null;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.update();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unwatch();
    this.update();
  }

  private update(): void {
    const want = this.visible && !this.paused && !this.disposed;
    if (want && this.frame === null) {
      this.last = null;
      this.frame = this.deps.requestFrame(this.step);
    } else if (!want && this.frame !== null) {
      this.deps.cancelFrame(this.frame);
      this.frame = null;
    }
  }

  private readonly step = (now: number): void => {
    const dt = this.last === null ? 0 : Math.max(0, (now - this.last) / 1000);
    this.last = now;
    this.frame = this.deps.requestFrame(this.step);
    this.tick(dt, now);
  };
}
```

- [ ] **Step 6: 写 src/three/opening/impl.ts**

```ts
import type { FaceArt } from '../../cards/render';
import type { BoxTier, Rarity } from '../../content/types';
import type { OpeningSeries, ScreenRect, StageMode } from './types';

/** 一次开盒交给渲染实现的东西（种子由舞台定，换渲染方式时原样交给新的实现） */
export interface ImplRun {
  tier: BoxTier;
  rarity: Rarity;
  series: OpeningSeries;
  cardFront: FaceArt;
  cardBack: FaceArt;
  seed: number;
}

/** 要画的一帧：舞台时钟、待机摆动的相位、开盒的 τ（null 是待机） */
export interface FrameInput {
  time: number;
  phase: number;
  tau: number | null;
}

/**
 * 渲染实现（WebGL 或 2D 降级）：只管按给定的帧画出来，不管时钟、触感时刻和 done。
 * 舞台负责调用顺序：setBox → startRun / clearRun → render
 */
export interface StageImpl {
  readonly mode: StageMode;
  setBox(tier: BoxTier, series: OpeningSeries): void;
  /** 准备一次开盒（建卡片、撒粒子），上一次的卡片释放 */
  startRun(run: ImplRun): void;
  /** 收起卡片和粒子 */
  clearRun(): void;
  render(frame: FrameInput): void;
  /** 舞台尺寸变了（CSS 像素） */
  resize(width: number, height: number): void;
  /** 卡片在舞台上的外框（CSS 像素，相对舞台左上角）；没有卡片时为 null */
  cardRect(): ScreenRect | null;
  dispose(): void;
}
```

- [ ] **Step 7: 写 src/three/opening/overlay.ts**

```ts
import type { Rarity } from '../../content/types';
import { FONT_STACK } from '../../cards/fonts';
import { flashOpacity, titlePose } from './timeline';

/** 盖在画面上的 DOM 层这一帧的样子：τ 为 null 是待机（什么都不显示） */
export interface OverlayState {
  tau: number;
  rarity: Rarity;
  title: string;
}

export interface OverlayStyle {
  flash: number;
  title: { visible: boolean; opacity: number; scale: number };
}

/** 闪爆和标题只由 τ 决定（不用 CSS 过渡，截图和跳过都不会卡在半路） */
export function overlayStyle(state: OverlayState | null): OverlayStyle {
  if (!state) return { flash: 0, title: { visible: false, opacity: 0, scale: 0.6 } };
  return { flash: flashOpacity(state.tau, state.rarity), title: titlePose(state.tau) };
}

export interface Overlay {
  update(state: OverlayState | null): void;
  dispose(): void;
}

/** 闪爆（白光 / 隐藏款彩光）和结果标题，两种渲染方式共用 */
export function createOverlay(host: HTMLElement): Overlay {
  const flash = document.createElement('div');
  const title = document.createElement('div');
  title.style.fontFamily = FONT_STACK.sans;
  host.append(flash, title);
  return {
    update(state) {
      const s = overlayStyle(state);
      flash.className = `mzo-flash${state?.rarity === 'sp' ? ' sp' : ''}`;
      flash.style.opacity = s.flash.toFixed(3);
      title.className = `mzo-title ${state?.rarity ?? 'n'}`;
      if (title.textContent !== (state?.title ?? '')) title.textContent = state?.title ?? '';
      title.style.visibility = s.title.visible ? 'visible' : 'hidden';
      title.style.opacity = s.title.opacity.toFixed(3);
      title.style.transform = `scale(${s.title.scale.toFixed(4)})`;
    },
    dispose() {
      flash.remove();
      title.remove();
    },
  };
}
```

- [ ] **Step 8: 写 src/three/opening/opening.css**

样式照原型的 `.flash`、`.result-title` 移植；字号和位置用 `cqh`（舞台高度的百分之一），舞台多大都一样。

```css
/* 开盒舞台：宿主元素由调用方定尺寸，舞台铺满它。cqh / cqw 按舞台尺寸换算 */
.mzo-stage {
  position: relative;
  overflow: hidden;
  container-type: size;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.mzo-stage > canvas.mzo-gl {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

/* 闪爆和结果标题（两种渲染方式共用） */
.mzo-flash {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(circle at 50% 42%, #fff, rgba(255, 255, 255, 0.65) 35%, rgba(255, 255, 255, 0) 75%);
}
.mzo-flash.sp {
  background: radial-gradient(circle at 50% 42%, #fff, rgba(255, 170, 230, 0.75) 32%, rgba(140, 210, 255, 0.45) 58%, rgba(255, 255, 255, 0) 80%);
}
.mzo-title {
  position: absolute;
  left: 0;
  right: 0;
  top: 4cqh;
  text-align: center;
  font-weight: 900;
  font-size: clamp(14px, 4.3cqh, 30px);
  letter-spacing: 0.08em;
  pointer-events: none;
  visibility: hidden;
}
.mzo-title.n { color: #8a6a4a; }
.mzo-title.r { color: #e09a10; text-shadow: 0 0 12px rgba(255, 200, 80, 0.9); }
.mzo-title.sp {
  background: linear-gradient(90deg, #ff5fc0, #3fc3ff, #ffc93f, #ff5fc0);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.95));
}

/* 2D 降级：DOM + CSS 变换，和 3D 用同一条时间轴 */
.mzo-2d {
  position: absolute;
  inset: 0;
  perspective: 120cqh;
}
.mzo-2d > * { position: absolute; pointer-events: none; }
.mzo-2d-pedestal {
  left: 50%;
  top: 70cqh;
  width: 62cqh;
  height: 9cqh;
  margin-left: -31cqh;
  border-radius: 50%;
  box-shadow: inset 0 -1.2cqh 0 rgba(0, 0, 0, 0.12);
}
.mzo-2d-pedestal.ring { outline: 0.6cqh solid #f2c14e; outline-offset: -0.3cqh; }
.mzo-2d-box {
  left: 50%;
  top: 44cqh;
  width: 24cqh;
  height: 30cqh;
  margin-left: -12cqh;
  transform-style: preserve-3d;
}
.mzo-2d-box > canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  backface-visibility: hidden;
}
.mzo-2d-glow {
  left: 50%;
  border-radius: 50%;
  mix-blend-mode: screen;
}
.mzo-2d-beam {
  left: 50%;
  mix-blend-mode: screen;
  transform-origin: 50% 100%;
}
.mzo-2d-fx { inset: 0; width: 100%; height: 100%; }
.mzo-2d-card {
  left: 50%;
  top: 0;
  width: 23.4cqh;
  height: 32.76cqh;
  transform-style: preserve-3d;
}
.mzo-2d-card > canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  backface-visibility: hidden;
}
.mzo-2d-card > canvas.back { transform: rotateY(180deg); }
```

- [ ] **Step 9: 写 src/three/opening/stage.ts**

```ts
import type { BoxTier } from '../../content/types';
import type { FrameInput, ImplRun, StageImpl } from './impl';
import type { Tick } from './loop';
import type { Overlay, OverlayState } from './overlay';
import { CueTracker, FRAME_SEED, MAX_STEP, TAU_DONE, TAU_FLASH, frameTime } from './timeline';
import type { IdleFrame, OpeningCue, OpeningOptions, OpeningParams, OpeningRun, OpeningSeries, OpeningStage, RunFrame, ScreenRect, StageMode } from './types';

export interface ImplOptions {
  pixelRatioCap: number;
}

/** 舞台用到的外部能力；createOpeningStage 给浏览器实现，测试给假的 */
export interface StageDeps {
  /** 建 WebGL 实现；不支持 WebGL 时返回 null。onLost 在 WebGL 上下文丢失时调用 */
  createWebGL(host: HTMLElement, options: ImplOptions, onLost: () => void): StageImpl | null;
  createFallback(host: HTMLElement, options: ImplOptions): StageImpl;
  createOverlay(host: HTMLElement): Overlay;
  createLoop(host: HTMLElement, tick: Tick): { setPaused(paused: boolean): void; dispose(): void };
  /** 订阅舞台尺寸（CSS 像素），立刻回调一次；返回取消订阅 */
  watchSize(host: HTMLElement, onResize: (width: number, height: number) => void): () => void;
}

interface ActiveRun {
  params: OpeningParams;
  impl: ImplRun;
  tau: number;
  tracker: CueTracker;
  finish: () => void;
  finished: boolean;
}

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

  let impl: StageImpl = (!options.forceFallback && deps.createWebGL(host, implOptions, contextLost)) || deps.createFallback(host, implOptions);
  const overlay = deps.createOverlay(host);
  let box: { tier: BoxTier; series: OpeningSeries } | null = null;
  let active: ActiveRun | null = null;
  let frozen: FrozenFrame | null = null;
  /** 截图帧的开盒参数（上下文丢失后要交给新的实现） */
  let frozenRun: ImplRun | null = null;
  let size = { width: 0, height: 0 };
  let time = 0;
  let disposed = false;

  const loop = deps.createLoop(host, tick);
  const unwatch = deps.watchSize(host, (width, height) => {
    size = { width, height };
    impl.resize(width, height);
    if (frozen) drawFrozen();
  });

  function ensureBox(tier: BoxTier, series: OpeningSeries): void {
    if (box && box.tier === tier && sameSeries(box.series, series)) return;
    box = { tier, series };
    impl.setBox(tier, series);
  }

  function emit(run: ActiveRun, cues: OpeningCue[]): void {
    for (const cue of cues) run.params.onCue?.(cue);
  }

  function finishRun(run: ActiveRun): void {
    if (run.finished) return;
    run.finished = true;
    run.finish();
  }

  /** 结束当前开盒（done 照样完成），收起卡片 */
  function endRun(): void {
    if (!active) return;
    finishRun(active);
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

  function tick(dt: number, now: number): void {
    if (disposed || frozen) return;
    time = now / 1000;
    const run = active;
    if (run) {
      run.tau += Math.min(dt, MAX_STEP);
      emit(run, run.tracker.advance(run.tau));
      if (active === run && run.tau >= TAU_DONE) finishRun(run);
    }
    if (!disposed && !frozen) draw();
  }

  function contextLost(): void {
    if (disposed || impl.mode === '2d') return;
    const lost = impl;
    impl = deps.createFallback(host, implOptions);
    lost.dispose();
    impl.resize(size.width, size.height);
    if (box) impl.setBox(box.tier, box.series);
    const run = active?.impl ?? frozenRun;
    if (run) impl.startRun(run);
    drawFrozen();
  }

  function skip(run: ActiveRun): void {
    if (disposed || run !== active || run.tau >= TAU_FLASH) return;
    run.tau = TAU_FLASH;
    emit(run, run.tracker.skipTo(TAU_FLASH));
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
    },
    playOpening(params): OpeningRun {
      if (disposed) return { done: Promise.resolve(), skip() {} };
      endRun();
      unfreeze();
      ensureBox(params.tier, params.series);
      const implRun: ImplRun = {
        tier: params.tier,
        rarity: params.rarity,
        series: params.series,
        cardFront: params.cardFront,
        cardBack: params.cardBack,
        seed: Math.floor(random() * 1e6),
      };
      impl.startRun(implRun);
      let finish!: () => void;
      const done = new Promise<void>(resolve => (finish = resolve));
      const run: ActiveRun = { params, impl: implRun, tau: 0, tracker: new CueTracker(params.tier), finish, finished: false };
      active = run;
      emit(run, run.tracker.advance(0));
      return { done, skip: () => skip(run) };
    },
    reset() {
      if (disposed) return;
      endRun();
      unfreeze();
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

- [ ] **Step 10: 写 src/three/opening/fallback2d.ts**

```ts
import * as THREE from 'three';
import type { BoxTier, Rarity } from '../../content/types';
import { rgba } from '../../cards/color';
import { BURST_LIFE, BURST_SIZE, GRAVITY, burstOpacity, burstSpecs, particles, type BurstSpec, type Particles } from './burst';
import { BASE_FOV } from './camera';
import type { FrameInput, ImplRun, StageImpl } from './impl';
import { STAGE_LOOK, omenColor, stageBackground } from './look';
import { FALLBACK_LID, TEXTURE_SIZE, paintFallbackBox } from './textures';
import { PEDESTAL_H, basicLid, deluxeOpen, premiumOpen } from './tiers/pose';
import { CARD_REST, beam, boxShake, cardPose, halo, idleSway, innerLight, sceneDim, seamGlow, smooth } from './timeline';
import type { OpeningSeries, ScreenRect } from './types';

/**
 * 2D 降级的舞台比例（单位 cqh = 舞台高度的 1%）：世界 1 单位 = 26cqh，展台顶面在 74cqh。
 * 盒子图 512×640 画在 44–74cqh，正好立在展台上
 */
export const UNIT = 26;
export const FLOOR = 74;
export const BOX_TOP = 44;
export const BOX_HEIGHT = 30;
const [BOX_PX_W, BOX_PX_H] = TEXTURE_SIZE.fallbackBox;

/** 世界高度 y 在舞台上的位置（cqh，从上往下数） */
export const screenY = (y: number): number => FLOOR - (y - PEDESTAL_H) * UNIT;
/** 靠近镜头的东西画大一点：z = 2.4（卡片停住的地方）时 1.5 倍 */
export const depthScale = (z: number): number => 1 + (0.5 * z) / CARD_REST[2];

/** 盒子图里盒身顶边在舞台上的高度（cqh） */
export function boxTopCqh(tier: BoxTier): number {
  return BOX_TOP + (FALLBACK_LID[tier].split / BOX_PX_H) * BOX_HEIGHT;
}

/** 同一个盒顶的世界高度（卡片、光柱、粒子从这里出来） */
export function boxTopWorld(tier: BoxTier): number {
  return PEDESTAL_H + (FLOOR - boxTopCqh(tier)) / UNIT;
}

const n = (x: number) => +x.toFixed(4);

export interface FallbackFrame {
  background: string;
  /** 盒子和展台跟着场景变暗 */
  brightness: number;
  box: string;
  lid: string;
  glowColor: string;
  seam: { opacity: number; top: number };
  inner: { opacity: number; top: number };
  beam: { opacity: number; bottom: number; height: number; top: number; base: number };
  halo: { opacity: number; top: number };
  card: { opacity: number; transform: string } | null;
}

/** 2D 降级这一帧的样子：只由 (tier, rarity, time, phase, τ) 决定；rarity 为 null 或 τ 为 null 是待机 */
export function fallbackFrame(tier: BoxTier, rarity: Rarity | null, { time, phase, tau }: FrameInput): FallbackFrame {
  const sway = idleSway(time, phase);
  const top = boxTopCqh(tier);
  if (tau === null || rarity === null) {
    return {
      background: stageBackground(tier, 0),
      brightness: 1,
      box: `translateY(${n(-sway.bob * UNIT)}cqh) rotateY(${n(sway.yaw * 0.5)}rad)`,
      lid: 'none',
      glowColor: omenColor('n', time),
      seam: { opacity: 0, top },
      inner: { opacity: 0, top },
      beam: { opacity: 0, bottom: top + 2, height: 0, top: 0, base: 0 },
      halo: { opacity: 0, top },
      card: null,
    };
  }
  const dim = sceneDim(tau);
  const shake = boxShake(tau, rarity);
  const glow = seamGlow(tau);
  const b = beam(tau, rarity);
  const h = halo(tau, b.opacity, glow);
  const pose = cardPose(tau, boxTopWorld(tier));
  return {
    background: stageBackground(tier, dim),
    brightness: n(1 - 0.45 * dim),
    box: `translateY(${n(-shake.lift * UNIT)}cqh) rotate(${n(-shake.roll)}rad) rotateY(${n(sway.yaw * shake.idleYaw * 0.5)}rad)`,
    lid: lidTransform(tier, tau, time),
    glowColor: omenColor(rarity, time),
    seam: { opacity: n(glow), top },
    inner: { opacity: n((innerLight(tau) / 8) * 0.9), top },
    beam: { opacity: n(b.opacity), bottom: top + 2, height: n(2.8 * UNIT * b.height), top: n(2 * 0.78 * b.radius * UNIT), base: n(2 * 0.3 * b.radius * UNIT) },
    halo: { opacity: n(h.opacity), top: n(top - 0.1 * UNIT * h.rise) },
    card: pose.visible
      ? {
          opacity: n(smooth(1.45, 1.75, tau)),
          transform:
            `translate(-50%, -50%) translate(${n(pose.x * UNIT)}cqh, ${n(screenY(pose.y))}cqh) scale(${n(pose.scale * depthScale(pose.z))}) ` +
            `rotateX(${n(-pose.rx)}rad) rotateY(${n(pose.ry)}rad) rotateZ(${n(-pose.rz)}rad)`,
        }
      : null,
  };
}

/** 盖子：普通盒、精品盒向左上方飞走（3D 的位移投到画面上），豪华盒绕后沿翻开 */
function lidTransform(tier: BoxTier, tau: number, time: number): string {
  if (tier === 'deluxe') return `rotateX(${n(deluxeOpen(tau, time).lidAngle)}rad)`;
  const p = tier === 'basic' ? basicLid(tau) : premiumOpen(tau).lid;
  return `translate(${n(p.x * UNIT)}cqh, ${n(-p.y * UNIT)}cqh) rotate(${n(-p.rz)}rad)`;
}

export interface Dot {
  /** 相对舞台中线的横向位置、纵向位置、半径（cqh） */
  x: number;
  y: number;
  r: number;
  color: string;
  alpha: number;
}

/**
 * 粒子点在 2D 里的直径（世界单位）= 3D 点大小 × POINT_SCALE × SPARK_CORE：
 * three 的点大小按视口高度算，换成世界尺寸约乘 tan(视角 / 2)（28° 时 0.25）；
 * 光点贴图只有中间一块是亮的，2D 画实心点时只画这一块（画满会叠成一片白）
 */
export const POINT_SCALE = Math.tan((BASE_FOV / 2) * (Math.PI / 180));
export const SPARK_CORE = 0.6;

/** 一团粒子在 τ 时画成哪些点（z 只用来放大近处的点） */
export function burstDots(spec: BurstSpec, data: Particles, colors: readonly string[], rarity: Rarity, tau: number): Dot[] {
  const dt = tau - spec.at;
  if (spec.count === 0 || dt < 0 || dt >= BURST_LIFE) return [];
  const alpha = burstOpacity(dt);
  const size = (rarity === 'sp' ? 0.085 : 0.065) * POINT_SCALE * SPARK_CORE;
  const out: Dot[] = [];
  for (let i = 0; i < Math.min(spec.count, BURST_SIZE); i++) {
    const k = i * 3;
    const x = data.p0[k]! + data.v[k]! * dt;
    const y = data.p0[k + 1]! + data.v[k + 1]! * dt - GRAVITY * dt * dt;
    const z = data.p0[k + 2]! + data.v[k + 2]! * dt;
    out.push({ x: x * UNIT, y: screenY(y), r: (size / 2) * UNIT * depthScale(z), color: colors[i]!, alpha });
  }
  return out;
}

/** 粒子颜色是线性的，画到 2D 画布要转回 sRGB */
export function dotColors(data: Particles): string[] {
  const c = new THREE.Color();
  return Array.from({ length: BURST_SIZE }, (_, i) => c.setRGB(data.colors[i * 3]!, data.colors[i * 3 + 1]!, data.colors[i * 3 + 2]!, THREE.LinearSRGBColorSpace).getStyle());
}

function el(tag: 'div' | 'canvas', className: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = className;
  return e;
}

interface FallbackRun {
  rarity: Rarity;
  bursts: { spec: BurstSpec; data: Particles; colors: string[] }[];
}

/** 2D 降级：没有 WebGL 或 WebGL 上下文丢了时用。DOM + CSS 3D 变换，粒子画在一张 2D 画布上 */
export function createFallbackImpl(host: HTMLElement, pixelRatioCap: number): StageImpl {
  const root = el('div', 'mzo-2d');
  const pedestal = el('div', 'mzo-2d-pedestal');
  const beamEl = el('div', 'mzo-2d-beam');
  const haloEl = el('div', 'mzo-2d-glow');
  const box = el('div', 'mzo-2d-box');
  const body = el('canvas', '') as HTMLCanvasElement;
  const lid = el('canvas', '') as HTMLCanvasElement;
  const seam = el('div', 'mzo-2d-glow');
  const inner = el('div', 'mzo-2d-glow');
  const fx = el('canvas', 'mzo-2d-fx') as HTMLCanvasElement;
  const card = el('div', 'mzo-2d-card');
  const front = el('canvas', 'front') as HTMLCanvasElement;
  const back = el('canvas', 'back') as HTMLCanvasElement;
  box.append(body, lid);
  card.append(back, front);
  root.append(pedestal, beamEl, haloEl, box, seam, inner, card, fx);
  host.prepend(root);

  let tier: BoxTier = 'basic';
  let run: FallbackRun | null = null;
  let size = { width: 0, height: 0, ratio: 1 };

  function paintBox(series: OpeningSeries): void {
    for (const c of [body, lid]) {
      c.width = BOX_PX_W;
      c.height = BOX_PX_H;
    }
    const ctx = lid.getContext('2d');
    if (!ctx) return;
    paintFallbackBox(ctx, tier, series);
    body.getContext('2d')?.drawImage(lid, 0, 0);
    const split = (FALLBACK_LID[tier].split / BOX_PX_H) * 100;
    body.style.clipPath = `inset(${split}% 0 0 0)`;
    lid.style.clipPath = `inset(0 0 ${100 - split}% 0)`;
    lid.style.transformOrigin = `50% ${(FALLBACK_LID[tier].origin / BOX_PX_H) * 100}%`;
    const look = STAGE_LOOK[tier];
    pedestal.style.background = look.pedestal;
    pedestal.classList.toggle('ring', look.ring);
  }

  /** 复制一份卡面（开盒不在卡面缓存的画布上画） */
  function copyFace(art: ImplRun['cardFront'], target: HTMLCanvasElement): void {
    target.width = art.canvas.width;
    target.height = art.canvas.height;
    target.getContext('2d')?.drawImage(art.canvas, 0, 0);
  }

  function drawDots(tau: number | null): void {
    const ctx = fx.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, fx.width, fx.height);
    if (!run || tau === null) return;
    const px = (size.height / 100) * size.ratio;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of run.bursts) {
      for (const d of burstDots(b.spec, b.data, b.colors, run.rarity, tau)) {
        ctx.globalAlpha = d.alpha;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc((size.width / 2) * size.ratio + d.x * px, d.y * px, Math.max(0.5, d.r * px), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  const glowStyle = (e: HTMLElement, color: string, opacity: number, top: number, w: number, h: number) => {
    e.style.opacity = String(opacity);
    e.style.top = `${top - h / 2}cqh`;
    e.style.width = `${w}cqh`;
    e.style.height = `${h}cqh`;
    e.style.marginLeft = `${-w / 2}cqh`;
    e.style.background = `radial-gradient(closest-side, ${color}, ${rgba(color, 0.45)} 45%, ${rgba(color, 0)})`;
  };

  return {
    mode: '2d',
    setBox(t, series) {
      tier = t;
      paintBox(series);
    },
    startRun(r) {
      copyFace(r.cardFront, front);
      copyFace(r.cardBack, back);
      const specs = burstSpecs(r.rarity, boxTopWorld(r.tier), CARD_REST, r.seed);
      run = {
        rarity: r.rarity,
        bursts: specs.map(spec => {
          const data = particles(spec, r.rarity);
          return { spec, data, colors: dotColors(data) };
        }),
      };
    },
    clearRun() {
      run = null;
    },
    render(frame) {
      const f = fallbackFrame(tier, run?.rarity ?? null, run ? frame : { ...frame, tau: null });
      root.style.background = f.background;
      box.style.transform = f.box;
      box.style.filter = pedestal.style.filter = `brightness(${f.brightness})`;
      lid.style.transform = f.lid;
      glowStyle(seam, f.glowColor, f.seam.opacity, f.seam.top, 27, 4);
      glowStyle(inner, f.glowColor, f.inner.opacity, f.inner.top, 30, 14);
      glowStyle(haloEl, f.glowColor, f.halo.opacity, f.halo.top, 67.6, 67.6);
      beamEl.style.opacity = String(f.beam.opacity);
      beamEl.style.top = `${f.beam.bottom - f.beam.height}cqh`;
      beamEl.style.height = `${f.beam.height}cqh`;
      beamEl.style.width = `${f.beam.top}cqh`;
      beamEl.style.marginLeft = `${-f.beam.top / 2}cqh`;
      const inset = f.beam.top > 0 ? ((f.beam.top - f.beam.base) / 2 / f.beam.top) * 100 : 0;
      beamEl.style.clipPath = `polygon(0 0, 100% 0, ${100 - inset}% 100%, ${inset}% 100%)`;
      beamEl.style.background = `linear-gradient(to top, ${f.glowColor}, ${rgba(f.glowColor, 0.35)} 45%, ${rgba(f.glowColor, 0)})`;
      card.style.display = f.card ? '' : 'none';
      if (f.card) {
        card.style.opacity = String(f.card.opacity);
        card.style.transform = f.card.transform;
      }
      drawDots(run ? frame.tau : null);
    },
    resize(width, height) {
      const ratio = Math.min(globalThis.devicePixelRatio || 1, pixelRatioCap);
      size = { width, height, ratio };
      fx.width = Math.max(1, Math.round(width * ratio));
      fx.height = Math.max(1, Math.round(height * ratio));
    },
    cardRect(): ScreenRect | null {
      if (!run || card.style.display === 'none') return null;
      const a = card.getBoundingClientRect();
      const h = host.getBoundingClientRect();
      return { x: a.x - h.x, y: a.y - h.y, width: a.width, height: a.height };
    },
    dispose() {
      root.remove();
      run = null;
    },
  };
}

```

- [ ] **Step 11: 写 src/three/opening/index.ts**

WebGL 实现在 Task 7 才有，这里先一律返回 null：

```ts
import './opening.css';
import { createFallbackImpl } from './fallback2d';
import { RenderLoop } from './loop';
import { createOverlay } from './overlay';
import { createStage, type StageDeps } from './stage';
import type { OpeningOptions, OpeningStage } from './types';

export type {
  IdleFrame, OpeningCue, OpeningOptions, OpeningParams, OpeningRun, OpeningSeries, OpeningStage, RunFrame, ScreenRect, StageMode,
} from './types';

const browserDeps: StageDeps = {
  createWebGL: () => null,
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

- [ ] **Step 12: 运行测试确认通过**

Run: `npx vitest run tests/three-loop.test.ts tests/three-stage.test.ts tests/three-fallback.test.ts`
Expected: PASS（44 个测试：循环 5 个、舞台 27 个、2D 降级 12 个）

- [ ] **Step 13: 全量测试、类型检查和构建**

Run: `npm test; npm run typecheck; npm run build`
Expected: 全部 PASS（共 429 个测试）；类型检查退出码 0；构建成功

- [ ] **Step 14: 提交**

```powershell
git add src/three/opening tests/three-loop.test.ts tests/three-stage.test.ts tests/three-fallback.test.ts
git commit -m "feat: opening stage facade, render loop, overlay and 2D fallback"
```

---

### Task 7: WebGL 开盒舞台

**Files:**
- Create: `src/three/opening/boxViewer.ts`
- Modify: `src/three/opening/index.ts`、`tests/three-boundary.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `fitCamera`、`STAGE_LOOK`、`lightLevels`、`omenColor`、`stageBackground`、`CARD_REST`、`beam`、`beamSpin`、`boxShake`、`cardPose`、`halo`、`idleSway`、`innerLight`、`sceneDim`、`seamGlow`；Task 4 的 `browserCanvas`、`createFxTextures`、`buildTier`、`PEDESTAL_H`、`TierModel`；Task 5 的 `Burst`、`burstSpecs`、`Card3D`、`CARD_SIZE`；Task 6 的 `StageImpl`、`ImplRun`、`FrameInput`；`three/addons/environments/RoomEnvironment.js` 的 `RoomEnvironment`
- Produces: `createWebGLImpl(host, pixelRatioCap, onLost): StageImpl | null`（自己建 `canvas.mzo-gl` 并取 WebGL2 上下文，拿不到或 three 建渲染器抛错时返回 null、不打日志；`webglcontextlost` 时调用 `onLost`；`dispose` 释放全部资源，上下文没丢时调用 `forceContextLoss`）。`index.ts` 的 `createWebGL` 改用它

本任务没有新的单测：WebGL 在 Node 里跑不了，画面在 Task 8 的实验室里检查，Task 9 的截图测试覆盖。

- [ ] **Step 1: 写 src/three/opening/boxViewer.ts**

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
import { PEDESTAL_H, buildTier, type TierModel } from './tiers';
import { CARD_REST, beam, beamSpin, boxShake, cardPose, halo, idleSway, innerLight, sceneDim, seamGlow } from './timeline';
import type { OpeningSeries, ScreenRect } from './types';

/** WebGL2 上下文的参数（同 three 的默认值，另开抗锯齿） */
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

  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, pixelRatioCap));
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
  let glow: THREE.Mesh | null = null;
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

  let model: TierModel | null = null;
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
      setTier(tier);
      if (model && model.tier === tier) {
        model.setSeries(series);
        return;
      }
      if (model) {
        scene.remove(model.group);
        model.dispose();
        glow?.geometry.dispose();
      }
      model = buildTier(tier, series, { createCanvas: browserCanvas, spark: fx.spark });
      model.group.position.y = PEDESTAL_H;
      const [gw, gh, gd, gy] = model.dims.seam;
      glow = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), glowMaterial);
      glow.position.y = gy;
      model.group.add(glow);
      scene.add(model.group);
      inner.position.y = PEDESTAL_H + model.dims.lightY;
      beamMesh.position.y = PEDESTAL_H + model.dims.topY - 0.08;
    },
    startRun(r) {
      dropCard();
      run = r;
      card = new Card3D({ front: r.cardFront, back: r.cardBack, rarity: r.rarity, holo: fx.holo });
      scene.add(card.group);
      const top = PEDESTAL_H + (model?.dims.topY ?? 1);
      burstSpecs(r.rarity, top, CARD_REST, r.seed).forEach((spec, i) => bursts[i]!.setup(spec, r.rarity));
    },
    clearRun() {
      dropCard();
      run = null;
      for (const b of bursts) b.clear();
    },
    render({ time, phase, tau }: FrameInput) {
      if (!model || lost || !size.width || !size.height) return;
      const sway = idleSway(time, phase);
      const B = model;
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
      if (model) model.dispose();
      glow?.geometry.dispose();
      for (const x of owned) x.dispose();
      renderer.dispose();
      if (!lost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
```

- [ ] **Step 2: 改 src/three/opening/index.ts**

第 1 处，找到：

```ts
import './opening.css';
import { createFallbackImpl } from './fallback2d';
import { RenderLoop } from './loop';
```

换成：

```ts
import './opening.css';
import { createWebGLImpl } from './boxViewer';
import { createFallbackImpl } from './fallback2d';
import { RenderLoop } from './loop';
```

第 2 处，找到：

```ts

const browserDeps: StageDeps = {
  createWebGL: () => null,
  createFallback: (host, o) => createFallbackImpl(host, o.pixelRatioCap),
  createOverlay,
```

换成：

```ts

const browserDeps: StageDeps = {
  createWebGL: (host, o, onLost) => createWebGLImpl(host, o.pixelRatioCap, onLost),
  createFallback: (host, o) => createFallbackImpl(host, o.pixelRatioCap),
  createOverlay,
```

- [ ] **Step 3: 提高边界测试的下限 tests/three-boundary.test.ts**

现在 `src/three` 有 20 多个文件，其中很多 import three。共 3 处替换：

第 1 处，找到：

```ts
    let total = 0;
```

换成：

```ts
    let total = 0;
    let fromThree = 0;
```

第 2 处，找到：

```ts
        const target = resolve(file, s.spec);
```

换成：

```ts
        const target = resolve(file, s.spec);
        if (target === 'three' || target.startsWith('three/')) fromThree++;
```

第 3 处，找到：

```ts
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(4);
    expect(total).toBeGreaterThanOrEqual(6);
```

换成：

```ts
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(20);
    expect(total).toBeGreaterThanOrEqual(80);
    expect(fromThree).toBeGreaterThanOrEqual(10);
```

- [ ] **Step 4: 运行边界测试**

Run: `npx vitest run tests/three-boundary.test.ts`
Expected: PASS（4 个测试）

- [ ] **Step 5: 全量测试、类型检查和构建**

Run:
```powershell
npm test; npm run typecheck; npm run build
Select-String -Path dist/assets/*.js -Pattern 'WebGLRenderer' -List
```
Expected: 全部 PASS（共 429 个测试）；类型检查退出码 0；构建成功；`Select-String` 没有输出（占位页没有 import 开盒舞台，构建产物里没有 three）

- [ ] **Step 6: 提交**

```powershell
git add src/three/opening/boxViewer.ts src/three/opening/index.ts tests/three-boundary.test.ts
git commit -m "feat: WebGL opening stage with context-loss fallback"
```

---

### Task 8: 开盒实验室

**Files:**
- Create: `dev/openingShots.ts`、`dev/opening.html`、`dev/opening.css`、`dev/opening.tsx`
- Modify: `vite.config.ts`

**Interfaces:**
- Consumes: Task 6/7 的 `createOpeningStage`、`OpeningStage`、`OpeningRun`、`OpeningSeries`；第 2 阶段的 `getCardFace`、`backFace(face, unlockedBacks)`、`FaceArt`、`CardFace`、`setAssetResolver`、`dev/devAssets.ts` 的 `devResolve`；`src/content` 的 `SERIES`、`BOX_TIERS`
- Produces:
  - `dev/openingShots.ts`：`LAB_RARITIES`、`LAB_VARIANT: Record<BoxTier, Record<Rarity, Variant>>`、`labFace(seriesId, tier, rarity): CardFace & { kind: 'card' }`、`labTitle(seriesId, rarity): string`（如 `★★ 稀有款  粉肉垫击掌`）、`FALLBACK_TIER`、`interface ShotSpec { tier; rarity | null; tau | null; fallback }`、`parseShot(shot, tau): ShotSpec | null`、`interface OpeningShot { name; query }`、`OPENING_TAUS = [0.6, 1.2, 1.9, 3.6]`、`OPENING_SHOTS`（43 个）
  - 页面：`/dev/opening.html`（实验室；舞台 `.lab-stage` 带 `data-mode`，记录在 `.lab-log li`）、`?shot=idle-<档> | <档>-<稀有度>&tau=<秒> | fallback-<稀有度>&tau=<秒>`（舞台 `#shot` 铺满视口，画好后 `data-ready="true"`）、`?view=readme`（四帧一排，都画好后容器 `data-all-ready="true"`）；`window.__OPENING_SHOTS__: string[]`（查询串列表）、`window.__openingLab: { stage: OpeningStage }`

- [ ] **Step 1: 写 dev/openingShots.ts**

```ts
import type { CardFace } from '../src/cards/face';
import { SERIES } from '../src/content';
import { BOX_TIERS, type BoxTier, type Rarity, type Variant } from '../src/content/types';

export const LAB_RARITIES: readonly Rarity[] = ['n', 'r', 'sp'];

/** 每档盒子开出的版本：普通盒日常版；精品盒闪耀版（稀有款是金色限量）；豪华盒珍藏版 */
export const LAB_VARIANT: Record<BoxTier, Record<Rarity, Variant>> = {
  basic: { n: 'daily', r: 'daily', sp: 'daily' },
  premium: { n: 'shine_silver', r: 'shine_gold', sp: 'shine_silver' },
  deluxe: { n: 'tr_base', r: 'tr_auto', sp: 'tr_one' },
};

/** 限量版本的固定编号 */
const LAB_SERIAL: Partial<Record<Variant, number>> = { shine_gold: 23, tr_auto: 8, tr_one: 1 };

/** 开出的卡：这个系列里该稀有度的第一款（橘猫：普通 01、稀有 03、隐藏 sp） */
export function labFace(seriesId: string, tier: BoxTier, rarity: Rarity): CardFace & { kind: 'card' } {
  const series = SERIES.find(s => s.id === seriesId) ?? SERIES[0]!;
  const style = series.styles.find(s => s.rarity === rarity)!;
  const variant = LAB_VARIANT[tier][rarity];
  return { kind: 'card', styleId: style.id, variant, serial: LAB_SERIAL[variant] };
}

/** 结果标题（第 4 阶段的开盒页会自己拼，这里照原型写） */
const RARITY_TITLE: Record<Rarity, string> = { n: '★ 普通款', r: '★★ 稀有款', sp: '✦ 隐藏款 ✦' };

export function labTitle(seriesId: string, rarity: Rarity): string {
  const series = SERIES.find(s => s.id === seriesId) ?? SERIES[0]!;
  return `${RARITY_TITLE[rarity]}  ${series.styles.find(s => s.rarity === rarity)!.name}`;
}

/** 2D 降级截图每种稀有度用哪一档盒子 */
export const FALLBACK_TIER: Record<Rarity, BoxTier> = { n: 'basic', r: 'premium', sp: 'deluxe' };

export interface ShotSpec {
  tier: BoxTier;
  rarity: Rarity | null;
  tau: number | null;
  fallback: boolean;
}

/** ?shot=idle-<档> | <档>-<稀有度>&tau=<秒> | fallback-<稀有度>&tau=<秒> */
export function parseShot(shot: string, tau: string | null): ShotSpec | null {
  const idle = /^idle-(basic|premium|deluxe)$/.exec(shot);
  if (idle) return { tier: idle[1] as BoxTier, rarity: null, tau: null, fallback: false };
  const t = tau === null || tau === '' ? NaN : Number(tau);
  if (!Number.isFinite(t) || t < 0) return null;
  const run = /^(basic|premium|deluxe)-(n|r|sp)$/.exec(shot);
  if (run) return { tier: run[1] as BoxTier, rarity: run[2] as Rarity, tau: t, fallback: false };
  const fb = /^fallback-(n|r|sp)$/.exec(shot);
  if (fb) return { tier: FALLBACK_TIER[fb[1] as Rarity], rarity: fb[1] as Rarity, tau: t, fallback: true };
  return null;
}

export interface OpeningShot {
  /** 截图文件名（不带 .png） */
  name: string;
  /** dev/opening.html 的查询串 */
  query: string;
}

/** 开盒截图的 τ：摇晃发光、开盖光柱、卡片升起、翻面后 */
export const OPENING_TAUS: readonly number[] = [0.6, 1.2, 1.9, 3.6];

/** 截图测试的 43 张：三档待机、三档 × 三种稀有度 × 四个时刻、四张 2D 降级 */
export const OPENING_SHOTS: readonly OpeningShot[] = [
  ...BOX_TIERS.map(tier => ({ name: `idle-${tier}`, query: `shot=idle-${tier}` })),
  ...BOX_TIERS.flatMap(tier => LAB_RARITIES.flatMap(r => OPENING_TAUS.map(tau => ({ name: `${tier}-${r}-${tau}`, query: `shot=${tier}-${r}&tau=${tau}` })))),
  ...([['n', 0.6], ['r', 1.2], ['sp', 1.9], ['sp', 3.6]] as const).map(([r, tau]) => ({ name: `fallback-${r}-${tau}`, query: `shot=fallback-${r}&tau=${tau}` })),
];
```

- [ ] **Step 2: 写 dev/opening.html**

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <!-- 不让浏览器去要 /favicon.ico（404 会被截图测试当成报错） -->
    <link rel="icon" href="data:," />
    <title>萌爪卡盒 · 开盒实验室</title>
  </head>
  <body>
    <div id="lab"></div>
    <script type="module" src="/dev/opening.tsx"></script>
  </body>
</html>
```

- [ ] **Step 3: 写 dev/opening.css**

```css
body {
  margin: 0;
  background: #FBF7F1;
  color: #3D2B1F;
  font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
}

.lab {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  padding: 20px 28px 60px;
}

.lab-stage {
  width: 360px;
  height: 640px;
  border-radius: 18px;
  box-shadow: 0 8px 30px rgba(61, 43, 31, 0.15);
  cursor: pointer;
}

.lab-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 260px;
  font-size: 14px;
}

.lab-panel h1 {
  margin: 0 0 4px;
  font-size: 20px;
}

.lab-panel label {
  display: flex;
  align-items: center;
  gap: 6px;
}

.lab-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lab-buttons button {
  padding: 6px 14px;
  font: inherit;
}

.lab-hint {
  font-size: 12px;
  color: #9A8A78;
}

.lab-log {
  margin: 0;
  padding: 8px 10px;
  min-height: 120px;
  background: #fff;
  border: 1px solid #EFE4D6;
  border-radius: 8px;
  font: 12px/1.6 ui-monospace, Consolas, monospace;
  list-style: none;
}

/* ?shot=…：舞台铺满视口，给截图测试用 */
body.lab-shot-mode { overflow: hidden; }
#shot {
  position: fixed;
  inset: 0;
}

/* ?view=readme：README 展示图，四帧一排 */
.lab-readme {
  display: flex;
  gap: 16px;
  padding: 16px;
}
.lab-readme figure { margin: 0; }
.lab-readme .lab-frame {
  width: 240px;
  height: 360px;
  border-radius: 14px;
}
.lab-readme figcaption {
  margin-top: 8px;
  text-align: center;
  font-size: 13px;
  color: #6B5847;
}
```

- [ ] **Step 4: 写 dev/opening.tsx**

```tsx
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { setAssetResolver } from '../src/cards/assets';
import { backFace } from '../src/cards/face';
import { getCardFace, type FaceArt } from '../src/cards/render';
import { SERIES } from '../src/content';
import { BOX_TIERS, type BoxTier, type Rarity, type Series } from '../src/content/types';
import { createOpeningStage, type OpeningRun, type OpeningSeries, type OpeningStage } from '../src/three/opening';
import { devResolve } from './devAssets';
import './opening.css';
import { LAB_RARITIES, OPENING_SHOTS, labFace, labTitle, parseShot, type ShotSpec } from './openingShots';

declare global {
  interface Window {
    /** 截图测试核对用的查询串列表 */
    __OPENING_SHOTS__?: string[];
    /** 截图测试用：当前的舞台 */
    __openingLab?: { stage: OpeningStage };
  }
}

setAssetResolver(devResolve);
window.__OPENING_SHOTS__ = OPENING_SHOTS.map(s => s.query);

const TIER_NAME: Record<BoxTier, string> = { basic: '普通盒', premium: '精品盒', deluxe: '豪华盒' };
const RARITY_NAME: Record<Rarity, string> = { n: '普通款', r: '稀有款', sp: '隐藏款' };
/** 截图用的系列 */
const SHOT_SERIES = 'cat-orange';

const toSeries = (s: Series): OpeningSeries => ({ name: s.name, color: s.color, colorDark: s.colorDark });
const seriesOf = (id: string) => SERIES.find(s => s.id === id) ?? SERIES[0]!;

/** 开出的卡的正反面（没解锁限定卡背） */
async function faces(seriesId: string, tier: BoxTier, rarity: Rarity): Promise<{ cardFront: FaceArt; cardBack: FaceArt }> {
  const face = labFace(seriesId, tier, rarity);
  const [cardFront, cardBack] = await Promise.all([getCardFace(face), getCardFace(backFace(face, []))]);
  return { cardFront, cardBack };
}

function Lab() {
  const host = useRef<HTMLDivElement>(null);
  const stageRef = useRef<OpeningStage | null>(null);
  const runRef = useRef<OpeningRun | null>(null);
  const startRef = useRef(0);
  const [seriesId, setSeriesId] = useState('cat-orange');
  const [tier, setTier] = useState<BoxTier>('deluxe');
  const [rarity, setRarity] = useState<Rarity>('sp');
  const [force2d, setForce2d] = useState(false);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const series = seriesOf(seriesId);

  const note = (text: string) => setLog(l => [...l, `${((performance.now() - startRef.current) / 1000).toFixed(2)}s  ${text}`]);

  useEffect(() => {
    const stage = createOpeningStage(host.current!, { forceFallback: force2d });
    stageRef.current = stage;
    window.__openingLab = { stage };
    setMode(stage.mode);
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, [force2d]);

  useEffect(() => {
    stageRef.current?.setBox(tier, toSeries(series));
    stageRef.current?.setPaused(paused);
  }, [tier, seriesId, force2d]);

  useEffect(() => stageRef.current?.setPaused(paused), [paused]);

  // 模式会在上下文丢失时变，定时读一下
  useEffect(() => {
    const id = setInterval(() => setMode(stageRef.current?.mode ?? ''), 200);
    return () => clearInterval(id);
  }, []);

  async function play() {
    const stage = stageRef.current;
    if (!stage) return;
    const art = await faces(seriesId, tier, rarity);
    setLog([]);
    startRef.current = performance.now();
    const run = stage.playOpening({ tier, rarity, series: toSeries(series), ...art, resultTitle: labTitle(seriesId, rarity), onCue: c => note(c) });
    runRef.current = run;
    void run.done.then(() => note('done'));
  }

  function loseContext() {
    const canvas = host.current?.querySelector<HTMLCanvasElement>('canvas.mzo-gl');
    canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return (
    <main class="lab">
      <div class="lab-stage" ref={host} data-mode={mode} onClick={() => runRef.current?.skip()} />
      <section class="lab-panel">
        <h1>萌爪卡盒 · 开盒实验室</h1>
        <label>
          系列
          <select value={seriesId} onChange={e => setSeriesId(e.currentTarget.value)}>
            {SERIES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>
          盒子
          <select value={tier} onChange={e => setTier(e.currentTarget.value as BoxTier)}>
            {BOX_TIERS.map(t => <option key={t} value={t}>{TIER_NAME[t]}</option>)}
          </select>
        </label>
        <label>
          稀有度
          <select value={rarity} onChange={e => setRarity(e.currentTarget.value as Rarity)}>
            {LAB_RARITIES.map(r => <option key={r} value={r}>{RARITY_NAME[r]}</option>)}
          </select>
        </label>
        <span class="lab-hint">开出：{labFace(seriesId, tier, rarity).styleId} · {labFace(seriesId, tier, rarity).variant}</span>
        <div class="lab-buttons">
          <button type="button" onClick={() => void play()}>开盒</button>
          <button type="button" onClick={() => runRef.current?.skip()}>跳过</button>
          <button type="button" onClick={() => stageRef.current?.reset()}>重置</button>
          <button type="button" onClick={loseContext} disabled={mode !== 'webgl'}>模拟 WebGL 上下文丢失</button>
        </div>
        <label>
          <input type="checkbox" checked={force2d} onChange={e => setForce2d(e.currentTarget.checked)} />
          强制 2D 降级
        </label>
        <label>
          <input type="checkbox" checked={paused} onChange={e => setPaused(e.currentTarget.checked)} />
          暂停
        </label>
        <span class="lab-hint">渲染方式：<b class="lab-mode">{mode}</b>。点舞台 = 跳过到翻面。</span>
        <ol class="lab-log">
          {log.map((line, i) => <li key={i}>{line}</li>)}
        </ol>
      </section>
    </main>
  );
}

/** 画一帧固定的画面；画好后打上 data-ready */
function Frame({ spec, id, onReady }: { spec: ShotSpec; id?: string; onReady?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!;
    const stage = createOpeningStage(el, { forceFallback: spec.fallback, random: () => 0.5 });
    window.__openingLab = { stage };
    let alive = true;
    void (async () => {
      const series = toSeries(seriesOf(SHOT_SERIES));
      if (spec.rarity === null || spec.tau === null) {
        stage.renderFrame({ tier: spec.tier, series });
      } else {
        const art = await faces(SHOT_SERIES, spec.tier, spec.rarity);
        await document.fonts.ready;
        if (!alive) return;
        stage.renderFrame({ tier: spec.tier, rarity: spec.rarity, series, ...art, resultTitle: labTitle(SHOT_SERIES, spec.rarity), tau: spec.tau });
      }
      // 等这一帧真正显示出来
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!alive) return;
        el.dataset.ready = 'true';
        onReady?.();
      }));
    })();
    return () => {
      alive = false;
      stage.dispose();
    };
  }, []);
  return <div id={id} class="lab-frame" ref={host} />;
}

/** README 展示图：一次豪华盒开出隐藏款的四个时刻 */
const README_FRAMES: readonly { tau: number; caption: string }[] = [
  { tau: 0.6, caption: '0.6 秒 · 摇晃，开锁一闪' },
  { tau: 1.2, caption: '1.2 秒 · 开锁掀盖，光柱升起' },
  { tau: 1.9, caption: '1.9 秒 · 卡背朝前飞出' },
  { tau: 3.6, caption: '3.6 秒 · 翻面揭晓隐藏款' },
];

/** ?view=readme：四帧都画好后给容器打上 data-all-ready（截图命令见 README「本地开发」） */
function ReadmeStrip() {
  const [ready, setReady] = useState(0);
  return (
    <div class="lab-readme" data-all-ready={ready === README_FRAMES.length ? 'true' : undefined}>
      {README_FRAMES.map(f => (
        <figure key={f.tau}>
          <Frame spec={{ tier: 'deluxe', rarity: 'sp', tau: f.tau, fallback: false }} onReady={() => setReady(n => n + 1)} />
          <figcaption>{f.caption}</figcaption>
        </figure>
      ))}
    </div>
  );
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function App() {
  if (params.get('view') === 'readme') return <ReadmeStrip />;
  if (shot === null) return <Lab />;
  const spec = parseShot(shot, params.get('tau'));
  if (!spec) return <p>没有这张截图：{location.search}</p>;
  document.body.classList.add('lab-shot-mode');
  return <Frame id="shot" spec={spec} />;
}

render(<App />, document.getElementById('lab')!);
```

- [ ] **Step 5: 改 vite.config.ts**

找到：

```ts
  plugins: [preact()],
  optimizeDeps: {
    // 画廊是第二个页面：启动时一起扫描它的依赖，免得第一次打开画廊时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html'],
  },
  test: {
```

换成：

```ts
  plugins: [preact()],
  optimizeDeps: {
    // 画廊和开盒实验室也是入口：启动时一起扫描它们的依赖，免得第一次打开时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html', 'dev/opening.html'],
  },
  test: {
```

- [ ] **Step 6: 类型检查、单测和构建**

Run: `npm run typecheck; npm test; npm run build`
Expected: 类型检查退出码 0；全部 PASS（共 429 个测试）；构建成功（实验室不进构建）

- [ ] **Step 7: 在浏览器里截图检查实验室**

```powershell
$port = 5288
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', $port, '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest "http://localhost:$port/dev/opening.html" -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
npx playwright screenshot --channel chrome --viewport-size "900, 760" --wait-for-selector ".lab-stage[data-mode='webgl']" --wait-for-timeout 1500 "http://localhost:$port/dev/opening.html" "$env:TEMP\mz-lab.png"
npx playwright screenshot --channel chrome --viewport-size "270, 400" --wait-for-selector "#shot[data-ready='true']" "http://localhost:$port/dev/opening.html?shot=deluxe-sp&tau=3.6" "$env:TEMP\mz-lab-deluxe-sp.png"
npx playwright screenshot --channel chrome --viewport-size "270, 400" --wait-for-selector "#shot[data-ready='true']" "http://localhost:$port/dev/opening.html?shot=fallback-r&tau=1.2" "$env:TEMP\mz-lab-fallback-r.png"
taskkill /PID $server.Id /T /F
netstat -ano | Select-String 'LISTENING' | Select-String ':5288 '
```

Expected: 三条截图命令都打印 `Capturing screenshot into …`；`netstat` 没有输出。用 Read 工具打开三张图确认：
- `mz-lab.png`：左边 360×640 的舞台里是待机的豪华宝箱（靛蓝皮面、金色包边、正面盾形金锁扣嵌玫红宝石、周围金粉、展台金圈），右边是「萌爪卡盒 · 开盒实验室」面板，系列 / 盒子 / 稀有度三个下拉框、四个按钮、两个勾选框，「渲染方式：webgl」。
- `mz-lab-deluxe-sp.png`：卡片正面朝前停在镜头前（至尊 1/1 卡，橘猫小国王），顶上是彩虹渐变的「✦ 隐藏款 ✦  橘猫小国王」，背景变暗，有光柱和彩色粒子。
- `mz-lab-fallback-r.png`：2D 版本，薄荷色礼盒正面图，带蝴蝶结的盖子往左上飞走，盒口有金色的光。

如果舞台是空白或 `data-mode` 一直是 `2d`，看 Chrome 是否支持 WebGL2（`chrome://gpu`），先修好再继续。

- [ ] **Step 8: 提交**

```powershell
git add dev/openingShots.ts dev/opening.html dev/opening.css dev/opening.tsx vite.config.ts
git commit -m "feat: opening dev lab"
```

---

### Task 9: 截图测试、基准图、README 和近景分辨率检查

**Files:**
- Create: `tests/visual/opening.spec.ts`、`tests/visual/__screenshots__/win32/opening-*.png`（43 张，第一次运行生成）、`dev/opening-closeup.mjs`、`docs/images/opening.jpg`
- Modify: `README.md`

**Interfaces:**
- Consumes: Task 8 的页面、`window.__OPENING_SHOTS__`、`window.__openingLab.stage`（`mode`、`debugCardRect()`）、`.lab-stage[data-mode]`、`.lab-log li`、按钮「开盒」「模拟 WebGL 上下文丢失」、勾选框「暂停」；Task 1 的 `MZ_VISUAL_PORT`
- Produces: 43 张开盒基准图；README 的「开盒动画」一节和 `docs/images/opening.jpg`；近景图 `%TEMP%\mz-closeup-basic-n.png`、`mz-closeup-basic-n-card.png`、`mz-closeup-deluxe-r.png`、`mz-closeup-deluxe-r-card.png`

- [ ] **Step 1: 写 tests/visual/opening.spec.ts**

```ts
import { expect, test, type Page } from '@playwright/test';

const TIERS = ['basic', 'premium', 'deluxe'];
const RARITIES = ['n', 'r', 'sp'];
const TAUS = [0.6, 1.2, 1.9, 3.6];
/** 和 dev/openingShots.ts 的 OPENING_SHOTS 一一对应，第一个测试会核对 */
const SHOTS = [
  ...TIERS.map(t => ({ name: `idle-${t}`, query: `shot=idle-${t}` })),
  ...TIERS.flatMap(t => RARITIES.flatMap(r => TAUS.map(tau => ({ name: `${t}-${r}-${tau}`, query: `shot=${t}-${r}&tau=${tau}` })))),
  ...([['n', 0.6], ['r', 1.2], ['sp', 1.9], ['sp', 3.6]] as const).map(([r, tau]) => ({ name: `fallback-${r}-${tau}`, query: `shot=fallback-${r}&tau=${tau}` })),
];

/** 小视口（竖屏手机比例）：43 张基准图加起来不大 */
test.use({ viewport: { width: 270, height: 400 } });

/** 收集报错；只有缺图（assets/content 下的照片 404）是正常路径 */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (m.text().startsWith('Failed to load resource') && /\/assets\/content\/[^?]+\.webp$/.test(m.location().url)) return;
    errors.push(`${m.text()} (${m.location().url})`);
  });
  return errors;
}

test('截图列表和实验室里的 OPENING_SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/opening.html?shot=idle-basic');
  await expect.poll(() => page.evaluate(() => window.__OPENING_SHOTS__)).toEqual(SHOTS.map(s => s.query));
  expect(SHOTS.length).toBe(43);
});

for (const shot of SHOTS) {
  test(`开盒截图 ${shot.name}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/dev/opening.html?${shot.query}`);
    await expect(page.locator('#shot[data-ready="true"]')).toHaveCount(1);
    expect(await page.evaluate(() => window.__openingLab!.stage.mode)).toBe(shot.name.startsWith('fallback-') ? '2d' : 'webgl');
    await expect(page).toHaveScreenshot(`opening-${shot.name}.png`);
    expect(errors).toEqual([]);
  });
}

test.describe('开盒实验室', () => {
  test.use({ viewport: { width: 900, height: 760 } });

  test('WebGL 上下文丢失：换成 2D 接着播完，触感时刻各发一次', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/dev/opening.html');
    await expect(page.locator('.lab-stage[data-mode="webgl"]')).toHaveCount(1);
    await page.getByRole('button', { name: '开盒', exact: true }).click();
    await expect(page.locator('.lab-log')).toContainText('unlock');
    await page.getByRole('button', { name: '模拟 WebGL 上下文丢失' }).click();
    await expect(page.locator('.lab-stage[data-mode="2d"]')).toHaveCount(1);
    await expect(page.locator('.lab-log')).toContainText('done', { timeout: 15_000 });
    const cues = (await page.locator('.lab-log li').allTextContents()).map(l => l.trim().split(/\s+/)[1]);
    expect(cues).toEqual(['shake', 'unlock', 'flash', 'done']);
    expect(errors).toEqual([]);
  });

  test('暂停时点舞台跳过：只补发 flash，取消暂停后播完', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/dev/opening.html');
    await expect(page.locator('.lab-stage[data-mode="webgl"]')).toHaveCount(1);
    await page.getByLabel('暂停').check();
    await page.getByRole('button', { name: '开盒', exact: true }).click();
    await expect(page.locator('.lab-log')).toContainText('shake');
    await page.locator('.lab-stage').click();
    await expect(page.locator('.lab-log')).toContainText('flash');
    await page.getByLabel('暂停').uncheck();
    await expect(page.locator('.lab-log')).toContainText('done', { timeout: 15_000 });
    const cues = (await page.locator('.lab-log li').allTextContents()).map(l => l.trim().split(/\s+/)[1]);
    expect(cues).toEqual(['shake', 'flash', 'done']);
    expect(errors).toEqual([]);
  });
});
```

- [ ] **Step 2: 类型检查**

Run: `npm run typecheck`
Expected: 退出码 0

- [ ] **Step 3: 第一次运行，生成基准图**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```
Expected: `43 failed`、`21 passed`。43 个开盒截图测试都提示 `A snapshot doesn't exist at …\tests\visual\__screenshots__\win32\opening-….png, writing actual.`；通过的是第 2 阶段的 18 个、截图列表核对和两项实验室检查。`tests/visual/__screenshots__/win32/` 下多了 43 张 270×400 的 `opening-*.png`

如果有测试不是因为缺基准图而失败（例如报 `errors` 不为空、`mode` 不对、等 `data-ready` 超时），先看报错修好，删掉这次生成的 `opening-*.png` 再从这一步开始。

- [ ] **Step 4: 逐张检查基准图**

基准图一旦提交，以后的截图都以它为准，所以必须先确认它是对的。用 Read 工具打开 43 张 PNG，对照设计稿 `box-v2.html` 和效果图 `docs/images/boxes.png`、`docs/images/boxes-opening.png`：

- `opening-idle-basic`：米白纸盒，下半截橘色波浪腰封上写「普通盒」「橘猫系列 · 萌爪卡盒」，正面深橘色圆形徽章上是白色问号，盖侧一圈「萌爪卡盒 · MENGZHUA KAHE」，奶油色背景和展台。
- `opening-idle-premium`：薄荷色亮面礼盒和星星暗纹，粉色缎带十字和顶上的蝴蝶结，正面金色问号徽章「精品盒」「橘猫系列 · 萌爪卡盒」。
- `opening-idle-deluxe`：靛蓝皮面宝箱，金色包边、四角护角、金球脚、盖顶金冠，正面盾形金锁扣嵌玫红宝石，周围有金粉，展台带金圈。三张待机图里盒子都完整在画面里，有投影。
- 各档 `-0.6`：背景开始变暗（变成灰紫色），盒子微微歪着（摇晃）；盖子下的缝里有一圈淡淡的漏光（这一刻正好在闪烁的暗处，看不太出来是正常的，颜色在 τ 1.2 的光柱上看）。豪华盒锁扣前有一团闪光（开锁）。
- 各档 `-1.2`：普通盒的盖子飞向左后上方，精品盒的蝴蝶结散开、盖子飘走，豪华盒的箱盖向后翻开、露出玫红丝绒内衬；盒口升起光柱，颜色预示稀有度（普通款暖白、稀有款金色、隐藏款是彩虹色里的一种，截图帧里固定）；背景更暗。
- 各档 `-1.9`：卡片背面朝前从盒里升起，在卡面内旋转着（看不到正面）；粒子往上飞散；光柱还在。
- 各档 `-3.6`：卡片正面朝前停在镜头前，顶上是结果标题（普通款白字「★ 普通款  揣手面包」，稀有款金色「★★ 稀有款  粉肉垫击掌」，隐藏款彩虹渐变「✦ 隐藏款 ✦  橘猫小国王」）；稀有款和隐藏款的卡面上有一层镭射光泽，珍藏版卡（豪华盒）有金色厚边；稀有款、隐藏款在卡片前有第二团粒子；背景开始变亮。普通盒开出日常版拍立得、精品盒开出闪耀银 / 闪耀金（稀有款右上「23/50」）、豪华盒开出烫金厚卡 / 爪印签名卡（「08/25」）/ 至尊 1/1。
- `opening-fallback-*`（2D 版本）：盒子是平面的正面图（没有透视），`fallback-n-0.6` 是普通纸盒在摇晃发光，`fallback-r-1.2` 是礼盒的盖子连蝴蝶结往左上飞走、盒口有金光，`fallback-sp-1.9` 是宝箱开着、卡背在光柱里升起、周围是细小的彩色光点（不是一大团白），`fallback-sp-3.6` 是至尊卡正面朝前、彩虹标题。
- 所有图：中文正常显示（没有方框），标题不出框，盒子和卡片不被裁掉。

发现问题就修对应的文件（盒面画家、模型、`boxViewer.ts`、`fallback2d.ts` 或 `opening.css`）。可以调数值，但要能说明理由，并写进提交说明；单测断言的内容不要改。修完删掉有问题的 PNG，重新运行 Step 3，再检查一遍。

- [ ] **Step 5: 第二次运行，确认全部通过，看基准图大小**

Run:
```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
"{0:N0} bytes" -f (Get-ChildItem tests/visual/__screenshots__/win32/opening-*.png | Measure-Object Length -Sum).Sum
```
Expected: `64 passed`；43 张开盒基准图合计约 2,000,000 bytes（在这台机器上是 2,004,301 bytes；超过 3 MB 说明视口或截图范围不对）

- [ ] **Step 6: 生成 README 展示图**

```powershell
$port = 5288
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', $port, '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest "http://localhost:$port/dev/opening.html" -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
npx playwright screenshot --channel chrome --viewport-size "1040, 430" --wait-for-selector "[data-all-ready='true']" "http://localhost:$port/dev/opening.html?view=readme" docs/images/opening.jpg
taskkill /PID $server.Id /T /F
```

Expected: 生成 `docs/images/opening.jpg`（1040×430，约 50 KB）。用 Read 工具打开确认：一排四帧豪华宝箱开出隐藏款（0.6 秒锁扣闪光、1.2 秒箱盖翻开和光柱、1.9 秒卡背飞出、3.6 秒至尊卡和彩虹标题），每帧下面有说明文字，没有截断。

- [ ] **Step 7: 更新 README.md**

共 8 处替换：开头状态、「开盒动画」一节（在「预览（设计稿）」前面）、开发进度表第 3 行、技术栈、本地开发命令、换端口说明、开盒动画图的生成命令、目录结构。

第 1 处，找到：

```markdown
原创动物卡片盲盒 Android 单机游戏：花爪爪币开盲盒，收集真实感萌猫卡片，把喜欢的卡摆上展示墙产出爪爪币。

> **开发中。** 第 1 阶段（游戏逻辑）和第 2 阶段（卡面渲染）已完成，还没有可玩的界面。「卡面画廊」一节是程序实际渲染的截图（桌面 Chrome 里的开发画廊，不是 Android 真机截图）；「预览（设计稿）」里是设计阶段的效果图，图里的名称、价格和数字有的还是占位，以设计文档为准。卡片里的猫咪照片由 AI 生成。

## 卡面画廊（程序实际渲染，桌面 Chrome 里的开发画廊）
```

换成：

```markdown
原创动物卡片盲盒 Android 单机游戏：花爪爪币开盲盒，收集真实感萌猫卡片，把喜欢的卡摆上展示墙产出爪爪币。

> **开发中。** 第 1 阶段（游戏逻辑）、第 2 阶段（卡面渲染）和第 3 阶段（3D 开盒动画）已完成，还没有可玩的界面。「卡面画廊」和「开盒动画」两节是程序实际渲染的截图（桌面 Chrome 里的开发页面，不是 Android 真机截图）；「预览（设计稿）」里是设计阶段的效果图，图里的名称、价格和数字有的还是占位，以设计文档为准。卡片里的猫咪照片由 AI 生成。

## 卡面画廊（程序实际渲染，桌面 Chrome 里的开发画廊）
```

第 2 处，找到：

```markdown
运行 `npm run dev` 后打开 http://localhost:5173/dev/gallery.html ，能看到全部变体、卡背、锁定隐藏款、缺图占位和不同显示尺寸。

## 预览（设计稿）
```

换成：

```markdown
运行 `npm run dev` 后打开 http://localhost:5173/dev/gallery.html ，能看到全部变体、卡背、锁定隐藏款、缺图占位和不同显示尺寸。

## 开盒动画（程序实际渲染，桌面 Chrome 里的开盒实验室）

第 3 阶段的成果：three.js 搭的开盒舞台，三档盒子各有自己的开法（纸盒弹盖、礼盒拆蝴蝶结、宝箱开锁掀盖），光的颜色预示稀有度，卡背朝前飞出后翻面揭晓。下图是豪华盒开出隐藏款的四个时刻。不支持 WebGL（或 WebGL 中途丢失）时自动换成 2D 版本，用同一条时间轴接着播完。

![开盒动画](docs/images/opening.jpg)

运行 `npm run dev` 后打开 http://localhost:5173/dev/opening.html ，可以选系列、盒子和稀有度，开盒、跳过（点舞台）、暂停、强制 2D、模拟 WebGL 上下文丢失，旁边记录每个触感时刻。

## 预览（设计稿）
```

第 3 处，找到：

```markdown
| 1 | 工程脚手架和全部游戏逻辑（抽卡、图鉴、展示墙经济、签到和任务、存档），122 个单测 | 已完成 |
| 2 | 卡面渲染：Canvas 绘制各版本卡面和卡背，反光、折射、金箔、毛发等效果层，开发画廊；新增 151 个单测（现共 273 个）、16 张卡面截图比对 + 2 项检查 | 已完成 |
| 3 | 3D 开盒：三档盒子的 three.js 场景，不支持 WebGL 时降级为 2D 翻卡 | 未开始 |
| 4 | 界面：Preact 各页面接上游戏逻辑，浏览器里可玩 | 未开始 |
| 5 | 3D 展示墙 | 未开始 |
```

换成：

```markdown
| 1 | 工程脚手架和全部游戏逻辑（抽卡、图鉴、展示墙经济、签到和任务、存档），122 个单测 | 已完成 |
| 2 | 卡面渲染：Canvas 绘制各版本卡面和卡背，反光、折射、金箔、毛发等效果层，开发画廊；新增 151 个单测（现共 273 个）、16 张卡面截图比对 + 2 项检查 | 已完成 |
| 3 | 3D 开盒：三档盒子的 three.js 场景（光柱、粒子、卡片翻面），不支持 WebGL 或上下文丢失时降级为 2D，开盒实验室；新增 156 个单测（现共 429 个）、43 张开盒截图比对 + 3 项检查 | 已完成 |
| 4 | 界面：Preact 各页面接上游戏逻辑，浏览器里可玩 | 未开始 |
| 5 | 3D 展示墙 | 未开始 |
```

第 4 处，找到：

```markdown
## 技术栈

- TypeScript + Vite，单测用 Vitest，卡面截图测试用 Playwright（本机 Chrome）
- 界面 Preact（第 2 阶段先接入卡片组件），3D 场景 three.js（第 3～5 阶段接入）
- Android 用 Capacitor 打包（第 7 阶段）
```

换成：

```markdown
## 技术栈

- TypeScript + Vite，单测用 Vitest，卡面和开盒截图测试用 Playwright（本机 Chrome）
- 界面 Preact（第 2 阶段先接入卡片组件），3D 场景 three.js（第 3 阶段开盒，第 5 阶段展示墙）
- Android 用 Capacitor 打包（第 7 阶段）
```

第 5 处，找到：

````markdown
npm test                    # 单元测试
npm run typecheck           # 类型检查
npm run dev                 # 浏览器预览；卡面画廊在 /dev/gallery.html
npm run test:visual         # 卡面截图测试（需要本机装有 Chrome）
npm run test:visual:update  # 有意改了卡面后重拍基准图
npm run build               # 类型检查 + 构建到 dist/
```
````

换成：

````markdown
npm test                    # 单元测试
npm run typecheck           # 类型检查
npm run dev                 # 浏览器预览；卡面画廊在 /dev/gallery.html，开盒实验室在 /dev/opening.html
npm run test:visual         # 卡面和开盒截图测试（需要本机装有 Chrome）
npm run test:visual:update  # 有意改了卡面或开盒画面后重拍基准图
npm run build               # 类型检查 + 构建到 dist/
```
````

第 6 处，找到：

```markdown
本平台还没有基准图时（`tests/visual/__screenshots__/{平台}/`），`npm run test:visual` 第一次运行会写入基准图并报失败；看过图确认没问题后，再运行一次（或运行 `npm run test:visual:update`）。

重新生成 README 里的画廊图 `docs/images/gallery.jpg`（PowerShell；先在 5199 端口起 Vite，等所有卡都画好再截图，拍完关掉服务）：
```

换成：

```markdown
本平台还没有基准图时（`tests/visual/__screenshots__/{平台}/`），`npm run test:visual` 第一次运行会写入基准图并报失败；看过图确认没问题后，再运行一次（或运行 `npm run test:visual:update`）。

截图测试默认在 5199 端口起 Vite，端口已经被占着时会直接复用那个服务器（可能是另一份检出）。同时开着别的开发服务器时换一个端口：PowerShell 里先 `$env:MZ_VISUAL_PORT = 5287`，再运行上面的命令。

重新生成 README 里的画廊图 `docs/images/gallery.jpg`（PowerShell；先在 5199 端口起 Vite，等所有卡都画好再截图，拍完关掉服务）：
```

第 7 处，找到：

````markdown
```

## 目录结构
````

换成：

````markdown
```

开盒动画图 `docs/images/opening.jpg` 同理（`$port` 换成没被占用的端口）：

```powershell
$port = 5199
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', $port, '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest "http://localhost:$port/dev/opening.html" -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
npx playwright screenshot --channel chrome --viewport-size "1040, 430" --wait-for-selector "[data-all-ready='true']" "http://localhost:$port/dev/opening.html?view=readme" docs/images/opening.jpg
taskkill /PID $server.Id /T /F
```

## 目录结构
````

第 8 处，找到：

```markdown
  engine/       纯逻辑：抽卡、图鉴、展示墙、每日、玩家动作
  save/         存档校验、版本迁移、主存档 + 备份 + 恢复位读写
dev/            开发画廊（只在 npm run dev 下使用，不进构建）
tests/          Vitest 单测
  visual/       Playwright 卡面截图测试和基准图
docs/
  images/       README 用图
```

换成：

```markdown
  engine/       纯逻辑：抽卡、图鉴、展示墙、每日、玩家动作
  save/         存档校验、版本迁移、主存档 + 备份 + 恢复位读写
  three/        3D 场景：opening/ 是开盒舞台（three.js）和不支持 WebGL 时的 2D 降级
dev/            开发画廊和开盒实验室（只在 npm run dev 下使用，不进构建）
tests/          Vitest 单测
  visual/       Playwright 卡面和开盒截图测试和基准图
docs/
  images/       README 用图
```

- [ ] **Step 8: 写 dev/opening-closeup.mjs**

```js
// 开盒近景：竖屏手机 390×844、DPR 2 下拍翻面后（τ = 3.6）的卡片，量出卡片占多少设备像素，用来定卡面分辨率。
// 用法：先另开一个开发服务器 npx vite --port 5288 --strictPort，再
//   node dev/opening-closeup.mjs http://localhost:5288 <输出目录>
import { chromium } from '@playwright/test';

const [base = 'http://localhost:5288', out = '.'] = process.argv.slice(2);
/** 卡面画布宽度（cards/layout 的 CARD_W） */
const FACE_W = 600;
const DPR = 2;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DPR });
for (const shot of ['basic-n', 'deluxe-r']) {
  await page.goto(`${base}/dev/opening.html?shot=${shot}&tau=3.6`);
  await page.locator('#shot[data-ready="true"]').waitFor();
  const rect = await page.evaluate(() => window.__openingLab.stage.debugCardRect());
  await page.screenshot({ path: `${out}/mz-closeup-${shot}.png` });
  await page.screenshot({ path: `${out}/mz-closeup-${shot}-card.png`, clip: rect });
  const device = rect.width * DPR;
  console.log(`${shot}: 卡片 ${rect.width.toFixed(1)} × ${rect.height.toFixed(1)} CSS px = ${device.toFixed(0)} 设备像素宽；卡面 ${FACE_W} px → 每设备像素 ${(FACE_W / device).toFixed(2)} 个纹素`);
}
await browser.close();
```

- [ ] **Step 9: 最终检查**

Run:
```powershell
npm test; npm run typecheck; npm run build
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '
```
Expected: Vitest 全部 PASS（共 429 个测试）；类型检查退出码 0；构建成功；Playwright `64 passed`；`netstat` 没有输出

- [ ] **Step 10: 提交**

```powershell
git add tests/visual/opening.spec.ts tests/visual/__screenshots__ dev/opening-closeup.mjs README.md docs/images/opening.jpg
git commit -m "test: opening screenshot tests, baselines, README and closeup script"
```

如果 Step 4 改了 `src/three/` 下的文件，也一并 `git add`，并在提交说明里写清改了哪些数值、为什么。

- [ ] **Step 11: 近景分辨率检查，然后停下**

```powershell
$port = 5288
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', $port, '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest "http://localhost:$port/dev/opening.html" -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
node dev/opening-closeup.mjs "http://localhost:$port" $env:TEMP
taskkill /PID $server.Id /T /F
netstat -ano | Select-String 'LISTENING' | Select-String ':5288 '
```

Expected: 打印两行
```
basic-n: 卡片 225.2 × 316.5 CSS px = 450 设备像素宽；卡面 600 px → 每设备像素 1.33 个纹素
deluxe-r: 卡片 225.2 × 316.5 CSS px = 450 设备像素宽；卡面 600 px → 每设备像素 1.33 个纹素
```
`netstat` 没有输出。`%TEMP%` 下有 `mz-closeup-basic-n.png`、`mz-closeup-basic-n-card.png`、`mz-closeup-deluxe-r.png`、`mz-closeup-deluxe-r-card.png`。用 Read 工具打开两张 `-card` 图：卡面上的小字（款式名、台词、编号、签名）应当清楚，照片不糊。1.33 表示卡面纹素比屏幕像素多三分之一（贴图略微缩小显示，有 mipmap，不会糊也不会闪）；如果把 `pixelRatioCap` 提到 3，卡片宽 675 设备像素，比值 0.89，卡面会被略微放大。

**到这里停下。** 把两行数字和四张近景图的路径交给 controller，由它给用户看、决定卡面分辨率（第 4 阶段）。不要自己改 `pixelRatioCap`、卡片大小或卡面尺寸。

---

## 自检

**设计文档和决定的覆盖：**

| 要求 | 在哪里 |
|---|---|
| §5.1 三档盒子外观、盒面只换腰封颜色和系列名、品牌改成「萌爪卡盒」 | Task 3 画家和测试（`SERIES_TEXTURES`、品牌文字、没有 `萌宠` / `PET`）、Task 4 模型 |
| §5.4 播放中点屏幕跳到翻面 | Task 2 `CueTracker.skipTo`、Task 6 `skip()`、Task 8 点舞台跳过、Task 9 实验室检查 |
| §5.5 时间轴（摇晃幅度、漏光预兆色、0.15 起变暗、三档开盖时间、1.45 卡片升起不露正面、2.75–3.2 回弹翻面、2.97 闪爆和标题、3.4 结束、4.6 恢复）、三个震动时刻 | Task 2 `timeline.ts` 和测试、Task 4 `tiers/pose.ts`、Task 6 `onCue` |
| §8.3 `three/` 只接收卡面图和动画参数、不读存档；`playOpening → { done, skip }`；skip 到 2.97 | Global Constraints、Task 2 边界测试、Task 6 外壳 |
| §9 WebGL 不可用或中途上下文丢失降级为 2D | Task 6 `fallback2d.ts` 和舞台测试、Task 7 `onLost`、Task 9 上下文丢失检查 |
| §10.2 三档 × 三种稀有度 × τ 0.6 / 1.2 / 1.9 / 3.6 截图 | Task 9 |
| §10.3 像素比上限 2、只在盒子场景开阴影、不可见时暂停 | Task 6 `RenderLoop`、Task 7 渲染器 |
| 决定 1 金箔遮罩按需生成、18 张截图不变 | Task 1 |
| 决定 2 模块边界、防空转下限、cards 不 import three | Task 2、Task 7 |
| 决定 3 对外接口、截图钩子 | Task 2 `types.ts`、Task 6 |
| 决定 4 纯时间轴 | Task 2 |
| 决定 5 场景移植、贴图只在换系列时重画、卡片圆角 / SRGB / 镭射 / 厚边、渲染器设置、`fitCamera`、DOM 闪白和标题 | Task 3–5、Task 6 `overlay.ts`、Task 7 |
| 决定 6 一个渲染循环、`ResizeObserver` | Task 6 |
| 决定 7 2D 降级、上下文丢失接着播不重发 | Task 6、Task 9 |
| 决定 8 开盒实验室 | Task 8 |
| 决定 9 截图测试、列表核对、等就绪、报错过滤、基准图大小 | Task 9 Step 1–5 |
| 决定 10 近景分辨率检查后停下 | Task 9 Step 11 |
| 决定 11 README | Task 9 Step 6–7 |
| 决定 12 不在本阶段的内容 | 本阶段的决定；Task 7 Step 5 确认构建产物里没有 three |

**占位检查：** 每个写代码的步骤都给了完整文件或精确的「找到 / 换成」替换；没有「TBD」「类似 Task N」之类的写法。运行步骤都写了命令和预期输出（测试数量、截图数量、近景数字）。

**名字和类型一致：** 后面任务用到的名字都在前面任务的 Produces 里：`CARD_REST`（Task 2）被 Task 6 的 `fallback2d.ts` 和 Task 7 的 `boxViewer.ts` 用；`FALLBACK_LID`（Task 3）被 Task 6 用；`TierModel.dims.topY`、`seam`、`lightY`（Task 4）被 Task 6、7 用；`Burst.setup / update / clear`、`Card3D.pose`（Task 5）被 Task 7 用；`StageImpl`、`ImplRun`、`FrameInput`（Task 6）被 Task 7 实现；`renderFrame`、`debugCardRect`、`mode`（Task 2 / 6）被 Task 8、9 用。各任务的预期测试总数：281 → 331 → 350 → 371 → 385 → 429（Task 7–9 不加单测）。
