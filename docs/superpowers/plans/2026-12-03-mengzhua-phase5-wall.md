# 萌爪卡盒 第 5 阶段：3D 展示墙 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把展示墙从第 4 阶段的 CSS 网格换成 three.js 的 3D 墙面，CSS 网格留下来当降级。包括：
- 暖色条纹墙纸、木质挂镜线、三列相框，每个相框上方一盏小射灯；
- 多于一屏时用页面自己的滚动条上下滑，相机跟着走；
- 气泡、空格文案、锁和价格、收益卡、底部加成标签仍是 DOM，按 3D 相框的投影对齐；
- 卡面贴图用已经画好的卡面画布，挂在墙上时占住缓存；
- 没有 WebGL，或者上下文丢了，退回现在的 CSS 网格；空闲时再重建回 3D。

**Architecture:**
1. `src/three/wall/` 只画墙。它接收每格的种类和卡面画布，不读存档（设计文档 §8.3）。布局数学在 `layout.ts`，不 import three，Node 里单测。
2. 界面仍由 `WallScreen` 和 `src/ui/model/wall.ts` 决定点哪一格、开哪个面板。`src/ui/screens/wall/stage.ts` 动态 import `src/three/wall`，这是全项目第二个动态 import（第一个是开盒页）。
3. 开盒舞台继续长期留着。展示墙的场景在打开展示墙这一页时创建，离开这一页就 `dispose`。墙上不用 PMREM，也不开阴影贴图。
4. three 被开盒和展示墙共同引用，Vite 把它打进一个共享的按需包。入口包里仍然没有 three。

**Tech Stack:** Node 26、npm 11、TypeScript 7、Vite 8、Vitest 5、Preact 11、three 0.187、Playwright 1.65（本机 Chrome）都已经装好；本阶段不加依赖。

本计划是 8 个阶段中的第 5 个。第 1～4 阶段已完成，当前（`905032a`）585 个单测、126 个截图测试全绿，入口包约 104 KB 且不含 three，开盒按需包约 609 KB（含 three）。后续阶段都不在本计划范围内：
- 6：宠物之家。换掉「家」占位页。
- 7：内容生产。正式照片、毛发图和字体子集。展示墙上的卡面贴图继续用卡面画布，不在本阶段换图。
- 8：Android 打包和真机性能。本阶段在文末列出到时候要量的数，这里不测真机。

**参考文档：**
- 设计文档 `docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`：展示墙 §7.1、离线累计 §7.2–§7.3、目录 §8.2（`WallScene`）、模块边界 §8.3、错误处理 §9、截图和性能 §10.2–§10.3。
- 宠物设计文档 `docs/superpowers/specs/2026-12-01-mengzhua-pets-design.md` §10：第 6 阶段才做宠物，本阶段不做。
- 第 4 阶段计划 `docs/superpowers/plans/2026-12-01-mengzhua-phase4-ui.md`：CSS 网格墙、`model/wall.ts`、页面截图写法。
- 第 3 阶段计划 `docs/superpowers/plans/2026-11-30-mengzhua-phase3-opening.md`：开盒舞台、2D 降级、渲染循环、实验室页、固定 τ 和 `data-ready`。

## Global Constraints

**界面和文案：**
- 游戏名「萌爪卡盒」。代码注释和用户可见的文案用中文，标识符用英文，测试名用中文。

**模块边界：**
- 第 1～4 阶段的约束仍然有效：
  - `src/engine/`、`src/save/`、`src/content/`、`src/config/` 本阶段不改。不改游戏规则和数值。
  - `tests/cards-boundary.test.ts` 和 `tests/three-boundary.test.ts` 不放宽。`src/three/` 里没有动态 `import(`。
  - `src/three/` 可以 import `three`、`three/addons`、自己、`content`、`engine/rng` 的 `mulberry32`、`cards/fonts`、`cards/color`，以及 cards 的类型。展示墙场景不 import `cards` 的值：卡面画布由界面画好传进来。
- `tests/ui-boundary.test.ts` 本阶段改一条：动态 import 允许两个加载器。
  - `src/ui/screens/open/stage.ts` → `import('../../../three/opening')`
  - `src/ui/screens/wall/stage.ts` → `import('../../../three/wall')`
  - `src/ui/` 其他地方对 `src/three/` 和 `three` 只能 `import type`。
- `src/ui/model/` 仍然不 import preact、CSS、界面其他模块、`src/native/` 和 three。所以展示墙页不能从 model 里拿 `VIEW_WORLD_W` 这类布局常数，要等舞台加载后调 `stage.layout()`。
- 界面 class 用 `mz-`。3D 画布的 class 是 `mzw-gl`（`tests/ui-boundary.test.ts` 只拦 `mz-` / `mzo-`，`mzw-` 不会和界面对撞）。
- 生产包的入口包里不能有 three。three 只能出现在一个共享的按需包里。`scripts/check-bundle.mjs`（Task 5）检查这一条。不要手写 `manualChunks`：开盒和展示墙都 import `three` 时，Vite 8 自己会抽出 `three.module-*.js`。

**命令和端口：**
- 测试命令：
  - `npm test`（Vitest）
  - `npm run typecheck`
  - `npm run build`
  - `npm run test:visual`（Playwright，本机 Chrome）
  - `npm run test:visual:preview`（生产包上再跑一遍）
- 端口：执行本计划时起的服务器都不用 5173 和 5199。
  - 截图测试前先 `$env:MZ_VISUAL_PORT = '5287'`。
  - 手动看页面和截图用 5288。
  - 最后用 `netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '` 确认没有残留，没有输出才对。
- Vite 8 同一个项目同时只能开一个开发服务器。跑 `npm run test:visual` 前先关掉自己在 5288 开着的服务器，不然 Playwright 起的服务器会直接退出。

**进程：**
- 只停自己起的进程，并且按它自己的 PID 停（`taskkill /PID <pid> /T /F`）。
- 绝对不要按名字杀进程（不用 `Stop-Process -Name node`，也不杀所有 `vite` / `node` 进程），用户别处的开发服务器会被一起停掉。
- 手动起服务器的写法：

```powershell
$server = Start-Process node -ArgumentList 'node_modules/vite/bin/vite.js', '--port', '5288', '--strictPort' -PassThru -WindowStyle Hidden
# … 用完
taskkill /PID $server.Id /T /F
```

**Playwright 写法：**
- 开盒页一直挂着，展示墙页只在选中「展示墙」时挂着。定位气泡、加成标签、格子时先限定到 `[data-screen="wall"]`。
- 3D 模式的格子是透明点击层，class 仍是 `.mz-slot`、`.mz-slot-card`、`.mz-bubble`，和网格版同一套，已有的交互测试不用改选择器。
- 截图要等 `[data-screen="wall"] .mz-wall[data-mode="webgl"][data-ready="true"]`。只等卡面 `data-ready` 不够，3D 帧还没画上。
- `playwright.config.ts` 全局 `reducedMotion: 'reduce'`。基准图是静止的。

**环境和提交：**
- Windows + PowerShell，Node 26、npm 11。每条 `npm` 命令都会打印 `npm warn Unknown env config "devdir"`，忽略。
- 直接在 `main` 分支上提交（用户已同意），每个任务提交一次。
- 只按明确的路径 `git add`，不用 `git add -A` 或 `git add .`。
- 提交说明用 `feat: …`、`chore: …` 这类格式。
- 不碰 `graphify-out/`（用户自己的未跟踪目录）和 `.superpowers/`。
- 不新增依赖。

## 本阶段的决定

场景活多久、字放在 DOM、下一格的木框用橘色，用户已按下面的写法确认。射灯也确认过：不用真灯，但要把假射灯做得能认出来（见「画面」）。

**加载和分包**

- 展示墙也需要 three。由 `src/ui/screens/wall/stage.ts` 动态 import，和开盒页的加载器并列，这是第二个允许的动态 import。
- 不把 three 打两份。Vite 8 看到开盒和展示墙都 import `three`，会抽出一个共享按需包。入口包仍然没有 three。
- `chunkSizeWarningLimit` 保持 700。排练时共享包约 571.5 KB（二进制），开盒按需包约 37.8 KB，展示墙按需包约 9.0 KB，入口包约 107.1 KB。

**场景活多久（已确认）**

- 展示墙场景在 `WallScreen` 挂上时创建，离开展示墙（组件卸下）时 `dispose`。开盒舞台仍长期留着，切走只暂停。
- 理由：开盒那个上下文加上 PMREM 大约 6 MB，再长期留着第二份上下文和最多 12 张 600×840 的卡面贴图，Android 上不划算。展示墙不建 PMREM。只有停在展示墙这一页时，才同时存在两个 WebGL 上下文（开盒的暂停着）。
- 看不见就不画：`IntersectionObserver` 加上 `document.visibilitychange`，再加 `setPaused`。切到后台、切走这一页，渲染停。

**画面（已确认）**

- 3D 画这些：暖色竖条纹墙纸（`#F6E7D6` / `#F2DFCB`，条纹世界宽度 0.18）、木质挂镜线（`#8A5A30`）、三列木框、框里的卡面贴图、相框底下一块透明度 0.18 的压暗片当接触阴影。
- 射灯仍不是 `SpotLight`，也不开 `shadowMap`（§10.3 阴影只在开盒场景）。用户看过第一版（一条黄铜横杆加很淡的光）之后，要求加强，让它看起来是相框上方的小射灯：
  - 灯具是墙座、短臂、宽罩顶，左右两片罩壁向外撇，罩口里露出灯珠。正对相机时能看出是罩灯，不是一根横杆。
  - 墙纸上的光斑更大、更亮，罩住框顶上方一带。
  - 有卡面时，卡的上半部再叠一层淡的暖色光锥（普通透明混合，往下淡掉）。墙上的光更明显，卡上的光不能把字洗白。
  - 锁着的格子灯不亮（深黄铜、暗灯珠、没有光斑和光锥）。空格和下一格照常亮。
- 空格「+ 放一张卡」、锁、价格、气泡、收益卡、底部加成标签都是 DOM。3D 格子在 WebGL 模式下背景透明，字仍是现在这套。
- 下一个能解锁的格子：木框用橘色 `#F08A38`，DOM 文字 `#E86A12`。币不够也保持橘色，点了提示「还差 N」。这是第 4 阶段用户已经定的（下一格永远橘色），这里从格子底色改成木框颜色。
- 有卡、空格、锁着、下一格，木框和内衬颜色不同，见 `src/three/wall/look.ts` 的 `FRAME` 和 `MAT`。

**滚动**

- 用页面里的原生滚动容器 `.mz-wall-scroll`。里面一根撑高的 `.mz-wall-spacer`，`scrollTop` 传给 `setScroll`，相机的 y 跟着走。
- 墙是正对相机的平面，投影是线性的。覆盖层矩形写在滚动内容坐标系里，不随 `scrollTop` 变，所以字和框一起动，不必每帧重算 React 状态。滚动回调直接调 `stage.setScroll`，不经过 `useState`。
- 内容比视口矮时不把相机垂直居中。居中会让 DOM 标签和相框错位（标签按内容顶对齐）。App 里收益卡和底栏占掉高度，12 格总是比视口高，会滚。
- 备选：在 3D 里拖一个 group。覆盖层还是得跟着投影走，滚动手感要自己做。

**点选**

- 用投影出来的 DOM 点击层，不射线检测。点格子打开现在的格子面板和确认框，逻辑仍在 `WallScreen` 和 `model/wall.ts`。
- 备选：对相框做 raycast。面板、气泡和现有 Playwright 选择器都对不上。

**卡面贴图**

- `retainCardFace` 之后 `getCardFace`，把 `FaceArt` 的 canvas 交给 `setSlots`。格子变化或离开页面时放开。
- 贴图 `SRGBColorSpace`、`LinearFilter`、不要 mipmap（截图稳定）。各向异性 `min(4, maxAnisotropy)`，至少 1。尺寸仍是卡面的 600×840，本阶段不缩小。
- 第 4 阶段遗留：`FaceCache.trim` 在旧条目全被占住时，不能把刚插入的那条未占住的淘汰掉。`get` 把刚插入的 key 传给 `trim` 保护起来。缓存可以暂时超出容量。`release` 时不再保护，该淘汰的还是淘汰。预载墙上的贴图会走到这条。

**降级和上下文丢失**

- `?gl=0`（`forceFallback`）或创建时没有 WebGL：`mode === 'css'`，`WallScreen` 画现在的 CSS 网格（含 `CardView`）。
- 画布收到 `webglcontextlost`：场景把自己的 `mode` 改成 `css`，停循环，调 `onLost`。不在事件里 `dispose`。宿主上的捕获监听把 `lostAt` 加一。页面还在展示墙（这一页只有选中时才挂着）时，`useWallStage` 看到「建的时候是 webgl、现在是 css」就 `rebuild()`。
- 和开盒页一样，不调用 `preventDefault`。

**减少动态效果**

- 静态场景：灯珠不闪，渲染按需（有变化才画一帧）。格子仍可点、仍可滚。
- `createWallScene` 默认读 `matchMedia('(prefers-reduced-motion: reduce)')`。界面再用 `useReducedMotion` 调一次 `setMotion(!reduced)`。
- Playwright 全局就是 reduce，所以基准图没有闪烁。

**截图稳定**

- 相机由布局数学定死，不跟时间走。
- `data-ready="true"` 只在这一帧已经画完、并且每张要显示的卡面画布都在的时候写上。`setSlots` 先清掉 `data-ready`。
- App 截图用 `?now=fixed&seed=1` 和 `midGame`（墙上 7 格、6 张卡、12,860 爪爪币）。
- 实验室 `dev/wall.html` 只画场景，不走存档。三张图：`shot=scrolled`（12 张卡，舞台高 560px 贴在底部，否则 390×844 里四行刚好一屏、滑不动）、`shot=empty`（6 个空格、第 7 格橘色下一格 2,000、后面锁着 5,000 到 80,000）、`shot=closeup`（3 格里只在正中那格放卡，`viewWorldW` 1.15；舞台从顶部 92px 起、高 660px）。

**测试**

- 布局、绘制、场景图、按需循环、无 document 时的降级，都在 Node 里测。WebGL 接线用 Playwright。
- `tests/visual/wall.spec.ts` 的交互测试对着 3D 页的点击层跑。`?gl=0` 另有一张网格截图。
- 每个任务结束时的测试数见下表。全量命令在 Task 6。

**性能**

- 像素比上限 2。
- 按需渲染：`reducedMotion` 关掉时灯珠用 `requestAnimationFrame` 轻轻闪；开着时 `invalidate()` 只画一帧。滚动和换格子都是一次 `invalidate`。CSS 气泡动画不驱动 WebGL。
- 离开页面 `dispose`：断开 `ResizeObserver`、停循环、释放几何体、材质和卡面贴图。墙纸和光斑贴图也释放。

**不做**

- 宠物（第 6 阶段）、正式照片（第 7 阶段）、Capacitor 和真机测帧（第 8 阶段）。
- 第 8 阶段在真机上量这些：
  - 停在展示墙时两个 WebGL 上下文的内存（开盒暂停着，墙上没有 PMREM）；
  - 12 张 600×840 贴图；
  - 来回进入展示墙约 10 次，上下文和贴图有没有泄漏；
  - 滑动帧率：中端 60fps，低端至少 30fps；
  - DPR 2 的填充率；
  - 切后台暂停、回前台补一帧；
  - 上下文丢失后能否重建回 3D；
  - 按需渲染够不够（气泡的 CSS 动画不能把 WebGL 循环叫醒）。

**第 4 阶段展示墙遗留，放进本阶段**

- `unlockCost[...]!` 改成 `unlockPrice`。下标超出价格表时返回 `null`，格子当成不能解锁（价格 0、不是下一格、买不起），不用非空断言。
- 款式查不到时标题用「未知款式」，不把 `undefined` 写出来。
- `wall.spec.ts` 里气泡、加成标签、收取按钮都限定在 `[data-screen="wall"]`。

## File Structure

| 文件 | 职责 |
|---|---|
| `src/cards/cache.ts` | （修改）插入时保护刚放进去的未占住条目 |
| `tests/cards-cache.test.ts`、`tests/cards-retain.test.ts` | （修改）旧条目全被占住时的淘汰 |
| `src/three/wall/layout.ts` | 相框位置、滚动高度、相机 y、覆盖层矩形。不 import three |
| `src/three/wall/look.ts` | 墙纸、木色、灯的颜色 |
| `src/three/wall/paint.ts` | 把墙纸条纹和光斑画到 canvas |
| `src/three/wall/content.ts` | 墙纸、挂镜线、相框、假阴影、灯、卡面。`dispose` 可重复调用 |
| `src/three/wall/types.ts` | `WallSlotDesc`、`WallScene` |
| `src/three/wall/loop.ts` | 按需渲染循环 |
| `src/three/wall/scene.ts` | `createWallScene`：WebGL2、像素比、丢失上下文后降级 |
| `src/three/wall/wall.css`、`index.ts` | 画布样式；对外导出 |
| `src/ui/screens/wall/stage.ts` | 动态 import 展示墙场景 |
| `src/ui/screens/wall/useWallStage.ts` | 创建、暂停、丢失后重建 |
| `src/ui/screens/WallScreen.tsx`、`wall.css` | （修改）3D 页和 CSS 网格降级共用收益卡、面板、加成标签 |
| `src/ui/model/wall.ts` | （修改）`unlockPrice`、`slotHeading` |
| `src/ui/hooks.ts` | （修改）注释写明 `forceFallback` 也给展示墙用 |
| `tests/ui-boundary.test.ts`、`scripts/check-bundle.mjs` | （修改）两个加载器；three 只在一个共享按需包 |
| `tests/visual/wall.spec.ts` | （修改）3D 截图、新玩家、`?gl=0`、上下文丢失后重建 |
| `dev/wall.html`、`dev/wall.tsx`、`dev/wall.css` | 展示墙实验室 |
| `tests/visual/wall-lab.spec.ts` | 实验室三张图 |
| `vite.config.ts` | （修改）开发页入口加上 `dev/wall.html`；注释写明共享包 |
| `README.md`、设计文档 §8.3 | （修改）第 5 阶段进度和 `createWallScene` |

**任务和预期测试数**（从 585 / 126 起）：

| Task | 内容 | Vitest | Playwright |
|---|---|---|---|
| 1 | 缓存：旧条目全被占住时不淘汰刚插入的 | 586 | 126 |
| 2 | 相框位置、滚动高度、覆盖层投影 | 592 | 126 |
| 3 | 墙纸、挂镜线、相框、射灯 | 596 | 126 |
| 4 | WebGL 场景、按需渲染、丢失后降级 | 602 | 126 |
| 5 | 展示墙页接上 3D，不可用时用 CSS 网格 | 603 | 129 |
| 6 | 实验室、README、设计文档 §8.3、收尾 | 603 | 133 |

Task 5 的 Playwright 是 `wall.spec.ts` 从 7 个加到 10 个（新玩家截图、`?gl=0` 截图、GPU 丢失后重建）。Task 6 加实验室 4 个（列表 1 个 + 三张图）。单测增加：缓存 1、布局 6、绘制 2、场景图 2、循环 4、场景降级 2、`unlockPrice` 1，共 18。585 + 18 = 603。

---

### Task 1: 卡面缓存不淘汰刚插入的未占住条目

**Files:**
- Modify: `src/cards/cache.ts`、`tests/cards-cache.test.ts`、`tests/cards-retain.test.ts`

**Interfaces:**
- Consumes: `FaceCache.get` / `retain` / `release` / `peek` / `clear`（第 4 阶段已有）。
- Produces: `trim(protect?: string)`。`get` 在插入后调用 `trim(key)`，`key` 是刚插入的那条。旧条目全被占住时缓存可以超出容量，刚插入的留下。`release` 仍调用不带参数的 `trim()`，这时刚插入的可以按最久没用的顺序被淘汰。

- [ ] **Step 1: 用下面两个测试文件替换原文件**

先替换测试，先别改 `cache.ts`。

把 `tests/cards-cache.test.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { describe, expect, it } from 'vitest';
import { FaceCache } from '../src/cards/cache';

const flush = () => new Promise(r => setTimeout(r, 0));

describe('卡面缓存', () => {
  it('同一 key 并发请求只生成一次', async () => {
    const cache = new FaceCache<string>(4);
    let made = 0;
    const make = async () => { made++; return 'art'; };
    const [a, b] = await Promise.all([cache.get('k', make), cache.get('k', make)]);
    expect([a, b, made]).toEqual(['art', 'art', 1]);
  });

  it('超过容量时淘汰最久没用的，并回调 onEvict', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(2, v => evicted.push(v));
    const make = (v: string) => async () => v;
    await cache.get('a', make('A'));
    await cache.get('b', make('B'));
    await cache.get('a', make('A2'));
    await cache.get('c', make('C'));
    await flush();
    expect(evicted).toEqual(['B']);
    expect(cache.size).toBe(2);
    expect(await cache.get('a', make('A3'))).toBe('A');
  });

  it('生成失败不缓存，下次重新生成', async () => {
    const cache = new FaceCache<string>(4);
    await expect(cache.get('k', async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    await flush();
    expect(await cache.get('k', async () => 'ok')).toBe('ok');
  });

  it('旧条目全被占住时，不淘汰刚插入的未占住条目', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(2, v => evicted.push(v));
    await cache.get('a', async () => 'A');
    await cache.get('b', async () => 'B');
    cache.retain('a');
    cache.retain('b');
    await cache.get('c', async () => 'C');
    await flush();
    expect(evicted).toEqual([]);
    expect(cache.size).toBe(3);
    expect(cache.peek('c')).toBe('C');
    // 放开一个旧条目后，淘汰的是那个旧的，刚插入的还在
    cache.release('a');
    await flush();
    expect(evicted).toEqual(['A']);
    expect(cache.peek('c')).toBe('C');
    expect(cache.size).toBe(2);
  });

  it('clear 清空并对每一项回调 onEvict', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(4, v => evicted.push(v));
    await cache.get('a', async () => 'A');
    await cache.get('b', async () => 'B');
    cache.clear();
    await flush();
    expect(evicted.sort()).toEqual(['A', 'B']);
    expect(cache.size).toBe(0);
  });
});
```


把 `tests/cards-retain.test.ts` 写成下面这样（整文件替换，不要留旧内容）。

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
    await cache.get('b', make('B')); // 旧条目都被占住：不淘汰刚插入的 b，缓存暂时超出容量
    await flush();
    expect(evicted).toEqual([]);
    expect(cache.peek('b')).toBe('B');
    expect(cache.size).toBe(2);
    cache.release('a'); // 放开最后一次，最久的 a 可以被淘汰
    await flush();
    expect(evicted).toEqual(['A']);
    await cache.get('c', make('C'));
    await flush();
    expect(evicted).toEqual(['A', 'B']);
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
    await cache.get('a', make('A2')); // a 的占用还在，不会被淘汰
    await cache.get('b', make('B')); // 旧条目都被占住，刚插入的 b 留着
    await flush();
    expect(evicted).toEqual(['A']);
    expect(cache.peek('b')).toBe('B');
    expect(cache.size).toBe(2);
    cache.release('a');
    await flush();
    expect(evicted).toEqual(['A', 'A2']);
    expect(cache.peek('b')).toBe('B');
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


- [ ] **Step 2: 跑测试，确认这三条失败**

```powershell
npx vitest run tests/cards-cache.test.ts tests/cards-retain.test.ts
```

预期失败（旧的 `trim` 会把刚插入的未占住条目淘汰掉）：
- `旧条目全被占住时，不淘汰刚插入的未占住条目`：`expected [ 'C' ] to deeply equal []`
- `同一 key 占两次要放开两次`：`expected [ 'B' ] to deeply equal []`
- `clear 连被占住的也清掉，但占用计数还在`：`expected [ 'A', 'B' ] to deeply equal [ 'A' ]`

其余测试通过。退出码不是 0。

- [ ] **Step 3: 替换 `src/cards/cache.ts`**

把 `src/cards/cache.ts` 写成下面这样（整文件替换，不要留旧内容）。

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
    // 刚放进去的这一条先保护住：旧条目全被占住时不能把它立刻淘汰（预载贴图会遇到）
    this.trim(key);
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

  /**
   * 超出容量时，从最久没用的开始淘汰没被占住的。
   * protect 是这一轮刚插入的 key：旧条目全被占住时，缓存可以暂时超出容量，不能把刚插入的淘汰掉
   */
  private trim(protect?: string): void {
    if (this.entries.size <= this.capacity) return;
    for (const key of [...this.entries.keys()]) {
      if (this.entries.size <= this.capacity) return;
      if (key === protect) continue;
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


- [ ] **Step 4: 再跑，两条文件全绿**

```powershell
npx vitest run tests/cards-cache.test.ts tests/cards-retain.test.ts
```

预期：

```
 Test Files  2 passed (2)
      Tests  13 passed (13)
```

全量此时是 586 个单测（585 + 这一条新测试）。`cards-retain.test.ts` 是改期望，不增加条数。

- [ ] **Step 5: 提交**

```powershell
git add -- src/cards/cache.ts tests/cards-cache.test.ts tests/cards-retain.test.ts
git commit -m "feat: 卡面缓存在旧条目全被占住时不淘汰刚插入的条目"
git status --short
```

预期：提交成功，`git status` 不再列出这三个文件。

---

### Task 2: 相框位置、滚动高度和覆盖层投影

**Files:**
- Create: `src/three/wall/layout.ts`、`tests/three-wall-layout.test.ts`

**Interfaces:**
- Produces（都不 import three）：
  - `WALL_COLS` 3，`FRAME_W` 0.9，`FRAME_H` 1.26，`COL_PITCH` 1.05，`ROW_PITCH` 1.58，`PAD_TOP` 0.42，`PAD_BOTTOM` 0.2，`VIEW_WORLD_W` 3.32，`CAMERA_Z` 5。
  - `framePoses(slotCount)`：列 `index % 3`，行 `floor(index / 3)`，中心 x `(col - 1) * COL_PITCH`，y `-row * ROW_PITCH`。第 0 行的 y 必须是 `+0` 不是 `-0`（`y === 0 ? 0 : y`），否则 `toMatchObject` 对不上。
  - `rowCount`、`contentSpan`（没有格子时 height 为 0）。
  - `wallMetrics(slotCount, cssW, cssH, viewWorldW = VIEW_WORLD_W)`：宽或高不是正数时返回 `null`。`scrollHeight = max(cssH, contentHeight * cssW / viewWorldW)`。
  - `cameraFovDeg`、`cameraY(metrics, scrollTop)`：`scrollTop` 先钳到 `[0, scrollHeight - cssH]`，NaN 当 0。内容比视口矮时相机 y 停在内容顶对齐的位置，不垂直居中。
  - `overlayRects`：矩形在滚动内容坐标系里，不吃 `scrollTop`。
  - `viewPoint`：世界坐标投回内容坐标，和矩形中心重合。

- [ ] **Step 1: 写测试**

把 `tests/three-wall-layout.test.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { describe, expect, it } from 'vitest';
import {
  CAMERA_Z, COL_PITCH, FRAME_H, FRAME_W, ROW_PITCH, VIEW_WORLD_W,
  cameraFovDeg, cameraY, contentSpan, framePoses, overlayRects, rowCount, viewPoint, wallMetrics,
} from '../src/three/wall/layout';

describe('展示墙布局', () => {
  it('12 格是 4 行 3 列，中心按列距和行距排', () => {
    const poses = framePoses(12);
    expect(poses).toHaveLength(12);
    expect(rowCount(12)).toBe(4);
    expect(poses[0]).toMatchObject({ col: 0, row: 0, x: -COL_PITCH, y: 0 });
    expect(poses[1]).toMatchObject({ col: 1, row: 0, x: 0, y: 0 });
    expect(poses[2]).toMatchObject({ col: 2, row: 0, x: COL_PITCH, y: 0 });
    expect(poses[3]).toMatchObject({ col: 0, row: 1, y: -ROW_PITCH });
    expect(poses[11]).toMatchObject({ col: 2, row: 3, x: COL_PITCH, y: -3 * ROW_PITCH });
  });

  it('7 格是 3 行，0 格没有内容高度', () => {
    expect(rowCount(7)).toBe(3);
    expect(framePoses(7)).toHaveLength(7);
    expect(contentSpan(0)).toEqual({ top: 0, bottom: 0, height: 0 });
    expect(framePoses(0)).toEqual([]);
    expect(framePoses(-3)).toEqual([]);
  });

  it('宽度正好铺满三列时，滚动高度和视野能手算', () => {
    // css 宽 332 → 每世界单位 100 像素
    const m = wallMetrics(12, 332, 498)!;
    expect(m.k).toBeCloseTo(100);
    expect(m.viewWorldW).toBe(VIEW_WORLD_W);
    expect(m.viewWorldH).toBeCloseTo(4.98);
    expect(m.rows).toBe(4);
    const span = contentSpan(12);
    expect(span.top).toBeCloseTo(FRAME_H / 2 + 0.42);
    expect(span.height).toBeCloseTo(6.62);
    expect(m.contentWorldH).toBeCloseTo(6.62);
    expect(m.scrollHeight).toBeCloseTo(662);
    expect(cameraFovDeg(m)).toBeGreaterThan(10);
    expect(cameraFovDeg(m)).toBeLessThan(80);
    expect(CAMERA_Z).toBe(5);
  });

  it('视口比内容还高时不滚动；宽或高不是正数时不算', () => {
    const m = wallMetrics(1, 332, 2000)!;
    expect(m.scrollHeight).toBe(2000);
    expect(wallMetrics(12, 0, 100)).toBeNull();
    expect(wallMetrics(12, 100, -1)).toBeNull();
    expect(wallMetrics(12, Number.NaN, 100)).toBeNull();
  });

  it('覆盖层矩形不随滚动变，投影回去和矩形中心重合', () => {
    const m = wallMetrics(12, 332, 498)!;
    const rects = overlayRects(12, m);
    expect(rects).toHaveLength(12);
    const frame = rects[0]!;
    expect(frame.width).toBeCloseTo(FRAME_W * 100);
    expect(frame.height).toBeCloseTo(FRAME_H * 100);
    expect(frame.top).toBeGreaterThanOrEqual(0);
    const last = rects[11]!;
    expect(last.top + last.height).toBeLessThanOrEqual(m.scrollHeight + 0.01);
    for (const scroll of [0, 100, 164]) {
      const pose = framePoses(12)[3]!;
      const rect = rects[3]!;
      const view = viewPoint(m, pose.x, pose.y, scroll);
      expect(view.x).toBeCloseTo(rect.left + rect.width / 2);
      expect(view.y + scroll).toBeCloseTo(rect.top + rect.height / 2);
    }
  });

  it('往下滚时相机 y 下降，滚过头停在底部', () => {
    const m = wallMetrics(12, 332, 498)!;
    const top = cameraY(m, 0);
    const mid = cameraY(m, 100);
    expect(mid).toBeCloseTo(top - 1);
    const max = m.scrollHeight - m.cssH;
    expect(cameraY(m, max + 500)).toBeCloseTo(cameraY(m, max));
    expect(cameraY(m, Number.NaN)).toBeCloseTo(top);
  });
});
```


- [ ] **Step 2: 跑测试，确认找不到模块**

```powershell
npx vitest run tests/three-wall-layout.test.ts
```

预期失败：找不到 `../src/three/wall/layout`（或其中的导出）。退出码不是 0。

- [ ] **Step 3: 写布局**

把 `src/three/wall/layout.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
/**
 * 展示墙的纯布局（不依赖 three，Node 里就能测）。
 * 世界坐标 y 向上，墙在 z = 0，相机在 +z 朝墙看。三列相框，行从上往下排。
 * 滚动是 DOM 的 scrollTop：相机的 y 跟着它走，覆盖层矩形写在滚动内容里，所以不随滚动变。
 */

export const WALL_COLS = 3;
/** 相框外框宽、高（世界单位） */
export const FRAME_W = 0.9;
export const FRAME_H = 1.26;
/** 列距、行距（中心到中心） */
export const COL_PITCH = 1.05;
export const ROW_PITCH = 1.58;
/** 内容上边留给射灯，下边留一点空隙 */
export const PAD_TOP = 0.42;
export const PAD_BOTTOM = 0.2;
/** 相机正好框住的世界宽度：三列相框加左右边距 */
export const VIEW_WORLD_W = 3.32;
export const CAMERA_Z = 5;

export interface FramePose {
  index: number;
  col: number;
  row: number;
  /** 相框中心 */
  x: number;
  y: number;
}

export function framePoses(slotCount: number): FramePose[] {
  const n = Math.max(0, Math.floor(slotCount));
  const out: FramePose[] = [];
  for (let index = 0; index < n; index++) {
    const col = index % WALL_COLS;
    const row = Math.floor(index / WALL_COLS);
    const y = -row * ROW_PITCH;
    out.push({ index, col, row, x: (col - 1) * COL_PITCH, y: y === 0 ? 0 : y });
  }
  return out;
}

export function rowCount(slotCount: number): number {
  const n = Math.max(0, Math.floor(slotCount));
  return n === 0 ? 0 : Math.floor((n - 1) / WALL_COLS) + 1;
}

/** 滚动内容在世界坐标里的上沿（y 较大）、下沿和高度。没有格子时高度是 0 */
export function contentSpan(slotCount: number): { top: number; bottom: number; height: number } {
  const rows = rowCount(slotCount);
  if (rows === 0) return { top: 0, bottom: 0, height: 0 };
  const top = FRAME_H / 2 + PAD_TOP;
  const bottom = -(rows - 1) * ROW_PITCH - FRAME_H / 2 - PAD_BOTTOM;
  return { top, bottom, height: top - bottom };
}

export interface WallMetrics {
  cssW: number;
  cssH: number;
  /** 每世界单位对应的 CSS 像素（宽高一样，墙是正对相机的平面） */
  k: number;
  viewWorldW: number;
  viewWorldH: number;
  contentWorldH: number;
  /** 滚动内容的像素高度，至少等于可视高度 */
  scrollHeight: number;
  rows: number;
}

/** 宽或高不是正数时返回 null（隐藏的宿主是 0，不能拿去算相机） */
export function wallMetrics(slotCount: number, cssW: number, cssH: number, viewWorldW = VIEW_WORLD_W): WallMetrics | null {
  if (!(cssW > 0) || !(cssH > 0) || !(viewWorldW > 0)) return null;
  const k = cssW / viewWorldW;
  const viewWorldH = cssH / k;
  const span = contentSpan(slotCount);
  return {
    cssW,
    cssH,
    k,
    viewWorldW,
    viewWorldH,
    contentWorldH: span.height,
    scrollHeight: Math.max(cssH, span.height * k),
    rows: rowCount(slotCount),
  };
}

/** 竖向视野（度）：让 VIEW 的世界宽度正好铺满 css 宽度 */
export function cameraFovDeg(metrics: WallMetrics): number {
  return (2 * Math.atan(metrics.viewWorldH / (2 * CAMERA_Z)) * 180) / Math.PI;
}

/** 相机看的世界 y。scrollTop 限制在能滚的范围内 */
export function cameraY(metrics: WallMetrics, scrollTop: number): number {
  const top = metrics.rows === 0 ? 0 : FRAME_H / 2 + PAD_TOP;
  const maxScroll = Math.max(0, metrics.scrollHeight - metrics.cssH);
  const y = Number.isFinite(scrollTop) ? Math.min(Math.max(scrollTop, 0), maxScroll) : 0;
  return top - metrics.viewWorldH / 2 - y / metrics.k;
}

export interface OverlayRect {
  index: number;
  /** 相对滚动内容左上角，CSS 像素 */
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 每个相框在滚动内容里的矩形。不看 scrollTop：内容坐标不随滚动变 */
export function overlayRects(slotCount: number, metrics: WallMetrics): OverlayRect[] {
  const top = metrics.rows === 0 ? 0 : FRAME_H / 2 + PAD_TOP;
  const width = FRAME_W * metrics.k;
  const height = FRAME_H * metrics.k;
  return framePoses(slotCount).map(p => ({
    index: p.index,
    left: (p.x + metrics.viewWorldW / 2) * metrics.k - width / 2,
    top: (top - p.y) * metrics.k - height / 2,
    width,
    height,
  }));
}

/** 世界坐标里的一点，投影到当前可视区域的 CSS 像素（左上角是原点，y 向下） */
export function viewPoint(metrics: WallMetrics, worldX: number, worldY: number, scrollTop: number): { x: number; y: number } {
  const camY = cameraY(metrics, scrollTop);
  return {
    x: (worldX + metrics.viewWorldW / 2) * metrics.k,
    y: (camY + metrics.viewWorldH / 2 - worldY) * metrics.k,
  };
}
```


- [ ] **Step 4: 再跑**

```powershell
npx vitest run tests/three-wall-layout.test.ts
```

预期：`Tests  6 passed (6)`。全量此时 592。

- [ ] **Step 5: 提交**

```powershell
git add -- src/three/wall/layout.ts tests/three-wall-layout.test.ts
git commit -m "feat: 展示墙的相框位置、滚动高度和覆盖层投影"
git status --short
```

预期：提交成功。

---

### Task 3: 墙纸、挂镜线、相框和射灯

**Files:**
- Create: `src/three/wall/look.ts`、`src/three/wall/paint.ts`、`src/three/wall/content.ts`
- Test: `tests/three-wall-paint.test.ts`、`tests/three-wall-content.test.ts`

**Interfaces:**
- Consumes: `framePoses`、`contentSpan`、`FRAME_W`、`FRAME_H`、`look.ts` 的颜色。
- Produces:
  - `paintWallpaper(ctx, w, h)`、`paintLightPool(ctx, size)`、`paintCardGlow(ctx, w, h)`。都 `save` / `restore`。光斑是灯口很亮、向外变透的径向渐变。光锥只罩卡的上半截。
  - `buildWallContent(slots, textures, anisotropy)`：`slots` 按格子下标排好（`slots[pose.index]`）。有卡面画布才放卡面平面，并且在卡前面放一层 `cone`。`textures` 还有 `pool`。`getObjectByName` 找不到时 three 0.187 返回 `undefined`，不是 `null`。
  - 每格一盏罩灯：`mount`、`arm`、`hood`、两片 `hood-side`（绕 z 向外撇）、亮着时的 `bulb`。锁着的格子用 `LAMP_DIM` / `LAMP_BULB_OFF`，灯珠名叫 `bulb-off`，不放光斑和光锥。空格和 `next` 照常亮。
  - `dispose()` 可以重复调用。几何体和材质去重后释放；卡面贴图释放，墙纸、光斑和光锥贴图也释放。
  - 下一格（`kind: 'next'`）的框是橘色。没有格子时不放挂镜线。没有 `Light`。

- [ ] **Step 1: 写两个测试**

把 `tests/three-wall-paint.test.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { describe, expect, it } from 'vitest';
import { expectHygiene, fakeContext } from './canvas-fake';
import { STRIPE_A, STRIPE_B } from '../src/three/wall/look';
import { paintCardGlow, paintLightPool, paintWallpaper } from '../src/three/wall/paint';

describe('展示墙贴图', () => {
  it('墙纸是暖色竖条纹，save / restore 成对', () => {
    const fake = fakeContext();
    paintWallpaper(fake.ctx, 72, 40);
    expectHygiene(fake);
    expect(fake.calls.filter(c => c.op === 'set:fillStyle').map(c => c.args[0])).toEqual([STRIPE_A, STRIPE_B, STRIPE_A, STRIPE_B]);
    const rects = fake.calls.filter(c => c.op === 'fillRect');
    expect(rects.map(c => c.args[0])).toEqual([0, 18, 36, 54]);
  });

  it('光斑用径向渐变，中间亮、边上透；卡面光锥只罩住上半截', () => {
    const fake = fakeContext();
    paintLightPool(fake.ctx, 128);
    expectHygiene(fake);
    const stops = fake.calls.filter(c => c.op === 'addColorStop').map(c => c.args[1]);
    expect(stops[0]).toBe('rgba(255, 236, 186, 0.95)');
    expect(stops[2]).toBe('rgba(255, 210, 140, 0)');
    const glow = fakeContext();
    paintCardGlow(glow.ctx, 64, 128);
    expectHygiene(glow);
    const glowStops = glow.calls.filter(c => c.op === 'addColorStop').map(c => c.args[1] as string);
    expect(glowStops[0]?.startsWith('rgba(255, 214, 150,')).toBe(true);
    expect(glowStops[2]).toBe('rgba(255, 206, 140, 0)');
    expect(glowStops[3]).toBe('rgba(255, 206, 140, 0)');
  });
});
```


把 `tests/three-wall-content.test.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildWallContent } from '../src/three/wall/content';
import { COL_PITCH } from '../src/three/wall/layout';
import { FRAME, LAMP, LAMP_BULB, LAMP_BULB_OFF, LAMP_DIM } from '../src/three/wall/look';
import type { WallSlotDesc } from '../src/three/wall/types';

function slots(kinds: WallSlotDesc['kind'][]): WallSlotDesc[] {
  return kinds.map((kind, index) => ({ index, kind }));
}

describe('展示墙场景图', () => {
  it('12 格：墙纸、挂镜线、相框和射灯，下一个可解锁的框是橘色', () => {
    const kinds: WallSlotDesc['kind'][] = [
      'card', 'card', 'card', 'card', 'card', 'card', 'empty', 'next', 'locked', 'locked', 'locked', 'locked',
    ];
    const pool = new THREE.Texture();
    const built = buildWallContent(slots(kinds), { wallpaper: null, pool, cone: null });
    expect(built.group.getObjectByName('wallpaper')).toBeTruthy();
    expect(built.group.getObjectByName('rail')).toBeTruthy();
    expect(built.group.getObjectByName('frame-0')!.position.x).toBeCloseTo(-COL_PITCH);
    expect(built.group.getObjectByName('frame-11')).toBeTruthy();
    const lit = built.group.getObjectByName('frame-0')!;
    expect(lit.getObjectByName('hood')).toBeTruthy();
    expect(lit.getObjectByName('arm')).toBeTruthy();
    expect(Math.abs((lit.getObjectByName('hood-side') as THREE.Mesh).rotation.z)).toBeGreaterThan(0);
    expect(((lit.getObjectByName('bulb') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex()).toBe(LAMP_BULB);
    expect(((lit.getObjectByName('hood') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex()).toBe(LAMP);
    expect(lit.getObjectByName('pool')).toBeTruthy();
    expect(lit.getObjectByName('shadow')).toBeTruthy();
    // 空格照常亮；锁着的格子没有亮灯珠，也没有墙纸光斑
    const empty = built.group.getObjectByName('frame-6')!;
    expect(empty.getObjectByName('bulb')).toBeTruthy();
    expect(empty.getObjectByName('pool')).toBeTruthy();
    const lockedLamp = built.group.getObjectByName('frame-8')!;
    expect(lockedLamp.getObjectByName('bulb')).toBeUndefined();
    expect(lockedLamp.getObjectByName('pool')).toBeUndefined();
    expect(((lockedLamp.getObjectByName('bulb-off') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex()).toBe(LAMP_BULB_OFF);
    expect(((lockedLamp.getObjectByName('hood') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex()).toBe(LAMP_DIM);
    // 没有画布就不建卡面（贴图在浏览器里测）
    expect(built.group.getObjectByName('frame-0')!.getObjectByName('card')).toBeUndefined();
    const bar = built.group.getObjectByName('frame-7')!.getObjectByName('bar') as THREE.Mesh;
    expect((bar.material as THREE.MeshBasicMaterial).color.getHex()).toBe(FRAME.next);
    const locked = built.group.getObjectByName('frame-8')!.getObjectByName('bar') as THREE.Mesh;
    expect((locked.material as THREE.MeshBasicMaterial).color.getHex()).toBe(FRAME.locked);
    const types: string[] = [];
    built.group.traverse(obj => {
      types.push(obj.type);
      expect(obj.castShadow, obj.name).toBe(false);
      expect(obj.receiveShadow, obj.name).toBe(false);
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material;
      if (mat && !Array.isArray(mat)) expect(mat.type).toBe('MeshBasicMaterial');
    });
    expect(types.some(t => t.endsWith('Light'))).toBe(false);
    built.dispose();
    built.dispose();
  });

  it('没有格子时不放挂镜线，dispose 可以重复调用', () => {
    const built = buildWallContent([]);
    expect(built.group.getObjectByName('wallpaper')).toBeTruthy();
    expect(built.group.getObjectByName('rail')).toBeUndefined();
    expect(built.group.getObjectByName('frames')!.children).toHaveLength(0);
    built.dispose();
  });
});
```


- [ ] **Step 2: 跑测试，确认找不到模块**

```powershell
npx vitest run tests/three-wall-paint.test.ts tests/three-wall-content.test.ts
```

预期失败：找不到 `paint` 或 `content`。退出码不是 0。

- [ ] **Step 3: 写颜色、绘制和场景内容**

把 `src/three/wall/look.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
/** 展示墙的颜色。射灯和阴影是画出来的，不用实时灯光和阴影贴图（设计文档 §10.3：阴影只在盒子场景） */

export const WALLPAPER = 0xf6e7d6;
export const STRIPE_A = '#F6E7D6';
export const STRIPE_B = '#F2DFCB';
/** 一条条纹的世界宽度，墙纸贴图按这个重复 */
export const STRIPE_WORLD = 0.18;
export const RAIL = 0x8a5a30;

export const FRAME = {
  card: 0x8a5a30,
  empty: 0xa67c52,
  locked: 0xb79b7a,
  next: 0xf08a38,
} as const;

export const MAT = {
  card: 0xfff8f0,
  empty: 0xfff9f2,
  locked: 0xe4d3c0,
  next: 0xffe3cc,
} as const;

/** 亮着的黄铜灯罩 */
export const LAMP = 0xc6a15b;
/** 锁着的格子：灯还在，但不亮 */
export const LAMP_DIM = 0x6a5438;
export const LAMP_BULB = 0xfff3c4;
export const LAMP_BULB_OFF = 0x4a4036;
```


把 `src/three/wall/paint.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { STRIPE_A, STRIPE_B } from './look';

const STRIPE_PX = 18;

/** 暖色竖条纹墙纸。画满 w×h，调用方可以只画一小块再重复 */
export function paintWallpaper(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  const stripe = STRIPE_PX;
  for (let x = 0; x < w; x += stripe * 2) {
    ctx.fillStyle = STRIPE_A;
    ctx.fillRect(x, 0, Math.min(stripe, w - x), h);
    const x2 = x + stripe;
    if (x2 < w) {
      ctx.fillStyle = STRIPE_B;
      ctx.fillRect(x2, 0, Math.min(stripe, w - x2), h);
    }
  }
  ctx.restore();
}

/** 射灯打在墙纸上的光斑：灯口附近很亮，向外铺开后变透 */
export function paintLightPool(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size * 0.08, size * 0.02, size / 2, size * 0.42, size * 0.72);
  g.addColorStop(0, 'rgba(255, 236, 186, 0.95)');
  g.addColorStop(0.38, 'rgba(255, 210, 140, 0.62)');
  g.addColorStop(1, 'rgba(255, 210, 140, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();
}

/** 落在卡面上半部的暖色光锥：顶上能看出来，往下很快淡掉，不把字洗白 */
export function paintCardGlow(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(w / 2, 0, w / 2, h);
  g.addColorStop(0, 'rgba(255, 214, 150, 0.5)');
  g.addColorStop(0.22, 'rgba(255, 206, 140, 0.18)');
  g.addColorStop(0.48, 'rgba(255, 206, 140, 0)');
  g.addColorStop(1, 'rgba(255, 206, 140, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
```


把 `src/three/wall/content.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import * as THREE from 'three';
import { FRAME_H, FRAME_W, VIEW_WORLD_W, contentSpan, framePoses, type FramePose } from './layout';
import { FRAME, LAMP, LAMP_BULB, LAMP_BULB_OFF, LAMP_DIM, MAT, RAIL, STRIPE_WORLD, WALLPAPER } from './look';
import type { WallSlotDesc } from './types';

export interface WallTextures {
  wallpaper: THREE.Texture | null;
  pool: THREE.Texture | null;
  /** 卡面上半部的暖色光锥。锁着的格子和没有卡面的格子不用 */
  cone: THREE.Texture | null;
}

export interface BuiltWall {
  group: THREE.Group;
  /** 这次为卡面建的贴图。墙纸和光斑是外面传进来的，不在这里释放 */
  cardTextures: THREE.Texture[];
  dispose(): void;
}

function basic(color: number, map?: THREE.Texture | null, transparent = false): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, map: map ?? null, transparent, depthWrite: !transparent });
}

/** 锁着的格子灯不亮。空格、有卡、下一个可解锁的格子都亮 */
function lampLit(kind: WallSlotDesc['kind']): boolean {
  return kind !== 'locked';
}

/**
 * 墙上的小射灯。正对相机时要能看出是罩灯，不是一根横杆：
 * 墙座、短臂、宽罩顶，左右两片罩壁向外撇，罩口里露出灯珠。
 */
function addSpotlight(g: THREE.Group, lit: boolean): void {
  const top = FRAME_H / 2;
  const brass = basic(lit ? LAMP : LAMP_DIM);
  const mount = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.03), brass);
  mount.name = 'mount';
  mount.position.set(0, top + 0.03, 0.02);
  g.add(mount);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.05), brass);
  arm.name = 'arm';
  arm.position.set(0, top + 0.09, 0.055);
  g.add(arm);

  const hoodY = top + 0.16;
  const hoodZ = 0.09;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.13), brass);
  hood.name = 'hood';
  hood.position.set(0, hoodY, hoodZ);
  g.add(hood);

  const cheek = new THREE.BoxGeometry(0.04, 0.08, 0.12);
  const left = new THREE.Mesh(cheek, brass);
  left.name = 'hood-side';
  left.position.set(-0.21, hoodY - 0.035, hoodZ);
  left.rotation.z = 0.4;
  g.add(left);
  const right = new THREE.Mesh(cheek, brass);
  right.name = 'hood-side';
  right.position.set(0.21, hoodY - 0.035, hoodZ);
  right.rotation.z = -0.4;
  g.add(right);

  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(lit ? 0.28 : 0.16, 0.03, 0.04),
    basic(lit ? LAMP_BULB : LAMP_BULB_OFF),
  );
  // 只有亮着的灯珠叫 bulb：减少动态效果时的闪烁不会把锁着的灯点亮
  bulb.name = lit ? 'bulb' : 'bulb-off';
  bulb.position.set(0, hoodY - 0.04, hoodZ + 0.02);
  g.add(bulb);
}

function buildFrame(pose: FramePose, slot: WallSlotDesc, textures: WallTextures, anisotropy: number, cardTextures: THREE.Texture[]): THREE.Group {
  const g = new THREE.Group();
  g.name = `frame-${pose.index}`;
  g.position.set(pose.x, pose.y, 0.02);

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W - 0.02, FRAME_H - 0.02), basic(MAT[slot.kind]));
  plate.name = 'mat';
  plate.position.z = 0.005;
  g.add(plate);

  const barMat = basic(FRAME[slot.kind]);
  const t = 0.07;
  const depth = 0.045;
  const bars: readonly (readonly [number, number, number, number])[] = [
    [FRAME_W, t, 0, FRAME_H / 2 - t / 2],
    [FRAME_W, t, 0, -FRAME_H / 2 + t / 2],
    [t, FRAME_H - t * 2, -FRAME_W / 2 + t / 2, 0],
    [t, FRAME_H - t * 2, FRAME_W / 2 - t / 2, 0],
  ];
  for (const [w, h, x, y] of bars) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), barMat);
    bar.name = 'bar';
    bar.position.set(x, y, 0.02);
    g.add(bar);
  }

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W * 0.92, 0.08), basic(0x000000, null, true));
  shadow.name = 'shadow';
  (shadow.material as THREE.MeshBasicMaterial).opacity = 0.18;
  shadow.position.set(0, -FRAME_H / 2 - 0.02, 0.001);
  g.add(shadow);

  const lit = lampLit(slot.kind);
  if (textures.pool && lit) {
    const poolMat = basic(0xffffff, textures.pool, true);
    poolMat.depthWrite = false;
    const light = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W * 1.9, 1.05), poolMat);
    light.name = 'pool';
    light.position.set(0, FRAME_H / 2 + 0.06, 0.003);
    g.add(light);
  }

  addSpotlight(g, lit);

  if (slot.canvas) {
    const tex = new THREE.CanvasTexture(slot.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    cardTextures.push(tex);
    const cardW = FRAME_W - t * 2 - 0.04;
    const cardH = cardW * (7 / 5);
    const card = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), basic(0xffffff, tex));
    card.name = 'card';
    card.position.z = 0.03;
    g.add(card);
    if (textures.cone && lit) {
      const glowMat = basic(0xffffff, textures.cone, true);
      glowMat.depthWrite = false;
      glowMat.blending = THREE.NormalBlending;
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), glowMat);
      glow.name = 'cone';
      glow.position.z = 0.036;
      g.add(glow);
    }
  }
  return g;
}

/** 墙纸、挂镜线、相框、射灯和（有画布时的）卡面。没有灯对象，也不开投影 */
export function buildWallContent(slots: readonly WallSlotDesc[], textures: WallTextures = { wallpaper: null, pool: null, cone: null }, anisotropy = 1): BuiltWall {
  const span = contentSpan(slots.length);
  const group = new THREE.Group();
  group.name = 'wall';

  const height = Math.max(span.height, 0.01);
  if (textures.wallpaper) {
    textures.wallpaper.wrapS = THREE.RepeatWrapping;
    textures.wallpaper.wrapT = THREE.RepeatWrapping;
    textures.wallpaper.repeat.set(VIEW_WORLD_W / (STRIPE_WORLD * 2), height / (STRIPE_WORLD * 2));
    textures.wallpaper.needsUpdate = true;
  }
  const wallpaper = new THREE.Mesh(new THREE.PlaneGeometry(VIEW_WORLD_W, height), basic(WALLPAPER, textures.wallpaper));
  wallpaper.name = 'wallpaper';
  wallpaper.position.set(0, span.height === 0 ? 0 : (span.top + span.bottom) / 2, 0);
  group.add(wallpaper);

  if (span.height > 0) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(VIEW_WORLD_W, 0.07, 0.06), basic(RAIL));
    rail.name = 'rail';
    rail.position.set(0, span.top - 0.1, 0.04);
    group.add(rail);
  }

  const cardTextures: THREE.Texture[] = [];
  const frames = new THREE.Group();
  frames.name = 'frames';
  for (const pose of framePoses(slots.length)) frames.add(buildFrame(pose, slots[pose.index]!, textures, anisotropy, cardTextures));
  group.add(frames);

  group.traverse(obj => {
    obj.castShadow = false;
    obj.receiveShadow = false;
  });

  return {
    group,
    cardTextures,
    dispose() {
      const mats = new Set<THREE.Material>();
      const geos = new Set<THREE.BufferGeometry>();
      group.traverse(obj => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) geos.add(mesh.geometry);
        const mat = mesh.material;
        if (Array.isArray(mat)) for (const m of mat) mats.add(m);
        else if (mat) mats.add(mat);
      });
      for (const geo of geos) geo.dispose();
      for (const mat of mats) mat.dispose();
      for (const tex of cardTextures) tex.dispose();
      group.removeFromParent();
    },
  };
}
```


- [ ] **Step 4: 再跑**

```powershell
npx vitest run tests/three-wall-paint.test.ts tests/three-wall-content.test.ts
```

预期：`Test Files  2 passed (2)`，`Tests  4 passed (4)`。全量此时 596。

- [ ] **Step 5: 提交**

```powershell
git add -- src/three/wall/look.ts src/three/wall/paint.ts src/three/wall/content.ts tests/three-wall-paint.test.ts tests/three-wall-content.test.ts
git commit -m "feat: 展示墙的墙纸、挂镜线、相框和射灯"
git status --short
```

预期：提交成功。

---

### Task 4: WebGL 场景、按需渲染、丢失上下文后降级

**Files:**
- Create: `src/three/wall/types.ts`、`src/three/wall/loop.ts`、`src/three/wall/scene.ts`、`src/three/wall/wall.css`、`src/three/wall/index.ts`
- Test: `tests/three-wall-loop.test.ts`、`tests/three-wall-scene.test.ts`

**Interfaces:**
- Consumes: `buildWallContent`、`wallMetrics`、`cameraY`、`cameraFovDeg`、`overlayRects`、`WALLPAPER`。
- Produces:
  - `DemandLoop`：没有 motion 时 `invalidate` 只画一帧；motion 开着时一直画，关掉就停；看不见或暂停时把脏标记下来，恢复后补一帧；`dispose` 幂等。
  - `createWallScene(host, options)`：`mode` 是 `'webgl' | 'css'`。没有 `document` 或 `forceFallback` 时直接是 css，方法都能安全调用。
  - WebGL2：`alpha: false`、`antialias: true`、`preserveDrawingBuffer: true`、`shadowMap.enabled = false`、`outputColorSpace = SRGBColorSpace`、清屏色是墙纸色。像素比上限默认 2。按需渲染只画一帧，不保留缓冲的话浏览器合成之后画布是空的，截图会拍到一块墙纸色。开盒舞台一直在画，所以那边可以不保留。
  - `setSlots` 清掉 `data-ready`。至少调用过一次 `setSlots`、画完一帧、宿主有尺寸、并且每张 `kind === 'card'` 的格子都有 canvas 时，才把宿主的 `data-ready` 设为 `'true'`（只在变成就绪的那一次通知 `onReady`）。还没给过格子时不能算画好，否则空列表会让截图拍到一块墙纸色。
  - `webglcontextlost`：`mode` 改成 css，删掉 `data-ready`，暂停循环，调 `onLost`。不在事件里 dispose，也不 `preventDefault`。
  - 墙纸、光斑、卡面光锥各一张贴图，传给 `buildWallContent`。离开时三张都 `dispose`。闪烁只改名叫 `bulb` 的灯珠，锁着的 `bulb-off` 不会被点亮。
  - `index.ts` 会带上 `wall.css`。单测 import `scene.ts`，不要 import `index.ts`，否则 Vitest 去加载 CSS。

- [ ] **Step 1: 写两个测试**

把 `tests/three-wall-loop.test.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { describe, expect, it } from 'vitest';
import { DemandLoop, type DemandDeps } from '../src/three/wall/loop';

function fakeDeps() {
  let next = 1;
  const frames = new Map<number, (now: number) => void>();
  let setVisible: (v: boolean) => void = () => {};
  let unwatched = 0;
  const deps: DemandDeps = {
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

describe('展示墙按需渲染', () => {
  it('没有 motion 时 invalidate 只画一帧，画完就停', () => {
    const f = fakeDeps();
    const drawn: number[] = [];
    const loop = new DemandLoop(host, now => drawn.push(now), f.deps);
    expect(loop.running).toBe(false);
    loop.invalidate();
    expect(f.pending()).toBe(1);
    f.frame(1000);
    expect(drawn).toEqual([1000]);
    expect(f.pending()).toBe(0);
    expect(loop.running).toBe(false);
  });

  it('motion 开着时一直画；关掉之后停', () => {
    const f = fakeDeps();
    let n = 0;
    const loop = new DemandLoop(host, () => n++, f.deps);
    loop.setMotion(true);
    expect(loop.running).toBe(true);
    f.frame(1);
    f.frame(2);
    expect(n).toBe(2);
    expect(f.pending()).toBe(1);
    loop.setMotion(false);
    expect(f.pending()).toBe(0);
  });

  it('看不见或暂停时 invalidate 先记着，恢复后补画一帧', () => {
    const f = fakeDeps();
    let n = 0;
    const loop = new DemandLoop(host, () => n++, f.deps);
    f.visible(false);
    loop.invalidate();
    expect(f.pending()).toBe(0);
    f.visible(true);
    expect(f.pending()).toBe(1);
    f.frame(5);
    expect(n).toBe(1);
    loop.invalidate();
    loop.setPaused(true);
    expect(f.pending()).toBe(0);
    loop.setPaused(false);
    f.frame(6);
    expect(n).toBe(2);
  });

  it('dispose 取消排着的帧和订阅，之后什么都不做；可以重复调用', () => {
    const f = fakeDeps();
    let n = 0;
    const loop = new DemandLoop(host, () => n++, f.deps);
    loop.setMotion(true);
    loop.dispose();
    loop.dispose();
    expect(f.pending()).toBe(0);
    expect(f.unwatched()).toBe(1);
    f.frame(1);
    expect(n).toBe(0);
    loop.invalidate();
    expect(f.pending()).toBe(0);
  });
});
```


把 `tests/three-wall-scene.test.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { describe, expect, it } from 'vitest';
import { createWallScene } from '../src/three/wall/scene';

describe('展示墙场景外壳', () => {
  it('没有 document 时是 css 降级，方法都能安全调用', () => {
    const dataset: Record<string, string> = {};
    const host = { dataset, clientWidth: 0, clientHeight: 0 } as unknown as HTMLElement;
    const scene = createWallScene(host, {});
    expect(scene.mode).toBe('css');
    expect(dataset.mode).toBe('css');
    scene.setSlots([{ index: 0, kind: 'empty' }]);
    scene.setScroll(20);
    scene.setPaused(true);
    scene.setMotion(false);
    scene.setOnLayout(() => {});
    scene.setOnReady(() => {});
    scene.renderFrame();
    expect(scene.layout()).toBeNull();
    scene.dispose();
    scene.dispose();
    expect(dataset.mode).toBeUndefined();
  });

  it('forceFallback 不试 WebGL', () => {
    const dataset: Record<string, string> = {};
    const host = { dataset, clientWidth: 10, clientHeight: 10 } as unknown as HTMLElement;
    const scene = createWallScene(host, { forceFallback: true });
    expect(scene.mode).toBe('css');
    scene.dispose();
  });
});
```


- [ ] **Step 2: 跑测试，确认找不到模块**

```powershell
npx vitest run tests/three-wall-loop.test.ts tests/three-wall-scene.test.ts
```

预期失败：找不到 `loop` 或 `scene`。退出码不是 0。

- [ ] **Step 3: 写类型、循环、场景和导出**

把 `src/three/wall/types.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
/** 一格交给 3D 场景的描述。场景不读存档：卡面画布由界面画好传进来 */
export type WallSlotKind = 'card' | 'empty' | 'locked' | 'next';

export interface WallSlotDesc {
  index: number;
  kind: WallSlotKind;
  /** 卡面画布。只有 kind 为 card 时才有；场景把它当贴图，不往上画 */
  canvas?: HTMLCanvasElement;
}

export interface WallLayoutSnapshot {
  scrollHeight: number;
  rects: { index: number; left: number; top: number; width: number; height: number }[];
}

export interface WallSceneOptions {
  /** 不试 WebGL，直接用 CSS 网格降级 */
  forceFallback?: boolean;
  /** 渲染像素比上限，默认 2（设计文档 §10.3） */
  pixelRatioCap?: number;
  /** 减少动态效果：射灯不闪，只在有变化时画一帧 */
  reducedMotion?: boolean;
  /** 相机框住的世界宽度，默认能放下三列。近景截图把它调小 */
  viewWorldW?: number;
  /** WebGL 上下文丢失时调用（场景自己的 mode 已经变成 css） */
  onLost?: () => void;
}

export interface WallScene {
  /** 当前是 WebGL 还是 CSS 降级。上下文丢失后变成 css */
  readonly mode: 'webgl' | 'css';
  setSlots(slots: readonly WallSlotDesc[]): void;
  /** 滚动容器的 scrollTop（CSS 像素），相机的 y 跟着走 */
  setScroll(scrollTop: number): void;
  setPaused(paused: boolean): void;
  /** true：射灯轻轻闪，渲染循环一直跑。false：只在内容或滚动变化时画 */
  setMotion(motion: boolean): void;
  /** 视口或格子数变了（覆盖层要重算）。滚动不调这个 */
  setOnLayout(cb: (() => void) | null): void;
  /** 这一帧已经把当前卡面贴图画上去了 */
  setOnReady(cb: (() => void) | null): void;
  layout(): WallLayoutSnapshot | null;
  renderFrame(): void;
  dispose(): void;
}
```


把 `src/three/wall/loop.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
/** 按需渲染循环用的浏览器能力；测试时换成假的 */
export interface DemandDeps {
  requestFrame(cb: (now: number) => void): number;
  cancelFrame(id: number): void;
  /** 订阅「舞台在不在屏幕上、页面是不是在前台」，立刻回调一次当前状态；返回取消订阅 */
  watchVisible(host: Element, onChange: (visible: boolean) => void): () => void;
}

export const browserDemandDeps: DemandDeps = {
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

/**
 * 展示墙的渲染循环：看不见、暂停或已销毁时不排帧。
 * motion 开着时一直画（射灯轻闪）；关着时只在 invalidate 之后画一帧（滚动、换卡、改尺寸）
 */
export class DemandLoop {
  private frame: number | null = null;
  private visible = false;
  private paused = false;
  private disposed = false;
  private motion = false;
  private dirty = false;
  private readonly unwatch: () => void;
  private readonly draw: (now: number) => void;
  private readonly deps: DemandDeps;

  constructor(host: Element, draw: (now: number) => void, deps: DemandDeps = browserDemandDeps) {
    this.draw = draw;
    this.deps = deps;
    this.unwatch = deps.watchVisible(host, v => {
      this.visible = v;
      this.schedule();
    });
  }

  get running(): boolean {
    return this.frame !== null;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.schedule();
  }

  setMotion(motion: boolean): void {
    this.motion = motion;
    this.schedule();
  }

  /** 下一帧画一次。看不见或暂停时先记着，恢复后补画 */
  invalidate(): void {
    this.dirty = true;
    this.schedule();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unwatch();
    this.dirty = false;
    this.motion = false;
    this.schedule();
  }

  private schedule(): void {
    const want = this.visible && !this.paused && !this.disposed && (this.motion || this.dirty);
    if (want && this.frame === null) this.frame = this.deps.requestFrame(this.step);
    else if (!want && this.frame !== null) {
      this.deps.cancelFrame(this.frame);
      this.frame = null;
    }
  }

  private readonly step = (now: number): void => {
    this.frame = null;
    const shouldDraw = (this.motion || this.dirty) && !this.disposed;
    this.dirty = false;
    if (shouldDraw) this.draw(now);
    this.schedule();
  };
}
```


把 `src/three/wall/scene.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import * as THREE from 'three';
import { buildWallContent, type BuiltWall } from './content';
import { CAMERA_Z, cameraFovDeg, cameraY, overlayRects, wallMetrics } from './layout';
import { LAMP_BULB, WALLPAPER } from './look';
import { DemandLoop } from './loop';
import { paintCardGlow, paintLightPool, paintWallpaper } from './paint';
import type { WallLayoutSnapshot, WallScene, WallSceneOptions, WallSlotDesc } from './types';

/** 和开盒舞台一样用 WebGL2；alpha 关掉，墙纸自己铺满 */
const CONTEXT: WebGLContextAttributes = {
  alpha: false, antialias: true, depth: true, stencil: false,
  // 按需渲染只画一帧就停。不保留缓冲时，浏览器合成之后画布会被清掉，截图会拍到一块空的墙纸色
  premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'default',
};

interface Viewer {
  setSlots(slots: readonly WallSlotDesc[]): void;
  setScroll(scrollTop: number): void;
  setSize(cssW: number, cssH: number): void;
  setMotion(motion: boolean): void;
  render(now: number): void;
  isReady(): boolean;
  layout(): WallLayoutSnapshot | null;
  dispose(): void;
}

function prefersReduced(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function makeTexture(paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('展示墙贴图画布没有 2D 上下文');
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createWallViewer(host: HTMLElement, pixelRatioCap: number, viewWorldW: number | undefined, onLost: () => void): Viewer | null {
  const canvas = document.createElement('canvas');
  canvas.className = 'mzw-gl';
  const gl = canvas.getContext('webgl2', CONTEXT);
  if (!gl) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
  } catch {
    return null;
  }
  host.prepend(canvas);
  renderer.shadowMap.enabled = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(WALLPAPER, 1);

  let lost = false;
  canvas.addEventListener('webglcontextlost', () => {
    if (lost) return;
    lost = true;
    onLost();
  });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(WALLPAPER);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
  const anisotropy = Math.max(1, Math.min(4, renderer.capabilities.getMaxAnisotropy()));
  const wallpaperTex = makeTexture(paintWallpaper, 36, 36);
  const poolTex = makeTexture(paintLightPool, 256, 256);
  const coneTex = makeTexture(paintCardGlow, 64, 128);

  let slots: readonly WallSlotDesc[] = [];
  /** 调用方还没给过格子时不能算画好：空列表也会让 every() 通过，截图会拍到一块空墙纸 */
  let configured = false;
  let scrollTop = 0;
  let cssW = 0;
  let cssH = 0;
  let built: BuiltWall | null = null;
  let bulbMats: THREE.MeshBasicMaterial[] = [];
  let motion = false;
  let drew = false;

  const metrics = () => wallMetrics(slots.length, cssW, cssH, viewWorldW);

  const rebuild = () => {
    built?.dispose();
    built = buildWallContent(slots, { wallpaper: wallpaperTex, pool: poolTex, cone: coneTex }, anisotropy);
    scene.add(built.group);
    bulbMats = [];
    built.group.traverse(obj => {
      if (obj.name !== 'bulb') return;
      const mat = (obj as THREE.Mesh).material;
      if (!Array.isArray(mat)) bulbMats.push(mat as THREE.MeshBasicMaterial);
    });
    drew = false;
  };

  return {
    setSlots(next) {
      configured = true;
      slots = next;
      drew = false;
      rebuild();
    },
    setScroll(y) {
      scrollTop = y;
    },
    setSize(w, h) {
      cssW = w;
      cssH = h;
    },
    setMotion(next) {
      motion = next;
      if (!next) for (const mat of bulbMats) mat.color.setHex(LAMP_BULB);
    },
    render(now) {
      if (lost || !(cssW > 0) || !(cssH > 0)) return;
      const m = metrics();
      if (!m) return;
      renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, pixelRatioCap));
      renderer.setSize(cssW, cssH, false);
      camera.aspect = cssW / cssH;
      camera.fov = cameraFovDeg(m);
      camera.position.set(0, cameraY(m, scrollTop), CAMERA_Z);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, camera.position.y, 0);
      camera.updateProjectionMatrix();
      if (motion) {
        const pulse = 0.85 + 0.15 * Math.sin(now / 700);
        const color = new THREE.Color(LAMP_BULB);
        color.multiplyScalar(pulse);
        for (const mat of bulbMats) mat.color.copy(color);
      }
      renderer.render(scene, camera);
      drew = true;
    },
    isReady() {
      return configured && drew && !lost && cssW > 0 && slots.every(s => s.kind !== 'card' || Boolean(s.canvas));
    },
    layout() {
      const m = metrics();
      if (!m) return null;
      return { scrollHeight: m.scrollHeight, rects: overlayRects(slots.length, m) };
    },
    dispose() {
      if (lost) {
        // 上下文已经丢了：渲染器还是要释放，但不要再触发一次丢失
      }
      lost = true;
      canvas.remove();
      built?.dispose();
      built = null;
      wallpaperTex.dispose();
      poolTex.dispose();
      coneTex.dispose();
      renderer.dispose();
    },
  };
}

/** 在 host 里建展示墙。没有 WebGL（或 forceFallback）时 mode 是 css，调用方改画 CSS 网格 */
export function createWallScene(host: HTMLElement, options: WallSceneOptions = {}): WallScene {
  const cap = options.pixelRatioCap ?? 2;
  let mode: 'webgl' | 'css' = 'css';
  let disposed = false;
  let onLayout: (() => void) | null = null;
  let onReady: (() => void) | null = null;
  let wasReady = false;
  let loop: DemandLoop | null = null;

  const fail = () => {
    mode = 'css';
    host.dataset.mode = 'css';
    delete host.dataset.ready;
    wasReady = false;
    loop?.setPaused(true);
    options.onLost?.();
  };

  const viewer = options.forceFallback || typeof document === 'undefined'
    ? null
    : createWallViewer(host, cap, options.viewWorldW, fail);
  if (viewer) mode = 'webgl';
  host.dataset.mode = mode;

  const publish = () => {
    const ready = viewer?.isReady() ?? false;
    if (ready) host.dataset.ready = 'true';
    else delete host.dataset.ready;
    if (ready && !wasReady) onReady?.();
    wasReady = ready;
  };

  loop = viewer
    ? new DemandLoop(host, now => {
        viewer.render(now);
        publish();
      })
    : null;
  loop?.setMotion(!(options.reducedMotion ?? prefersReduced()));

  const applySize = () => {
    if (!viewer || disposed) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!(w > 0) || !(h > 0)) return;
    viewer.setSize(w, h);
    onLayout?.();
    loop?.invalidate();
  };

  let ro: ResizeObserver | null = null;
  if (viewer && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => applySize());
    ro.observe(host);
    applySize();
  }

  return {
    get mode() {
      return mode;
    },
    setSlots(slots) {
      wasReady = false;
      delete host.dataset.ready;
      viewer?.setSlots(slots);
      onLayout?.();
      loop?.invalidate();
    },
    setScroll(scrollTop) {
      viewer?.setScroll(scrollTop);
      loop?.invalidate();
    },
    setPaused(paused) {
      loop?.setPaused(paused);
    },
    setMotion(motion) {
      viewer?.setMotion(motion);
      loop?.setMotion(motion);
    },
    setOnLayout(cb) {
      onLayout = cb;
    },
    setOnReady(cb) {
      onReady = cb;
    },
    layout() {
      return viewer?.layout() ?? null;
    },
    renderFrame() {
      viewer?.render(typeof performance === 'undefined' ? 0 : performance.now());
      publish();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      ro?.disconnect();
      loop?.dispose();
      viewer?.dispose();
      onLayout = null;
      onReady = null;
      delete host.dataset.ready;
      delete host.dataset.mode;
    },
  };
}
```


把 `src/three/wall/wall.css` 写成下面这样（整文件替换，不要留旧内容）。

```css
.mzw-gl {
  display: block;
  width: 100%;
  height: 100%;
}
```


把 `src/three/wall/index.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import './wall.css';
import { createWallScene } from './scene';

export { createWallScene };
export type { WallLayoutSnapshot, WallScene, WallSceneOptions, WallSlotDesc, WallSlotKind } from './types';
```


- [ ] **Step 4: 再跑**

```powershell
npx vitest run tests/three-wall-loop.test.ts tests/three-wall-scene.test.ts
```

预期：`Test Files  2 passed (2)`，`Tests  6 passed (6)`。全量此时 602。

- [ ] **Step 5: 提交**

```powershell
git add -- src/three/wall/types.ts src/three/wall/loop.ts src/three/wall/scene.ts src/three/wall/wall.css src/three/wall/index.ts tests/three-wall-loop.test.ts tests/three-wall-scene.test.ts
git commit -m "feat: 展示墙 WebGL 场景，按需渲染，丢失上下文后降级"
git status --short
```

预期：提交成功。

---

### Task 5: 展示墙页接上 3D，WebGL 不可用时用 CSS 网格

**Files:**
- Create: `src/ui/screens/wall/stage.ts`、`src/ui/screens/wall/useWallStage.ts`
- Modify: `src/ui/model/wall.ts`、`src/ui/hooks.ts`、`src/ui/screens/WallScreen.tsx`、`src/ui/screens/wall.css`、`tests/ui-wall.test.ts`、`tests/ui-boundary.test.ts`、`tests/visual/wall.spec.ts`、`scripts/check-bundle.mjs`
- Create: `tests/visual/__screenshots__/win32/app-wall-new.png`、`app-wall-fallback.png`（命令生成）
- Modify: `tests/visual/__screenshots__/win32/app-wall.png`（重拍）

**Interfaces:**
- Consumes: `createWallScene` 的类型（只 `import type`）、`retainCardFace`、`getCardFace`、`peekCardFace`、`useReducedMotion`、`forceFallback`、现有的 `wallSlots` / `bonusTags` / `SlotSheet`。
- Produces:
  - `loadWallScene(host, options)`：`await import('../../../three/wall')` 然后 `createWallScene`。
  - `useWallStage(active, forceFallback)`：子节点 `.mz-wall-host` 上建场景；捕获阶段听 `webglcontextlost` 把 `lostAt` 加一；`lost()` 在「建的时候是 webgl、现在 mode 是 css」时为真；`rebuild()` 拆掉再试。`reducedMotion` 放进 ref，不放进 effect 依赖。
  - `unlockPrice(index, initialSlots, costs): number | null`。`slotHeading(index, styleName)` 用 `styleName ?? '未知款式'`。
  - `wallSlots` 在 `unlockPrice` 为 null 时返回 `locked`、`cost: 0`、`next: false`、`affordable: false`。
  - 页面：`data-wall="webgl" | "css"`。`.mz-wall` 的 `data-mode` 是 `webgl`、`loading` 或 `css`。WebGL 时格子是透明点击层；不是 WebGL 时画原来的网格和 `CardView`。`hidden={webgl ? undefined : true}`，这样 Preact 会去掉属性（`hidden={false}` 仍可能留在 DOM 上）。
  - 有卡的格子先 `retainCardFace` 再取画布，effect 清理时放开。`setSlots` 之后 `renderFrame()`。
  - `check-bundle.mjs`：恰好一个按需包含 `__THREE__` 或 `THREE.WebGLRenderer`，否则失败。

- [ ] **Step 1: 替换 model 测试，先别改 model**

把 `tests/ui-wall.test.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { describe, expect, it } from 'vitest';
import { fixtureNow, midGame } from '../dev/fixtures';
import { wallView } from '../src/engine/wall';
import { ECONOMY } from '../src/config/economy';
import { BONUS_HINT, bonusTags, pickableCards, rateText, slotHeading, unlockPrice, wallSlots } from '../src/ui/model/wall';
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

  it('解锁价查不到时返回 null，格子标题不会写出 undefined', () => {
    const { initialSlots, unlockCost } = ECONOMY.wall;
    expect(unlockPrice(initialSlots, initialSlots, unlockCost)).toBe(2000);
    expect(unlockPrice(initialSlots + unlockCost.length, initialSlots, unlockCost)).toBeNull();
    expect(unlockPrice(initialSlots - 1, initialSlots, unlockCost)).toBeNull();
    expect(slotHeading(3, '伸懒腰')).toBe('第 4 格 · 伸懒腰');
    expect(slotHeading(3, undefined)).toBe('第 4 格 · 未知款式');
    expect(slotHeading(0, null)).toBe('第 1 格 · 未知款式');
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


- [ ] **Step 2: 跑测试，确认新用例失败**

```powershell
npx vitest run tests/ui-wall.test.ts
```

预期失败：`unlockPrice` 或 `slotHeading` 还不是导出（`does not provide an export named 'unlockPrice'`）。退出码不是 0。

- [ ] **Step 3: 替换 model、注释、加载器和页面**

把 `src/ui/model/wall.ts` 写成下面这样（整文件替换，不要留旧内容）。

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

/**
 * 第 index 格的解锁价（index 从 0 起）。还没到要解锁的格子，或者价格表里没有这一格，返回 null。
 * 价格表比格子短时不要用非空断言：调用方把 null 当成不能解锁
 */
export function unlockPrice(index: number, initialSlots: number, costs: readonly number[]): number | null {
  if (index < initialSlots) return null;
  const cost = costs[index - initialSlots];
  return cost === undefined ? null : cost;
}

/** 有卡的格子的标题。款式数据查不到时不把 undefined 写进标题 */
export function slotHeading(index: number, styleName: string | null | undefined): string {
  return `第 ${index + 1} 格 · ${styleName ?? '未知款式'}`;
}

/** 展示墙的 12 格（设计文档 §7.1）：已解锁的放卡或空着，其余锁着并标价 */
export function wallSlots(state: SaveState, view: Pick<WallView, 'bubbles'>): SlotView[] {
  const { initialSlots, maxSlots, unlockCost } = ECONOMY.wall;
  return Array.from({ length: maxSlots }, (_, index): SlotView => {
    if (index >= state.wall.unlocked) {
      const cost = unlockPrice(index, initialSlots, unlockCost);
      if (cost === null) return { kind: 'locked', index, cost: 0, next: false, affordable: false };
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


把 `src/ui/hooks.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { Haptics } from '../native/haptics';
import type { Snapshot, Store } from './store';

export interface AppServices {
  store: Store;
  haptics: Haptics;
  /** 开盒舞台和展示墙不试 WebGL（开发页 ?gl=0） */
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


把 `src/ui/screens/wall/stage.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import type { WallScene, WallSceneOptions } from '../../../three/wall';

/** 按需加载展示墙：three 和开盒舞台打进同一个共享包，展示墙第一次打开才加载 */
export async function createWallStage(host: HTMLElement, options: WallSceneOptions): Promise<WallScene> {
  const { createWallScene } = await import('../../../three/wall');
  return createWallScene(host, options);
}
```


把 `src/ui/screens/wall/useWallStage.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { useEffect, useRef, useState } from 'preact/hooks';
import type { WallScene } from '../../../three/wall';
import { createWallStage } from './stage';

export type StageStatus = 'loading' | 'ready' | 'error';

export interface WallStageControl {
  stage: WallScene | null;
  status: StageStatus;
  /** 每收到一次 webglcontextlost +1。界面把它放进重建的依赖里 */
  lostAt: number;
  rebuild(): void;
  /** 建的时候是 WebGL、现在变成了 css：GPU 上下文丢过 */
  lost(): boolean;
}

/**
 * 展示墙的 3D 场景。跟展示墙页一起生灭：离开这一页就释放（开盒舞台仍然留着）。
 * 场景建在自己的子宿主里，页面只定位外层
 */
export function useWallStage(wrap: { current: HTMLElement | null }, forceFallback: boolean, reducedMotion: boolean): WallStageControl {
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState<WallScene | null>(null);
  const [status, setStatus] = useState<StageStatus>('loading');
  const [lostAt, setLostAt] = useState(0);
  const created = useRef<'webgl' | 'css' | null>(null);
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let alive = true;
    let made: WallScene | null = null;
    const host = document.createElement('div');
    host.className = 'mz-wall-host';
    const onContextLost = () => setLostAt(n => n + 1);
    host.addEventListener('webglcontextlost', onContextLost, true);
    el.append(host);
    setStatus('loading');
    setStage(null);
    void (async () => {
      try {
        const s = await createWallStage(host, { forceFallback, reducedMotion: reducedRef.current });
        if (!alive) {
          s.dispose();
          return;
        }
        made = s;
        created.current = s.mode;
        setStage(s);
        setStatus('ready');
      } catch (err) {
        console.error('展示墙加载失败', err);
        if (alive) setStatus('error');
      }
    })();
    return () => {
      alive = false;
      host.removeEventListener('webglcontextlost', onContextLost, true);
      made?.dispose();
      host.remove();
      setStage(null);
    };
  }, [attempt, forceFallback]);
  return {
    stage,
    status,
    lostAt,
    rebuild: () => setAttempt(n => n + 1),
    lost: () => stage !== null && created.current === 'webgl' && stage.mode === 'css',
  };
}
```


把 `src/ui/screens/WallScreen.tsx` 写成下面这样（整文件替换，不要留旧内容）。

```tsx
import { useEffect, useRef, useState } from 'preact/hooks';
import { CardView } from '../../cards/CardView';
import { cardFace } from '../../cards/face';
import { getCardFace, retainCardFace } from '../../cards/render';
import { getStyle } from '../../content';
import { wallView } from '../../engine/wall';
import type { WallLayoutSnapshot, WallSlotDesc } from '../../three/wall';
import { Coin } from '../components/CoinPill';
import { Lock } from '../components/icons';
import { TopBar } from '../components/TopBar';
import { useNow, useReducedMotion, useServices, useSnapshot } from '../hooks';
import { fmt, formatHours } from '../model/format';
import { BONUS_HINT, bonusTags, pickableCards, rateText, slotHeading, wallSlots, type SlotView } from '../model/wall';
import { useWallStage } from './wall/useWallStage';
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
        <h2>{current ? slotHeading(index, name) : `放一张卡到第 ${index + 1} 格`}</h2>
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

function sceneKind(s: SlotView): WallSlotDesc['kind'] {
  if (s.kind === 'locked') return s.next ? 'next' : 'locked';
  return s.kind;
}

function Slot({ s, plain, style, onOpen, onCollect, onUnlock }: {
  s: SlotView;
  /** 3D 模式下格子是透明点击区，卡面在画布里 */
  plain: boolean;
  style?: Record<string, string>;
  onOpen(): void;
  onCollect(): void;
  onUnlock(): void;
}) {
  switch (s.kind) {
    case 'card':
      return (
        <div class="mz-slot" data-slot={s.index} style={style}>
          {plain ? null : <div class="lamp" />}
          <button class="mz-slot-card" aria-label={`第 ${s.index + 1} 格`} onClick={onOpen}>
            {plain ? null : <CardView face={cardFace(s.card)} effects={false} />}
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
        <button class="mz-slot empty" data-slot={s.index} style={style} onClick={onOpen}>
          <span>
            <b>+</b>放一张卡
          </span>
        </button>
      );
    case 'locked':
      return (
        <button class={`mz-slot lock${s.next ? ' next' : ''}`} data-slot={s.index} style={style} disabled={!s.next} onClick={onUnlock}>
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

/** 展示墙（设计文档 §7.1）。WebGL 可用时是 3D 墙面，气泡和按钮仍是 DOM；不可用或上下文丢失时用 CSS 网格 */
export function WallScreen() {
  const { store, forceFallback } = useServices();
  const { game } = useSnapshot();
  const now = useNow(1000);
  const reduced = useReducedMotion();
  const view = wallView(game, now);
  const slots = wallSlots(game, view);
  const [sheet, setSheet] = useState<number | null>(null);
  const [layout, setLayout] = useState<WallLayoutSnapshot | null>(null);
  const [ready, setReady] = useState(false);
  const stageWrap = useRef<HTMLDivElement>(null);
  const ctl = useWallStage(stageWrap, forceFallback, reduced);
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
  const slotKey = slots.map(s => (s.kind === 'card' ? `c${s.index}:${s.card.id}` : `${s.kind}${s.index}`)).join(',');
  const webgl = ctl.status === 'ready' && ctl.stage?.mode === 'webgl';

  useEffect(() => {
    ctl.stage?.setMotion(!reduced);
  }, [ctl.stage, reduced]);

  useEffect(() => {
    if (ctl.lost()) ctl.rebuild();
  }, [ctl.lostAt]);

  useEffect(() => {
    const stage = ctl.stage;
    if (!stage || stage.mode !== 'webgl') {
      setLayout(null);
      return;
    }
    const pull = () => setLayout(stage.layout());
    stage.setOnLayout(pull);
    stage.setOnReady(() => setReady(true));
    pull();
    return () => {
      stage.setOnLayout(null);
      stage.setOnReady(null);
    };
  }, [ctl.stage]);

  useEffect(() => {
    const stage = ctl.stage;
    if (!stage || stage.mode !== 'webgl') return;
    let alive = true;
    setReady(false);
    const held = slots.flatMap(s => {
      if (s.kind !== 'card') return [];
      const face = cardFace(s.card);
      return [{ index: s.index, face, release: retainCardFace(face) }];
    });
    void (async () => {
      const painted = await Promise.all(held.map(async h => {
        try {
          return { index: h.index, canvas: (await getCardFace(h.face)).canvas };
        } catch (err) {
          console.error('展示墙卡面没画出来', err);
          return { index: h.index, canvas: undefined };
        }
      }));
      if (!alive) return;
      const byIndex = new Map(painted.map(p => [p.index, p.canvas]));
      stage.setSlots(slots.map(s => ({ index: s.index, kind: sceneKind(s), canvas: s.kind === 'card' ? byIndex.get(s.index) : undefined })));
      stage.renderFrame();
    })();
    return () => {
      alive = false;
      for (const h of held) h.release();
    };
    // slotKey 把「哪一格放了哪张卡」收成字符串；slots 用的是这一轮渲染的那份
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctl.stage, slotKey]);

  const onScroll = (e: Event) => {
    const el = e.currentTarget as HTMLElement;
    ctl.stage?.setScroll(el.scrollTop);
  };

  const rectOf = (index: number) => layout?.rects.find(r => r.index === index);
  const placeStyle = (index: number): Record<string, string> | undefined => {
    const r = rectOf(index);
    if (!r) return undefined;
    return { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` };
  };

  return (
    <section class="mz-screen" data-screen="wall" data-wall={webgl ? 'webgl' : 'css'}>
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
        <div class="mz-wall" data-mode={webgl ? 'webgl' : ctl.status === 'loading' ? 'loading' : 'css'} data-ready={webgl && ready ? 'true' : undefined}>
          <div class="mz-wall-view" hidden={webgl ? undefined : true}>
            <div class="mz-wall-stage" ref={stageWrap} />
            <div class="mz-wall-scroll" onScroll={onScroll}>
              <div class="mz-wall-spacer" style={{ height: `${layout?.scrollHeight ?? 0}px` }}>
                {webgl && layout && slots.map(s => (
                  <Slot
                    key={s.index}
                    s={s}
                    plain
                    style={placeStyle(s.index)}
                    onOpen={() => setSheet(s.index)}
                    onCollect={collect}
                    onUnlock={() => s.kind === 'locked' && void unlock(s.cost)}
                  />
                ))}
              </div>
            </div>
          </div>
          {!webgl && (
            <div class="mz-wall-grid">
              {slots.map(s => (
                <Slot key={s.index} s={s} plain={false} onOpen={() => setSheet(s.index)} onCollect={collect} onUnlock={() => s.kind === 'locked' && void unlock(s.cost)} />
              ))}
            </div>
          )}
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


把 `src/ui/screens/wall.css` 写成下面这样（整文件替换，不要留旧内容）。

```css
/* 展示墙：3D 墙面（WebGL）和 CSS 网格降级共用收益卡、气泡、加成标签。网格版照 screens-v1.html */
.mz-screen[data-wall='webgl'] > .mz-scroll {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.mz-screen[data-wall='webgl'] .mz-wall {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0;
  background: none;
  box-shadow: none;
}
.mz-screen[data-wall='webgl'] .mz-wall::before {
  content: none;
}
.mz-wall-view {
  position: relative;
  flex: 1;
  min-height: 0;
  border-radius: 20px;
  overflow: hidden;
}
.mz-wall-stage {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.mz-wall-host {
  position: absolute;
  inset: 0;
}
.mz-wall-scroll {
  position: absolute;
  inset: 0;
  overflow-y: auto;
  z-index: 1;
  touch-action: pan-y;
}
.mz-wall-spacer {
  position: relative;
}
.mz-wall[data-mode='webgl'] .mz-slot {
  position: absolute;
  aspect-ratio: auto;
}
.mz-wall[data-mode='webgl'] .mz-slot-card {
  height: 100%;
  background: transparent;
  filter: none;
}
.mz-wall[data-mode='webgl'] .mz-slot.empty,
.mz-wall[data-mode='webgl'] .mz-slot.lock {
  background: transparent;
  border-color: transparent;
  box-shadow: none;
}
.mz-wall[data-mode='webgl'] .mz-slot.lock.next {
  background: transparent;
  color: #e86a12;
  box-shadow: none;
}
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


- [ ] **Step 4: 替换边界测试和打包检查**

把 `tests/ui-boundary.test.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { readdirSync, readFileSync } from 'node:fs';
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

/** 允许的动态 import：开盒页和展示墙各按需加载自己的 3D 场景，three 打进共享包 */
const STAGE_LOADERS: Record<string, string> = {
  '../src/ui/screens/open/stage.ts': '../src/three/opening',
  '../src/ui/screens/wall/stage.ts': '../src/three/wall',
};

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

  it('src/ui 不静态引入 3D 场景的代码（只能 import type），three 只在开盒页和展示墙按需加载', () => {
    const bad = ui.filter(s => (under(s.target, '../src/three') || s.target === 'three' || s.target.startsWith('three/')) && !s.typeOnly);
    expect(bad.map(s => `${s.file} → ${s.target}`)).toEqual([]);
  });

  it('动态 import 只有开盒页和展示墙的舞台加载器', () => {
    const found: string[] = [];
    for (const [file, source] of Object.entries(uiFiles)) {
      const any = source.match(DYNAMIC_ANY)?.length ?? 0;
      const literal = [...source.matchAll(DYNAMIC_LITERAL)].map(m => resolve(file, m[2]!));
      expect(any, `${file}：动态加载的参数必须是字符串字面量`).toBe(literal.length);
      for (const target of literal) found.push(`${file} → ${target}`);
    }
    expect(found).toHaveLength(Object.keys(STAGE_LOADERS).length);
    for (const item of found) {
      const splitAt = item.indexOf(' → ');
      const file = item.slice(0, splitAt);
      const target = item.slice(splitAt + ' → '.length);
      expect(STAGE_LOADERS[file], item).toBe(target);
    }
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
    expect([...src.matchAll(DYNAMIC_LITERAL)].map(m => m[2])).toEqual(['../../../three/opening']);
    expect(resolve('../src/ui/screens/open/stage.ts', '../../../three/opening')).toBe('../src/three/opening');
    expect(resolve('../src/ui/screens/wall/stage.ts', '../../../three/wall')).toBe('../src/three/wall');
  });
});
```


把 `scripts/check-bundle.mjs` 写成下面这样（整文件替换，不要留旧内容）。

```js
// 生产包检查（npm run build 的最后一步）：three 只能在一个共享的按需包里（开盒和展示墙一起用），入口和它静态引入的包里不能有
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
/**
 * three 打包后一定留着的字符串：three 挂在 window 上的 __THREE__ 版本戳，和 WebGLRenderer 的报错前缀。
 * 多放几个标记，入口里混进任何形式的 three 代码（哪怕没带 WebGLRenderer）都能查出来
 */
const THREE_MARKS = ['__THREE__', 'THREE.WebGLRenderer'];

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

const contents = new Map();
const text = file => {
  if (!contents.has(file)) contents.set(file, readFileSync(`dist/${file}`, 'utf8'));
  return contents.get(file);
};
/** 包里出现任一标记就算有 three */
const has = file => THREE_MARKS.some(mark => text(file).includes(mark));
const kb = file => (Buffer.byteLength(text(file)) / 1024).toFixed(1);
const lazy = Object.values(manifest).filter(c => !eager.has(c.file) && c.file.endsWith('.js'));

const bad = [...eager].filter(has);
const withThree = lazy.filter(c => has(c.file));
for (const f of eager) console.log(`入口包  ${f}  ${kb(f)} KB`);
for (const c of lazy) console.log(`按需包  ${c.file}  ${kb(c.file)} KB${has(c.file) ? '  （含 three）' : ''}`);
if (bad.length) {
  console.error(`✗ 入口包里有 three：${bad.join('、')}`);
  process.exit(1);
}
if (withThree.length !== 1) {
  const detail = withThree.length === 0
    ? `哪个包里都没找到（检查标记字符串是不是变了：${THREE_MARKS.join('、')}）`
    : `有 ${withThree.length} 个：${withThree.map(c => c.file).join('、')}。three 应该只打进一个共享包，开盒和展示墙不要各带一份`;
  console.error(`✗ three 的按需包不对：${detail}`);
  process.exit(1);
}
console.log(`✓ three 只在一个共享的按需包里（${withThree[0].file}）`);
```


- [ ] **Step 5: 单测和类型**

```powershell
npx vitest run tests/ui-wall.test.ts tests/ui-boundary.test.ts
npx tsc --noEmit
```

预期：两条 Vitest 退出码 0（`ui-wall` 5 个测试）。`tsc` 退出码 0。全量此时 603。

- [ ] **Step 6: 替换展示墙截图测试**

把 `tests/visual/wall.spec.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { expect, test, type Page } from '@playwright/test';
import { PHONE, cardsReady, openApp, savedGame, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

const screen = (page: Page) => page.locator('[data-screen="wall"]');
const slot = (page: Page, i: number) => page.locator(`[data-screen="wall"] [data-slot="${i}"]`);
const sheet = (page: Page) => page.getByTestId('slot-sheet');
const bubbles = (page: Page) => screen(page).locator('.mz-bubble');

/** 3D 墙画好了（贴图上传并且画过一帧）。降级网格没有 data-ready */
async function wallReady(page: Page): Promise<void> {
  const wall = screen(page).locator('.mz-wall');
  await expect(wall).toHaveAttribute('data-mode', 'webgl');
  await expect(wall).toHaveAttribute('data-ready', 'true');
}

test('展示墙截图（中期存档：6 张卡、气泡、空格和锁着的格子）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await expect(bubbles(page)).toHaveCount(6);
  await expect(page).toHaveScreenshot('app-wall.png');
  expect(errors).toEqual([]);
});

test('收益卡和加成标签', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  const income = screen(page).getByTestId('income');
  await expect(income.locator('.rate b')).toHaveText('+342');
  await expect(income.locator('.mz-collect')).toHaveText('收取 855');
  await expect(income.locator('.offl span').first()).toHaveText('离线已累计 2 小时 30 分');
  await expect(bubbles(page)).toHaveText(['+120', '+90', '+540', '+30', '+25', '+50']);
  await expect(screen(page).locator('.mz-bonus span')).toHaveText(['橘猫系列 4 张同墙 产量 +20%']);
});

test('收取：点按钮或任意气泡都一次收完', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await bubbles(page).nth(2).click();
  await expect(page.locator('.mz-toast')).toHaveText('收取 +855 爪爪币');
  await expect(screen(page).getByTestId('coins')).toHaveText('13,715');
  await expect(bubbles(page)).toHaveCount(0);
  await expect(screen(page).locator('.mz-collect')).toBeDisabled();
  const game = (await savedGame(page))!;
  expect(game.coins).toBe(13_715);
  expect(game.daily.collected).toBe(2);
});

test('空格放一张卡：放满后出现集满加成', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await slot(page, 6).click();
  await expect(sheet(page).locator('h2')).toHaveText('放一张卡到第 7 格');
  await expect(sheet(page).locator('.mz-pick')).toHaveCount(8);
  await expect(sheet(page).locator('.mz-pick').first().locator('span')).toHaveText('+30 / 时');
  await sheet(page).locator('[data-card="c5"]').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(screen(page).locator('.mz-bonus span')).toHaveText(['橘猫系列 5 张同墙 产量 +20%', '集满 7 格 +10%']);
  expect((await savedGame(page))!.wall.slots[6]).toBe('c5');
});

test('有卡的格子：取下、换一张、看详情', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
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
  await wallReady(page);
  await slot(page, 6).click();
  await page.locator('.mz-sheet-veil').click({ position: { x: 200, y: 60 } });
  await expect(sheet(page)).toHaveCount(0);
});

test('解锁格子：确认后扣币、多一格；币不够时提示还差多少', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await expect(slot(page, 8)).toBeDisabled();
  await slot(page, 7).click();
  await expect(page.getByTestId('dialog').locator('p')).toHaveText('花 5,000 爪爪币解锁第 8 格。');
  await page.getByTestId('dialog').getByRole('button', { name: '解锁' }).click();
  await expect(slot(page, 7)).toHaveClass(/empty/);
  await expect(screen(page).getByTestId('coins')).toHaveText('7,860');
  await expect(slot(page, 8)).toHaveText('解锁10,000');

  await openApp(page, 'save=new&route=wall');
  await wallReady(page);
  await slot(page, 6).click();
  await expect(page.locator('.mz-toast')).toHaveText('还差 1,400 爪爪币');
  await expect(page.getByTestId('dialog')).toHaveCount(0);
});

test('新玩家的墙：空格、橘色的下一格、锁着的价格', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new&route=wall');
  await wallReady(page);
  await expect(slot(page, 0)).toHaveClass(/empty/);
  await expect(slot(page, 6)).toHaveClass(/next/);
  await expect(slot(page, 7)).toBeDisabled();
  await expect(page).toHaveScreenshot('app-wall-new.png');
  expect(errors).toEqual([]);
});

test('?gl=0：展示墙用 CSS 网格', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=wall&gl=0');
  const wall = screen(page).locator('.mz-wall');
  await expect(wall).toHaveAttribute('data-mode', 'css');
  await expect(wall.locator('.mz-wall-grid')).toHaveCount(1);
  await cardsReady(page);
  await expect(bubbles(page)).toHaveCount(6);
  await expect(page).toHaveScreenshot('app-wall-fallback.png');
  expect(errors).toEqual([]);
});

test('GPU 上下文丢了：展示墙自己重建回 3D', async ({ page }) => {
  await openApp(page, 'save=mid&route=wall');
  await wallReady(page);
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-screen="wall"] canvas.mzw-gl')!;
    canvas.dataset.old = '1';
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(page.locator('[data-screen="wall"] canvas.mzw-gl:not([data-old])')).toHaveCount(1);
  await expect(page.locator('[data-screen="wall"] canvas[data-old]')).toHaveCount(0);
  await wallReady(page);
});
```


- [ ] **Step 7: 先跑一遍，确认旧基准图对不上**

```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/wall.spec.ts
```

预期：交互那 6 个通过。中期存档截图失败（旧图是 CSS 网格，像素差大约 0.2 以上）。`新玩家的墙` 和 `?gl=0` 因为还没有基准图而失败。退出码不是 0。跑完看 5287 已经退出（Playwright 会关自己起的服务器）。

- [ ] **Step 8: 重拍这三张**

```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/wall.spec.ts --update-snapshots
```

预期：`10 passed`。更新 `tests/visual/__screenshots__/win32/app-wall.png`，新写 `app-wall-new.png` 和 `app-wall-fallback.png`。看过这三张再提交：中期存档是 3 列木框和气泡；新玩家是 6 个空格、橘色的 2,000、后面锁着的价格；`?gl=0` 仍是平面网格。

- [ ] **Step 9: 生产包**

```powershell
npm run build
```

预期最后几行（文件名里的哈希在代码和本计划一致时就是这些；前面的 `npm warn Unknown env config "devdir"` 忽略）：

```
入口包  assets/index-CS4lIkXb.js  107.1 KB
按需包  assets/three.module-ClZNdI_j.js  571.5 KB  （含 three）
按需包  assets/opening-_Q0Ps3HW.js  37.8 KB
按需包  assets/wall-B_yjxCr3.js  9.0 KB
✓ three 只在一个共享的按需包里（assets/three.module-ClZNdI_j.js）
```

入口包那一行不能带「含 three」。按需包里含 three 的只能有一行。

- [ ] **Step 10: 提交**

```powershell
git add -- src/ui/model/wall.ts src/ui/hooks.ts src/ui/screens/WallScreen.tsx src/ui/screens/wall.css src/ui/screens/wall/stage.ts src/ui/screens/wall/useWallStage.ts tests/ui-wall.test.ts tests/ui-boundary.test.ts tests/visual/wall.spec.ts tests/visual/__screenshots__/win32/app-wall.png tests/visual/__screenshots__/win32/app-wall-new.png tests/visual/__screenshots__/win32/app-wall-fallback.png scripts/check-bundle.mjs
git commit -m "feat: 展示墙页接上 3D 场景，WebGL 不可用时用 CSS 网格"
git status --short
```

预期：提交成功。本任务不要提交 `vite.config.ts`（实验室入口在 Task 6）。

---

### Task 6: 展示墙实验室、README 和第 5 阶段的设计说明

**Files:**
- Create: `dev/wall.html`、`dev/wall.tsx`、`dev/wall.css`、`tests/visual/wall-lab.spec.ts`
- Create: `tests/visual/__screenshots__/win32/wall-lab-scrolled.png`、`wall-lab-empty.png`、`wall-lab-closeup.png`（命令生成）
- Modify: `vite.config.ts`、`README.md`、`docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`

**Interfaces:**
- Consumes: `createWallScene`（实验室页面静态 import，和开盒实验室一样，不走界面的动态 import）、`setAssetResolver(devResolve)`、`retainCardFace` / `getCardFace`。
- Produces:
  - `WALL_SHOTS = ['shot=scrolled', 'shot=empty', 'shot=closeup']`，并写到 `window.__WALL_SHOTS__`。
  - `window.__wallLab.scene` 是当前场景。`reducedMotion: true`。截图前再调一次 `renderFrame()`，避免拍到已经合成完、被清掉的画布。
  - `shot=scrolled`：12 张卡，舞台高 560px 贴底，加载完把滚动条拉到头，说明文字「12 格，滑到最下面」。
  - `shot=empty`：6 个空格、index 6 是 next、其余 locked。价格字是 DOM：2,000、5,000、10,000、20,000、40,000、80,000。
  - `shot=closeup`：3 格，只有 index 1 有卡（中心 x = 0）。index 0 在 `x = -COL_PITCH`，窄视野里会出画。`viewWorldW: 1.15`。
  - `vite.config.ts` 的 `optimizeDeps.entries` 和 `MZ_BUILD_DEV_PAGES` 的 input 都加上 `dev/wall.html`。注释写明 three 是一个共享按需包。普通 `npm run build` 的入口仍只有 `index.html`。

- [ ] **Step 1: 写实验室页面和测试**

把 `dev/wall.html` 写成下面这样（整文件替换，不要留旧内容）。

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="data:," />
    <title>萌爪卡盒 · 展示墙实验室</title>
  </head>
  <body>
    <div id="lab"></div>
    <script type="module" src="/dev/wall.tsx"></script>
  </body>
</html>
```


把 `dev/wall.css` 写成下面这样（整文件替换，不要留旧内容）。

```css
html,
body,
#lab {
  margin: 0;
  height: 100%;
  background: #fff8f0;
  color: #3d2b1f;
  font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
}

/* 截图模式：舞台铺满视口。scrolled 把舞台压到 560px 高，才能看出上下滑动 */
#shot {
  position: absolute;
  inset: 0;
}

body[data-shot='scrolled'] #shot {
  top: auto;
  height: 560px;
  bottom: 0;
}

/* 近景：舞台高度接近一排相框的内容高度，卡片占满画面 */
body[data-shot='closeup'] #shot {
  top: 92px;
  height: 660px;
  bottom: auto;
}

.lab-note {
  position: absolute;
  left: 16px;
  top: 16px;
  margin: 0;
  font-size: 14px;
  font-weight: 800;
}

.lab-label {
  position: absolute;
  display: grid;
  place-items: center;
  text-align: center;
  font-size: 13px;
  font-weight: 800;
  line-height: 1.35;
  color: #8a5a2c;
  pointer-events: none;
}

.lab-label.next {
  color: #e86a12;
}

.lab-label b {
  display: block;
  font-size: 28px;
  font-weight: 400;
}
```


把 `dev/wall.tsx` 写成下面这样（整文件替换，不要留旧内容）。

```tsx
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { setAssetResolver } from '../src/cards/assets';
import { cardFace } from '../src/cards/face';
import { getCardFace, retainCardFace } from '../src/cards/render';
import type { Variant } from '../src/content/types';
import { createWallScene, type WallLayoutSnapshot, type WallScene, type WallSlotDesc, type WallSlotKind } from '../src/three/wall';
import { devResolve } from './devAssets';
import './wall.css';

declare global {
  interface Window {
    __WALL_SHOTS__?: string[];
    __wallLab?: { scene: WallScene };
  }
}

setAssetResolver(devResolve);

/** 截图用的查询串。和 tests/visual/wall-lab.spec.ts 对得上 */
export const WALL_SHOTS = ['shot=scrolled', 'shot=empty', 'shot=closeup'] as const;
export type WallShot = 'scrolled' | 'empty' | 'closeup';

window.__WALL_SHOTS__ = [...WALL_SHOTS];

const FACES: readonly { styleId: string; variant: Variant; serial?: number }[] = [
  { styleId: 'cat-orange-01', variant: 'tr_base' },
  { styleId: 'cat-orange-03', variant: 'shine_gold', serial: 23 },
  { styleId: 'cat-orange-02', variant: 'tr_auto', serial: 8 },
  { styleId: 'cat-orange-04', variant: 'daily' },
  { styleId: 'cat-ragdoll-01', variant: 'daily' },
  { styleId: 'cat-british-01', variant: 'shine_silver' },
  { styleId: 'cat-orange-05', variant: 'daily' },
  { styleId: 'cat-orange-06', variant: 'daily' },
  { styleId: 'cat-orange-07', variant: 'shine_silver' },
  { styleId: 'cat-orange-08', variant: 'daily' },
  { styleId: 'cat-orange-01', variant: 'shine_gold', serial: 7 },
  { styleId: 'cat-orange-sp', variant: 'daily' },
];

function parseShot(value: string | null): WallShot {
  if (value === 'scrolled' || value === 'empty' || value === 'closeup') return value;
  return 'closeup';
}

async function cardSlots(count: number, at: number[]): Promise<WallSlotDesc[]> {
  const painted = await Promise.all(at.map(async index => {
    const face = cardFace(FACES[index % FACES.length]!);
    retainCardFace(face);
    const art = await getCardFace(face);
    return { index, canvas: art.canvas };
  }));
  const byIndex = new Map(painted.map(p => [p.index, p.canvas]));
  return Array.from({ length: count }, (_, index) => ({
    index,
    kind: (byIndex.has(index) ? 'card' : 'empty') as WallSlotKind,
    canvas: byIndex.get(index),
  }));
}

function emptySlots(): WallSlotDesc[] {
  return Array.from({ length: 12 }, (_, index): WallSlotDesc => {
    if (index < 6) return { index, kind: 'empty' };
    if (index === 6) return { index, kind: 'next' };
    return { index, kind: 'locked' };
  });
}

const LOCK_PRICE = [2000, 5000, 10000, 20000, 40000, 80000];

function lockText(index: number): string {
  const cost = LOCK_PRICE[index - 6];
  return `解锁\n${(cost ?? 0).toLocaleString('en-US')}`;
}

function Shot({ name }: { name: WallShot }) {
  const host = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<WallLayoutSnapshot | null>(null);
  const [kinds, setKinds] = useState<WallSlotKind[]>([]);
  useEffect(() => {
    const el = host.current!;
    const scene = createWallScene(el, {
      reducedMotion: true,
      viewWorldW: name === 'closeup' ? 1.15 : undefined,
    });
    window.__wallLab = { scene };
    let alive = true;
    scene.setOnLayout(() => {
      const lay = scene.layout();
      if (!lay || !alive) return;
      if (name === 'scrolled') scene.setScroll(Math.max(0, lay.scrollHeight - el.clientHeight));
      setLayout(lay);
    });
    void (async () => {
      const slots = name === 'empty'
        ? emptySlots()
        : name === 'closeup'
          ? await cardSlots(3, [1])
          : await cardSlots(12, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      if (!alive) return;
      setKinds(slots.map(s => s.kind));
      scene.setSlots(slots);
      scene.renderFrame();
    })();
    return () => {
      alive = false;
      scene.dispose();
      if (window.__wallLab?.scene === scene) window.__wallLab = undefined;
    };
  }, [name]);
  return (
    <>
      {name === 'scrolled' && <p class="lab-note">12 格，滑到最下面</p>}
      <div id="shot" ref={host} data-shot={name} />
      {name === 'empty' && layout && kinds.map((kind, index) => {
        if (kind === 'card') return null;
        const rect = layout.rects[index];
        if (!rect) return null;
        return (
          <div
            key={index}
            class={`lab-label${kind === 'next' ? ' next' : ''}`}
            style={{ left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` }}
          >
            {kind === 'empty' ? <span><b>+</b>放一张卡</span> : <span style={{ whiteSpace: 'pre-line' }}>{lockText(index)}</span>}
          </div>
        );
      })}
    </>
  );
}

const shot = parseShot(new URLSearchParams(location.search).get('shot'));
document.body.dataset.shot = shot;
render(<Shot name={shot} />, document.getElementById('lab')!);
```


把 `tests/visual/wall-lab.spec.ts` 写成下面这样（整文件替换，不要留旧内容）。

```ts
import { expect, test, type Page } from '@playwright/test';

/** 和 dev/wall.tsx 的 WALL_SHOTS 一一对应 */
const SHOTS = [
  { name: 'scrolled', query: 'shot=scrolled' },
  { name: 'empty', query: 'shot=empty' },
  { name: 'closeup', query: 'shot=closeup' },
];

test.use({ viewport: { width: 390, height: 844 } });

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (m.text().startsWith('Failed to load resource') && /\/assets\/content\/[^?]+\.webp$/.test(m.location().url)) return;
    errors.push(m.text());
  });
  return errors;
}

test('展示墙实验室的截图列表和 WALL_SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/wall.html?shot=closeup');
  await expect.poll(() => page.evaluate(() => window.__WALL_SHOTS__)).toEqual(SHOTS.map(s => s.query));
});

for (const shot of SHOTS) {
  test(`展示墙实验室 ${shot.name}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/dev/wall.html?${shot.query}`);
    await expect(page.locator('#shot')).toHaveAttribute('data-ready', 'true');
    // 再画一帧再拍：按需循环的那一帧可能已经合成完，画布上会空
    await page.evaluate(() => window.__wallLab!.scene.renderFrame());
    expect(await page.evaluate(() => window.__wallLab!.scene.mode)).toBe('webgl');
    await expect(page).toHaveScreenshot(`wall-lab-${shot.name}.png`);
    expect(errors).toEqual([]);
  });
}
```


把 `vite.config.ts` 写成下面这样（整文件替换，不要留旧内容）。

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
    // three 打成一个共享的按需包（开盒和展示墙一起用，压缩后约 590 KB），不进主包
    chunkSizeWarningLimit: 700,
    ...(devPages && {
      outDir: 'dist-dev',
      rollupOptions: { input: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html', 'dev/wall.html'] },
    }),
  },
  optimizeDeps: {
    // 开发页也是入口：启动时一起扫描它们的依赖，免得第一次打开时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html', 'dev/wall.html'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'tests/visual/**'],
    environment: 'node',
    passWithNoTests: true,
  },
});
```


- [ ] **Step 2: 生成三张实验室基准图**

```powershell
$env:MZ_VISUAL_PORT = '5287'
npx playwright test tests/visual/wall-lab.spec.ts --update-snapshots
```

预期：`4 passed`。新写 `wall-lab-scrolled.png`、`wall-lab-empty.png`、`wall-lab-closeup.png`。滑到底的那张舞台只有 560px 高、贴在屏幕底部，上面是一块墙纸色空白，这是故意的：390×844 的满高舞台装得下四行，滑不动。近景那张卡片在画面中部，灯在框上方。

- [ ] **Step 3: 改 README**

把开头引用改成第 1～5 阶段，并写明展示墙已经是 3D：

```markdown
> **开发中。** 第 1～5 阶段（游戏逻辑、卡面渲染、3D 开盒动画、界面、3D 展示墙）已完成，可以在电脑浏览器里玩（见「试玩」）；宠物之家还是占位页（第 6 阶段）。「卡面画廊」和「开盒动画」两节是程序实际渲染的截图（桌面 Chrome 里的开发页面，不是 Android 真机截图）；「预览（设计稿）」里是设计阶段的效果图，图里的名称、价格和数字有的还是占位，以设计文档为准。卡片里的猫咪照片由 AI 生成。
```

「试玩」第一段换成：

```markdown
第 5 阶段的成果：展示墙换成 three.js 的 3D 墙面（暖色条纹墙纸、木质挂镜线、相框和每格上方的小射灯）。气泡、空格、锁和价格仍是叠在画面上的按钮。没有 WebGL 或显卡上下文丢了就退回原来的平面网格。开盒、图鉴、款式详情、任务、设置都接上了游戏逻辑和存档，底部导航五个入口（开盒、图鉴、展示墙、家、任务），设置在每页右上角的齿轮里。运行 `npm run dev` 后打开 http://localhost:5173/dev/app.html ，用的是设计稿里的照片和一份玩了一阵的存档（1 万多爪爪币、展示墙上 6 张卡）；存档只在内存里，刷新就回到开头。展示墙单独的近景在 http://localhost:5173/dev/wall.html 。
```

参数列表里 `?gl=0` 那一条换成：

```markdown
- `?gl=0` 开盒舞台用 2D 版本、展示墙用平面网格，`?seed=1` 固定开盒结果，`?now=fixed` 把时间固定在 2026-12-01 10:00
```

进度表第 5 行换成（第 4 行仍写「现共 581 个」，那是当时的记录，不要改成 585）：

```markdown
| 5 | 3D 展示墙：暖色条纹墙纸、木质挂镜线、三列相框和小射灯；多于一屏时上下滑动；气泡和按钮仍是 DOM。没有 WebGL 或上下文丢失时退回 CSS 网格。展示墙进页面才建、离开就释放。新增 18 个单测（现共 603 个）；重拍展示墙页，另加新玩家、平面网格降级和 3 张实验室图，截图测试现共 133 个 | 已完成 |
```

技术栈里 three 那一条换成：

```markdown
- 界面 Preact（第 4 阶段），3D 场景 three.js（第 3 阶段开盒，第 5 阶段展示墙；开盒和展示墙按需加载，three 打进同一个共享包，不进入口包），宠物是 SVG + CSS 动画（第 6 阶段）
```

`npm run dev` 那一行的注释换成：

```markdown
npm run dev                 # 浏览器预览；开发版 App 在 /dev/app.html，卡面画廊在 /dev/gallery.html，开盒实验室在 /dev/opening.html，展示墙实验室在 /dev/wall.html
```

目录结构里 three 和 dev 两行换成：

```markdown
  three/        3D 场景：opening/ 是开盒舞台，wall/ 是展示墙；不支持 WebGL 时分别降级为 2D 翻卡和 CSS 网格
```

```markdown
dev/            开发版 App、开发画廊、开盒实验室和展示墙实验室（npm run dev 下使用；只有 test:visual:preview 会把它们打包到 dist-dev/）
```

- [ ] **Step 4: 设计文档 §8.3 补上展示墙**

在 `src/three/` 那一条、`skip()` 那句的后面接上（不要改开盒那一段）：

```markdown
展示墙模块：`createWallScene(host, options)` 返回 `mode`（`'webgl'` / `'css'`）、`setSlots`、`setScroll`、`setPaused`、`setMotion`、`layout`、`renderFrame`、`dispose`。`setSlots` 接收每格的种类（`card` / `empty` / `locked` / `next`）和卡面画布，不读存档。`css` 表示不试 WebGL 或上下文已经丢失，界面改画 CSS 网格。场景在展示墙页打开时创建，离开该页就释放；像素比上限 2，不开阴影贴图，看不见页面时不渲染。
```

- [ ] **Step 5: 收尾检查**

先确认没有自己留着的 5288。然后：

```powershell
npm test
npm run typecheck
npm run build
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
npm run test:visual
npm run test:visual:preview
netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '
```

预期：
- `npm test`：`Tests  603 passed (603)`（53 个文件）。
- `typecheck` 退出码 0。
- `build` 的检查输出和 Task 5 Step 9 相同。
- 两次 `test:visual` 都是 `133 passed`。
- `test:visual:preview` 也是 `133 passed`。它会设置 `MZ_BUILD_DEV_PAGES=1` 把 `dev/wall.html` 打进 `dist-dev/`，不跑 `check-bundle.mjs`。
- `netstat` 那条没有输出。

- [ ] **Step 6: 提交**

```powershell
git add -- dev/wall.html dev/wall.tsx dev/wall.css tests/visual/wall-lab.spec.ts tests/visual/__screenshots__/win32/wall-lab-scrolled.png tests/visual/__screenshots__/win32/wall-lab-empty.png tests/visual/__screenshots__/win32/wall-lab-closeup.png vite.config.ts README.md docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md
git commit -m "chore: 展示墙实验室、README 和第 5 阶段的设计说明"
git status --short
```

预期：提交成功，工作区干净（`graphify-out/` 如果本来就在，不要 add 它）。

---

## 和设计文档不一致的地方

下面几处和设计文档的字面不完全一样。前四条用户已经确认。

1. **射灯不是真的 SpotLight。** §7.1 写每个相框上方一盏小射灯，§10.3 写阴影只在开盒场景。这里是黄铜罩灯（墙座、短臂、罩顶和向外撇的罩壁）、画在墙纸上的光斑，再加上卡面上半部一层淡的暖色光锥。不开阴影贴图，也没有 `Light`（Task 3、Task 4）。锁着的格子这盏灯不亮。
2. **空格、锁和价格是 DOM，不是画在框里。** §7.1 写气泡和按钮是 DOM，按投影摆放。空格「+ 放一张卡」和锁的价格也放在这层，3D 只画框和卡面（Task 5）。降级到网格时同一套字不用另画。
3. **下一格的木框是橘色。** 第 4 阶段已经定了「下一格永远橘色高亮，币不够就提示还差 N」。3D 里橘色在木框上，文字也是橘色（Task 3、Task 5）。
4. **场景进页面才建、离开就释放。** 开盒舞台仍长期留着。展示墙不建 PMREM。只有停在展示墙时才有两个 WebGL 上下文（Task 4、Task 5）。§8.2 只点了 `WallScene` 这个名字，没有写活多久。
5. **滚动是 DOM 容器驱动相机 y。** §7.1 只要求多于一屏时上下滑动。正对的墙投影是线性的，点击层写在滚动内容里就不会和框错开（Task 2、Task 5）。内容比视口矮时不垂直居中，否则标签会和框错位。
6. **实验室的「滑到底」把舞台压到 560px。** 这只影响 `dev/wall.html?shot=scrolled`。App 里收益卡和底栏已经把视口压矮，12 格本身就会滚。满高 390×844、`VIEW_WORLD_W` 3.32 时装得下四行，那张图滑不动，所以实验室故意留出上面一块空白。
7. **§8.3 原来没有展示墙的函数表。** Task 6 把 `createWallScene` 补进设计文档，和开盒那条并列。

## 自检

**设计文档覆盖：**

| 设计文档 | 内容 | Task |
|---|---|---|
| §7.1 | 暖色条纹墙纸、木质挂镜线、3 列相框、每格一盏小射灯、多于一屏上下滑、气泡和按钮按投影摆、收益卡和加成标签、下一格橘色、币不够「还差 N」 | 2、3、5 |
| §7.2–§7.3 | 离线累计和收取仍走现有 `WallScreen`，不改经济 | 5 |
| §8.2 | `src/three/wall/` 的 `WallScene` | 4 |
| §8.3 | three 不读存档；界面只 `import type`；动态 import 只有两个加载器 | 4、5、6 |
| §9 | 没有 WebGL 或上下文丢失 → CSS 网格；空闲时重建 | 4、5 |
| §10.2 | `?now=fixed&seed=1`、`midGame`、`data-ready`、实验室固定画面 | 5、6 |
| §10.3 | 像素比上限 2、阴影只在开盒、看不见不画、中端 60 / 低端 ≥30 留到第 8 阶段真机 | 4、5 |
| 宠物文档 §10 | 第 6 阶段才做宠物 | 不做 |

**第 4 阶段遗留：**

| 遗留 | 去处 |
|---|---|
| `unlockCost[...]!` | Task 5 `unlockPrice`，没有这一格就当不能解锁 |
| 款式查不到时标题写出 `undefined` | Task 5 `slotHeading` 用「未知款式」 |
| `wall.spec.ts` 气泡和加成标签没限定在展示墙页 | Task 5 选择器加上 `[data-screen="wall"]` |
| 预载时 `trim` 可能淘汰刚插入的未占住条目 | Task 1 |

**排练时改过、计划里已经是改后的写法：**

- 第 0 行的 y 用 `y === 0 ? 0 : y`，避免 `-0`。`toMatchObject` 用 `Object.is`，`-0` 和 `0` 对不上。
- `getObjectByName` 找不到时断言 `toBeUndefined()`，three 0.187 不返回 `null`。
- 展示墙上下文 `preserveDrawingBuffer: true`。按需渲染只画一帧，不保留缓冲时浏览器合成之后画布是空的。
- `data-ready` 要等至少调用过一次 `setSlots`。还没给格子时 `slots.every(...)` 也是真，全量截图并行时 12 张卡面还没画完，`shot=scrolled` 会拍到一块空墙纸。实验室截图前再 `renderFrame()` 一次。
- `cards-retain.test.ts` 里「占两次」和「clear 之后」两条改成新规则：旧条目全被占住时，刚插入的先留着，放开旧的之后才淘汰。只加新测试、不改这两条的话，修完缓存它们会失败。

**占位检查：** 全文没有「TBD」「TODO」「待定」「类似 Task」「同上」。每个代码步骤都是完整文件，或 README / 设计文档里给出整段替换文字。

**名称一致性：**
- `unlockPrice`、`slotHeading`（Task 5 的页面用 Task 5 的 model）；
- `WallSlotKind` 是 `card | empty | locked | next`（Task 4 的类型，Task 3 的内容、Task 5 的页面、Task 6 的实验室都用这四个）；
- `loadWallScene`、`useWallStage`、`data-mode`、`data-ready`、`mzw-gl`（Task 4 的画布 class，Task 5 的页面）；
- `WALL_SHOTS` 和 `tests/visual/wall-lab.spec.ts` 的三张图同名。

**测试数：**
- Vitest：585 → 586 → 592 → 596 → 602 → 603 → 603。
- Playwright：126 → 126 → 126 → 126 → 129 → 133。
- 新增单测 1 + 6 + 2 + 2 + 4 + 2 + 1 = 18。新增截图测试 3 + 4 = 7。

**边界：** 入口包没有 three；three 只在一个共享按需包；`src/ui` 除两个 `stage.ts` 外不动态 import；`src/three/wall` 不读存档、不 import `cards` 的值；经济、存档、内容和配置的数字没改。
