# 萌爪卡盒 第 6 阶段：宠物之家 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 换掉「家」占位页，做成可领养、可互动、可换装的矢量宠物之家。包括：
- 三套 Q 版系列（`art: 'chibi'`），图还没有，沿用系列色占位；系列从 4 套变成 7 套；
- 宠物和商店的内容、经济数字；
- 存档升到第 2 版，第 1 版迁过来，坏档按设计文档逐项拒绝；
- 领养、亲密度（四种来源和每日上限）、升级送礼、买衣服玩具零食、10 级专属、第一次穿的一次性加成、时钟回拨不重置；
- `src/pets/` 里用 SVG 和 CSS 画宠物（不进 WebGL，不用宠物图片）：七个品种、动作模板、衣服、房间里的走位；
- 家、宠物面板、换装、商店三页、领养；升级复用庆祝弹窗；
- 宠物画廊和固定存档的页面截图。

**Architecture:**
1. 数值和规则在 `src/engine/pets.ts`、`src/engine/shop.ts`、`src/engine/actions.ts`。界面只通过 `src/ui/store.ts` 调动作（第 4 阶段的规则：只有 store 引入动作的值）。
2. 画在 `src/pets/`。它可以读内容和类型，不读存档、不读配置、不碰 three。房间是 CSS 加 SVG，不是 three.js。
3. 宠物代码静态打进入口包。不要为宠物再做一个动态 import，也不要让家的页面去动态加载 three。three 仍然只有开盒和展示墙那一个共享按需包。
4. 存档迁移写在 `src/save/migrate.ts` 的 `MIGRATIONS[1]`。校验写在 `src/save/schema.ts`。

**Tech Stack:** Node 26、npm 11、TypeScript 7、Vite 8、Vitest 5、Preact 11、three 0.187、Playwright 1.65（本机 Chrome）都已经装好；本阶段不加依赖。

本计划是 8 个阶段中的第 6 个。第 1～5 阶段已完成，当前（`b8db325`）603 个单测、133 个截图测试全绿，入口包约 107.1 KB 且不含 three，共享 three 按需包约 571.5 KB，开盒按需包约 37.8 KB，展示墙按需包约 9.0 KB。后续阶段都不在本计划范围内：
- 7：内容生产。Q 版的正式图、毛发特写、字体子集。本阶段 Q 版继续用系列色占位。
- 8：Android 打包和真机。本阶段末尾记下入口包涨到大约 148.5 KB，到时候量启动。

**参考文档：**
- 宠物设计 `docs/superpowers/specs/2026-12-01-mengzhua-pets-design.md`（本阶段的主文档）：§2 决定、§3 Q 版、§4 宠物、§5 商店、§6 页面、§7 矢量绘制、§8 存档和动作、§9 测试、§10 本阶段范围、§11 不做。
- 原型 `docs/superpowers/specs/2026-12-01-mengzhua-pets-prototypes/pet-mockup.html` 和 `pet-mockup.png`。坐姿、配色、围巾贝雷帽领结、房间都按这个。
- 主设计 `docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`：存档迁移、庆祝弹窗、系列标签在 7 套以上要能横滑。
- 第 5 阶段计划 `docs/superpowers/plans/2026-12-03-mengzhua-phase5-wall.md`：约束和提交写法。
- 第 4 阶段计划 `docs/superpowers/plans/2026-12-01-mengzhua-phase4-ui.md`：store、路由、庆祝弹窗。

## Global Constraints

**界面和文案：**
- 游戏名「萌爪卡盒」。代码注释和用户可见的文案用中文，标识符用英文，测试名用中文。

**模块边界：**
- 第 1～5 阶段的约束仍然有效。`tests/cards-boundary.test.ts`、`tests/three-boundary.test.ts`、`tests/ui-boundary.test.ts` 不放宽。动态 import 仍然只有开盒和展示墙两个加载器。
- `src/pets/` 可以 import `src/content`、`import type` 自 `src/engine/state`、`preact`、`preact/hooks`，以及自己目录里的文件（含 CSS）。不可以 import `src/config`、`three`、`src/cards`、`src/ui`、`src/dev`、`src/save`、`src/engine/rng`。走位用文件里自己的混色函数，不用 `mulberry32`。
- `tests/pets-boundary.test.ts` 按文件数 import 和语句，并禁止动态 `import(`。
- 界面 class 继续用 `mz-`。
- 不改开盒、展示墙、任务、分解的规则和数字。宠物数字只加在 `ECONOMY.pets` 和 `ECONOMY.shop`。
- 生产包的入口包里不能有 three。`scripts/check-bundle.mjs` 不改。

**命令和端口：**
- 测试命令：
  - `npm test`（Vitest）
  - `npm run typecheck`
  - `npm run build`
  - `npm run test:visual`（Playwright，本机 Chrome）
  - `npm run test:visual:update`（更新基准图）
  - `npm run test:visual:preview`（生产包上再跑一遍）
- 端口：执行本计划时起的服务器都不用 5173 和 5199。
  - 截图测试前先 `$env:MZ_VISUAL_PORT = '5287'`。
  - 手动看页面用 5288。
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
- `playwright.config.ts` 全局 `reducedMotion: 'reduce'`。基准图是静止的。减少动态效果时宠物用 `stillMoments`，领养页直接显示打开后的宠物。
- 页面截图用 `?now=fixed&seed=1`。`seed` 固定的是开盒随机数，不是房间里的走位。减少动态效果时走位不跟时钟走。
- 家、换装、商店、领养、画廊都要等 `data-ready="true"`。

**环境和提交：**
- Windows + PowerShell，Node 26、npm 11。每条 `npm` 命令都会打印 `npm warn Unknown env config "devdir"`，忽略。
- 直接在 `main` 分支上提交（用户已同意），每个任务提交一次。
- 只按明确的路径 `git add`，不用 `git add -A` 或 `git add .`。
- 提交说明用 `feat: …`、`chore: …` 这类格式。
- 不碰 `graphify-out/`（用户自己的未跟踪目录）和 `.superpowers/`。
- 不新增依赖。
- 不改和宠物无关的游戏规则。

## 本阶段的决定

下面每条都是本计划采用的写法，代码按这个排练过。备选没有写进代码。若改选备选，对应任务要重写。

**用户确认（2026-12-03）：** 1～10 全部采用下面的「采用」写法；领养页「领养」按钮改成正常横排大按钮（见 Task 6 `home.css`：`.mz-adopt .mz-btn { flex: none; … }`，避免继承全局 `.mz-btn { flex: 1 }` 在竖排容器里被拉高）。

**1. 任务怎么拆**

- 采用：7 个任务。内容 → 存档 → 动作 → 坐姿和品种 → 衣服和走位 → 家、换装、商店、领养合成一个界面任务 → 画廊和截图。界面必须放在同一个任务里，因为 `Route` 加上 `dress` / `shop` / `adopt` 之后，`app.tsx` 的分支不写全就过不了 typecheck。
- 备选：界面再拆成「家」和「换装商店领养」两次提交。中间那次提交 typecheck 是红的，或者先放三个空页面顶上。

**2. 存档**

- 采用：`SAVE_VERSION = 2`。`pets` 含 `adopted`、`items`、`snacks`、`today`。每只宠物含 `seriesId`、`name`、`affinity`、`giftedLevel`（领养时是 1）、`outfit`（head / neck / body）、`worn`、`adoptedAt`。`MIGRATIONS[1]` 把旧的 `daily.date` 抄进 `pets.today.date`（日期不合法就用 `1970-01-01`），其余字段原样展开，所以 `createdAt` 还在。校验不查 `giftedLevel` 和亲密度是否匹配，也不查专属是不是 10 级才穿上（这两条只在动作里拦）。`midGame` 不动。另加两个开发存档：`pets`（三只宠物和玩具）和 `adopt`（甜品屋可领养）。空房间用 `save=new`。
- 备选：把示例宠物写进 `midGame`。展示墙和「家」的中期截图、这局的爪爪币都会变。

**3. 引擎和绘制分家**

- 采用：亲密度、升级、购买在 `src/engine/`。SVG 在 `src/pets/`。`src/ui/store.ts` 是界面里唯一引入动作值的文件。
- 备选：宠物数学全放在 `src/pets/`。那个目录不能 import `src/config`，经济数字就拿不到。

**4. 宠物长什么样**

- 采用：全品种共用一套头、耳、身体、尾巴路径，动作只改锚点和缩放。坐姿对齐原型（头约在 100,93，身体约在 100,174，尾巴根 136,198，爪子 y 206）。描边 `#5A4036`。视口 200×230。层从下到上：尾巴、披风（身体槽的 `cape` 画在脖子锚点、人在身体后面）、身体和裁进身体路径的衣服、爪子、耳朵、头、五官、颈饰、头饰。`prefers-reduced-motion: no-preference` 里才有呼吸、眨眼、甩尾。减少动态效果时姿势停住，点选和换装仍然有效。
- 备选：每个动作各画一套路径。更接近「每个模板是自己的路径」，文件会大一截。

**5. 房间**

- 采用：CSS / SVG 房间（条纹墙纸、窗户、木地板、地毯）。玩具落在 `behavior.ts` 的锚点上。点宠物打开面板。最后领养的那只有橘色投影（`newest`）。
- 备选：用 three.js 做房间。设计文档明确不用。

**6. 领养**

- 采用：三处都能进。集齐日常版的庆祝弹窗上有「领养{默认名}」；回家时如果有可领养的，顶上有一条横幅；图鉴横幅上有「可领养」。改名：去掉两端空白，按字素 1～8 个（`Intl.Segmenter`），随时能改，允许重名。减少动态效果时领养页不播 1.5 秒的礼盒，直接是打开后的宠物（截图稳定）。
- 备选：只在庆祝弹窗上问一次，回家和图鉴不再提。

**7. Q 版占位**

- 采用：本阶段不加新图。缺图走现有的系列色占位。`art` 只用于角标「Q版」，卡面绘制不读它。开盒、图鉴、展示墙在 7 套时仍能用；系列标签本来就能横滑。画廊整页从 41 张变成 47 张（每个新系列多一张限定卡背和一张未开出的隐藏款）。
- 备选：第 7 阶段有图之前，先把 Q 版系列从开盒和图鉴里藏起来。

**8. 分包**

- 采用：宠物留在入口包，静态 import。入口包从 107.1 KB 涨到 148.5 KB。three 仍是 571.5 KB 的共享按需包，开盒 37.8 KB，展示墙 9.0 KB。`check-bundle` 不改。
- 备选：宠物打成一个不含 three 的小按需包。那就是第三个动态 import，`check-bundle` 和界面边界测试都要改。

**9. 震动，没有宠物音效**

- 采用：仅当 `settings.haptics` 开着。点宠物、摸摸成功、喂食成功、换装成功、购买成功是 light。玩玩具成功、领养成功是 medium。摸摸如果同时升级，再补一次 medium。不播宠物音效。
- 备选：宠物互动先不震，留到第 8 阶段；或者每次点宠物都用 medium。

**10. 截图稳定**

- 采用：页面 `?now=fixed&seed=1`。Playwright 的减少动态效果让房间用 `stillMoments`。画廊的姿势写死。家、换装、商店、领养、画廊写 `data-ready`。面板截图是点 `[data-pet="cat-orange"]`，不是 URL 参数。
- 备选：减少动态效果时仍用 `seed=1` 算走位。截图会拍到走路中的两帧之一，和「静止基准图」不一致。

**第 5 阶段的小问题，本阶段不收**

灯泡中途脉冲、布局里的 Infinity / NaN、实验室 `lockText`、减少动态效果后恢复的那一帧、丢失上下文的 rAF 闩，都留到第 8 阶段。它们不碰家和宠物。

## File Structure

| 文件 | 职责 |
|---|---|
| `src/content/types.ts`、`define.ts`、四套照片系列 | （修改）`Series.art`：`'photo' \| 'chibi'` |
| `src/content/cat/sweets.ts`、`wuxia.ts`、`office.ts` | 三套 Q 版系列 |
| `src/content/pets.ts`、`shop.ts`、`index.ts` | 宠物定义、商品、系列顺序 |
| `src/config/economy.ts` | （修改）`pets` 和 `shop` 数字 |
| `src/engine/state.ts` | （修改）`SAVE_VERSION = 2`、`PetsState`、`emptyPets` |
| `src/engine/pets.ts` | 名字、等级、加亲密度、跨日、能不能领养 |
| `src/engine/shop.ts` | `purchase` |
| `src/engine/actions.ts` | （修改）领养、改名、摸摸、喂食、玩、换装、购买 |
| `src/save/migrate.ts`、`schema.ts` | （修改）第 1 版迁到第 2 版；坏档拒绝 |
| `src/pets/poses.ts`、`breeds.ts`、`PetView.tsx`、`pets.css` | 动作、品种、SVG |
| `src/pets/outfits.tsx`、`behavior.ts`、`room.tsx` | 衣服、走位、房间背景 |
| `src/ui/model/pets.ts`、`format.ts`、`dex.ts` | 面板和商店的纯计算；「Q版」角标 |
| `src/ui/store.ts` | （修改）路由、动作、升级庆祝、错误文案 |
| `src/ui/screens/HomeScreen.tsx`、`DressScreen.tsx`、`ShopScreen.tsx`、`AdoptScreen.tsx`、`home.css` | 四个页面 |
| `src/ui/components/Celebration.tsx`、`NavBar.tsx`、`app.tsx` | （修改）升级弹窗、领养按钮、新路由 |
| `src/ui/screens/DexScreen.tsx`、`open/OpenScreen.tsx`、`dex.css` | （修改）角标和「可领养」 |
| `dev/fixtures.ts`、`dev/app.ts` | （修改）`pets` / `adopt` 存档；`dress:` / `shop:` / `adopt:` |
| `dev/pets.html`、`dev/pets.tsx`、`dev/pets.css` | 宠物画廊 |
| `tests/content.test.ts`、`save.test.ts`、`pets-actions.test.ts`、`pets-draw.test.ts`、`pets-boundary.test.ts`、`ui-pets.test.ts` | 本阶段的单测 |
| `tests/visual/home.spec.ts`、`pets-lab.spec.ts` | 页面和画廊截图 |
| `tests/visual/cards.spec.ts`、`open.spec.ts`、`app.spec.ts` | （修改）7 套系列、家的文案 |
| `vite.config.ts`、`README.md` | （修改）画廊入口；第 6 阶段进度 |

**任务和预期测试数**（从 603 / 133 起）：

| Task | 内容 | Vitest | Playwright |
|---|---|---|---|
| 1 | 三套 Q 版、宠物和商店数据、Q 版角标 | 626 | 133 |
| 2 | 存档第 2 版、迁移、校验 | 632 | 133 |
| 3 | 领养、亲密度、换装、购买 | 645 | 133 |
| 4 | 动作模板和七个品种 | 648 | 133 |
| 5 | 衣服、走位、房间、绘制边界 | 653 | 133 |
| 6 | 家、换装、商店、领养 | 658 | 133 |
| 7 | 画廊、新页面截图、README | 658 | 148 |

Task 1 的 Playwright 条数不变，但 `cards.spec.ts` 的张数和 `open.spec.ts` 的系列名必须在这个任务里改，否则全量截图会红。Task 6 会改掉家和庆祝弹窗的基准图，条数仍是 133。Task 7 加 8 个家页面加 7 个画廊（1 个列表核对 + 6 张图）= 15，133 + 15 = 148。单测增加 23 + 6 + 13 + 3 + 5 + 5 = 55。603 + 55 = 658。

---

### Task 1: 三套 Q 版系列、宠物和商店数据

**Files:**
- Modify: `src/content/types.ts`、`define.ts`、`index.ts`、四套照片系列、`src/config/economy.ts`、`src/ui/model/format.ts`、`dex.ts`、`DexScreen.tsx`、`dex.css`、`OpenScreen.tsx`、`tests/content.test.ts`、`ui-dex.test.ts`、`ui-shell.test.ts`、`tests/visual/cards.spec.ts`、`open.spec.ts`
- Create: `src/content/cat/sweets.ts`、`wuxia.ts`、`office.ts`、`src/content/pets.ts`、`shop.ts`

**Interfaces:**
- Consumes: `defineSeries`、`ECONOMY`、`SeriesTabs` 已有的 `badgeOf`。
- Produces:
  - `ArtStyle = 'photo' | 'chibi'`，`Series.art`。卡面不读这个字段。
  - `SERIES` 顺序：橘猫、布偶、英短、暹罗、甜品屋、喵侠传、上班族。
  - `PETS`：7 行，`exclusiveItem` 依次是 `crown`、`halo`、`astro-helmet`、`top-hat`、`chef-hat`、`bamboo-hat`、`tie`。`getPet(seriesId)`。
  - `ITEMS`、`getItem`、`itemsOf`、`sellableItems`。专属不在售卖列表里。
  - `ECONOMY.pets`：摸摸 +5、每天 3 次；零食每天 3 次；第一次穿 +10；等级线 `[40,120,240,400,600,850,1150,1500,2000]`（2 到 10 级）；升级礼在 2、3、4、5、6、7、8、9 级（10 级没有币和券）。`unlockLevel`：肚皮 5、打滚 7、特殊 10、专属 10。
  - `seriesBadge(series)`：chibi 返回 `Q版`，否则 `null`。

- [ ] **Step 1: 先替换测试**

先别写新系列。把下面这些测试文件换成新内容。`cards.spec.ts` 和 `open.spec.ts` 也在这一步改：系列一变成 7 套，全量截图里「41 张」和四个系列名会红。这两个文件排练时是跟画廊一起提交的，这里提前改，Task 1 结束时截图测试仍然是 133 个并且能过。


`tests/content.test.ts`（整文件替换）：

```ts
import { describe, expect, it } from 'vitest';
import { ANIMALS, ITEMS, PETS, SERIES, editionOf, getItem, getPet, getSeries, getStyle, sellableItems, seriesOfAnimal } from '../src/content';
import { ECONOMY } from '../src/config/economy';

describe('内容数据', () => {
  it('第一季是 4 个写实猫系列加 3 个 Q 版系列，Q 版排在后面', () => {
    expect(SERIES.map(s => s.id)).toEqual(['cat-orange', 'cat-ragdoll', 'cat-british', 'cat-siamese', 'cat-sweets', 'cat-wuxia', 'cat-office']);
    expect(seriesOfAnimal('cat')).toHaveLength(7);
    expect(seriesOfAnimal('dog')).toHaveLength(0);
    expect(SERIES.filter(s => s.art === 'photo').map(s => s.id)).toEqual(['cat-orange', 'cat-ragdoll', 'cat-british', 'cat-siamese']);
    expect(SERIES.filter(s => s.art === 'chibi').map(s => s.id)).toEqual(['cat-sweets', 'cat-wuxia', 'cat-office']);
  });

  for (const s of SERIES) {
    it(`${s.id} 是 5 普通 + 3 稀有 + 1 隐藏，编号 1–9`, () => {
      const count = (r: string) => s.styles.filter(x => x.rarity === r).length;
      expect(s.styles).toHaveLength(9);
      expect(count('n')).toBe(5);
      expect(count('r')).toBe(3);
      expect(count('sp')).toBe(1);
      expect(s.styles.map(x => x.no)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(s.styles[8]!.rarity).toBe('sp');
    });

    it(`${s.id} 属于已上线动物，颜色合法`, () => {
      expect(ANIMALS.find(a => a.id === s.animalId)?.status).toBe('live');
      for (const c of [s.color, s.colorDark, ...s.tape]) expect(c).toMatch(/^#[0-9A-F]{6}$/);
    });
  }

  it('款式 id 全局唯一且都能查到', () => {
    const ids = SERIES.flatMap(s => s.styles.map(x => x.id));
    expect(new Set(ids).size).toBe(63);
    for (const id of ids) expect(getStyle(id)?.style.id).toBe(id);
  });

  it('已上线款式 id 快照：改名或下架必须写存档迁移（校验会拒绝未知款式）', () => {
    const expected = ['orange', 'ragdoll', 'british', 'siamese', 'sweets', 'wuxia', 'office'].flatMap(name =>
      ['01', '02', '03', '04', '05', '06', '07', '08', 'sp'].map(key => `cat-${name}-${key}`));
    expect(expected).toHaveLength(63);
    expect(SERIES.flatMap(s => s.styles.map(x => x.id))).toEqual(expected);
  });

  it('签名名字 1–3 个字，文案非空', () => {
    for (const s of SERIES) for (const x of s.styles) {
      expect([...x.signName].length).toBeGreaterThanOrEqual(1);
      expect([...x.signName].length).toBeLessThanOrEqual(3);
      expect(x.name.length).toBeGreaterThan(0);
      expect(x.quote.length).toBeGreaterThan(0);
    }
  });

  it('图片路径按内容目录规则生成', () => {
    expect(getStyle('cat-orange-01')!.style.image).toBe('assets/content/cat/orange/01.webp');
    expect(getStyle('cat-orange-sp')!.style.image).toBe('assets/content/cat/orange/sp.webp');
    expect(getSeries('cat-orange')!.furImage).toBe('assets/content/cat/orange/fur.webp');
    expect(getStyle('cat-orange-sp')!.series.id).toBe('cat-orange');
  });

  it('变体换算成版本', () => {
    expect(editionOf('daily')).toBe('daily');
    expect(editionOf('shine_silver')).toBe('shine');
    expect(editionOf('shine_gold')).toBe('shine');
    expect(editionOf('tr_base')).toBe('treasure');
    expect(editionOf('tr_one')).toBe('treasure');
  });

  it('查不到的 id 返回 undefined', () => {
    expect(getSeries('cat-nope')).toBeUndefined();
    expect(getStyle('cat-orange-99')).toBeUndefined();
  });

  it('Q 版系列缺图时路径仍按目录规则生成（第 7 阶段才放图）', () => {
    expect(getStyle('cat-sweets-01')!.style.image).toBe('assets/content/cat/sweets/01.webp');
    expect(getSeries('cat-wuxia')!.furImage).toBe('assets/content/cat/wuxia/fur.webp');
    expect(getSeries('cat-office')!.art).toBe('chibi');
  });
});

describe('宠物和商店数据', () => {
  it('每个系列一只宠物，品种不重复，默认名和专属装扮对得上', () => {
    expect(PETS.map(p => p.seriesId)).toEqual(SERIES.map(s => s.id));
    expect(new Set(PETS.map(p => p.breed)).size).toBe(PETS.length);
    for (const pet of PETS) {
      expect(getPet(pet.seriesId)).toBe(pet);
      expect(pet.defaultName.length).toBeGreaterThan(0);
      const item = getItem(pet.exclusiveItem);
      expect(item?.exclusiveFor).toBe(pet.seriesId);
      expect(item?.kind).toBe('wear');
    }
  });

  it('商品 id 不重复；衣服都有部位；专属装扮不标价', () => {
    expect(new Set(ITEMS.map(item => item.id)).size).toBe(ITEMS.length);
    for (const item of ITEMS) {
      if (item.kind === 'wear') expect(['head', 'neck', 'body']).toContain(item.slot);
      else expect(item.slot).toBeUndefined();
    }
    for (const item of ITEMS.filter(item => item.exclusiveFor)) {
      expect(ECONOMY.shop.price[item.id]).toBeUndefined();
      expect(getPet(item.exclusiveFor!)).toBeTruthy();
    }
  });

  it('每件可出售的商品都有价格；玩具和零食都有亲密度', () => {
    for (const item of sellableItems()) {
      expect(ECONOMY.shop.price[item.id]).toBeGreaterThan(0);
      if (item.kind === 'toy') expect(ECONOMY.shop.toyAffinity[item.id]).toBeGreaterThan(0);
      if (item.kind === 'snack') expect(ECONOMY.shop.snackAffinity[item.id]).toBeGreaterThan(0);
    }
    expect(ECONOMY.shop.maxPerPurchase).toBe(99);
    expect(ECONOMY.shop.maxSnackStock).toBe(999);
    expect(ECONOMY.pets.levelThresholds).toEqual([40, 120, 240, 400, 600, 850, 1150, 1500, 2000]);
  });
});
```

`tests/ui-dex.test.ts`（整文件替换）：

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
    expect(b).toMatchObject({ name: '橘猫系列', summary: '8 款 + 1 隐藏 · 每款 3 个版本', daily: { have: 7, total: 9 }, full: { have: 11, total: 27 }, badge: false, chibi: false });
    expect(dexBanner(midGame(T0), getSeries('cat-sweets')!).chibi).toBe(true);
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

`tests/ui-shell.test.ts`（整文件替换）：

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIXTURE_SAVES, fixtureKV, fixtureNow, midGame } from '../dev/fixtures';
import { getSeries } from '../src/content';
import { createNewSave } from '../src/engine/state';
import { mulberry32 } from '../src/engine/rng';
import { localDateKey } from '../src/engine/time';
import { loadSave } from '../src/save/storage';
import { validateSave } from '../src/save/schema';
import { TABS, tabOf } from '../src/ui/components/NavBar';
import { fmt, formatHours, seriesBadge, seriesShortName } from '../src/ui/model/format';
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
    expect(tabOf({ name: 'settings', back: { name: 'home' } })).toBe('home');
    expect(tabOf({ name: 'settings', back: { name: 'style', styleId: 'cat-orange-01', back: 'dex' } })).toBe('dex');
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
  it('Q 版系列角标是「Q版」，写实系列没有', () => {
    expect(seriesBadge(getSeries('cat-orange')!)).toBeNull();
    expect(seriesBadge(getSeries('cat-sweets')!)).toBe('Q版');
    expect(seriesBadge(getSeries('cat-wuxia')!)).toBe('Q版');
    expect(seriesBadge(getSeries('cat-office')!)).toBe('Q版');
  });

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

`tests/visual/cards.spec.ts`（整文件替换）：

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

test('完整画廊：47 张卡都画好，没有报错', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    // 缺图（404）是正常路径，浏览器会打印 Failed to load resource
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/dev/gallery.html');
  await expect(page.locator('.mz-card')).toHaveCount(47);
  // 等到没有一张卡还没画好（而不是只等第一张）。47 = 原来 41 张，加上 3 个 Q 版系列各一张限定卡背和一张未开出的隐藏款
  await expect(page.locator('.mz-card:not([data-ready="true"])')).toHaveCount(0);
  await expect(page.locator('.mz-card[data-state="ready"]')).toHaveCount(47);
  expect(errors).toEqual([]);
});
```

`tests/visual/open.spec.ts`（整文件替换）：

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
  await expect(page.locator('.mz-series button')).toHaveText(['橘猫', '布偶猫', '英短蓝猫', '暹罗猫', '喵喵甜品屋Q版', '喵侠传Q版', '喵喵上班族Q版']);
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

test('动物菜单盖住导航：点导航那块也只是关菜单；Esc、切页都会关掉', async ({ page }) => {
  await openApp(page, 'save=mid');
  const menu = page.getByRole('menu', { name: '动物' });
  await page.getByRole('button', { name: '猫 ▾' }).click();
  await expect(menu).toBeVisible();
  // 纱罩在导航（z 20）之上：点导航区域只会关菜单，不会切页
  expect(await page.evaluate(() => String(document.elementFromPoint(200, 800)?.classList))).toContain('mz-menu-veil');
  await page.locator('.mz-menu-veil').click({ position: { x: 200, y: 800 } });
  await expect(menu).toHaveCount(0);
  await expect(page.locator('.mz-app')).toHaveAttribute('data-route', 'open');
  // Esc 关掉
  await page.getByRole('button', { name: '猫 ▾' }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  // 菜单开着时切页（开盒页只是藏起来不卸载）：回来菜单不再开着
  await page.getByRole('button', { name: '猫 ▾' }).click();
  await expect(menu).toBeVisible();
  await page.evaluate(() => window.__mzApp!.store.go({ name: 'dex' }));
  await expect(menu).toHaveCount(0);
  await page.locator('.mz-nav [data-tab="open"]').click();
  await expect(page.locator('[data-screen="open"]')).toBeVisible();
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

test('GPU 上下文丢了：待机停在开盒页也会自己重建回 3D（不用切页）', async ({ page }) => {
  await openApp(page, 'save=mid');
  await stageReady(page);
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.mz-stage-wrap canvas.mzo-gl')!;
    canvas.dataset.old = '1';
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  // 重建后是一块新画布：旧画布的标记不在了，也没有留着 2D
  await expect(page.locator('.mz-stage-wrap canvas.mzo-gl:not([data-old])')).toHaveCount(1);
  await expect(page.locator('.mz-stage-wrap canvas[data-old]')).toHaveCount(0);
  await expect(page.locator('.mz-stage-wrap .mzo-2d')).toHaveCount(0);
  await stageReady(page);
});
```



- [ ] **Step 2: 确认测试先失败**

```powershell
npx vitest run tests/content.test.ts tests/ui-dex.test.ts tests/ui-shell.test.ts
```

预期：退出码非 0。找不到 `src/content/pets.ts` / `src/content/shop.ts`，或者 `Series` 还没有 `art`。不要改测试去迎合旧的 4 套系列。

- [ ] **Step 3: 按下面的文件写实现（整文件替换）**


`src/content/types.ts`（整文件替换）：

```ts
export type Rarity = 'n' | 'r' | 'sp';
export type BoxTier = 'basic' | 'premium' | 'deluxe';
export type Edition = 'daily' | 'shine' | 'treasure';
export type Variant = 'daily' | 'shine_silver' | 'shine_gold' | 'tr_base' | 'tr_fur' | 'tr_auto' | 'tr_one';

export interface Animal {
  id: string;
  name: string;
  status: 'live' | 'coming';
}

export interface Style {
  id: string;
  no: number;
  name: string;
  quote: string;
  rarity: Rarity;
  image: string;
  signName: string;
}

/** 写实照片 / Q 版漫画。只用于系列标签和图鉴横幅的角标，卡面绘制不读它 */
export type ArtStyle = 'photo' | 'chibi';

export interface Series {
  id: string;
  animalId: string;
  name: string;
  color: string;
  colorDark: string;
  tape: [string, string];
  furImage: string;
  styles: Style[];
  art: ArtStyle;
}

export const BOX_TIERS: readonly BoxTier[] = ['basic', 'premium', 'deluxe'];
export const EDITIONS: readonly Edition[] = ['daily', 'shine', 'treasure'];
export const VARIANTS: readonly Variant[] = ['daily', 'shine_silver', 'shine_gold', 'tr_base', 'tr_fur', 'tr_auto', 'tr_one'];
export const TIER_EDITION: Record<BoxTier, Edition> = { basic: 'daily', premium: 'shine', deluxe: 'treasure' };

export function editionOf(v: Variant): Edition {
  if (v === 'daily') return 'daily';
  return v.startsWith('shine') ? 'shine' : 'treasure';
}
```

`src/content/define.ts`（整文件替换）：

```ts
import type { ArtStyle, Rarity, Series, Style } from './types';

/** [编号或 'sp', 名字, 台词, 稀有度, 签名名字] */
export type StyleSpec = [no: number | 'sp', name: string, quote: string, rarity: Rarity, signName: string];

export interface SeriesBase {
  id: string;
  animalId: string;
  name: string;
  color: string;
  colorDark: string;
  tape: [string, string];
  art: ArtStyle;
  /** 图片目录，如 assets/content/cat/orange */
  dir: string;
}

export function defineSeries(base: SeriesBase, specs: StyleSpec[]): Series {
  const { dir, ...rest } = base;
  const styles: Style[] = specs.map(([no, name, quote, rarity, signName]) => {
    const key = no === 'sp' ? 'sp' : String(no).padStart(2, '0');
    return { id: `${base.id}-${key}`, no: no === 'sp' ? 9 : no, name, quote, rarity, signName, image: `${dir}/${key}.webp` };
  });
  return { ...rest, furImage: `${dir}/fur.webp`, styles };
}
```

`src/content/index.ts`（整文件替换）：

```ts
import { BRITISH } from './cat/british';
import { OFFICE } from './cat/office';
import { ORANGE } from './cat/orange';
import { RAGDOLL } from './cat/ragdoll';
import { SIAMESE } from './cat/siamese';
import { SWEETS } from './cat/sweets';
import { WUXIA } from './cat/wuxia';
import type { Animal, Series, Style } from './types';

export * from './types';
export * from './pets';
export * from './shop';

export const ANIMALS: readonly Animal[] = [
  { id: 'cat', name: '猫', status: 'live' },
  { id: 'dog', name: '狗', status: 'coming' },
  { id: 'smallpet', name: '小宠', status: 'coming' },
];

/** 写实系列在前，Q 版系列排在后面（宠物设计文档 §3.1） */
export const SERIES: readonly Series[] = [ORANGE, RAGDOLL, BRITISH, SIAMESE, SWEETS, WUXIA, OFFICE];

const seriesById = new Map(SERIES.map(s => [s.id, s]));
const styleById = new Map<string, { series: Series; style: Style }>();
for (const series of SERIES) for (const style of series.styles) styleById.set(style.id, { series, style });

export function getSeries(id: string): Series | undefined {
  return seriesById.get(id);
}

export function getStyle(id: string): { series: Series; style: Style } | undefined {
  return styleById.get(id);
}

export function seriesOfAnimal(animalId: string): Series[] {
  return SERIES.filter(s => s.animalId === animalId);
}
```

`src/content/pets.ts`（整文件替换）：

```ts
/** 七只宠物。id 用所属系列的 id（宠物设计文档 §4.1） */
export type BreedId = 'orange' | 'ragdoll' | 'british' | 'siamese' | 'calico' | 'lihua' | 'tuxedo';

export interface PetDef {
  seriesId: string;
  breed: BreedId;
  defaultName: string;
  /** 10 级专属装扮的商品 id，不在商店出售 */
  exclusiveItem: string;
}

export const PETS: readonly PetDef[] = [
  { seriesId: 'cat-orange', breed: 'orange', defaultName: '橘子', exclusiveItem: 'crown' },
  { seriesId: 'cat-ragdoll', breed: 'ragdoll', defaultName: '雪球', exclusiveItem: 'halo' },
  { seriesId: 'cat-british', breed: 'british', defaultName: '蓝莓', exclusiveItem: 'astro-helmet' },
  { seriesId: 'cat-siamese', breed: 'siamese', defaultName: '可可', exclusiveItem: 'top-hat' },
  { seriesId: 'cat-sweets', breed: 'calico', defaultName: '团子', exclusiveItem: 'chef-hat' },
  { seriesId: 'cat-wuxia', breed: 'lihua', defaultName: '阿狸', exclusiveItem: 'bamboo-hat' },
  { seriesId: 'cat-office', breed: 'tuxedo', defaultName: '奥利奥', exclusiveItem: 'tie' },
];

const bySeries = new Map(PETS.map(p => [p.seriesId, p]));

export function getPet(seriesId: string): PetDef | undefined {
  return bySeries.get(seriesId);
}
```

`src/content/shop.ts`（整文件替换）：

```ts
/** 宠物商店商品。价格和亲密度在 config/economy.ts（宠物设计文档 §5） */
export type Slot = 'head' | 'neck' | 'body';
export type ItemKind = 'wear' | 'toy' | 'snack';

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  /** 只有衣服有部位 */
  slot?: Slot;
  /** 专属装扮：主人的 seriesId。有这个字段的不出售 */
  exclusiveFor?: string;
}

export const ITEMS: readonly ItemDef[] = [
  { id: 'bow', name: '蝴蝶结', kind: 'wear', slot: 'head' },
  { id: 'beret', name: '贝雷帽', kind: 'wear', slot: 'head' },
  { id: 'strawberry-hat', name: '草莓帽', kind: 'wear', slot: 'head' },
  { id: 'duck-hat', name: '小黄鸭帽', kind: 'wear', slot: 'head' },
  { id: 'wizard-hat', name: '魔法帽', kind: 'wear', slot: 'head' },
  { id: 'bell-collar', name: '铃铛项圈', kind: 'wear', slot: 'neck' },
  { id: 'scarf', name: '条纹围巾', kind: 'wear', slot: 'neck' },
  { id: 'bowtie', name: '领结', kind: 'wear', slot: 'neck' },
  { id: 'pearls', name: '珍珠项链', kind: 'wear', slot: 'neck' },
  { id: 'sweater', name: '条纹毛衣', kind: 'wear', slot: 'body' },
  { id: 'raincoat', name: '小雨衣', kind: 'wear', slot: 'body' },
  { id: 'overalls', name: '背带裤', kind: 'wear', slot: 'body' },
  { id: 'cape', name: '超人披风', kind: 'wear', slot: 'body' },
  { id: 'yarn', name: '毛线球', kind: 'toy' },
  { id: 'wand', name: '逗猫棒', kind: 'toy' },
  { id: 'box', name: '纸箱', kind: 'toy' },
  { id: 'laser', name: '激光笔', kind: 'toy' },
  { id: 'tower', name: '猫爬架', kind: 'toy' },
  { id: 'fish', name: '小鱼干', kind: 'snack' },
  { id: 'stick', name: '猫条', kind: 'snack' },
  { id: 'freeze-dried', name: '冻干', kind: 'snack' },
  { id: 'can', name: '罐头', kind: 'snack' },
  { id: 'crown', name: '小国王王冠', kind: 'wear', slot: 'head', exclusiveFor: 'cat-orange' },
  { id: 'halo', name: '天使光环', kind: 'wear', slot: 'head', exclusiveFor: 'cat-ragdoll' },
  { id: 'astro-helmet', name: '宇航员头盔', kind: 'wear', slot: 'head', exclusiveFor: 'cat-british' },
  { id: 'top-hat', name: '魔术师礼帽', kind: 'wear', slot: 'head', exclusiveFor: 'cat-siamese' },
  { id: 'chef-hat', name: '主厨帽', kind: 'wear', slot: 'head', exclusiveFor: 'cat-sweets' },
  { id: 'bamboo-hat', name: '掌门斗笠', kind: 'wear', slot: 'head', exclusiveFor: 'cat-wuxia' },
  { id: 'tie', name: '总裁领带', kind: 'wear', slot: 'neck', exclusiveFor: 'cat-office' },
];

const byId = new Map(ITEMS.map(item => [item.id, item]));

export function getItem(id: string): ItemDef | undefined {
  return byId.get(id);
}

export function itemsOf(kind: ItemKind): ItemDef[] {
  return ITEMS.filter(item => item.kind === kind);
}

/** 能花钱买到的商品（专属装扮不卖） */
export function sellableItems(): ItemDef[] {
  return ITEMS.filter(item => item.exclusiveFor === undefined);
}
```

`src/content/cat/orange.ts`（整文件替换）：

```ts
import { defineSeries } from '../define';

export const ORANGE = defineSeries(
  { id: 'cat-orange', animalId: 'cat', name: '橘猫系列', color: '#F29340', colorDark: '#B8621F', tape: ['#FBD3AE', '#FDE7D2'], art: 'photo', dir: 'assets/content/cat/orange' },
  [
    [1, '揣手面包', '今天也不想动', 'n', '面包'],
    [2, '歪头杀', '你在说什么喵？', 'n', '歪歪'],
    [3, '粉肉垫击掌', '给你摸一下下', 'r', '粉肉垫'],
    [4, '伸懒腰', '伸——到天边', 'n', '懒懒'],
    [5, '抱鱼睡', '梦里全是小鱼', 'r', '抱抱'],
    [6, '毛线球', '这个球是我的', 'n', '球球'],
    [7, '晒太阳', '充电中，勿扰', 'n', '暖暖'],
    [8, '翻肚皮', '只许摸一下', 'r', '肚肚'],
    ['sp', '橘猫小国王', '整个猫窝都是朕的', 'sp', '小国王'],
  ],
);
```

`src/content/cat/ragdoll.ts`（整文件替换）：

```ts
import { defineSeries } from '../define';

export const RAGDOLL = defineSeries(
  { id: 'cat-ragdoll', animalId: 'cat', name: '布偶猫系列', color: '#E58DB0', colorDark: '#B85C82', tape: ['#F7C9DA', '#FBE3EC'], art: 'photo', dir: 'assets/content/cat/ragdoll' },
  [
    [1, '纸箱探头', '这个箱子归我了', 'n', '箱箱'],
    [2, '蓝眼凝视', '看我的眼睛', 'n', '蓝蓝'],
    [3, '毛毛围脖', '天生自带围巾', 'r', '毛毛'],
    [4, '抱抱玩偶', '抱紧就不怕', 'n', '抱抱'],
    [5, '窗边发呆', '在想晚饭吃什么', 'n', '呆呆'],
    [6, '蝴蝶结公主', '今天也是小公主', 'r', '公主'],
    [7, '洗脸脸', '要干干净净', 'n', '洗洗'],
    [8, '云朵床', '软乎乎的一天', 'r', '云云'],
    ['sp', '布偶小天使', '偷偷下凡来看你', 'sp', '小天使'],
  ],
);
```

`src/content/cat/british.ts`（整文件替换）：

```ts
import { defineSeries } from '../define';

export const BRITISH = defineSeries(
  { id: 'cat-british', animalId: 'cat', name: '英短蓝猫系列', color: '#6F93C9', colorDark: '#476A9E', tape: ['#C9D8EE', '#E3ECF7'], art: 'photo', dir: 'assets/content/cat/british' },
  [
    [1, '抬头等零食', '有小鱼干吗？', 'n', '零食'],
    [2, '圆脸包子', '我只是脸圆', 'n', '包子'],
    [3, '戴围巾', '冬天也要时髦', 'r', '围巾'],
    [4, '打哈欠', '哈——困了', 'n', '哈欠'],
    [5, '趴桌看书', '学习使我快乐', 'n', '学霸'],
    [6, '舔爪子', '认真保养中', 'r', '爪爪'],
    [7, '罐头守卫', '罐头由我守护', 'n', '守卫'],
    [8, '胖胖坐', '坐得很稳', 'r', '胖胖'],
    ['sp', '蓝猫宇航员', '下一站是猫星', 'sp', '宇航员'],
  ],
);
```

`src/content/cat/siamese.ts`（整文件替换）：

```ts
import { defineSeries } from '../define';

export const SIAMESE = defineSeries(
  { id: 'cat-siamese', animalId: 'cat', name: '暹罗猫系列', color: '#8C6A54', colorDark: '#5E4434', tape: ['#DCCBBE', '#EEE4DC'], art: 'photo', dir: 'assets/content/cat/siamese' },
  [
    [1, '小煤球脸', '脸黑心不黑', 'n', '煤球'],
    [2, '蓝宝石眼', '眼睛会说话', 'n', '宝石'],
    [3, '傲娇回头', '哼，才没看你', 'r', '傲娇'],
    [4, '钻被窝', '被窝是我的城堡', 'n', '被窝'],
    [5, '踩奶', '踩踩更好睡', 'n', '踩踩'],
    [6, '毛衣小绅士', '请叫我绅士', 'r', '绅士'],
    [7, '好奇伸爪', '这是什么呀', 'n', '好奇'],
    [8, '优雅蹲坐', '优雅，永不过时', 'r', '优雅'],
    ['sp', '暹罗小魔术师', '变出一条小鱼', 'sp', '魔术师'],
  ],
);
```

`src/content/cat/sweets.ts`（整文件替换）：

```ts
import { defineSeries } from '../define';

/** 喵喵甜品屋：日系软萌厚涂。图片第 7 阶段才有，缺图时走系列色占位 */
export const SWEETS = defineSeries(
  { id: 'cat-sweets', animalId: 'cat', name: '喵喵甜品屋', color: '#93C47D', colorDark: '#5E8F4A', tape: ['#D3E8C8', '#E8F3E2'], art: 'chibi', dir: 'assets/content/cat/sweets' },
  [
    [1, '草莓蛋糕帽', '今天的帽子能吃', 'n', '草莓'],
    [2, '偷吃奶油', '就舔一口', 'n', '奶油'],
    [3, '马卡龙塔', '一层一层叠起来', 'r', '马卡龙'],
    [4, '甜甜圈泳圈', '下水也要甜', 'n', '甜甜圈'],
    [5, '布丁弹弹', '晃一下，还在', 'n', '布丁'],
    [6, '裱花师', '这朵花是我的', 'r', '裱花'],
    [7, '舔勺子', '勺子比蛋糕好吃', 'n', '勺子'],
    [8, '蛋糕上睡着', '这里最软', 'r', '蛋糕'],
    ['sp', '三花店长', '本店今日甜度超标', 'sp', '店长'],
  ],
);
```

`src/content/cat/wuxia.ts`（整文件替换）：

```ts
import { defineSeries } from '../define';

/** 喵侠传：国风水墨 Q 版。图片第 7 阶段才有，缺图时走系列色占位 */
export const WUXIA = defineSeries(
  { id: 'cat-wuxia', animalId: 'cat', name: '喵侠传', color: '#C8553D', colorDark: '#8F3424', tape: ['#EFC4BA', '#F7E1DC'], art: 'chibi', dir: 'assets/content/cat/wuxia' },
  [
    [1, '竹林打坐', '心静自然喵', 'n', '竹林'],
    [2, '抱剑小侠', '剑比我还高', 'n', '小侠'],
    [3, '轻功踏荷', '叶子别沉', 'r', '踏荷'],
    [4, '啃包子', '走江湖也要吃饭', 'n', '包子'],
    [5, '斗笠少侠', '风大，帽先戴好', 'n', '斗笠'],
    [6, '醉拳', '没醉，是招式', 'r', '醉拳'],
    [7, '偷鱼大盗', '鱼是自己跳上来的', 'n', '偷鱼'],
    [8, '月下舞剑', '月亮看我表演', 'r', '舞剑'],
    ['sp', '狸花掌门', '掌门今天也想午睡', 'sp', '掌门'],
  ],
);
```

`src/content/cat/office.ts`（整文件替换）：

```ts
import { defineSeries } from '../define';

/** 喵喵上班族：美式粗描边卡通。图片第 7 阶段才有，缺图时走系列色占位 */
export const OFFICE = defineSeries(
  { id: 'cat-office', animalId: 'cat', name: '喵喵上班族', color: '#8E6CC8', colorDark: '#5F4396', tape: ['#D6C8EE', '#EBE3F7'], art: 'chibi', dir: 'assets/content/cat/office' },
  [
    [1, '挤地铁', '尾巴请往里收', 'n', '地铁'],
    [2, '咖啡续命', '再来一杯', 'n', '咖啡'],
    [3, 'PPT 汇报', '这一页是猫', 'r', '汇报'],
    [4, '摸鱼', '鱼在心里', 'n', '摸鱼'],
    [5, '键盘上睡觉', '键帽很暖和', 'n', '键盘'],
    [6, '加班超人', '披风是工牌', 'r', '超人'],
    [7, '午饭时间', '饭盒先打开', 'n', '午饭'],
    [8, '周五下班', '电梯等等我', 'r', '下班'],
    ['sp', '奶牛总裁', '会议取消，去睡觉', 'sp', '总裁'],
  ],
);
```

`src/config/economy.ts`（整文件替换）：

```ts
import type { BoxTier, Rarity, Variant } from '../content/types';
import type { Weighted } from '../engine/rng';

export type CheckinReward = { coins: number } | { ticket: BoxTier };
export type DailyCounter = 'opened' | 'collected' | 'brokeDown';

export interface DailyTaskDef {
  id: string;
  label: string;
  counter: DailyCounter;
  target: number;
  reward: number;
}

export interface EconomyConfig {
  boxPrice: Record<BoxTier, number>;
  rarityOdds: Weighted<Rarity>;
  /** 第 N 盒必出隐藏款 */
  pityThreshold: number;
  variantOdds: Record<BoxTier, Weighted<Variant>>;
  /** 有编号的变体及编号上限 */
  serialMax: Partial<Record<Variant, number>>;
  baseRate: Record<Rarity, number>;
  variantMultiplier: Record<Variant, number>;
  /** 按 minCards 从高到低排列 */
  seriesBonus: readonly { minCards: number; bonus: number }[];
  fullWallBonus: number;
  offlineCapHours: number;
  wall: { initialSlots: number; maxSlots: number; unlockCost: readonly number[] };
  breakdownFactor: number;
  checkin: readonly CheckinReward[];
  dailyTasks: readonly DailyTaskDef[];
  dailyAllBonus: number;
  setRewards: { dailySet: number; fullSet: number };
  newPlayer: { coins: number; tickets: Record<BoxTier, number> };
  /** 宠物亲密度、等级礼物（宠物设计文档 §4） */
  pets: {
    patAffinity: number;
    patsPerDay: number;
    snacksPerDay: number;
    firstWearAffinity: number;
    nameMaxLength: number;
    /** 升到 2–10 级需要的累计亲密度 */
    levelThresholds: readonly number[];
    /** 没有条目的等级（1 和 10）不发币、不发券 */
    levelGifts: { readonly [level: number]: { coins: number } | { ticket: BoxTier } | undefined };
    unlockLevel: { belly: number; roll: number; special: number; exclusive: number };
  };
  /** 商店价格和亲密度。键是可出售商品 id，专属装扮不在这里 */
  shop: {
    price: Readonly<Record<string, number>>;
    toyAffinity: Readonly<Record<string, number>>;
    snackAffinity: Readonly<Record<string, number>>;
    maxPerPurchase: number;
    maxSnackStock: number;
  };
}

export const ECONOMY: EconomyConfig = {
  boxPrice: { basic: 100, premium: 300, deluxe: 800 },
  rarityOdds: [['n', 0.8], ['r', 0.17], ['sp', 0.03]],
  pityThreshold: 40,
  variantOdds: {
    basic: [['daily', 1]],
    premium: [['shine_silver', 0.9], ['shine_gold', 0.1]],
    deluxe: [['tr_base', 0.75], ['tr_fur', 0.12], ['tr_auto', 0.12], ['tr_one', 0.01]],
  },
  serialMax: { shine_gold: 50, tr_fur: 25, tr_auto: 25, tr_one: 1 },
  baseRate: { n: 10, r: 30, sp: 80 },
  variantMultiplier: { daily: 1, shine_silver: 2, shine_gold: 3, tr_base: 4, tr_fur: 6, tr_auto: 6, tr_one: 10 },
  seriesBonus: [{ minCards: 4, bonus: 0.2 }, { minCards: 3, bonus: 0.1 }],
  fullWallBonus: 0.1,
  offlineCapHours: 8,
  // 注意：改 initialSlots / maxSlots 会改变存档格式（slots 长度、unlocked 范围），
  // 必须同时在 src/save/migrate.ts 加一步迁移并把 SAVE_VERSION 加一，否则旧存档校验不通过
  wall: { initialSlots: 6, maxSlots: 12, unlockCost: [2000, 5000, 10000, 20000, 40000, 80000] },
  breakdownFactor: 2,
  checkin: [{ coins: 100 }, { coins: 150 }, { coins: 200 }, { coins: 250 }, { coins: 300 }, { coins: 400 }, { ticket: 'premium' }],
  dailyTasks: [
    { id: 'open3', label: '开 3 个盒子', counter: 'opened', target: 3, reward: 100 },
    { id: 'collect1', label: '收取展示墙 1 次', counter: 'collected', target: 1, reward: 50 },
    { id: 'breakdown1', label: '分解 1 张重复卡', counter: 'brokeDown', target: 1, reward: 50 },
  ],
  dailyAllBonus: 150,
  setRewards: { dailySet: 500, fullSet: 5000 },
  newPlayer: { coins: 600, tickets: { basic: 3, premium: 0, deluxe: 0 } },
  pets: {
    patAffinity: 5,
    patsPerDay: 3,
    snacksPerDay: 3,
    firstWearAffinity: 10,
    nameMaxLength: 8,
    levelThresholds: [40, 120, 240, 400, 600, 850, 1150, 1500, 2000],
    levelGifts: {
      2: { coins: 100 },
      3: { ticket: 'basic' },
      4: { coins: 300 },
      5: { ticket: 'premium' },
      6: { coins: 600 },
      7: { ticket: 'premium' },
      8: { coins: 1000 },
      9: { ticket: 'deluxe' },
    },
    unlockLevel: { belly: 5, roll: 7, special: 10, exclusive: 10 },
  },
  shop: {
    price: {
      bow: 300, beret: 600, 'strawberry-hat': 900, 'duck-hat': 1200, 'wizard-hat': 1800,
      'bell-collar': 200, scarf: 500, bowtie: 700, pearls: 1500,
      sweater: 800, raincoat: 1000, overalls: 1300, cape: 2000,
      yarn: 300, wand: 600, box: 1000, laser: 1500, tower: 3000,
      fish: 20, stick: 50, 'freeze-dried': 100, can: 180,
    },
    toyAffinity: { yarn: 8, wand: 10, box: 12, laser: 15, tower: 20 },
    snackAffinity: { fish: 5, stick: 12, 'freeze-dried': 25, can: 45 },
    maxPerPurchase: 99,
    maxSnackStock: 999,
  },
};
```

`src/ui/model/format.ts`（整文件替换）：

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

/** Q 版系列在标签和图鉴横幅上的角标；写实系列没有 */
export function seriesBadge(series: Pick<Series, 'art'>): string | null {
  return series.art === 'chibi' ? 'Q版' : null;
}
```

`src/ui/model/dex.ts`（整文件替换）：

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
  /** Q 版系列在横幅上标「Q版」 */
  chibi: boolean;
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
    chibi: series.art === 'chibi',
  };
}
```

`src/ui/screens/DexScreen.tsx`（整文件替换）：

```tsx
import { CardView } from '../../cards/CardView';
import { cardFace, type CardFace } from '../../cards/face';
import { getSeries } from '../../content';
import type { Series } from '../../content/types';
import { boxesUntilPity } from '../../engine/gacha';
import { AnimalSwitch } from '../components/AnimalSwitch';
import { SeriesTabs } from '../components/SeriesTabs';
import { seriesBadge } from '../model/format';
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
        {b.chibi && <i class="mz-dex-badge q">Q版</i>}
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
        <SeriesTabs badgeOf={seriesBadge} />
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

`src/ui/screens/dex.css`（整文件替换）：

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
.mz-dex-badge.q {
  color: #fff;
  background: #7A4FD0;
  box-shadow: none;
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

`src/ui/screens/open/OpenScreen.tsx`（整文件替换）：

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
import { seriesBadge } from '../../model/format';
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
  const { game, seriesId, immersive } = useSnapshot();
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
        onVisibility: cb => watchAppVisibility(cb),
        onChange: () => rerender(n => n + 1),
      }),
    [],
  );
  useEffect(() => () => flow.dispose(), [flow]);
  const { phase, result } = flow;
  const idle = phase === 'idle';
  const series = getSeries(seriesId)!;

  // 放上展示墙的连点锁：派发在路上时按钮置灰（placing 给结果页），换一张结果卡时复位
  const [placing, setPlacing] = useState(false);
  const placingRef = useRef(false);
  useEffect(() => {
    placingRef.current = false;
    setPlacing(false);
  }, [result]);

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

  // GPU 上下文丢过（舞台自己退到了 2D）：待机时回到开盒页、App 回到前台、或刚收到丢失事件（lostAt 变了），
  // 都重建一次试着回到 3D；正在开盒时丢了不动，等回到待机再重建
  const [shownAt, setShownAt] = useState(0);
  useEffect(() => watchAppVisibility(visible => visible && setShownAt(n => n + 1)), []);
  useEffect(() => {
    if (active && idle && ctl.lost()) ctl.rebuild();
  }, [active, shownAt, idle, ctl.lostAt]);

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
    if (!result || placingRef.current) return;
    const slot = firstEmptySlot(store.snapshot.game);
    if (slot === null) {
      flow.close();
      store.go({ name: 'wall' });
      store.toast('展示墙没有空格了，先取下一张或解锁新格子');
      return;
    }
    // 派发在路上时先锁住（第二次点击直接忽略）：不然第二下会撞上「这张卡在展示墙上」
    placingRef.current = true;
    setPlacing(true);
    const r = await store.dispatch({ type: 'placeOnWall', slot, cardId: result.card.id });
    if (r.ok) store.toast(`已放上展示墙第 ${slot + 1} 格`);
    else {
      placingRef.current = false;
      setPlacing(false);
    }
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
      {/* 沉浸（开盒动画、结果页）时开盒页的控件已经收走，键盘和读屏也进不来 */}
      <div class="mz-open-ui" inert={immersive || undefined}>
        <TopBar title="开盒" sub={<AnimalSwitch inactive={!active || immersive} />} />
        <div class="mz-open-tabs">
          <SeriesTabs badgeOf={seriesBadge} />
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
          placing={placing}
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



- [ ] **Step 4: 跑测试**

```powershell
npm test
```

预期：`Tests  626 passed`。忽略 `npm warn Unknown env config "devdir"`。

```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```

预期：133 passed。这一步不要加新的截图。跑之前确认 5287、5288 没有在听。

- [ ] **Step 5: 提交**

```powershell
git add -- src/content/types.ts src/content/define.ts src/content/index.ts src/content/pets.ts src/content/shop.ts src/content/cat/orange.ts src/content/cat/ragdoll.ts src/content/cat/british.ts src/content/cat/siamese.ts src/content/cat/sweets.ts src/content/cat/wuxia.ts src/content/cat/office.ts src/config/economy.ts src/ui/model/format.ts src/ui/model/dex.ts src/ui/screens/DexScreen.tsx src/ui/screens/dex.css src/ui/screens/open/OpenScreen.tsx tests/content.test.ts tests/ui-dex.test.ts tests/ui-shell.test.ts tests/visual/cards.spec.ts tests/visual/open.spec.ts
git commit -m "feat: 加上三套 Q 版系列和宠物商店数据"
git status --short
```

预期：提交成功。`git status --short` 没有输出（`graphify-out/` 如果本来就在，不要 add 它）。

---

### Task 2: 存档升到第 2 版，并从第 1 版迁移

**Files:**
- Modify: `src/engine/state.ts`、`src/save/migrate.ts`、`src/save/schema.ts`、`tests/save.test.ts`
- Create: `src/engine/pets.ts`（这一任务只放名字。亲密度在 Task 3 换成完整文件）

**Interfaces:**
- Consumes: `normalizePetName`（本任务）、`getItem`（Task 1）、`createNewSave`。
- Produces:
  - `SAVE_VERSION = 2`。`emptyPets(date)`。`PetsState`、`PetState`、`PetDayCount`。
  - `graphemeLength`、`normalizePetName`。空串或超过 8 个字素返回 `null`。
  - `MIGRATIONS[1]`：展开旧字段，`pets: emptyPets(旧的 daily.date 或 '1970-01-01')`，`version: 2`。
  - `validateSave` 要求 `petsOk`。未来版本测试从「版本 2」改成「版本 3」，因为 2 现在是当前版本。

- [ ] **Step 1: 先替换 `tests/save.test.ts`**

原来把 `version: 2` 当成「来自更新的版本」。现在 2 是当前版本，那种档要写成 3。自定义迁移链如果只有第 0 步，`migrate` 在 `SAVE_VERSION === 2` 时会返回 `null`，测试里要补上 `1: old => ({ ...old, version: 2 })`。


`tests/save.test.ts`（整文件替换）：

```ts
import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../src/config/economy';
import { emptyPets, type PetState, type SaveState } from '../src/engine/state';
import { migrate } from '../src/save/migrate';
import { validateSave } from '../src/save/schema';
import { BACKUP_KEY, MAIN_KEY, RECOVERY_KEY, loadSave, memoryKV, writeSave, type KV } from '../src/save/storage';
import { T0, card, days, freshState } from './helpers';

describe('存档校验', () => {
  it('新存档和带卡的存档合法', () => {
    expect(validateSave(freshState())).toBe(true);
    expect(validateSave(freshState({ cards: [card('cat-orange-01', 'shine_gold', { serial: 7 })] }))).toBe(true);
  });

  it('缺字段、类型错、未知变体都不合法', () => {
    const { coins: _drop, ...noCoins } = freshState();
    expect(validateSave(noCoins)).toBe(false);
    expect(validateSave({ ...freshState(), coins: '600' })).toBe(false);
    expect(validateSave(freshState({ cards: [{ ...card('cat-orange-01'), variant: 'holo' as never }] }))).toBe(false);
    expect(validateSave(null)).toBe(false);
    expect(validateSave([])).toBe(false);
  });
});

describe('存档校验：展示墙形状与款式', () => {
  const withWallPatch = (patch: Partial<SaveState['wall']>) => {
    const s = freshState();
    return freshState({ wall: { ...s.wall, ...patch } });
  };

  it('展示墙格子数组短于上限不合法', () => {
    const s = freshState();
    expect(validateSave(withWallPatch({ slots: s.wall.slots.slice(0, ECONOMY.wall.maxSlots - 1) }))).toBe(false);
  });

  it('已解锁格数低于初始值不合法', () => {
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.initialSlots - 1 }))).toBe(false);
  });

  it('已解锁格数高于上限不合法', () => {
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.maxSlots + 1 }))).toBe(false);
  });

  it('已解锁格数不是整数不合法', () => {
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.initialSlots + 0.5 }))).toBe(false);
  });

  it('已解锁格数在初始值与上限之间（含边界）合法', () => {
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.initialSlots }))).toBe(true);
    expect(validateSave(withWallPatch({ unlocked: ECONOMY.wall.maxSlots }))).toBe(true);
  });

  it('卡片的款式不存在时不合法', () => {
    expect(validateSave(freshState({ cards: [card('cat-orange-99')] }))).toBe(false);
  });
});

describe('存档校验：签到与日期', () => {
  const withCheckin = (patch: Partial<SaveState['checkin']>) => freshState({ checkin: { ...freshState().checkin, ...patch } });
  const withDaily = (patch: Partial<SaveState['daily']>) => freshState({ daily: { ...freshState().daily, ...patch } });

  it('签到下标必须是非负整数，不设上限', () => {
    expect(validateSave(withCheckin({ dayIndex: -1 }))).toBe(false);
    expect(validateSave(withCheckin({ dayIndex: 1.5 }))).toBe(false);
    expect(validateSave(withCheckin({ dayIndex: 7 }))).toBe(true);
    expect(validateSave(withCheckin({ dayIndex: 0 }))).toBe(true);
  });

  it('每日日期必须是 YYYY-MM-DD', () => {
    expect(validateSave(withDaily({ date: 'x' }))).toBe(false);
    expect(validateSave(withDaily({ date: '2026-11-30' }))).toBe(true);
    expect(validateSave(withDaily({ date: '2026/11/30' }))).toBe(false);
  });

  it('上次签到日期为 null 或 YYYY-MM-DD', () => {
    expect(validateSave(withCheckin({ lastDate: null }))).toBe(true);
    expect(validateSave(withCheckin({ lastDate: '2026-11-30' }))).toBe(true);
    expect(validateSave(withCheckin({ lastDate: 'yesterday' }))).toBe(false);
  });
});

describe('存档校验：引用完整性与非负数', () => {
  const slotsWith = (entries: Record<number, string | null>) => {
    const slots = freshState().wall.slots.slice();
    for (const [i, id] of Object.entries(entries)) slots[Number(i)] = id;
    return slots;
  };
  const stateWithSlots = (cards: SaveState['cards'], entries: Record<number, string | null>, extra: Partial<SaveState> = {}) => {
    const base = freshState();
    return freshState({ cards, wall: { ...base.wall, slots: slotsWith(entries) }, ...extra });
  };

  it('卡片 id 重复不合法', () => {
    const a = card('cat-orange-01', 'daily', { id: 'dup' });
    const b = card('cat-orange-02', 'daily', { id: 'dup' });
    expect(validateSave(freshState({ cards: [a, b] }))).toBe(false);
  });

  it('nextCardId 必须是 ≥ 1 的整数', () => {
    expect(validateSave(freshState({ nextCardId: 0 }))).toBe(false);
    expect(validateSave(freshState({ nextCardId: 1.5 }))).toBe(false);
    expect(validateSave(freshState({ nextCardId: 1 }))).toBe(true);
  });

  it('形如 c<n> 的卡片 id 其编号必须小于 nextCardId', () => {
    const c3 = card('cat-orange-01', 'daily', { id: 'c3' });
    expect(validateSave(freshState({ cards: [c3], nextCardId: 3 }))).toBe(false);
    expect(validateSave(freshState({ cards: [c3], nextCardId: 4 }))).toBe(true);
  });

  it('未解锁格里放了卡不合法', () => {
    const a = card('cat-orange-01');
    expect(validateSave(stateWithSlots([a], { [ECONOMY.wall.initialSlots]: a.id }))).toBe(false);
    expect(validateSave(stateWithSlots([a], { [ECONOMY.wall.initialSlots - 1]: a.id }))).toBe(true);
  });

  it('同一张卡占两格不合法', () => {
    const a = card('cat-orange-01');
    expect(validateSave(stateWithSlots([a], { 0: a.id, 1: a.id }))).toBe(false);
  });

  it('展示墙格子指向不存在的卡不合法', () => {
    expect(validateSave(stateWithSlots([], { 0: 'ghost' }))).toBe(false);
  });

  it('金币、券、保底计数、bank、每日计数为负数不合法', () => {
    const s = freshState();
    expect(validateSave(freshState({ coins: -1 }))).toBe(false);
    expect(validateSave(freshState({ tickets: { ...s.tickets, premium: -1 } }))).toBe(false);
    expect(validateSave(freshState({ pity: { 'cat-orange': -1 } }))).toBe(false);
    expect(validateSave(freshState({ wall: { ...s.wall, bank: -0.5 } }))).toBe(false);
    for (const k of ['opened', 'collected', 'brokeDown'] as const) {
      expect(validateSave(freshState({ daily: { ...s.daily, [k]: -1 } }))).toBe(false);
    }
    expect(validateSave(freshState({ coins: 0, pity: { 'cat-orange': 0 } }))).toBe(true);
  });
});

describe('版本迁移', () => {
  it('当前版本直接通过', () => {
    expect(migrate(freshState())).toEqual(freshState());
  });

  it('更高版本、缺版本号、非对象返回 null', () => {
    expect(migrate({ ...freshState(), version: 3 })).toBeNull();
    const { version: _v, ...noVersion } = freshState();
    expect(migrate(noVersion)).toBeNull();
    expect(migrate('save')).toBeNull();
  });

  it('按迁移表逐级升级', () => {
    const { settings: _s, ...v0 } = { ...freshState(), version: 0 };
    const migrations = {
      0: (old: Record<string, unknown>) => ({ ...old, version: 1, settings: { haptics: true, skipAnimation: false } }),
      1: (old: Record<string, unknown>) => ({ ...old, version: 2 }),
    };
    expect(migrate(v0, migrations)).toEqual(freshState());
    expect(migrate(v0, {})).toBeNull();
    expect(migrate(v0, { 0: migrations[0] })).toBeNull();
  });
});

describe('存档读写', () => {
  it('没有存档时新开一局', async () => {
    const r = await loadSave(memoryKV(), T0);
    expect(r).toMatchObject({ source: 'new', corrupted: false, mainProblem: null });
    expect(r.state.coins).toBe(600);
    expect(r.state.tickets.basic).toBe(3);
  });

  it('写入后读回主存档；第二次写入把上一份转为备份', async () => {
    const kv = memoryKV();
    const a = freshState({ coins: 111 }), b = freshState({ coins: 222 });
    await writeSave(kv, a);
    await writeSave(kv, b);
    expect(JSON.parse(kv.data[BACKUP_KEY]!).coins).toBe(111);
    expect(kv.data[RECOVERY_KEY]).toBeUndefined();
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'main', corrupted: false, mainProblem: null });
    expect(r.state.coins).toBe(222);
  });

  it('主存档损坏时读备份', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify(freshState({ coins: 333 })) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'backup', corrupted: true, mainProblem: 'invalid' });
    expect(r.state.coins).toBe(333);
  });

  it('主存档和备份都坏时新开一局并标记损坏', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify({ version: 1 }) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'invalid' });
  });

  it('主存档损坏时写入不覆盖好的备份', async () => {
    const good = JSON.stringify(freshState({ coins: 444 }));
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: good });
    await writeSave(kv, freshState({ coins: 555 }));
    expect(kv.data[BACKUP_KEY]).toBe(good);
    expect(JSON.parse(kv.data[MAIN_KEY]!).coins).toBe(555);
  });
});

describe('恢复位：保存无法采用的存档', () => {
  /** 包一层 KV：listed 里每个 key 的第一次 get 抛错，之后交给内层 */
  function firstGetThrows(inner: KV, keys: string[]): KV {
    const pending = new Set(keys);
    return {
      get: key => {
        if (pending.delete(key)) return Promise.reject(new Error('存储暂时不可用'));
        return inner.get(key);
      },
      set: (key, value) => inner.set(key, value),
    };
  }
  const futureBlob = (coins: number) => JSON.stringify({ ...freshState({ coins }), version: 3 });

  it('读取出错后新开一局，真实存档在两次写入后仍保存在恢复位', async () => {
    const realMain = JSON.stringify(freshState({ coins: 4321 }));
    const inner = memoryKV({ [MAIN_KEY]: realMain, [BACKUP_KEY]: JSON.stringify(freshState({ coins: 1234 })) });
    const kv = firstGetThrows(inner, [MAIN_KEY, BACKUP_KEY]);
    const r = await loadSave(kv, T0 + days(1));
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'read_error' });
    await writeSave(kv, r.state);
    expect(inner.data[RECOVERY_KEY]).toBe(realMain);
    expect(JSON.parse(inner.data[BACKUP_KEY]!).coins).toBe(1234);
    await writeSave(kv, r.state);
    expect(inner.data[RECOVERY_KEY]).toBe(realMain);
    expect(JSON.parse(inner.data[BACKUP_KEY]!).createdAt).toBe(T0 + days(1));
    expect(JSON.parse(inner.data[MAIN_KEY]!).createdAt).toBe(T0 + days(1));
  });

  it('更高版本的主存档：mainProblem 为 future_version，写入前保存到恢复位', async () => {
    const kv = memoryKV({ [MAIN_KEY]: futureBlob(999), [BACKUP_KEY]: futureBlob(999) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'future_version' });
    await writeSave(kv, r.state);
    await writeSave(kv, r.state);
    const saved = JSON.parse(kv.data[RECOVERY_KEY]!);
    expect(saved.version).toBe(3);
    expect(saved.coins).toBe(999);
  });

  it('结构完整但校验不通过的主存档进恢复位', async () => {
    const s = freshState();
    const broken = JSON.stringify({ ...s, wall: { ...s.wall, slots: s.wall.slots.slice(0, ECONOMY.wall.maxSlots - 1) } });
    const kv = memoryKV({ [MAIN_KEY]: broken });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'invalid' });
    await writeSave(kv, r.state);
    expect(kv.data[RECOVERY_KEY]).toBe(broken);
    expect(kv.data[BACKUP_KEY]).toBeUndefined();
  });

  it('无法解析的垃圾不进恢复位', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops' });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'invalid' });
    await writeSave(kv, r.state);
    expect(kv.data[RECOVERY_KEY]).toBeUndefined();
  });

  it('恢复位只写一次', async () => {
    const kv = memoryKV({ [RECOVERY_KEY]: 'X', [MAIN_KEY]: futureBlob(5) });
    await writeSave(kv, freshState({ coins: 42 }));
    expect(kv.data[RECOVERY_KEY]).toBe('X');
    expect(JSON.parse(kv.data[MAIN_KEY]!).coins).toBe(42);
  });

  it('另一局的有效主存档进恢复位且不轮转', async () => {
    const old = JSON.stringify(freshState({ createdAt: T0 - days(10), coins: 5 }));
    const kv = memoryKV({ [MAIN_KEY]: old });
    await writeSave(kv, freshState());
    expect(kv.data[RECOVERY_KEY]).toBe(old);
    expect(kv.data[BACKUP_KEY]).toBeUndefined();
    expect(JSON.parse(kv.data[MAIN_KEY]!).coins).toBe(600);
  });

  it('写恢复位失败时 writeSave reject 且不覆盖主存档', async () => {
    const blob = futureBlob(7);
    const inner = memoryKV({ [MAIN_KEY]: blob });
    const kv: KV = {
      get: key => inner.get(key),
      set: (key, value) => (key === RECOVERY_KEY ? Promise.reject(new Error('写恢复位失败')) : inner.set(key, value)),
    };
    await expect(writeSave(kv, freshState())).rejects.toThrow('写恢复位失败');
    expect(inner.data[MAIN_KEY]).toBe(blob);
  });

  it('读恢复位失败时 writeSave reject 且不覆盖主存档', async () => {
    const blob = futureBlob(7);
    const inner = memoryKV({ [MAIN_KEY]: blob });
    const kv: KV = {
      get: key => (key === RECOVERY_KEY ? Promise.reject(new Error('读恢复位失败')) : inner.get(key)),
      set: (key, value) => inner.set(key, value),
    };
    await expect(writeSave(kv, freshState())).rejects.toThrow('读恢复位失败');
    expect(inner.data[MAIN_KEY]).toBe(blob);
  });
});

describe('存储异常', () => {
  const boom = () => Promise.reject(new Error('存储不可用'));

  it('读主存档抛错时读备份并标记损坏', async () => {
    const inner = memoryKV({ [BACKUP_KEY]: JSON.stringify(freshState({ coins: 666 })) });
    const kv: KV = {
      get: key => (key === MAIN_KEY ? boom() : inner.get(key)),
      set: (key, value) => inner.set(key, value),
    };
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'backup', corrupted: true, mainProblem: 'read_error' });
    expect(r.state.coins).toBe(666);
  });

  it('读取始终抛错时新开一局并标记损坏，且不 reject', async () => {
    const kv: KV = { get: boom, set: async () => {} };
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true, mainProblem: 'read_error' });
    expect(r.state.coins).toBe(600);
  });

  it('写入抛错时 writeSave reject', async () => {
    const inner = memoryKV();
    const kv: KV = { get: key => inner.get(key), set: boom };
    await expect(writeSave(kv, freshState())).rejects.toThrow('存储不可用');
  });

  it('读当前主存档抛错时跳过备份轮转，仍写入主存档', async () => {
    const inner = memoryKV({ [MAIN_KEY]: JSON.stringify(freshState({ coins: 1 })) });
    const kv: KV = { get: boom, set: (key, value) => inner.set(key, value) };
    await writeSave(kv, freshState({ coins: 777 }));
    expect(JSON.parse(inner.data[MAIN_KEY]!).coins).toBe(777);
    expect(inner.data[BACKUP_KEY]).toBeUndefined();
  });
});

function pet(extra: Partial<PetState> = {}): PetState {
  return {
    seriesId: 'cat-orange',
    name: '橘子',
    affinity: 0,
    giftedLevel: 1,
    outfit: { head: null, neck: null, body: null },
    worn: [],
    adoptedAt: T0,
    ...extra,
  };
}

/** 在一份合法新存档上换掉 pets */
function withPets(pets: SaveState['pets']): SaveState {
  return freshState({ pets });
}

describe('存档第 2 版', () => {
  const empty = () => freshState().pets;

  it('第 1 版迁移补上空的 pets，保留 createdAt 和全部旧字段', () => {
    const current = freshState({ coins: 42, createdAt: T0 - 1000, cards: [card('cat-orange-01')], rewards: { dailySet: ['cat-orange'], fullSet: [] } });
    const { pets: _drop, ...rest } = current;
    const v1 = { ...rest, version: 1 };
    expect(migrate(v1)).toEqual({ ...current, pets: emptyPets(current.daily.date) });
    expect(migrate(v1)!.createdAt).toBe(T0 - 1000);
  });

  it('新存档的 pets 是空的，日期跟 daily 一样', () => {
    const s = freshState();
    expect(s.version).toBe(2);
    expect(s.pets).toEqual({ adopted: [], items: [], snacks: {}, today: { date: s.daily.date, perPet: {} } });
  });

  it('合法的宠物、已买物品、零食和当日次数能通过', () => {
    const ok = withPets({
      ...empty(),
      adopted: [pet({ outfit: { head: 'bow', neck: null, body: null }, worn: ['bow'] }), pet({ seriesId: 'cat-sweets', name: '团子', outfit: { head: 'chef-hat', neck: null, body: null } })],
      items: ['bow', 'yarn'],
      snacks: { fish: 1, can: 999 },
      today: { date: freshState().daily.date, perPet: { 'cat-orange': { pats: 3, snacks: 0, toys: ['yarn'] } } },
    });
    expect(validateSave(ok)).toBe(true);
    expect(validateSave(freshState({ pets: undefined as never }))).toBe(false);
  });

  it('拦住坏宠物：未知 id、重复、名字、亲密度、等级', () => {
    const base = empty();
    expect(validateSave(withPets({ ...base, adopted: [pet({ seriesId: 'cat-nope' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet(), pet()] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '   ' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '一二三四五六七八九' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '橘子 ' })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ name: '🐱' })] }))).toBe(true);
    expect(validateSave(withPets({ ...base, adopted: [pet({ affinity: -1 })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ affinity: 1.5 })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ giftedLevel: 0 })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ giftedLevel: 11 })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ giftedLevel: 1.2 })] }))).toBe(false);
    // 等级和亲密度对不上仍然合法
    expect(validateSave(withPets({ ...base, adopted: [pet({ affinity: 0, giftedLevel: 10 })] }))).toBe(true);
  });

  it('拦住坏穿戴：未知衣服、部位不对、没买、别人的专属', () => {
    const base = empty();
    const dress = (outfit: PetState['outfit'], items: string[] = [], seriesId = 'cat-orange') =>
      withPets({ ...base, items, adopted: [pet({ seriesId, outfit })] });
    expect(validateSave(dress({ head: 'nope', neck: null, body: null }))).toBe(false);
    expect(validateSave(dress({ head: null, neck: 'bow', body: null }, ['bow']))).toBe(false);
    expect(validateSave(dress({ head: 'bow', neck: null, body: null }))).toBe(false);
    expect(validateSave(dress({ head: 'bow', neck: null, body: null }, ['bow']))).toBe(true);
    expect(validateSave(dress({ head: 'crown', neck: null, body: null }))).toBe(true);
    expect(validateSave(dress({ head: 'halo', neck: null, body: null }))).toBe(false);
    expect(validateSave(dress({ head: 'chef-hat', neck: null, body: null }, [], 'cat-sweets'))).toBe(true);
    expect(validateSave(withPets({ ...base, adopted: [pet({ worn: ['nope'] })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ worn: ['bow', 'bow'] })] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: [pet({ worn: ['yarn'] })] }))).toBe(false);
  });

  it('拦住坏背包、零食和当日次数', () => {
    const base = empty();
    const one = [pet()];
    expect(validateSave(withPets({ ...base, adopted: one, items: ['nope'] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, items: ['bow', 'bow'] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, items: ['crown'] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, items: ['fish'] }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { nope: 1 } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { fish: 0 } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { fish: 1000 } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { fish: 1.5 } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, snacks: { bow: 1 } }))).toBe(false);
    const today = base.today.date;
    expect(validateSave(withPets({ ...base, adopted: one, today: { date: today, perPet: { 'cat-ragdoll': { pats: 0, snacks: 0, toys: [] } } } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, today: { date: today, perPet: { 'cat-orange': { pats: -1, snacks: 0, toys: [] } } } }))).toBe(false);
    expect(validateSave(withPets({ ...base, adopted: one, today: { date: 'yesterday', perPet: {} } }))).toBe(false);
  });
});
```



- [ ] **Step 2: 确认先失败**

```powershell
npx vitest run tests/save.test.ts
```

预期：退出码非 0。`SAVE_VERSION` 仍是 1，或者没有 `pets`。

- [ ] **Step 3: 写实现**

`src/engine/pets.ts` 先只放名字两个函数。`schema.ts` 用下面这一版：`isStrArr` 不是类型谓词，循环前要 `const worn = pet.worn as string[]`。排练时这一行是画宠物那个提交才补上的，少了它 `npm run typecheck` 会报 `pet.worn` 是 `unknown`。计划直接给出能过 typecheck 的文件。


`src/engine/state.ts`（整文件替换）：

```ts
import type { Slot } from '../content/shop';
import type { BoxTier, Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import { localDateKey } from './time';

export const SAVE_VERSION = 2 as const;

export interface CardInstance {
  id: string;
  styleId: string;
  variant: Variant;
  serial?: number;
  obtainedAt: number;
}

export interface WallState {
  unlocked: number;
  /** 长度恒为 ECONOMY.wall.maxSlots，未放卡为 null */
  slots: (string | null)[];
  bank: number;
  lastTick: number;
}

export interface DailyState {
  date: string;
  opened: number;
  collected: number;
  brokeDown: number;
  claimed: string[];
}

export interface PetState {
  /** 宠物 id，等于系列 id */
  seriesId: string;
  name: string;
  /** 累计亲密度，只增不减 */
  affinity: number;
  /** 已发过礼物的最高等级，领养时为 1 */
  giftedLevel: number;
  outfit: Record<Slot, string | null>;
  /** 穿过的衣服 id，首次穿戴加成用 */
  worn: string[];
  adoptedAt: number;
}

export interface PetDayCount {
  pats: number;
  snacks: number;
  toys: string[];
}

export interface PetsState {
  /** 按领养顺序 */
  adopted: PetState[];
  /** 已买的衣服和玩具 id */
  items: string[];
  /** 零食 id → 库存；为 0 时不保留这个键 */
  snacks: Record<string, number>;
  today: { date: string; perPet: Record<string, PetDayCount> };
}

export function emptyPets(date: string): PetsState {
  return { adopted: [], items: [], snacks: {}, today: { date, perPet: {} } };
}

export interface SaveState {
  version: typeof SAVE_VERSION;
  createdAt: number;
  coins: number;
  tickets: Record<BoxTier, number>;
  cards: CardInstance[];
  nextCardId: number;
  /** seriesId → 自上次出隐藏款以来开的盒数 */
  pity: Record<string, number>;
  wall: WallState;
  checkin: { lastDate: string | null; dayIndex: number };
  daily: DailyState;
  rewards: { dailySet: string[]; fullSet: string[] };
  cosmetics: { cardBacks: string[] };
  settings: { haptics: boolean; skipAnimation: boolean };
  pets: PetsState;
}

export function createNewSave(now: number): SaveState {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    coins: ECONOMY.newPlayer.coins,
    tickets: { ...ECONOMY.newPlayer.tickets },
    cards: [],
    nextCardId: 1,
    pity: {},
    wall: { unlocked: ECONOMY.wall.initialSlots, slots: Array(ECONOMY.wall.maxSlots).fill(null), bank: 0, lastTick: now },
    checkin: { lastDate: null, dayIndex: 0 },
    daily: { date: localDateKey(now), opened: 0, collected: 0, brokeDown: 0, claimed: [] },
    rewards: { dailySet: [], fullSet: [] },
    cosmetics: { cardBacks: [] },
    settings: { haptics: true, skipAnimation: false },
    pets: emptyPets(localDateKey(now)),
  };
}
```

`src/engine/pets.ts`（整文件替换）：

```ts
import { ECONOMY } from '../config/economy';

/** 按字素计数。一个 emoji 算一个字（宠物设计文档 §4.2） */
export function graphemeLength(text: string): number {
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
}

/**
 * 去掉首尾空白后 1–8 个字素才合法，返回去掉空白的名字。
 * 不合法（空、太长、不是字符串）返回 null。
 */
export function normalizePetName(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  const n = graphemeLength(name);
  if (n < 1 || n > ECONOMY.pets.nameMaxLength) return null;
  return name;
}
```

`src/save/migrate.ts`（整文件替换）：

```ts
import { SAVE_VERSION, emptyPets, type SaveState } from '../engine/state';
import { validateSave } from './schema';

export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/**
 * MIGRATIONS[v] 把版本 v 的存档升级到 v + 1。改存档结构时在这里加一步，并把 SAVE_VERSION 加一。
 * 迁移必须保留 createdAt：writeSave 用它区分"同一局"和"另一局"，改了会让旧主存档被误当作另一局存进恢复位。
 */
function dailyDateOf(old: Record<string, unknown>): string {
  const daily = old.daily;
  if (typeof daily === 'object' && daily !== null && !Array.isArray(daily)) {
    const date = (daily as { date?: unknown }).date;
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  }
  return '1970-01-01';
}

/** 第 1 版 → 第 2 版：补上空的 pets，today.date 用存档里的 daily.date。createdAt 原样保留 */
export const MIGRATIONS: Record<number, Migration> = {
  1: old => ({ ...old, version: 2, pets: emptyPets(dailyDateOf(old)) }),
};

export function migrate(raw: unknown, migrations: Record<number, Migration> = MIGRATIONS): SaveState | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  let cur = raw as Record<string, unknown>;
  let v = cur.version;
  if (typeof v !== 'number' || v > SAVE_VERSION) return null;
  while (v < SAVE_VERSION) {
    const step = migrations[v];
    if (!step) return null;
    cur = step(cur);
    v += 1;
    if (cur.version !== v) return null;
  }
  return validateSave(cur) ? cur : null;
}
```

`src/save/schema.ts`（整文件替换）：

```ts
import { ECONOMY } from '../config/economy';
import { getStyle } from '../content';
import { getPet } from '../content/pets';
import { getItem, type Slot } from '../content/shop';
import { BOX_TIERS, VARIANTS } from '../content/types';
import { normalizePetName } from '../engine/pets';
import { SAVE_VERSION, type SaveState } from '../engine/state';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
/** 非负有限数 */
const isNonNeg = (x: unknown): x is number => isNum(x) && x >= 0;
const isStr = (x: unknown): x is string => typeof x === 'string';
const isBool = (x: unknown): x is boolean => typeof x === 'boolean';
const isStrArr = (x: unknown): boolean => Array.isArray(x) && x.every(isStr);
/** 本地日期键 YYYY-MM-DD；格式不对会让每日重置和签到的字符串比较永远失效 */
const isDateKey = (x: unknown): x is string => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isInt = (x: unknown): x is number => isNum(x) && Number.isInteger(x);
const isNonNegInt = (x: unknown): x is number => isInt(x) && x >= 0;
const SLOTS: readonly Slot[] = ['head', 'neck', 'body'];

/**
 * 宠物存档。不检查等级门槛（giftedLevel 和亲密度是否匹配、专属装扮是否满 10 级），
 * 那些只在动作里查，改门槛不会让旧存档失效。
 */
function petsOk(pets: unknown): boolean {
  if (!isObj(pets) || !Array.isArray(pets.adopted) || !isStrArr(pets.items) || !isObj(pets.snacks) || !isObj(pets.today)) return false;
  const today = pets.today;
  if (!isDateKey(today.date) || !isObj(today.perPet)) return false;
  const owned = new Set<string>();
  for (const id of pets.items as string[]) {
    if (owned.has(id)) return false;
    const item = getItem(id);
    if (!item || item.exclusiveFor || (item.kind !== 'wear' && item.kind !== 'toy')) return false;
    owned.add(id);
  }
  for (const [id, count] of Object.entries(pets.snacks)) {
    const item = getItem(id);
    if (!item || item.kind !== 'snack' || !isInt(count) || count < 1 || count > ECONOMY.shop.maxSnackStock) return false;
  }
  const adopted = new Set<string>();
  for (const pet of pets.adopted) {
    if (!petOk(pet, owned)) return false;
    const id = (pet as Obj).seriesId as string;
    if (adopted.has(id)) return false;
    adopted.add(id);
  }
  for (const [id, count] of Object.entries(today.perPet as Obj)) {
    if (!adopted.has(id) || !dayOk(count)) return false;
  }
  return true;
}

function petOk(pet: unknown, owned: Set<string>): boolean {
  if (!isObj(pet) || !isStr(pet.seriesId) || getPet(pet.seriesId) === undefined) return false;
  if (!isStr(pet.name) || normalizePetName(pet.name) !== pet.name) return false;
  if (!isNonNegInt(pet.affinity) || !isInt(pet.giftedLevel) || pet.giftedLevel < 1 || pet.giftedLevel > 10) return false;
  if (!isNum(pet.adoptedAt) || !isStrArr(pet.worn) || !isObj(pet.outfit)) return false;
  const worn = pet.worn as string[];
  const seenWorn = new Set<string>();
  for (const id of worn) {
    if (seenWorn.has(id)) return false;
    seenWorn.add(id);
    const item = getItem(id);
    if (!item || item.kind !== 'wear') return false;
  }
  for (const slot of SLOTS) {
    const id = pet.outfit[slot];
    if (id === null) continue;
    if (!isStr(id)) return false;
    const item = getItem(id);
    if (!item || item.kind !== 'wear' || item.slot !== slot) return false;
    const exclusive = item.exclusiveFor;
    if (exclusive !== undefined) {
      if (exclusive !== pet.seriesId) return false;
    } else if (!owned.has(id)) return false;
  }
  return true;
}

function dayOk(count: unknown): boolean {
  if (!isObj(count) || !isNonNegInt(count.pats) || !isNonNegInt(count.snacks) || !isStrArr(count.toys)) return false;
  return true;
}

function isCard(c: unknown): boolean {
  return isObj(c) && isStr(c.id) && isStr(c.styleId) && getStyle(c.styleId) !== undefined && (VARIANTS as readonly unknown[]).includes(c.variant)
    && isNum(c.obtainedAt) && (c.serial === undefined || isNum(c.serial));
}

/** 卡片 id 不重复；形如 c<n> 的 id 其编号必须小于 nextCardId，否则下次开盒会生成重复 id */
function cardIdsConsistent(cards: { id: string }[], nextCardId: number): boolean {
  const seen = new Set<string>();
  for (const { id } of cards) {
    if (seen.has(id)) return false;
    seen.add(id);
    const m = /^c(\d+)$/.exec(id);
    if (m && Number(m[1]) >= nextCardId) return false;
  }
  return true;
}

/** 展示墙格子：未解锁格必须为空，格子 id 不重复且都指向存在的卡 */
function slotsConsistent(slots: (string | null)[], unlocked: number, cards: { id: string }[]): boolean {
  const ids = new Set(cards.map(c => c.id));
  const placed = new Set<string>();
  for (let i = 0; i < slots.length; i++) {
    const id = slots[i];
    if (id === null) continue;
    if (i >= unlocked || !ids.has(id!) || placed.has(id!)) return false;
    placed.add(id!);
  }
  return true;
}

export function validateSave(x: unknown): x is SaveState {
  if (!isObj(x) || x.version !== SAVE_VERSION) return false;
  const { tickets, pity, wall, checkin, daily, rewards, cosmetics, settings } = x;
  const basic = isNum(x.createdAt) && isNonNeg(x.coins) && isNum(x.nextCardId)
    && Number.isInteger(x.nextCardId) && x.nextCardId >= 1
    && isObj(tickets) && BOX_TIERS.every(t => isNonNeg(tickets[t]))
    && Array.isArray(x.cards) && x.cards.every(isCard)
    && isObj(pity) && Object.values(pity).every(isNonNeg)
    && isObj(wall) && isNum(wall.unlocked) && isNonNeg(wall.bank) && isNum(wall.lastTick)
    && Number.isInteger(wall.unlocked)
    && wall.unlocked >= ECONOMY.wall.initialSlots && wall.unlocked <= ECONOMY.wall.maxSlots
    && Array.isArray(wall.slots) && wall.slots.length === ECONOMY.wall.maxSlots && wall.slots.every(v => v === null || isStr(v))
    && isObj(checkin) && (checkin.lastDate === null || isDateKey(checkin.lastDate))
    && Number.isInteger(checkin.dayIndex) && (checkin.dayIndex as number) >= 0
    && isObj(daily) && isDateKey(daily.date) && isNonNeg(daily.opened) && isNonNeg(daily.collected) && isNonNeg(daily.brokeDown)
    && isStrArr(daily.claimed)
    && isObj(rewards) && isStrArr(rewards.dailySet) && isStrArr(rewards.fullSet)
    && isObj(cosmetics) && isStrArr(cosmetics.cardBacks)
    && isObj(settings) && isBool(settings.haptics) && isBool(settings.skipAnimation);
  if (!basic || !petsOk(x.pets)) return false;
  const cards = x.cards as { id: string }[];
  return cardIdsConsistent(cards, x.nextCardId as number)
    && slotsConsistent((wall as Obj).slots as (string | null)[], (wall as Obj).unlocked as number, cards);
}
```



- [ ] **Step 4: 跑测试**

```powershell
npm test
npm run typecheck
```

预期：`Tests  632 passed`。`tsc` 退出码 0。

- [ ] **Step 5: 提交**

```powershell
git add -- src/engine/state.ts src/engine/pets.ts src/save/migrate.ts src/save/schema.ts tests/save.test.ts
git commit -m "feat: 存档升到第 2 版，并从第 1 版迁移"
git status --short
```

预期：提交成功，工作区干净。

---

### Task 3: 领养、亲密度、换装和商店购买

**Files:**
- Modify: `src/engine/pets.ts`（换成完整文件）、`src/engine/actions.ts`、`src/ui/store.ts`
- Create: `src/engine/shop.ts`、`tests/pets-actions.test.ts`

**Interfaces:**
- Consumes: `emptyPets`、`PETS`、`ITEMS`、`ECONOMY.pets`、`ECONOMY.shop`、`begin()`（会 `rollDaily`，本任务再加 `rollPetDay`）。
- Produces: 全部是 `(state, params, ctx) => ActionResult`，先克隆再改。
  - `adoptPet`、`renamePet`、`patPet`、`feedPet`、`playWithPet`、`setOutfit`、`buyItem`。
  - `grantAffinity`、`petLevel`、`rollPetDay`、`findPet`、`petDay`、`canAdopt`。
  - `purchase(state, itemId, quantity)`。专属返回 `unknown_item`。衣服和玩具数量必须是 1。零食数量是 1～99 的整数，库存加数量不超过 999。
  - 新错误：`not_adoptable`、`already_adopted`、`bad_name`、`unknown_pet`、`daily_limit`、`no_snack`、`unknown_item`、`not_owned`、`wrong_slot`、`item_locked`、`already_owned`、`bad_quantity`。币不够仍是 `insufficient_coins`。
  - 新事件：`petAdopted`、`affinityGained`（`pat` | `snack` | `toy` | `first_wear`）、`petLevelUp`（每跨一级一条，自带 `coins` / `ticket`，不再另发 `coinsGained` / `ticketGained`）、`itemBought`。
  - 喂食先查每日上限，再查库存。两边都不满足时是 `daily_limit`（「吃饱了」），不是 `no_snack`。
  - 换装先查专属等级，再算第一次穿的加成。专属也算穿过，每只宠物每件只加一次。
  - `rollPetDay` 只在本地日期字符串变大时清空。时钟回拨不清。一次跳很多天也只清一次。
  - `updateSettings` 仍然不滚动日期。

- [ ] **Step 1: 写 `tests/pets-actions.test.ts`**


`tests/pets-actions.test.ts`（整文件替换）：

```ts
import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../src/config/economy';
import {
  adoptPet, buyItem, feedPet, patPet, playWithPet, renamePet, setOutfit, type ActionResult, type GameEvent,
} from '../src/engine/actions';
import { grantAffinity, petLevel } from '../src/engine/pets';
import { emptyPets, type SaveState } from '../src/engine/state';
import { migrate } from '../src/save/migrate';
import { localDateKey } from '../src/engine/time';
import { T0, days, freshState } from './helpers';

function ok(r: ActionResult): { state: SaveState; events: GameEvent[] } {
  if (!r.ok) throw new Error(`期望成功，实际失败：${r.error}`);
  return r;
}
const ctx = (now = T0) => ({ now, rng: () => 0 });

function ready(seriesId = 'cat-orange', coins = 100_000): SaveState {
  return freshState({ coins, rewards: { dailySet: [seriesId], fullSet: [] } });
}

function adopted(seriesId = 'cat-orange', name = '橘子'): SaveState {
  return ok(adoptPet(ready(seriesId), { seriesId, name }, ctx())).state;
}

describe('领养', () => {
  it('只有日常版集齐后能领养，只能一次，名字去掉空白', () => {
    const bare = freshState();
    expect(adoptPet(bare, { seriesId: 'cat-orange', name: '橘子' }, ctx())).toEqual({ ok: false, error: 'not_adoptable' });
    expect(adoptPet(ready(), { seriesId: 'cat-nope', name: '橘子' }, ctx())).toEqual({ ok: false, error: 'not_adoptable' });
    const before = structuredClone(ready());
    const { state, events } = ok(adoptPet(before, { seriesId: 'cat-orange', name: '  小橘  ' }, ctx()));
    expect(before.pets.adopted).toEqual([]);
    expect(state.pets.adopted).toEqual([{
      seriesId: 'cat-orange', name: '小橘', affinity: 0, giftedLevel: 1,
      outfit: { head: null, neck: null, body: null }, worn: [], adoptedAt: T0,
    }]);
    expect(events).toEqual([{ type: 'petAdopted', seriesId: 'cat-orange' }]);
    expect(adoptPet(state, { seriesId: 'cat-orange', name: '另一个' }, ctx())).toEqual({ ok: false, error: 'already_adopted' });
    expect(adoptPet(ready(), { seriesId: 'cat-orange', name: '' }, ctx())).toEqual({ ok: false, error: 'bad_name' });
    expect(adoptPet(ready(), { seriesId: 'cat-orange', name: '一二三四五六七八九' }, ctx())).toEqual({ ok: false, error: 'bad_name' });
    expect(ok(adoptPet(ready(), { seriesId: 'cat-orange', name: '🐱' }, ctx())).state.pets.adopted[0]!.name).toBe('🐱');
  });

  it('第 1 版迁移来的已集齐存档能直接领养', () => {
    const current = freshState({ rewards: { dailySet: ['cat-sweets'], fullSet: [] }, createdAt: T0 - 50 });
    const { pets: _drop, ...rest } = current;
    const migrated = migrate({ ...rest, version: 1 });
    expect(migrated).not.toBeNull();
    const { state } = ok(adoptPet(migrated!, { seriesId: 'cat-sweets', name: '团子' }, ctx()));
    expect(state.pets.adopted.map(p => p.seriesId)).toEqual(['cat-sweets']);
    expect(state.createdAt).toBe(T0 - 50);
  });

  it('改名免费，不合法的名字不改状态', () => {
    const s = adopted();
    const before = structuredClone(s);
    expect(renamePet(s, { seriesId: 'cat-nope', name: '喵' }, ctx())).toEqual({ ok: false, error: 'unknown_pet' });
    expect(renamePet(s, { seriesId: 'cat-orange', name: '   ' }, ctx())).toEqual({ ok: false, error: 'bad_name' });
    expect(s).toEqual(before);
    expect(ok(renamePet(s, { seriesId: 'cat-orange', name: '大橘' }, ctx())).state.pets.adopted[0]!.name).toBe('大橘');
  });
});

describe('亲密度', () => {
  it('摸摸 +5，每天 3 次；第四次不改状态', () => {
    let s = adopted();
    for (let i = 1; i <= 3; i++) {
      const r = ok(patPet(s, { seriesId: 'cat-orange' }, ctx()));
      s = r.state;
      expect(s.pets.adopted[0]!.affinity).toBe(5 * i);
      expect(s.pets.today.perPet['cat-orange']!.pats).toBe(i);
    }
    const before = structuredClone(s);
    expect(patPet(s, { seriesId: 'cat-orange' }, ctx())).toEqual({ ok: false, error: 'daily_limit' });
    expect(s).toEqual(before);
  });

  it('喂零食按种类加，每天 3 个，吃完删除库存；没库存是 no_snack', () => {
    let s = adopted();
    s.pets.snacks = { fish: 1, can: 2 };
    const fish = ok(feedPet(s, { seriesId: 'cat-orange', snackId: 'fish' }, ctx()));
    expect(fish.state.pets.snacks.fish).toBeUndefined();
    expect(fish.state.pets.adopted[0]!.affinity).toBe(ECONOMY.shop.snackAffinity.fish);
    expect(fish.events[0]).toEqual({ type: 'affinityGained', seriesId: 'cat-orange', amount: 5, source: 'snack' });
    s = fish.state;
    s = ok(feedPet(s, { seriesId: 'cat-orange', snackId: 'can' }, ctx())).state;
    s = ok(feedPet(s, { seriesId: 'cat-orange', snackId: 'can' }, ctx())).state;
    expect(s.pets.snacks.can).toBeUndefined();
    expect(s.pets.today.perPet['cat-orange']!.snacks).toBe(3);
    expect(feedPet(s, { seriesId: 'cat-orange', snackId: 'can' }, ctx())).toEqual({ ok: false, error: 'daily_limit' });
    const hungry = adopted();
    expect(feedPet(hungry, { seriesId: 'cat-orange', snackId: 'fish' }, ctx())).toEqual({ ok: false, error: 'no_snack' });
    expect(feedPet(hungry, { seriesId: 'cat-orange', snackId: 'bow' }, ctx())).toEqual({ ok: false, error: 'unknown_item' });
  });

  it('每个玩具每天每只宠物玩一次', () => {
    let s = adopted();
    s.pets.items = ['yarn', 'wand'];
    const once = ok(playWithPet(s, { seriesId: 'cat-orange', toyId: 'yarn' }, ctx()));
    expect(once.state.pets.adopted[0]!.affinity).toBe(8);
    expect(playWithPet(once.state, { seriesId: 'cat-orange', toyId: 'yarn' }, ctx())).toEqual({ ok: false, error: 'daily_limit' });
    expect(ok(playWithPet(once.state, { seriesId: 'cat-orange', toyId: 'wand' }, ctx())).state.pets.adopted[0]!.affinity).toBe(18);
    expect(playWithPet(once.state, { seriesId: 'cat-orange', toyId: 'box' }, ctx())).toEqual({ ok: false, error: 'not_owned' });
    expect(playWithPet(once.state, { seriesId: 'cat-orange', toyId: 'fish' }, ctx())).toEqual({ ok: false, error: 'unknown_item' });
  });

  it('跨零点重置；时间往回调不重置；往后调很多只重置一次', () => {
    let s = adopted();
    s = ok(patPet(s, { seriesId: 'cat-orange' }, ctx(T0))).state;
    s = ok(patPet(s, { seriesId: 'cat-orange' }, ctx(T0 + days(1)))).state;
    expect(s.pets.today.date).toBe(localDateKey(T0 + days(1)));
    expect(s.pets.today.perPet['cat-orange']!.pats).toBe(1);
    s = ok(patPet(s, { seriesId: 'cat-orange' }, ctx(T0))).state;
    expect(s.pets.today.date).toBe(localDateKey(T0 + days(1)));
    expect(s.pets.today.perPet['cat-orange']!.pats).toBe(2);
    s = ok(patPet(s, { seriesId: 'cat-orange' }, ctx(T0 + days(30)))).state;
    expect(s.pets.today.perPet['cat-orange']!.pats).toBe(1);
    expect(s.pets.adopted[0]!.affinity).toBe(20);
  });
});

describe('等级', () => {
  it('门槛、一次跨多级每级都发、礼物只发一次', () => {
    expect(ECONOMY.pets.levelThresholds.map((t, i) => petLevel(t))).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(petLevel(0)).toBe(1);
    expect(petLevel(39)).toBe(1);
    expect(petLevel(1999)).toBe(9);
    const s = adopted();
    const pet = s.pets.adopted[0]!;
    const ups = grantAffinity(s, pet, 2000);
    expect(ups.map(u => u.level)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(s.coins).toBe(100_000 + 100 + 300 + 600 + 1000);
    expect(s.tickets).toEqual({ basic: 4, premium: 2, deluxe: 1 });
    expect(grantAffinity(s, pet, 5)).toEqual([]);
    expect(pet.giftedLevel).toBe(10);
  });

  it('摸摸跨过 2 级时发 100 爪爪币，并且只发一次', () => {
    const s = adopted();
    s.pets.adopted[0]!.affinity = 35;
    const r = ok(patPet(s, { seriesId: 'cat-orange' }, ctx()));
    expect(r.state.pets.adopted[0]).toMatchObject({ affinity: 40, giftedLevel: 2 });
    expect(r.state.coins).toBe(100_100);
    expect(r.events).toContainEqual({ type: 'petLevelUp', seriesId: 'cat-orange', level: 2, coins: 100 });
    const again = adopted();
    again.pets.adopted[0]!.affinity = 40;
    again.pets.adopted[0]!.giftedLevel = 2;
    const r2 = ok(patPet(again, { seriesId: 'cat-orange' }, ctx()));
    expect(r2.events.some(e => e.type === 'petLevelUp')).toBe(false);
    expect(r2.state.coins).toBe(100_000);
  });

  it('专属装扮 10 级才能穿，而且只有主人能穿', () => {
    const low = adopted();
    low.pets.adopted[0]!.affinity = 1500;
    low.pets.adopted[0]!.giftedLevel = 9;
    expect(setOutfit(low, { seriesId: 'cat-orange', slot: 'head', itemId: 'crown' }, ctx())).toEqual({ ok: false, error: 'item_locked' });
    const top = adopted();
    top.pets.adopted[0]!.affinity = 2000;
    top.pets.adopted[0]!.giftedLevel = 10;
    const wore = ok(setOutfit(top, { seriesId: 'cat-orange', slot: 'head', itemId: 'crown' }, ctx()));
    expect(wore.state.pets.adopted[0]!.outfit.head).toBe('crown');
    const other = adopted('cat-sweets', '团子');
    other.pets.adopted[0]!.affinity = 2000;
    other.pets.adopted[0]!.giftedLevel = 10;
    expect(setOutfit(other, { seriesId: 'cat-sweets', slot: 'head', itemId: 'crown' }, ctx())).toEqual({ ok: false, error: 'item_locked' });
  });
});

describe('首次穿戴', () => {
  it('每只宠物每件衣服只加一次，脱下再穿不加', () => {
    let s = adopted();
    s.pets.items = ['bow', 'scarf'];
    const first = ok(setOutfit(s, { seriesId: 'cat-orange', slot: 'head', itemId: 'bow' }, ctx()));
    expect(first.state.pets.adopted[0]!.affinity).toBe(10);
    expect(first.events[0]).toEqual({ type: 'affinityGained', seriesId: 'cat-orange', amount: 10, source: 'first_wear' });
    const off = ok(setOutfit(first.state, { seriesId: 'cat-orange', slot: 'head', itemId: null }, ctx()));
    expect(off.state.pets.adopted[0]!.outfit.head).toBeNull();
    expect(off.state.pets.adopted[0]!.affinity).toBe(10);
    expect(off.events).toEqual([]);
    const again = ok(setOutfit(off.state, { seriesId: 'cat-orange', slot: 'head', itemId: 'bow' }, ctx()));
    expect(again.state.pets.adopted[0]!.affinity).toBe(10);
    const scarf = ok(setOutfit(again.state, { seriesId: 'cat-orange', slot: 'neck', itemId: 'scarf' }, ctx()));
    expect(scarf.state.pets.adopted[0]!.affinity).toBe(20);
    expect(setOutfit(s, { seriesId: 'cat-orange', slot: 'head', itemId: 'yarn' }, ctx())).toEqual({ ok: false, error: 'wrong_slot' });
    expect(setOutfit(s, { seriesId: 'cat-orange', slot: 'neck', itemId: 'bow' }, ctx())).toEqual({ ok: false, error: 'wrong_slot' });
    expect(setOutfit(adopted(), { seriesId: 'cat-orange', slot: 'head', itemId: 'bow' }, ctx())).toEqual({ ok: false, error: 'not_owned' });
  });
});

describe('购买', () => {
  it('扣币；币不够、重复买、数量和库存上限、专属装扮都不能买', () => {
    const s = freshState({ coins: 300 });
    const before = structuredClone(s);
    const bought = ok(buyItem(s, { itemId: 'bow', quantity: 1 }, ctx()));
    expect(s).toEqual(before);
    expect(bought.state.coins).toBe(0);
    expect(bought.state.pets.items).toEqual(['bow']);
    expect(bought.events).toEqual([{ type: 'itemBought', itemId: 'bow', quantity: 1, cost: 300 }]);
    expect(buyItem(bought.state, { itemId: 'bow', quantity: 1 }, ctx())).toEqual({ ok: false, error: 'already_owned' });
    expect(buyItem(freshState({ coins: 299 }), { itemId: 'bow', quantity: 1 }, ctx())).toEqual({ ok: false, error: 'insufficient_coins' });
    expect(buyItem(freshState({ coins: 10_000 }), { itemId: 'bow', quantity: 2 }, ctx())).toEqual({ ok: false, error: 'bad_quantity' });
    expect(buyItem(freshState({ coins: 10_000 }), { itemId: 'crown', quantity: 1 }, ctx())).toEqual({ ok: false, error: 'unknown_item' });
    expect(buyItem(freshState({ coins: 10_000 }), { itemId: 'nope', quantity: 1 }, ctx())).toEqual({ ok: false, error: 'unknown_item' });
    const snacks = freshState({ coins: 10_000 });
    const got = ok(buyItem(snacks, { itemId: 'fish', quantity: 99 }, ctx()));
    expect(got.state.pets.snacks.fish).toBe(99);
    expect(got.state.coins).toBe(10_000 - 20 * 99);
    const full = got.state;
    full.pets.snacks.fish = 950;
    expect(buyItem(full, { itemId: 'fish', quantity: 50 }, ctx())).toEqual({ ok: false, error: 'bad_quantity' });
    expect(ok(buyItem(full, { itemId: 'fish', quantity: 49 }, ctx())).state.pets.snacks.fish).toBe(999);
    expect(buyItem(full, { itemId: 'fish', quantity: 0 }, ctx())).toEqual({ ok: false, error: 'bad_quantity' });
    expect(buyItem(full, { itemId: 'fish', quantity: 1.5 }, ctx())).toEqual({ ok: false, error: 'bad_quantity' });
  });
});

describe('空 pets 形状', () => {
  it('emptyPets 和迁移用的是同一份空结构', () => {
    expect(emptyPets('2026-11-30')).toEqual({ adopted: [], items: [], snacks: {}, today: { date: '2026-11-30', perPet: {} } });
  });
});
```



- [ ] **Step 2: 确认先失败**

```powershell
npx vitest run tests/pets-actions.test.ts
```

预期：退出码非 0。还没有 `adoptPet` 这些导出。

- [ ] **Step 3: 写实现**

`src/engine/pets.ts` 整文件换成下面这一版（名字函数还在，后面接上等级和跨日）。`store.ts` 这一任务只加错误文案；路由和升级庆祝在 Task 6 再换一版。


`src/engine/pets.ts`（整文件替换）：

```ts
import { ECONOMY } from '../config/economy';
import { getPet } from '../content/pets';
import type { BoxTier } from '../content/types';
import type { PetDayCount, PetState, SaveState } from './state';
import { localDateKey } from './time';

/** 按字素计数。一个 emoji 算一个字（宠物设计文档 §4.2） */
export function graphemeLength(text: string): number {
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
}

/**
 * 去掉首尾空白后 1–8 个字素才合法，返回去掉空白的名字。
 * 不合法（空、太长、不是字符串）返回 null。
 */
export function normalizePetName(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  const n = graphemeLength(name);
  if (n < 1 || n > ECONOMY.pets.nameMaxLength) return null;
  return name;
}

/** 累计亲密度对应的等级（1–10）。门槛只在这里读，存档不存等级 */
export function petLevel(affinity: number): number {
  let level = 1;
  for (const threshold of ECONOMY.pets.levelThresholds) {
    if (affinity >= threshold) level += 1;
    else break;
  }
  return level;
}

export interface LevelUp {
  level: number;
  coins?: number;
  ticket?: BoxTier;
}

/**
 * 给这只宠物加亲密度，并补发跨过的每一级礼物。直接改传入的 state（调用方已克隆）。
 * 一次跨多级时每级都发；已经发过的等级（giftedLevel）不重发。
 */
export function grantAffinity(state: SaveState, pet: PetState, amount: number): LevelUp[] {
  pet.affinity += amount;
  const ups: LevelUp[] = [];
  const reached = petLevel(pet.affinity);
  while (pet.giftedLevel < reached) {
    pet.giftedLevel += 1;
    const gift = ECONOMY.pets.levelGifts[pet.giftedLevel];
    const up: LevelUp = { level: pet.giftedLevel };
    if (gift && 'coins' in gift) {
      state.coins += gift.coins;
      up.coins = gift.coins;
    } else if (gift && 'ticket' in gift) {
      state.tickets[gift.ticket] += 1;
      up.ticket = gift.ticket;
    }
    ups.push(up);
  }
  return ups;
}

/** 本地日期前进时清掉当日次数。往回调不重置，往后跳很多天也只重置一次 */
export function rollPetDay(state: SaveState, now: number): void {
  const today = localDateKey(now);
  if (today > state.pets.today.date) state.pets.today = { date: today, perPet: {} };
}

export function findPet(state: SaveState, seriesId: string): PetState | undefined {
  return state.pets.adopted.find(p => p.seriesId === seriesId);
}

/** 当日计数。没有就补一条 0（调用方已克隆） */
export function petDay(state: SaveState, seriesId: string): PetDayCount {
  const cur = state.pets.today.perPet[seriesId];
  if (cur) return cur;
  const fresh: PetDayCount = { pats: 0, snacks: 0, toys: [] };
  state.pets.today.perPet[seriesId] = fresh;
  return fresh;
}

/** 日常版已集齐、有宠物定义、还没领养过 */
export function canAdopt(state: SaveState, seriesId: string): boolean {
  return getPet(seriesId) !== undefined && state.rewards.dailySet.includes(seriesId) && findPet(state, seriesId) === undefined;
}
```

`src/engine/shop.ts`（整文件替换）：

```ts
import { ECONOMY } from '../config/economy';
import { getItem } from '../content/shop';
import type { SaveState } from './state';

export type ShopError = 'unknown_item' | 'already_owned' | 'bad_quantity' | 'insufficient_coins';

function wholeQuantity(n: number): boolean {
  return Number.isInteger(n) && n >= 1 && n <= ECONOMY.shop.maxPerPurchase;
}

/**
 * 买一件商品。直接改传入的 state（调用方已克隆）。
 * 专属装扮不出售，按未知商品拒绝。衣服和玩具数量必须是 1。
 */
export function purchase(state: SaveState, itemId: string, quantity: number): { ok: true; cost: number } | { ok: false; error: ShopError } {
  if (!wholeQuantity(quantity)) return { ok: false, error: 'bad_quantity' };
  const item = getItem(itemId);
  const price = ECONOMY.shop.price[itemId];
  if (!item || item.exclusiveFor !== undefined || price === undefined) return { ok: false, error: 'unknown_item' };
  if (item.kind === 'wear' || item.kind === 'toy') {
    if (quantity !== 1) return { ok: false, error: 'bad_quantity' };
    if (state.pets.items.includes(itemId)) return { ok: false, error: 'already_owned' };
  } else {
    const stock = state.pets.snacks[itemId] ?? 0;
    if (stock + quantity > ECONOMY.shop.maxSnackStock) return { ok: false, error: 'bad_quantity' };
  }
  const cost = price * quantity;
  if (state.coins < cost) return { ok: false, error: 'insufficient_coins' };
  state.coins -= cost;
  if (item.kind === 'snack') state.pets.snacks[itemId] = (state.pets.snacks[itemId] ?? 0) + quantity;
  else state.pets.items.push(itemId);
  return { ok: true, cost };
}
```

`src/engine/actions.ts`（整文件替换）：

```ts
import { getSeries } from '../content';
import { getPet } from '../content/pets';
import { getItem, type Slot } from '../content/shop';
import { editionOf, type BoxTier } from '../content/types';
import { ECONOMY } from '../config/economy';
import { breakdownValue, canBreakDown, grantSetRewards, ownedEditions } from './collection';
import { ALL_BONUS_ID, canCheckin, dailyTasks, nextCheckinIndex, rollDaily } from './daily';
import { rollCard } from './gacha';
import { findPet, grantAffinity, normalizePetName, petDay, petLevel, rollPetDay, type LevelUp } from './pets';
import type { Rng } from './rng';
import { purchase } from './shop';
import type { CardInstance, SaveState } from './state';
import { localDateKey } from './time';
import { tickWall } from './wall';

export interface Ctx {
  now: number;
  rng: Rng;
}

export type GameError =
  | 'unknown_series' | 'insufficient_coins' | 'no_ticket'
  | 'card_not_found' | 'card_on_wall' | 'last_copy'
  | 'slot_locked' | 'max_slots'
  | 'already_checked_in' | 'unknown_task' | 'task_not_done' | 'already_claimed'
  | 'not_adoptable' | 'already_adopted' | 'bad_name' | 'unknown_pet'
  | 'daily_limit' | 'no_snack' | 'unknown_item' | 'not_owned'
  | 'wrong_slot' | 'item_locked' | 'already_owned' | 'bad_quantity';

export type GameEvent =
  | { type: 'cardObtained'; card: CardInstance; isNew: boolean; pityTriggered: boolean }
  | { type: 'setCompleted'; seriesId: string; kind: 'daily' | 'full'; coins: number }
  | { type: 'coinsGained'; amount: number; source: 'collect' | 'breakdown' | 'checkin' | 'task' }
  | { type: 'ticketGained'; tier: BoxTier; source: 'checkin' }
  | { type: 'petAdopted'; seriesId: string }
  | { type: 'affinityGained'; seriesId: string; amount: number; source: 'pat' | 'snack' | 'toy' | 'first_wear' }
  | { type: 'petLevelUp'; seriesId: string; level: number; coins?: number; ticket?: BoxTier }
  | { type: 'itemBought'; itemId: string; quantity: number; cost: number };

export type ActionResult =
  | { ok: true; state: SaveState; events: GameEvent[] }
  | { ok: false; error: GameError };

const fail = (error: GameError): ActionResult => ({ ok: false, error });
const done = (state: SaveState, events: GameEvent[] = []): ActionResult => ({ ok: true, state, events });

function begin(state: SaveState, now: number): SaveState {
  const s = structuredClone(state);
  rollDaily(s, now);
  rollPetDay(s, now);
  return s;
}

function levelEvent(seriesId: string, up: LevelUp): GameEvent {
  const ev: Extract<GameEvent, { type: 'petLevelUp' }> = { type: 'petLevelUp', seriesId, level: up.level };
  if (up.coins !== undefined) ev.coins = up.coins;
  if (up.ticket !== undefined) ev.ticket = up.ticket;
  return ev;
}

export function openBox(state: SaveState, p: { seriesId: string; tier: BoxTier; useTicket: boolean }, ctx: Ctx): ActionResult {
  if (!getSeries(p.seriesId)) return fail('unknown_series');
  const s = begin(state, ctx.now);
  if (p.useTicket) {
    if (s.tickets[p.tier] < 1) return fail('no_ticket');
    s.tickets[p.tier] -= 1;
  } else {
    const price = ECONOMY.boxPrice[p.tier];
    if (s.coins < price) return fail('insufficient_coins');
    s.coins -= price;
  }
  const roll = rollCard(s, p.seriesId, p.tier, ctx.rng);
  const isNew = !ownedEditions(s, roll.styleId).has(editionOf(roll.variant));
  const card: CardInstance = { id: `c${s.nextCardId}`, styleId: roll.styleId, variant: roll.variant, obtainedAt: ctx.now };
  if (roll.serial !== undefined) card.serial = roll.serial;
  s.nextCardId += 1;
  s.cards.push(card);
  s.pity[p.seriesId] = roll.rarity === 'sp' ? 0 : (s.pity[p.seriesId] ?? 0) + 1;
  s.daily.opened += 1;
  const events: GameEvent[] = [{ type: 'cardObtained', card, isNew, pityTriggered: roll.pityTriggered }];
  for (const c of grantSetRewards(s, p.seriesId)) events.push({ type: 'setCompleted', ...c });
  return done(s, events);
}

export function placeOnWall(state: SaveState, p: { slot: number; cardId: string }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (p.slot < 0 || p.slot >= s.wall.unlocked) return fail('slot_locked');
  if (!s.cards.some(c => c.id === p.cardId)) return fail('card_not_found');
  if (s.wall.slots.includes(p.cardId)) return fail('card_on_wall');
  tickWall(s, ctx.now);
  s.wall.slots[p.slot] = p.cardId;
  return done(s);
}

export function removeFromWall(state: SaveState, p: { slot: number }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (p.slot < 0 || p.slot >= s.wall.unlocked) return fail('slot_locked');
  tickWall(s, ctx.now);
  s.wall.slots[p.slot] = null;
  return done(s);
}

export function unlockWallSlot(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  const { initialSlots, maxSlots, unlockCost } = ECONOMY.wall;
  if (s.wall.unlocked >= maxSlots) return fail('max_slots');
  const cost = unlockCost[s.wall.unlocked - initialSlots]!;
  if (s.coins < cost) return fail('insufficient_coins');
  tickWall(s, ctx.now);
  s.coins -= cost;
  s.wall.unlocked += 1;
  return done(s);
}

export function collectWall(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  tickWall(s, ctx.now);
  const amount = Math.floor(s.wall.bank);
  if (amount < 1) return done(s);
  s.wall.bank -= amount;
  s.coins += amount;
  s.daily.collected += 1;
  return done(s, [{ type: 'coinsGained', amount, source: 'collect' }]);
}

/**
 * 把展示墙结算到 now，无事件。App 进入后台时调用，然后存档。
 * 界面平时用 wallView(state, now) 每秒渲染，不要每秒派发动作（每个动作后都会存档）。
 */
export function settleWall(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  tickWall(s, ctx.now);
  return done(s);
}

export function breakDown(state: SaveState, p: { cardId: string }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  const card = s.cards.find(c => c.id === p.cardId);
  if (!card) return fail('card_not_found');
  if (s.wall.slots.includes(card.id)) return fail('card_on_wall');
  if (!canBreakDown(s, card)) return fail('last_copy');
  const amount = breakdownValue(card);
  s.cards = s.cards.filter(c => c.id !== card.id);
  s.coins += amount;
  s.daily.brokeDown += 1;
  return done(s, [{ type: 'coinsGained', amount, source: 'breakdown' }]);
}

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
  }
  s.tickets[reward.ticket] += 1;
  return done(s, [{ type: 'ticketGained', tier: reward.ticket, source: 'checkin' }]);
}

export function claimDailyTask(state: SaveState, p: { taskId: string }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  const task = dailyTasks(s, ctx.now).find(t => t.id === p.taskId);
  if (!task) return fail('unknown_task');
  if (task.claimed) return fail('already_claimed');
  if (!task.done) return fail('task_not_done');
  s.daily.claimed.push(task.id);
  s.coins += task.reward;
  return done(s, [{ type: 'coinsGained', amount: task.reward, source: 'task' }]);
}

export function claimDailyAllBonus(state: SaveState, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  if (s.daily.claimed.includes(ALL_BONUS_ID)) return fail('already_claimed');
  if (!dailyTasks(s, ctx.now).every(t => t.done)) return fail('task_not_done');
  s.daily.claimed.push(ALL_BONUS_ID);
  s.coins += ECONOMY.dailyAllBonus;
  return done(s, [{ type: 'coinsGained', amount: ECONOMY.dailyAllBonus, source: 'task' }]);
}

export function adoptPet(state: SaveState, p: { seriesId: string; name: string }, ctx: Ctx): ActionResult {
  if (!getPet(p.seriesId) || !state.rewards.dailySet.includes(p.seriesId)) return fail('not_adoptable');
  if (findPet(state, p.seriesId)) return fail('already_adopted');
  const name = normalizePetName(p.name);
  if (!name) return fail('bad_name');
  const s = begin(state, ctx.now);
  s.pets.adopted.push({
    seriesId: p.seriesId,
    name,
    affinity: 0,
    giftedLevel: 1,
    outfit: { head: null, neck: null, body: null },
    worn: [],
    adoptedAt: ctx.now,
  });
  return done(s, [{ type: 'petAdopted', seriesId: p.seriesId }]);
}

export function renamePet(state: SaveState, p: { seriesId: string; name: string }, ctx: Ctx): ActionResult {
  if (!findPet(state, p.seriesId)) return fail('unknown_pet');
  const name = normalizePetName(p.name);
  if (!name) return fail('bad_name');
  const s = begin(state, ctx.now);
  findPet(s, p.seriesId)!.name = name;
  return done(s);
}

export function patPet(state: SaveState, p: { seriesId: string }, ctx: Ctx): ActionResult {
  if (!findPet(state, p.seriesId)) return fail('unknown_pet');
  const s = begin(state, ctx.now);
  const day = petDay(s, p.seriesId);
  if (day.pats >= ECONOMY.pets.patsPerDay) return fail('daily_limit');
  day.pats += 1;
  const amount = ECONOMY.pets.patAffinity;
  const ups = grantAffinity(s, findPet(s, p.seriesId)!, amount);
  return done(s, [{ type: 'affinityGained', seriesId: p.seriesId, amount, source: 'pat' }, ...ups.map(up => levelEvent(p.seriesId, up))]);
}

export function feedPet(state: SaveState, p: { seriesId: string; snackId: string }, ctx: Ctx): ActionResult {
  const item = getItem(p.snackId);
  const amount = ECONOMY.shop.snackAffinity[p.snackId];
  if (!item || item.kind !== 'snack' || amount === undefined) return fail('unknown_item');
  if (!findPet(state, p.seriesId)) return fail('unknown_pet');
  const s = begin(state, ctx.now);
  const day = petDay(s, p.seriesId);
  if (day.snacks >= ECONOMY.pets.snacksPerDay) return fail('daily_limit');
  const stock = s.pets.snacks[p.snackId] ?? 0;
  if (stock < 1) return fail('no_snack');
  day.snacks += 1;
  if (stock === 1) delete s.pets.snacks[p.snackId];
  else s.pets.snacks[p.snackId] = stock - 1;
  const ups = grantAffinity(s, findPet(s, p.seriesId)!, amount);
  return done(s, [{ type: 'affinityGained', seriesId: p.seriesId, amount, source: 'snack' }, ...ups.map(up => levelEvent(p.seriesId, up))]);
}

export function playWithPet(state: SaveState, p: { seriesId: string; toyId: string }, ctx: Ctx): ActionResult {
  const item = getItem(p.toyId);
  const amount = ECONOMY.shop.toyAffinity[p.toyId];
  if (!item || item.kind !== 'toy' || amount === undefined) return fail('unknown_item');
  if (!findPet(state, p.seriesId)) return fail('unknown_pet');
  if (!state.pets.items.includes(p.toyId)) return fail('not_owned');
  const s = begin(state, ctx.now);
  const day = petDay(s, p.seriesId);
  if (day.toys.includes(p.toyId)) return fail('daily_limit');
  day.toys.push(p.toyId);
  const ups = grantAffinity(s, findPet(s, p.seriesId)!, amount);
  return done(s, [{ type: 'affinityGained', seriesId: p.seriesId, amount, source: 'toy' }, ...ups.map(up => levelEvent(p.seriesId, up))]);
}

export function setOutfit(state: SaveState, p: { seriesId: string; slot: Slot; itemId: string | null }, ctx: Ctx): ActionResult {
  const current = findPet(state, p.seriesId);
  if (!current) return fail('unknown_pet');
  if (p.slot !== 'head' && p.slot !== 'neck' && p.slot !== 'body') return fail('wrong_slot');
  if (p.itemId !== null) {
    const item = getItem(p.itemId);
    if (!item) return fail('unknown_item');
    if (item.kind !== 'wear' || item.slot !== p.slot) return fail('wrong_slot');
    if (item.exclusiveFor !== undefined) {
      if (item.exclusiveFor !== p.seriesId || petLevel(current.affinity) < ECONOMY.pets.unlockLevel.exclusive) return fail('item_locked');
    } else if (!state.pets.items.includes(p.itemId)) return fail('not_owned');
  }
  const s = begin(state, ctx.now);
  const pet = findPet(s, p.seriesId)!;
  const events: GameEvent[] = [];
  if (p.itemId !== null && !pet.worn.includes(p.itemId)) {
    pet.worn.push(p.itemId);
    const amount = ECONOMY.pets.firstWearAffinity;
    const ups = grantAffinity(s, pet, amount);
    events.push({ type: 'affinityGained', seriesId: p.seriesId, amount, source: 'first_wear' }, ...ups.map(up => levelEvent(p.seriesId, up)));
  }
  pet.outfit[p.slot] = p.itemId;
  return done(s, events);
}

export function buyItem(state: SaveState, p: { itemId: string; quantity: number }, ctx: Ctx): ActionResult {
  const s = begin(state, ctx.now);
  const bought = purchase(s, p.itemId, p.quantity);
  if (!bought.ok) return fail(bought.error);
  return done(s, [{ type: 'itemBought', itemId: p.itemId, quantity: p.quantity, cost: bought.cost }]);
}

/** 与其他动作一样返回 ActionResult（无事件）；设置不依赖时间，所以不需要 ctx，也不做每日重置 */
export function updateSettings(state: SaveState, patch: Partial<SaveState['settings']>): ActionResult {
  const s = structuredClone(state);
  s.settings = { ...s.settings, ...patch };
  return done(s);
}
```

`src/ui/store.ts`（整文件替换）：

```ts
import { SERIES } from '../content';
import type { BoxTier } from '../content/types';
import * as actions from '../engine/actions';
import type { ActionResult, Ctx, GameError, GameEvent } from '../engine/actions';
import type { Rng } from '../engine/rng';
import type { SaveState } from '../engine/state';
import { TIER_NAME } from './model/format';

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
  /** 设置页记着从哪一页进来的（完整路由，含款式详情），返回就回到那一页 */
  | { name: 'settings'; back: Route };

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
  not_adoptable: '还没集齐这个系列',
  already_adopted: '已经领养过了',
  bad_name: '名字要 1 到 8 个字',
  unknown_pet: '还没有这只宠物',
  daily_limit: '今天已经够了',
  no_snack: '零食不够了',
  unknown_item: '没有这件商品',
  not_owned: '还没买这件',
  wrong_slot: '这个部位穿不了',
  item_locked: '这件还不能穿',
  already_owned: '已经拥有了',
  bad_quantity: '数量不对',
};

const SAVE_FAILED_TEXT = '保存失败';

/** 提示条最多同时留几条；再来新的，最老的一条直接丢掉（不会等别的关了再冒出来） */
export const MAX_TOASTS = 3;

const COIN_SOURCE: Record<Extract<GameEvent, { type: 'coinsGained' }>['source'], string> = {
  collect: '收取',
  breakdown: '分解获得',
  checkin: '签到',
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
    if (!saved) this.saveFailedToast();
    const { toasts, celebrations } = feedbackFor(result.events);
    for (const text of toasts) this.toast(text);
    for (const c of celebrations) this.celebrate(c);
    return { ok: true, state: result.state, events: result.events, saved };
  }

  /** 不经过动作把当前存档写一次（启动时新开了局或换用了备份，让它成为主存档）；写失败提示「保存失败」 */
  async persist(): Promise<boolean> {
    const saved = await this.deps.save(this.latest);
    if (!saved) this.saveFailedToast();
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
    this.patch({ toasts: [...this.snap.toasts, { id: this.nextId++, text, tone }].slice(-MAX_TOASTS) });
  }

  dismissToast(id: number): void {
    this.patch({ toasts: this.snap.toasts.filter(t => t.id !== id) });
  }

  /** 排一个庆祝弹窗（集齐奖励由 dispatch 自动排；开发页也直接调） */
  celebrate(c: Omit<Celebration, 'id'>): void {
    this.patch({ celebrations: [...this.snap.celebrations, { ...c, id: this.nextId++ }] });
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

  /** 几次动作合并成一次写入、一起失败时只提示一次：已经有一条「保存失败」在显示就不再加，关掉之后再失败才会再弹 */
  private saveFailedToast(): void {
    if (!this.snap.toasts.some(t => t.text === SAVE_FAILED_TEXT)) this.toast(SAVE_FAILED_TEXT, 'error');
  }

  private patch(p: Partial<Snapshot>): void {
    this.snap = { ...this.snap, ...p };
    for (const listener of [...this.listeners]) listener();
  }
}
```



- [ ] **Step 4: 跑测试**

```powershell
npm test
npm run typecheck
```

预期：`Tests  645 passed`。`tsc` 退出码 0。

- [ ] **Step 5: 提交**

```powershell
git add -- src/engine/pets.ts src/engine/shop.ts src/engine/actions.ts src/ui/store.ts tests/pets-actions.test.ts
git commit -m "feat: 领养、亲密度、换装和商店购买"
git status --short
```

预期：提交成功，工作区干净。

---

### Task 4: 矢量宠物的动作模板和七个品种

**Files:**
- Create: `src/pets/poses.ts`、`breeds.ts`、`PetView.tsx`、`pets.css`、`tests/pets-draw.test.ts`

这一任务的 `PetView` 还不画衣服。Task 5 会整文件替换它。不要改 `src/save/schema.ts`（Task 2 已经带上 `worn` 的断言）。

**Interfaces:**
- Consumes: `BreedId`（Task 1）。
- Produces:
  - `VIEW_W = 200`、`VIEW_H = 230`、`STROKE = '#5A4036'`。
  - `POSE_IDS`：`sit`、`walk-a`、`walk-b`、`lie`、`sleep`、`eat`、`play`、`belly`、`roll`、`special`。
  - `getPose`、`poseAnchors`。锚点含 `head`、`neck`，`body` 是 `BODY_PATH`。
  - `BREEDS`、`breedLook`。`PatternKind` 和 `SpecialFx` 见文件。
  - `PetView`：`breed`、`pose`（默认 `sit`）、`facing`（默认 1）、`title`。这一任务的 props 还没有 `outfit`。根节点 `data-breed`、`data-pose`。睡觉画 Zzz。

- [ ] **Step 1: 写测试**


`tests/pets-draw.test.ts`（整文件替换）：

```ts
import { describe, expect, it } from 'vitest';
import { PETS } from '../src/content/pets';
import { BREEDS } from '../src/pets/breeds';
import { BODY_PATH, POSE_IDS, POSES, poseAnchors } from '../src/pets/poses';

describe('动作模板', () => {
  it('坐、走两帧、趴、睡、吃、玩、翻肚皮、打滚、专属，每个都有三个挂点', () => {
    expect(POSE_IDS).toEqual(['sit', 'walk-a', 'walk-b', 'lie', 'sleep', 'eat', 'play', 'belly', 'roll', 'special']);
    for (const id of POSE_IDS) {
      const anchors = poseAnchors(id);
      for (const n of [anchors.head.x, anchors.head.y, anchors.head.rot, anchors.neck.x, anchors.neck.y, anchors.neck.rot]) {
        expect(Number.isFinite(n), id).toBe(true);
      }
      expect(anchors.body, id).toBe(BODY_PATH);
      expect(anchors.body.length).toBeGreaterThan(20);
      expect(POSES[id].paws).toHaveLength(2);
      expect(POSES[id].eyes).toBeGreaterThan(0);
      expect(POSES[id].eyes).toBeLessThanOrEqual(1);
    }
  });

  it('坐姿的脚在框底附近，头在身体上面', () => {
    const sit = POSES.sit;
    expect(sit.paws[0]!.y).toBeGreaterThan(190);
    expect(sit.head.y).toBeLessThan(sit.body.y);
    expect(sit.neck.y).toBeGreaterThan(sit.head.y);
    expect(sit.neck.y).toBeLessThan(sit.body.y);
  });
});

describe('品种参数', () => {
  it('每只宠物的品种都有画法，颜色齐全', () => {
    expect(PETS.map(p => p.breed).sort()).toEqual(Object.keys(BREEDS).sort());
    for (const look of Object.values(BREEDS)) {
      for (const color of [look.base, look.belly, look.eye, look.innerEar, look.patternColor]) {
        expect(color).toMatch(/^#[0-9A-F]{6}$/);
      }
      expect(['stripes', 'points', 'solid', 'patches', 'tabby', 'tuxedo']).toContain(look.pattern);
    }
    expect(BREEDS.ragdoll.fluff).toBe(true);
    expect(BREEDS.orange.fluff).toBe(false);
  });
});
```



- [ ] **Step 2: 确认先失败**

```powershell
npx vitest run tests/pets-draw.test.ts
```

预期：退出码非 0。找不到 `src/pets/poses.ts`。

- [ ] **Step 3: 写实现**


`src/pets/poses.ts`（整文件替换）：

```ts
/** 动作模板。头、耳、身体、尾巴的路径在局部坐标，挂点决定放到 200×230 框里的哪里（宠物设计文档 §7.2） */

export const VIEW_W = 200;
export const VIEW_H = 230;
export const STROKE = '#5A4036';

/** 头，中心在 (0, 0)，对应示意稿坐姿的头 */
export const HEAD_PATH = 'M-68 2 C-68 -38 -38 -55 0 -55 C38 -55 68 -38 68 2 C68 37 40 55 0 55 C-40 55 -68 37 -68 2 Z';
export const EAR_L = 'M-56 -21 L-52 -69 Q-50 -78 -42 -73 L-12 -47 Z';
export const EAR_R = 'M56 -21 L52 -69 Q50 -78 42 -73 L12 -47 Z';
export const INNER_L = 'M-48 -28 L-50 -58 L-28 -42 Z';
export const INNER_R = 'M48 -28 L50 -58 L28 -42 Z';
/** 身体，中心在 (0, 0) */
export const BODY_PATH = 'M-40 -34 C-52 -2 -48 32 -20 34 L20 34 C48 32 52 -2 40 -34 Z';
/** 尾巴从根部 (0, 0) 画出去 */
export const TAIL_PATH = 'M0 0 C40 6 54 -28 36 -52';

export const POSE_IDS = ['sit', 'walk-a', 'walk-b', 'lie', 'sleep', 'eat', 'play', 'belly', 'roll', 'special'] as const;
export type PoseId = (typeof POSE_IDS)[number];

export interface Anchor {
  x: number;
  y: number;
  rot: number;
}

export interface Pose {
  id: PoseId;
  body: Anchor & { sx: number; sy: number };
  head: Anchor;
  neck: Anchor;
  tail: Anchor;
  paws: [Anchor, Anchor];
  /** 眼睛睁开的程度，1 是全睁，睡觉接近 0 */
  eyes: number;
}

const a = (x: number, y: number, rot = 0): Anchor => ({ x, y, rot });
const body = (x: number, y: number, rot: number, sx = 1, sy = 1) => ({ x, y, rot, sx, sy });

export const POSES: Record<PoseId, Pose> = {
  sit: {
    id: 'sit',
    body: body(100, 174, 0),
    head: a(100, 93),
    neck: a(100, 140),
    tail: a(136, 198),
    paws: [a(84, 206), a(116, 206)],
    eyes: 1,
  },
  'walk-a': {
    id: 'walk-a',
    body: body(96, 176, -8),
    head: a(112, 88, -10),
    neck: a(104, 138, -8),
    tail: a(128, 198, 18),
    paws: [a(68, 208), a(126, 202)],
    eyes: 1,
  },
  'walk-b': {
    id: 'walk-b',
    body: body(104, 176, 8),
    head: a(90, 88, 10),
    neck: a(98, 138, 8),
    tail: a(142, 196, -16),
    paws: [a(78, 202), a(134, 208)],
    eyes: 1,
  },
  lie: {
    id: 'lie',
    body: body(108, 188, -8, 1.4, 0.62),
    head: a(58, 166, -16),
    neck: a(78, 176, -10),
    tail: a(158, 196, 8),
    paws: [a(86, 206), a(124, 208)],
    eyes: 1,
  },
  sleep: {
    id: 'sleep',
    body: body(112, 186, 18, 1.15, 0.78),
    head: a(74, 174, 26),
    neck: a(90, 180, 18),
    tail: a(148, 190, 36),
    paws: [a(96, 202), a(118, 204)],
    eyes: 0.18,
  },
  eat: {
    id: 'eat',
    body: body(96, 178, 6, 1, 0.96),
    head: a(124, 132, 22),
    neck: a(110, 156, 12),
    tail: a(132, 198, -12),
    paws: [a(84, 206), a(118, 206)],
    eyes: 0.72,
  },
  play: {
    id: 'play',
    body: body(100, 170, -12, 1, 1.04),
    head: a(88, 76, -14),
    neck: a(94, 128, -10),
    tail: a(140, 186, -48),
    paws: [a(76, 204), a(122, 198)],
    eyes: 1,
  },
  belly: {
    id: 'belly',
    body: body(100, 176, 0, 1.2, 0.72),
    head: a(100, 132, 4),
    neck: a(100, 154),
    tail: a(148, 186, 20),
    paws: [a(78, 148), a(122, 146)],
    eyes: 0.55,
  },
  roll: {
    id: 'roll',
    body: body(104, 172, 48, 1.05, 0.86),
    head: a(68, 138, 36),
    neck: a(84, 156, 28),
    tail: a(146, 168, 24),
    paws: [a(92, 196), a(124, 154)],
    eyes: 1,
  },
  special: {
    id: 'special',
    body: body(100, 168, 0, 0.92, 1.16),
    head: a(100, 68, -6),
    neck: a(100, 118, -4),
    tail: a(136, 190, -18),
    paws: [a(84, 208), a(136, 118)],
    eyes: 1,
  },
};

export function getPose(id: PoseId): Pose {
  return POSES[id];
}

/** 三个挂点：头、脖子，身体挂点是身体轮廓路径本身 */
export function poseAnchors(id: PoseId): { head: Anchor; neck: Anchor; body: string } {
  const pose = POSES[id];
  return { head: pose.head, neck: pose.neck, body: BODY_PATH };
}
```

`src/pets/breeds.ts`（整文件替换）：

```ts
import type { BreedId } from '../content/pets';

export type PatternKind = 'stripes' | 'points' | 'solid' | 'patches' | 'tabby' | 'tuxedo';
export type SpecialFx = 'stars' | 'feathers' | 'planets' | 'cards' | 'cakes' | 'leaves' | 'files';

export interface BreedLook {
  id: BreedId;
  base: string;
  belly: string;
  eye: string;
  innerEar: string;
  pattern: PatternKind;
  patternColor: string;
  patternColor2: string;
  /** 布偶：脸颊和尾巴加一圈蓬毛 */
  fluff: boolean;
  /** 10 级专属动作飘落的小东西 */
  special: SpecialFx;
}

export const BREEDS: Record<BreedId, BreedLook> = {
  orange: { id: 'orange', base: '#F4A25A', belly: '#FFF6EA', eye: '#E8A317', innerEar: '#F6B3BD', pattern: 'stripes', patternColor: '#D9783A', patternColor2: '#D9783A', fluff: false, special: 'stars' },
  ragdoll: { id: 'ragdoll', base: '#FFF6EE', belly: '#FFF6EE', eye: '#6BA3D6', innerEar: '#F6B3BD', pattern: 'points', patternColor: '#C4A484', patternColor2: '#C4A484', fluff: true, special: 'feathers' },
  british: { id: 'british', base: '#8E9AAB', belly: '#C5CED6', eye: '#E2B23A', innerEar: '#F3C2CB', pattern: 'solid', patternColor: '#8E9AAB', patternColor2: '#8E9AAB', fluff: false, special: 'planets' },
  siamese: { id: 'siamese', base: '#F3E6D0', belly: '#F3E6D0', eye: '#5B8DEF', innerEar: '#E7B8C0', pattern: 'points', patternColor: '#6B4A3A', patternColor2: '#6B4A3A', fluff: false, special: 'cards' },
  calico: { id: 'calico', base: '#FFFAF3', belly: '#FFFAF3', eye: '#5EA85A', innerEar: '#F6B3BD', pattern: 'patches', patternColor: '#F3A35C', patternColor2: '#3D3536', fluff: false, special: 'cakes' },
  lihua: { id: 'lihua', base: '#A89078', belly: '#FFF6EA', eye: '#5EA85A', innerEar: '#F0B8C2', pattern: 'tabby', patternColor: '#3A3330', patternColor2: '#3A3330', fluff: false, special: 'leaves' },
  tuxedo: { id: 'tuxedo', base: '#FFFAF3', belly: '#FFFAF3', eye: '#E2B23A', innerEar: '#F6B3BD', pattern: 'tuxedo', patternColor: '#2F2B2C', patternColor2: '#2F2B2C', fluff: false, special: 'files' },
};

export function breedLook(id: BreedId): BreedLook {
  return BREEDS[id];
}
```

`src/pets/PetView.tsx`（整文件替换）：

```tsx
import { useState } from 'preact/hooks';
import type { BreedId } from '../content/pets';
import { breedLook, type BreedLook } from './breeds';
import './pets.css';
import {
  BODY_PATH, EAR_L, EAR_R, HEAD_PATH, INNER_L, INNER_R, STROKE, TAIL_PATH, VIEW_H, VIEW_W,
  type Anchor, type PoseId, getPose,
} from './poses';

export interface PetViewProps {
  breed: BreedId;
  pose?: PoseId;
  /** 1 朝右，-1 朝左 */
  facing?: 1 | -1;
  title?: string;
}

let seq = 0;

function place(a: Anchor, extra = ''): string {
  return `translate(${a.x} ${a.y}) rotate(${a.rot}) ${extra}`;
}

function Pattern({ look, part }: { look: BreedLook; part: 'head' | 'body' }) {
  const c = look.patternColor;
  const c2 = look.patternColor2;
  if (look.pattern === 'stripes' && part === 'head') {
    return (
      <g stroke={c} stroke-width="5" stroke-linecap="round" fill="none">
        <line x1="0" y1="-48" x2="0" y2="-30" />
        <line x1="-14" y1="-44" x2="-12" y2="-30" />
        <line x1="14" y1="-44" x2="12" y2="-30" />
      </g>
    );
  }
  if (look.pattern === 'stripes' && part === 'body') {
    return (
      <g stroke={c} stroke-width="5" stroke-linecap="round">
        <line x1="-22" y1="-6" x2="-10" y2="-2" />
        <line x1="22" y1="-6" x2="10" y2="-2" />
      </g>
    );
  }
  if (look.pattern === 'patches' && part === 'head') {
    return (
      <g>
        <circle cx="-30" cy="-22" r="24" fill={c} />
        <circle cx="34" cy="-28" r="18" fill={c2} />
      </g>
    );
  }
  if (look.pattern === 'patches' && part === 'body') {
    return (
      <g>
        <ellipse cx="18" cy="4" rx="16" ry="14" fill={c} />
        <ellipse cx="-18" cy="14" rx="12" ry="10" fill={c2} />
      </g>
    );
  }
  if (look.pattern === 'tuxedo' && part === 'head') {
    return (
      <g>
        <rect x="-70" y="-56" width="140" height="40" fill={c} />
        <path d="M0 -42 C-10 -24 -14 -4 -16 8 L16 8 C14 -4 10 -24 0 -42 Z" fill={look.belly} />
      </g>
    );
  }
  if (look.pattern === 'tuxedo' && part === 'body') {
    return <ellipse cx="-14" cy="6" rx="16" ry="14" fill={c} />;
  }
  if (look.pattern === 'tabby' && part === 'head') {
    return (
      <g stroke={c} stroke-width="3.4" fill="none" stroke-linecap="round">
        <path d="M-10 -42 L0 -30 L10 -42" />
        <path d="M-20 -36 L-8 -26" />
        <path d="M20 -36 L8 -26" />
      </g>
    );
  }
  if (look.pattern === 'tabby' && part === 'body') {
    return (
      <g stroke={c} stroke-width="3" fill="none" stroke-linecap="round">
        <path d="M-14 -2 L0 8 L14 -2" />
        <path d="M-16 12 L0 20 L16 12" />
      </g>
    );
  }
  return null;
}

function Specials({ look, pose }: { look: BreedLook; pose: PoseId }) {
  if (pose !== 'special') return null;
  const fill = look.pattern === 'solid' ? look.eye : look.patternColor;
  if (look.special === 'stars') {
    return (
      <g fill={fill}>
        <circle cx="64" cy="28" r="4" />
        <circle cx="78" cy="48" r="2.5" />
        <circle cx="58" cy="52" r="2" />
      </g>
    );
  }
  if (look.special === 'feathers') {
    return (
      <g fill={fill}>
        <ellipse cx="66" cy="36" rx="3" ry="8" transform="rotate(-20 66 36)" />
        <ellipse cx="78" cy="52" rx="2.4" ry="7" transform="rotate(16 78 52)" />
      </g>
    );
  }
  if (look.special === 'planets') return <circle cx="70" cy="40" r="7" fill={look.eye} />;
  if (look.special === 'cards') return <rect x="60" y="30" width="12" height="16" rx="2" fill="#F7F1E8" stroke={STROKE} stroke-width="1.5" />;
  if (look.special === 'cakes') return <rect x="58" y="34" width="16" height="12" rx="3" fill="#F3A3B5" stroke={STROKE} stroke-width="1.5" />;
  if (look.special === 'leaves') return <ellipse cx="70" cy="40" rx="5" ry="9" fill="#7DAA62" transform="rotate(-24 70 40)" />;
  return <rect x="58" y="32" width="16" height="12" rx="2" fill="#F4E2C4" stroke={STROKE} stroke-width="1.5" />;
}

/** 一只 Q 版宠物。衣服在后续的 outfits 里叠上去；这里先画品种和动作 */
export function PetView({ breed, pose = 'sit', facing = 1, title }: PetViewProps) {
  const look = breedLook(breed);
  const p = getPose(pose);
  const [id] = useState(() => `pet${++seq}`);
  const earFill = look.pattern === 'points' ? look.patternColor : look.base;
  const tailColor = look.pattern === 'points' || look.pattern === 'tuxedo' ? look.patternColor : look.base;
  const eyeH = 12 * p.eyes;
  return (
    <svg class={`mzp-pet${pose === 'special' ? ' mzp-hop' : ''}`} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={title ?? look.id} data-breed={breed} data-pose={pose}>
      <defs>
        <clipPath id={`${id}-head`}><path d={HEAD_PATH} /></clipPath>
        <clipPath id={`${id}-body`}><path d={BODY_PATH} /></clipPath>
      </defs>
      <g transform={facing < 0 ? `translate(${VIEW_W} 0) scale(-1 1)` : undefined}>
        <g transform={place(p.tail)}>
          <g class="mzp-wag">
            {look.fluff && <path d={TAIL_PATH} fill="none" stroke={look.base} stroke-width="26" stroke-linecap="round" />}
            <path d={TAIL_PATH} fill="none" stroke={STROKE} stroke-width="18" stroke-linecap="round" />
            <path d={TAIL_PATH} fill="none" stroke={tailColor} stroke-width="12" stroke-linecap="round" />
          </g>
        </g>
        <g transform={place(p.body, `scale(${p.body.sx} ${p.body.sy})`)}>
          <g class="mzp-breathe">
            <path d={BODY_PATH} fill={look.base} />
            <g clip-path={`url(#${id}-body)`}>
              <ellipse cx="0" cy="8" rx="22" ry="18" fill={look.belly} />
              <Pattern look={look} part="body" />
            </g>
            <path d={BODY_PATH} fill="none" stroke={STROKE} stroke-width="3.2" />
          </g>
        </g>
        {p.paws.map((paw, i) => (
          <ellipse key={i} cx={paw.x} cy={paw.y} rx="15" ry="9" fill={look.belly} stroke={STROKE} stroke-width="3" />
        ))}
        <g transform={place(p.head)}>
          <g class="mzp-ear">
            <path d={EAR_L} fill={earFill} />
            <path d={EAR_R} fill={earFill} />
            <path d={INNER_L} fill={look.innerEar} />
            <path d={INNER_R} fill={look.innerEar} />
          </g>
          <path d={HEAD_PATH} fill={look.base} />
          <g clip-path={`url(#${id}-head)`}>
            <ellipse cx="0" cy="18" rx="24" ry="16" fill={look.belly} />
            {look.fluff && (
              <g>
                <circle cx="-36" cy="16" r="14" fill={look.base} />
                <circle cx="36" cy="16" r="14" fill={look.base} />
              </g>
            )}
            <Pattern look={look} part="head" />
          </g>
          <path d={HEAD_PATH} fill="none" stroke={STROKE} stroke-width="3.2" />
          <path d={EAR_L} fill="none" stroke={STROKE} stroke-width="3.2" />
          <path d={EAR_R} fill="none" stroke={STROKE} stroke-width="3.2" />
          <g class="mzp-blink">
            <ellipse cx="-26" cy="7" rx="10" ry={eyeH} fill={look.eye} />
            <ellipse cx="26" cy="7" rx="10" ry={eyeH} fill={look.eye} />
            <circle cx="-23" cy="3" r="3.2" fill="#fff" />
            <circle cx="29" cy="3" r="3.2" fill="#fff" />
          </g>
          <ellipse cx="-43" cy="26" rx="11" ry="6" fill="#FF8FA0" opacity="0.55" />
          <ellipse cx="43" cy="26" rx="11" ry="6" fill="#FF8FA0" opacity="0.55" />
          <path d="M-5 21 Q0 18 5 21 Q0 27 -5 21 Z" fill="#F07F93" />
          <path d="M-9 28 Q-4.5 33 0 28 Q4.5 33 9 28" fill="none" stroke={STROKE} stroke-width="2.4" stroke-linecap="round" />
          {pose === 'sleep' && (
            <text x="62" y="-20" fill={STROKE} font-size="16" font-weight="700">Zzz</text>
          )}
          <Specials look={look} pose={pose} />
        </g>
      </g>
    </svg>
  );
}
```

`src/pets/pets.css`（整文件替换）：

```css
/* 宠物是 SVG。动画只在没开「减少动态效果」时跑，关掉之后停在当前这一帧，仍然能点 */
.mzp-pet {
  display: block;
  overflow: visible;
}

@media (prefers-reduced-motion: no-preference) {
  .mzp-pet {
    animation: mzp-fade 150ms linear;
  }
  .mzp-breathe {
    transform-box: fill-box;
    transform-origin: center;
    animation: mzp-breathe 2.8s ease-in-out infinite;
  }
  .mzp-wag {
    transform-origin: 0 0;
    animation: mzp-wag 1.5s ease-in-out infinite;
  }
  .mzp-blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: mzp-blink 4.6s infinite;
  }
  .mzp-ear {
    transform-box: fill-box;
    transform-origin: center bottom;
    animation: mzp-ear 5.2s ease-in-out infinite;
  }
  .mzp-hop {
    transform-box: fill-box;
    transform-origin: center bottom;
    animation: mzp-hop 0.8s ease-in-out infinite;
  }
}

@keyframes mzp-fade {
  from { opacity: 0.45; }
  to { opacity: 1; }
}
@keyframes mzp-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.025, 0.975); }
}
@keyframes mzp-wag {
  0%, 100% { transform: rotate(-8deg); }
  50% { transform: rotate(12deg); }
}
@keyframes mzp-blink {
  0%, 42%, 48%, 100% { transform: scaleY(1); }
  45% { transform: scaleY(0.12); }
}
@keyframes mzp-ear {
  0%, 70%, 100% { transform: rotate(0deg); }
  76% { transform: rotate(-8deg); }
  82% { transform: rotate(6deg); }
  88% { transform: rotate(0deg); }
}
@keyframes mzp-hop {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}
```



CSS 动画只写在 `@media (prefers-reduced-motion: no-preference)` 里。

- [ ] **Step 4: 跑测试**

```powershell
npm test
npm run typecheck
```

预期：`Tests  648 passed`。`tsc` 退出码 0。

- [ ] **Step 5: 提交**

```powershell
git add -- src/pets/poses.ts src/pets/breeds.ts src/pets/PetView.tsx src/pets/pets.css tests/pets-draw.test.ts
git commit -m "feat: 矢量宠物的动作模板和七个品种"
git status --short
```

预期：提交成功，工作区干净。

---

### Task 5: 宠物衣服、房间行为和绘制边界

**Files:**
- Modify: `src/pets/PetView.tsx`、`tests/pets-draw.test.ts`
- Create: `src/pets/outfits.tsx`、`behavior.ts`、`room.tsx`、`tests/pets-boundary.test.ts`

**Interfaces:**
- Consumes: `PoseId`、`getPose`、`ITEM` 的槽位。
- Produces:
  - `wearLayer`：`cape` 是 `behind`，其余按槽位 `body` / `neck` / `head`。
  - `wearMark(itemId, pose)`、`OutfitLayer`、`ItemIcon`、`iconMark`。
  - `PetView` 增加 `outfit?: Partial<Record<Slot, string | null>>`。层顺序见「本阶段的决定」第 4 条。
  - `FLOOR`、`SPOTS`（8 个点，最多 7 只）、`TOY_ANCHORS`。
  - `herdBehavior(seed, petCount, timeMs, toyIds)`。`petCount` 大于点位数就抛。
  - `petBehavior(seed, index, timeMs, toyIds, petCount)`。
  - `stillMoments(petCount)`、`walkFrame`（每 400ms 在 `walk-a` / `walk-b` 之间换）、`scaleAt`、`insideFloor`。
  - `RoomBackdrop`。图案 id 是 `mzp-paper`、`mzp-wood`。
- 走位不要 import `src/engine/rng`。`SPOTS` 是 `as const`，从点上取出的 x、y 要标成 `number`，否则赋玩具锚点时过不了 typecheck。

- [ ] **Step 1: 替换测试并写边界测试**


`tests/pets-draw.test.ts`（整文件替换）：

```ts
import { describe, expect, it } from 'vitest';
import { ITEMS, PETS } from '../src/content';
import { herdBehavior, insideFloor, petBehavior, stillMoments, walkFrame } from '../src/pets/behavior';
import { BREEDS } from '../src/pets/breeds';
import { iconMark, wearMark } from '../src/pets/outfits';
import { BODY_PATH, POSE_IDS, POSES, poseAnchors } from '../src/pets/poses';

describe('动作模板', () => {
  it('坐、走两帧、趴、睡、吃、玩、翻肚皮、打滚、专属，每个都有三个挂点', () => {
    expect(POSE_IDS).toEqual(['sit', 'walk-a', 'walk-b', 'lie', 'sleep', 'eat', 'play', 'belly', 'roll', 'special']);
    for (const id of POSE_IDS) {
      const anchors = poseAnchors(id);
      for (const n of [anchors.head.x, anchors.head.y, anchors.head.rot, anchors.neck.x, anchors.neck.y, anchors.neck.rot]) {
        expect(Number.isFinite(n), id).toBe(true);
      }
      expect(anchors.body, id).toBe(BODY_PATH);
      expect(anchors.body.length).toBeGreaterThan(20);
      expect(POSES[id].paws).toHaveLength(2);
      expect(POSES[id].eyes).toBeGreaterThan(0);
      expect(POSES[id].eyes).toBeLessThanOrEqual(1);
    }
  });

  it('坐姿的脚在框底附近，头在身体上面', () => {
    const sit = POSES.sit;
    expect(sit.paws[0]!.y).toBeGreaterThan(190);
    expect(sit.head.y).toBeLessThan(sit.body.y);
    expect(sit.neck.y).toBeGreaterThan(sit.head.y);
    expect(sit.neck.y).toBeLessThan(sit.body.y);
  });
});

describe('品种参数', () => {
  it('每只宠物的品种都有画法，颜色齐全', () => {
    expect(PETS.map(p => p.breed).sort()).toEqual(Object.keys(BREEDS).sort());
    for (const look of Object.values(BREEDS)) {
      for (const color of [look.base, look.belly, look.eye, look.innerEar, look.patternColor]) {
        expect(color).toMatch(/^#[0-9A-F]{6}$/);
      }
      expect(['stripes', 'points', 'solid', 'patches', 'tabby', 'tuxedo']).toContain(look.pattern);
    }
    expect(BREEDS.ragdoll.fluff).toBe(true);
    expect(BREEDS.orange.fluff).toBe(false);
  });
});

describe('衣服和商品图标', () => {
  it('每件衣服对每个动作都有画法，位置跟着挂点走', () => {
    const wears = ITEMS.filter(item => item.kind === 'wear');
    expect(wears.length).toBeGreaterThanOrEqual(13);
    for (const item of wears) {
      const sit = wearMark(item.id, POSES.sit);
      const lie = wearMark(item.id, POSES.lie);
      expect(sit).not.toBe(lie);
      for (const id of POSE_IDS) expect(wearMark(item.id, POSES[id])).toContain(item.id);
    }
  });

  it('每件商品都有图标', () => {
    for (const item of ITEMS) expect(iconMark(item.id)).toContain(item.id);
  });
});

describe('房间行为', () => {
  it('同一种子和时间结果一致，站位不出地板，同一时刻不重叠', () => {
    const toys = ['yarn', 'box', 'tower', 'laser'];
    const a = herdBehavior(1, 7, 12_000, toys);
    const b = herdBehavior(1, 7, 12_000, toys);
    expect(a).toEqual(b);
    expect(a).toHaveLength(7);
    expect(new Set(a.map(m => m.spotId)).size).toBe(7);
    expect(new Set(a.map(m => `${m.x},${m.y}`)).size).toBe(7);
    for (const m of a) {
      expect(insideFloor(m.x, m.y)).toBe(true);
      expect(m.scale).toBeGreaterThanOrEqual(0.8);
      expect(m.scale).toBeLessThanOrEqual(1);
    }
    expect(petBehavior(1, 0, 12_000, toys, 7)).toEqual(a[0]);
    expect(walkFrame(0)).toBe('walk-a');
    expect(walkFrame(400)).toBe('walk-b');
  });

  it('减少动态效果时大家坐在固定站位', () => {
    const still = stillMoments(3);
    expect(still.map(m => m.action)).toEqual(['sit', 'sit', 'sit']);
    expect(new Set(still.map(m => m.spotId)).size).toBe(3);
    expect(stillMoments(0)).toEqual([]);
  });
});
```

`tests/pets-boundary.test.ts`（整文件替换）：

```ts
import { describe, expect, it } from 'vitest';

const files = import.meta.glob<string>('../src/pets/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
/** 静态 import / export … from：单双引号都认，支持多行、import type、CRLF、裸 import */
const IMPORT = /^(?:import|export)\s+(type\s+)?(?:[^'";]*?\s+from\s+)?(['"])([^'"\r\n]+)\2/gm;
/** 语句开头：用来核对 IMPORT 没有漏认 */
const STATEMENT = /^[ \t]*(?:import(?=[\s{*'"])|export\s+(?:type\s+)?(?:\*[^;'"]*|\{[^}]*\})\s*from\s*['"])/gm;
const DYNAMIC = /(?<![\w$.])(?:import|require)\s*\(/;

function resolve(file: string, spec: string): string {
  if (!spec.startsWith('.')) return spec;
  const parts = file.split('/').slice(0, -1);
  for (const seg of spec.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

function allowed(target: string, typeOnly: boolean): boolean {
  return target.startsWith('../src/pets/')
    || target === '../src/content' || target.startsWith('../src/content/')
    || (typeOnly && target === '../src/engine/state')
    || target === 'preact' || target === 'preact/hooks';
}

describe('宠物绘制模块边界', () => {
  it('src/pets 只依赖内容数据、引擎状态类型和 Preact', () => {
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(6);
    const bad: string[] = [];
    let total = 0;
    for (const [file, source] of Object.entries(files)) {
      const found = [...source.matchAll(IMPORT)];
      expect(found.length, file).toBe(source.match(STATEMENT)?.length ?? 0);
      for (const match of found) {
        total++;
        const target = resolve(file, match[3]!);
        if (!allowed(target, Boolean(match[1]))) bad.push(`${file} → ${match[3]}`);
      }
      if (DYNAMIC.test(source)) bad.push(`${file} 使用了动态 import`);
    }
    expect(bad).toEqual([]);
    expect(total).toBeGreaterThanOrEqual(8);
  });
});
```



- [ ] **Step 2: 确认新断言先失败**

```powershell
npx vitest run tests/pets-draw.test.ts tests/pets-boundary.test.ts
```

预期：退出码非 0。还没有 `wearMark` / `herdBehavior`，或者边界测试找不到新文件。Task 4 已经绿的那几条可以仍然通过。

- [ ] **Step 3: 写实现**


`src/pets/outfits.tsx`（整文件替换）：

```tsx
import { getItem } from '../content/shop';
import { BODY_PATH, STROKE, type Pose } from './poses';

export type WearLayer = 'behind' | 'body' | 'neck' | 'head';

/** 披风挂在脖子上，但画在身体后面；其余身体衣服贴着身体轮廓裁剪 */
export function wearLayer(itemId: string): WearLayer {
  if (itemId === 'cape') return 'behind';
  const item = getItem(itemId);
  if (!item || item.kind !== 'wear' || !item.slot) throw new Error(`不是衣服：${itemId}`);
  if (item.slot === 'body') return 'body';
  if (item.slot === 'neck') return 'neck';
  return 'head';
}

/** 每个动作都能画出这件衣服：标记里带上挂点，动作一变位置就变 */
export function wearMark(itemId: string, pose: Pose): string {
  const layer = wearLayer(itemId);
  const anchor = layer === 'head' ? pose.head : layer === 'behind' || layer === 'neck' ? pose.neck : pose.body;
  return `${itemId}:${layer}@${anchor.x},${anchor.y},${anchor.rot}`;
}

const FILL: Record<string, string> = {
  bow: '#E2525C', beret: '#C94A5A', 'strawberry-hat': '#E2525C', 'duck-hat': '#F2C14E', 'wizard-hat': '#5B4B8A',
  'bell-collar': '#C98A3A', scarf: '#E2525C', bowtie: '#E04A4A', pearls: '#F7F1E8',
  sweater: '#D4534A', raincoat: '#6AA6D8', overalls: '#4E7A45', cape: '#D23A3A',
  crown: '#E2B23A', halo: '#F2D56B', 'astro-helmet': '#D5DDE6', 'top-hat': '#2A2728',
  'chef-hat': '#FFFEFB', 'bamboo-hat': '#C6A15B', tie: '#2A3A6A',
  yarn: '#E25B6A', wand: '#C98A3A', box: '#E0B070', laser: '#E23B3B', tower: '#C98A3A',
  fish: '#E0A060', stick: '#F2A3B5', 'freeze-dried': '#D8C3A5', can: '#E07A3A',
};

function swatch(itemId: string): string {
  return FILL[itemId] ?? '#E7C49C';
}

/** 画在挂点局部坐标里的小图形。身体衣服另走裁剪 */
function glyph(itemId: string) {
  const fill = swatch(itemId);
  switch (itemId) {
    case 'bow':
      return <path d="M0 -4 L-18 -16 L-16 10 Z M0 -4 L18 -16 L16 10 Z M-4 -6 H4 V6 H-4 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'beret':
      return <g><ellipse cx="0" cy="0" rx="28" ry="10" fill={fill} stroke={STROKE} stroke-width="2" /><circle cx="2" cy="-8" r="4" fill={fill} stroke={STROKE} stroke-width="2" /></g>;
    case 'strawberry-hat':
      return <g><path d="M-16 4 Q0 -22 16 4 Z" fill={fill} stroke={STROKE} stroke-width="2" /><path d="M-6 -8 Q0 -16 6 -8" fill="#7DAA62" /></g>;
    case 'duck-hat':
      return <g><ellipse cx="0" cy="0" rx="18" ry="12" fill={fill} stroke={STROKE} stroke-width="2" /><path d="M8 0 L20 4 L8 8 Z" fill="#E07A3A" /></g>;
    case 'wizard-hat':
    case 'top-hat':
      return <path d="M-22 8 H22 L14 -2 H-14 Z M-10 -2 L0 -28 L10 -2 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'bell-collar':
      return <g><path d="M-20 0 H20" stroke={fill} stroke-width="6" stroke-linecap="round" /><circle cx="0" cy="8" r="5" fill={fill} stroke={STROKE} stroke-width="2" /></g>;
    case 'scarf':
      return <g><path d="M-26 -4 Q0 14 26 -4 L24 6 Q0 22 -24 6 Z" fill={fill} stroke={STROKE} stroke-width="2" /><path d="M10 6 L16 28 L6 26 Z" fill={fill} stroke={STROKE} stroke-width="2" /></g>;
    case 'bowtie':
    case 'tie':
      return <path d="M0 0 L-16 -8 L-14 10 Z M0 0 L16 -8 L14 10 Z M-4 -4 H4 V6 H-4 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'pearls':
      return <g fill={fill} stroke={STROKE} stroke-width="1.4">{[-18, -9, 0, 9, 18].map(x => <circle cx={x} cy={x === 0 ? 4 : 0} r="4" />)}</g>;
    case 'crown':
      return <path d="M-16 8 L-16 -2 L-8 6 L0 -10 L8 6 L16 -2 L16 8 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'halo':
      return <ellipse cx="0" cy="-6" rx="22" ry="7" fill="none" stroke={fill} stroke-width="4" />;
    case 'astro-helmet':
      return <ellipse cx="0" cy="6" rx="34" ry="30" fill={fill} opacity="0.45" stroke={STROKE} stroke-width="2" />;
    case 'chef-hat':
      return <g><rect x="-16" y="2" width="32" height="10" rx="2" fill={fill} stroke={STROKE} stroke-width="2" /><ellipse cx="0" cy="-4" rx="16" ry="12" fill={fill} stroke={STROKE} stroke-width="2" /></g>;
    case 'bamboo-hat':
      return <path d="M-28 6 Q0 -16 28 6 Q0 12 -28 6 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'cape':
      return <path d="M-26 0 Q0 16 26 0 L18 64 L-18 64 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'yarn':
      return <circle r="14" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'wand':
      return <g><line x1="-16" y1="12" x2="12" y2="-14" stroke={fill} stroke-width="4" stroke-linecap="round" /><circle cx="14" cy="-16" r="5" fill="#F2C14E" stroke={STROKE} stroke-width="1.5" /></g>;
    case 'box':
      return <path d="M-14 0 L0 -10 L14 0 L14 16 L0 26 L-14 16 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'laser':
      return <g><rect x="-8" y="-4" width="16" height="10" rx="2" fill="#444" /><circle cx="12" cy="0" r="3" fill="#E23B3B" /></g>;
    case 'tower':
      return <path d="M-16 16 L-16 -2 L0 -14 L16 -2 L16 16 Z" fill={fill} stroke={STROKE} stroke-width="2" />;
    case 'fish':
      return <path d="M-14 0 Q0 -8 10 0 Q0 8 -14 0 Z M10 -4 L16 0 L10 4 Z" fill={fill} stroke={STROKE} stroke-width="1.6" />;
    case 'stick':
      return <rect x="-12" y="-4" width="24" height="8" rx="4" fill={fill} stroke={STROKE} stroke-width="1.6" />;
    case 'freeze-dried':
      return <rect x="-8" y="-8" width="16" height="16" rx="3" fill={fill} stroke={STROKE} stroke-width="1.6" />;
    default:
      return <rect x="-8" y="-10" width="16" height="18" rx="2" fill={fill} stroke={STROKE} stroke-width="1.6" />;
  }
}

const BODY_COLOR: Record<string, string> = { sweater: '#D4534A', raincoat: '#6AA6D8', overalls: '#4E7A45' };

export function OutfitLayer({ itemId, pose, where, clipId }: { itemId: string | null | undefined; pose: Pose; where: WearLayer; clipId: string }) {
  if (!itemId || wearLayer(itemId) !== where) return null;
  if (where === 'body') {
    const fill = BODY_COLOR[itemId] ?? '#D4534A';
    return (
      <g clip-path={`url(#${clipId})`} data-wear={itemId}>
        <path d={BODY_PATH} fill={fill} opacity="0.92" />
        {itemId === 'sweater' && <path d="M-20 8 H20 M-20 16 H20" stroke="#F7E7C8" stroke-width="3" />}
        {itemId === 'overalls' && <path d="M-8 -20 V8 M8 -20 V8" stroke="#F2D48A" stroke-width="3" />}
      </g>
    );
  }
  const anchor = where === 'head' ? pose.head : pose.neck;
  const lift = where === 'head' ? 'translate(0 -52)' : '';
  return (
    <g data-wear={itemId} transform={`translate(${anchor.x} ${anchor.y}) rotate(${anchor.rot}) ${lift}`}>
      {glyph(itemId)}
    </g>
  );
}

/** 商店和换装格子上的小图标，画在展示台上 */
export function ItemIcon({ itemId }: { itemId: string }) {
  return (
    <svg class="mzp-icon" viewBox="0 0 64 64" data-item={itemId} aria-hidden="true">
      <ellipse cx="32" cy="54" rx="18" ry="5" fill="#E7C49C" />
      <g transform="translate(32 30) scale(0.9)">{glyph(itemId)}</g>
    </svg>
  );
}

export function iconMark(itemId: string): string {
  return `${itemId}:${swatch(itemId)}`;
}
```

`src/pets/behavior.ts`（整文件替换）：

```ts
import type { PoseId } from './poses';

/** 地板区域，单位是房间宽高的百分比（宠物设计文档 §7.5） */
export const FLOOR = { x0: 12, x1: 88, y0: 58, y1: 86 };

export const SPOTS = [
  { id: 's0', x: 18, y: 60 },
  { id: 's1', x: 34, y: 66 },
  { id: 's2', x: 50, y: 70 },
  { id: 's3', x: 66, y: 64 },
  { id: 's4', x: 22, y: 78 },
  { id: 's5', x: 42, y: 84 },
  { id: 's6', x: 62, y: 80 },
  { id: 's7', x: 80, y: 74 },
] as const;

/** 摆在房间里的玩具。激光笔不占位置 */
export const TOY_ANCHORS: Record<string, { x: number; y: number }> = {
  tower: { x: 16, y: 62 },
  box: { x: 80, y: 72 },
  yarn: { x: 40, y: 84 },
  wand: { x: 64, y: 60 },
};

const FLOOR_TOYS = ['tower', 'box', 'yarn', 'wand'] as const;
const IDLE = ['sit', 'lie', 'sleep', 'walk'] as const;

export interface PetMoment {
  index: number;
  action: PoseId;
  x: number;
  y: number;
  facing: 1 | -1;
  scale: number;
  spotId: string;
  /** 正在玩的玩具；激光笔不改位置 */
  prop: string | null;
}

function mix(n: number): number {
  let x = n >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function walkFrame(intoMs: number): 'walk-a' | 'walk-b' {
  return intoMs % 800 < 400 ? 'walk-a' : 'walk-b';
}

function segmentAt(seed: number, timeMs: number): { index: number; into: number } {
  let t = 0;
  const time = Math.max(0, Math.floor(timeMs));
  for (let i = 0; i < 100000; i++) {
    const dur = 4000 + Math.floor(mix(seed + i * 997) * 8001);
    if (t + dur > time) return { index: i, into: time - t };
    t += dur;
  }
  return { index: 0, into: 0 };
}

function shuffleSpots(seed: number, seg: number): number[] {
  const order = SPOTS.map((_, i) => i);
  let s = (seed + seg * 131) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }
  return order;
}

export function scaleAt(y: number): number {
  const t = (y - FLOOR.y0) / (FLOOR.y1 - FLOOR.y0);
  return 0.8 + 0.2 * Math.min(1, Math.max(0, t));
}

export function insideFloor(x: number, y: number): boolean {
  return x >= FLOOR.x0 && x <= FLOOR.x1 && y >= FLOOR.y0 && y <= FLOOR.y1;
}

/**
 * 这一帧所有宠物的动作和位置。同一段时间内站位不重复。
 * 每段 4–12 秒。petCount 不能超过站位数量（家里最多 7 只，站位 8 个）。
 */
export function herdBehavior(seed: number, petCount: number, timeMs: number, toyIds: readonly string[]): PetMoment[] {
  if (petCount <= 0) return [];
  if (petCount > SPOTS.length) throw new Error('宠物比站位多');
  const seg = segmentAt(seed, timeMs);
  const order = shuffleSpots(seed, seg.index);
  const toys = FLOOR_TOYS.filter(id => toyIds.includes(id));
  const playIndex = toys.length > 0 ? seg.index % petCount : -1;
  const moments: PetMoment[] = [];
  for (let index = 0; index < petCount; index++) {
    const spot = SPOTS[order[index]!]!;
    let action: PoseId = 'sit';
    let x: number = spot.x;
    let y: number = spot.y;
    let prop: string | null = null;
    if (index === playIndex) {
      const toy = toys[seg.index % toys.length]!;
      action = 'play';
      x = TOY_ANCHORS[toy]!.x;
      y = TOY_ANCHORS[toy]!.y;
      prop = toy;
    } else if (toyIds.includes('laser') && index === (seg.index + 1) % petCount) {
      action = 'play';
      prop = 'laser';
    } else {
      const pick = IDLE[Math.floor(mix(seed + seg.index * 13 + index * 17) * IDLE.length)]!;
      action = pick === 'walk' ? walkFrame(seg.into) : pick;
    }
    const facing: 1 | -1 = mix(seed + seg.index * 3 + index * 9) < 0.5 ? -1 : 1;
    moments.push({ index, action, x, y, facing, scale: scaleAt(y), spotId: spot.id, prop });
  }
  return moments;
}

/** 单只宠物。petCount 要传，这样它才能躲开其他宠物的站位 */
export function petBehavior(seed: number, index: number, timeMs: number, toyIds: readonly string[], petCount: number): PetMoment {
  const found = herdBehavior(seed, petCount, timeMs, toyIds)[index];
  if (!found) throw new Error('宠物序号超出这一帧的数量');
  return found;
}

/** 减少动态效果：每只宠物坐在各自的固定站位，不走动 */
export function stillMoments(petCount: number): PetMoment[] {
  return Array.from({ length: Math.min(petCount, SPOTS.length) }, (_, index) => {
    const spot = SPOTS[index]!;
    return { index, action: 'sit', x: spot.x, y: spot.y, facing: 1, scale: scaleAt(spot.y), spotId: spot.id, prop: null };
  });
}
```

`src/pets/room.tsx`（整文件替换）：

```tsx
/** 家的背景：条纹墙纸、窗户、木地板、地毯。和宠物同一套描边颜色 */
export function RoomBackdrop() {
  return (
    <svg class="mzp-room" viewBox="0 0 390 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id="mzp-paper" width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill="#FDF1E4" />
          <rect width="11" height="22" fill="#FBE9D8" />
        </pattern>
        <pattern id="mzp-wood" width="78" height="18" patternUnits="userSpaceOnUse">
          <rect width="78" height="18" fill="#E7C49C" />
          <path d="M0 17.5 H78" stroke="#D4AB7E" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="390" height="400" fill="url(#mzp-paper)" />
      <rect y="388" width="390" height="12" fill="#C99A6C" />
      <rect y="400" width="390" height="240" fill="url(#mzp-wood)" />
      <rect x="248" y="64" width="108" height="92" rx="8" fill="#BFE3F5" stroke="#fff" stroke-width="8" />
      <path d="M302 64 V156 M248 110 H356" stroke="#fff" stroke-width="6" />
      <circle cx="274" cy="90" r="11" fill="#FFF6D8" />
      <ellipse cx="195" cy="548" rx="156" ry="34" fill="#F6CFD4" opacity="0.82" />
      <ellipse cx="195" cy="548" rx="140" ry="26" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="8 7" opacity="0.8" />
    </svg>
  );
}
```

`src/pets/PetView.tsx`（整文件替换）：

```tsx
import { useState } from 'preact/hooks';
import type { BreedId } from '../content/pets';
import type { Slot } from '../content/shop';
import { breedLook, type BreedLook } from './breeds';
import { OutfitLayer } from './outfits';
import './pets.css';
import {
  BODY_PATH, EAR_L, EAR_R, HEAD_PATH, INNER_L, INNER_R, STROKE, TAIL_PATH, VIEW_H, VIEW_W,
  type Anchor, type PoseId, getPose,
} from './poses';

export interface PetViewProps {
  breed: BreedId;
  pose?: PoseId;
  /** 三个部位当前穿的衣服 id，没有就是 null */
  outfit?: Partial<Record<Slot, string | null>>;
  /** 1 朝右，-1 朝左 */
  facing?: 1 | -1;
  title?: string;
}

let seq = 0;

function place(a: Anchor, extra = ''): string {
  return `translate(${a.x} ${a.y}) rotate(${a.rot}) ${extra}`;
}

function Pattern({ look, part }: { look: BreedLook; part: 'head' | 'body' }) {
  const c = look.patternColor;
  const c2 = look.patternColor2;
  if (look.pattern === 'stripes' && part === 'head') {
    return (
      <g stroke={c} stroke-width="5" stroke-linecap="round" fill="none">
        <line x1="0" y1="-48" x2="0" y2="-30" />
        <line x1="-14" y1="-44" x2="-12" y2="-30" />
        <line x1="14" y1="-44" x2="12" y2="-30" />
      </g>
    );
  }
  if (look.pattern === 'stripes' && part === 'body') {
    return (
      <g stroke={c} stroke-width="5" stroke-linecap="round">
        <line x1="-22" y1="-6" x2="-10" y2="-2" />
        <line x1="22" y1="-6" x2="10" y2="-2" />
      </g>
    );
  }
  if (look.pattern === 'patches' && part === 'head') {
    return (
      <g>
        <circle cx="-30" cy="-22" r="24" fill={c} />
        <circle cx="34" cy="-28" r="18" fill={c2} />
      </g>
    );
  }
  if (look.pattern === 'patches' && part === 'body') {
    return (
      <g>
        <ellipse cx="18" cy="4" rx="16" ry="14" fill={c} />
        <ellipse cx="-18" cy="14" rx="12" ry="10" fill={c2} />
      </g>
    );
  }
  if (look.pattern === 'tuxedo' && part === 'head') {
    return (
      <g>
        <rect x="-70" y="-56" width="140" height="40" fill={c} />
        <path d="M0 -42 C-10 -24 -14 -4 -16 8 L16 8 C14 -4 10 -24 0 -42 Z" fill={look.belly} />
      </g>
    );
  }
  if (look.pattern === 'tuxedo' && part === 'body') {
    return <ellipse cx="-14" cy="6" rx="16" ry="14" fill={c} />;
  }
  if (look.pattern === 'tabby' && part === 'head') {
    return (
      <g stroke={c} stroke-width="3.4" fill="none" stroke-linecap="round">
        <path d="M-10 -42 L0 -30 L10 -42" />
        <path d="M-20 -36 L-8 -26" />
        <path d="M20 -36 L8 -26" />
      </g>
    );
  }
  if (look.pattern === 'tabby' && part === 'body') {
    return (
      <g stroke={c} stroke-width="3" fill="none" stroke-linecap="round">
        <path d="M-14 -2 L0 8 L14 -2" />
        <path d="M-16 12 L0 20 L16 12" />
      </g>
    );
  }
  return null;
}

function Specials({ look, pose }: { look: BreedLook; pose: PoseId }) {
  if (pose !== 'special') return null;
  const fill = look.pattern === 'solid' ? look.eye : look.patternColor;
  if (look.special === 'stars') {
    return (
      <g fill={fill}>
        <circle cx="64" cy="28" r="4" />
        <circle cx="78" cy="48" r="2.5" />
        <circle cx="58" cy="52" r="2" />
      </g>
    );
  }
  if (look.special === 'feathers') {
    return (
      <g fill={fill}>
        <ellipse cx="66" cy="36" rx="3" ry="8" transform="rotate(-20 66 36)" />
        <ellipse cx="78" cy="52" rx="2.4" ry="7" transform="rotate(16 78 52)" />
      </g>
    );
  }
  if (look.special === 'planets') return <circle cx="70" cy="40" r="7" fill={look.eye} />;
  if (look.special === 'cards') return <rect x="60" y="30" width="12" height="16" rx="2" fill="#F7F1E8" stroke={STROKE} stroke-width="1.5" />;
  if (look.special === 'cakes') return <rect x="58" y="34" width="16" height="12" rx="3" fill="#F3A3B5" stroke={STROKE} stroke-width="1.5" />;
  if (look.special === 'leaves') return <ellipse cx="70" cy="40" rx="5" ry="9" fill="#7DAA62" transform="rotate(-24 70 40)" />;
  return <rect x="58" y="32" width="16" height="12" rx="2" fill="#F4E2C4" stroke={STROKE} stroke-width="1.5" />;
}

/** 一只 Q 版宠物：品种参数 + 动作模板 + 按挂点穿上的衣服 */
export function PetView({ breed, pose = 'sit', outfit, facing = 1, title }: PetViewProps) {
  const look = breedLook(breed);
  const p = getPose(pose);
  const headWear = outfit?.head ?? null;
  const neckWear = outfit?.neck ?? null;
  const bodyWear = outfit?.body ?? null;
  const [id] = useState(() => `pet${++seq}`);
  const earFill = look.pattern === 'points' ? look.patternColor : look.base;
  const tailColor = look.pattern === 'points' || look.pattern === 'tuxedo' ? look.patternColor : look.base;
  const eyeH = 12 * p.eyes;
  return (
    <svg class={`mzp-pet${pose === 'special' ? ' mzp-hop' : ''}`} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={title ?? look.id} data-breed={breed} data-pose={pose}>
      <defs>
        <clipPath id={`${id}-head`}><path d={HEAD_PATH} /></clipPath>
        <clipPath id={`${id}-body`}><path d={BODY_PATH} /></clipPath>
      </defs>
      <g transform={facing < 0 ? `translate(${VIEW_W} 0) scale(-1 1)` : undefined}>
        <g transform={place(p.tail)}>
          <g class="mzp-wag">
            {look.fluff && <path d={TAIL_PATH} fill="none" stroke={look.base} stroke-width="26" stroke-linecap="round" />}
            <path d={TAIL_PATH} fill="none" stroke={STROKE} stroke-width="18" stroke-linecap="round" />
            <path d={TAIL_PATH} fill="none" stroke={tailColor} stroke-width="12" stroke-linecap="round" />
          </g>
        </g>
        <OutfitLayer itemId={bodyWear} pose={p} where="behind" clipId={`${id}-body`} />
        <g transform={place(p.body, `scale(${p.body.sx} ${p.body.sy})`)}>
          <g class="mzp-breathe">
            <path d={BODY_PATH} fill={look.base} />
            <g clip-path={`url(#${id}-body)`}>
              <ellipse cx="0" cy="8" rx="22" ry="18" fill={look.belly} />
              <Pattern look={look} part="body" />
            </g>
            <OutfitLayer itemId={bodyWear} pose={p} where="body" clipId={`${id}-body`} />
            <path d={BODY_PATH} fill="none" stroke={STROKE} stroke-width="3.2" />
          </g>
        </g>
        {p.paws.map((paw, i) => (
          <ellipse key={i} cx={paw.x} cy={paw.y} rx="15" ry="9" fill={look.belly} stroke={STROKE} stroke-width="3" />
        ))}
        <g transform={place(p.head)}>
          <g class="mzp-ear">
            <path d={EAR_L} fill={earFill} />
            <path d={EAR_R} fill={earFill} />
            <path d={INNER_L} fill={look.innerEar} />
            <path d={INNER_R} fill={look.innerEar} />
          </g>
          <path d={HEAD_PATH} fill={look.base} />
          <g clip-path={`url(#${id}-head)`}>
            <ellipse cx="0" cy="18" rx="24" ry="16" fill={look.belly} />
            {look.fluff && (
              <g>
                <circle cx="-36" cy="16" r="14" fill={look.base} />
                <circle cx="36" cy="16" r="14" fill={look.base} />
              </g>
            )}
            <Pattern look={look} part="head" />
          </g>
          <path d={HEAD_PATH} fill="none" stroke={STROKE} stroke-width="3.2" />
          <path d={EAR_L} fill="none" stroke={STROKE} stroke-width="3.2" />
          <path d={EAR_R} fill="none" stroke={STROKE} stroke-width="3.2" />
          <g class="mzp-blink">
            <ellipse cx="-26" cy="7" rx="10" ry={eyeH} fill={look.eye} />
            <ellipse cx="26" cy="7" rx="10" ry={eyeH} fill={look.eye} />
            <circle cx="-23" cy="3" r="3.2" fill="#fff" />
            <circle cx="29" cy="3" r="3.2" fill="#fff" />
          </g>
          <ellipse cx="-43" cy="26" rx="11" ry="6" fill="#FF8FA0" opacity="0.55" />
          <ellipse cx="43" cy="26" rx="11" ry="6" fill="#FF8FA0" opacity="0.55" />
          <path d="M-5 21 Q0 18 5 21 Q0 27 -5 21 Z" fill="#F07F93" />
          <path d="M-9 28 Q-4.5 33 0 28 Q4.5 33 9 28" fill="none" stroke={STROKE} stroke-width="2.4" stroke-linecap="round" />
          {pose === 'sleep' && (
            <text x="62" y="-20" fill={STROKE} font-size="16" font-weight="700">Zzz</text>
          )}
          <Specials look={look} pose={pose} />
        </g>
        <OutfitLayer itemId={neckWear} pose={p} where="neck" clipId={`${id}-body`} />
        <OutfitLayer itemId={headWear} pose={p} where="head" clipId={`${id}-body`} />
      </g>
    </svg>
  );
}
```



- [ ] **Step 4: 跑测试**

```powershell
npm test
npm run typecheck
```

预期：`Tests  653 passed`。`tsc` 退出码 0。

- [ ] **Step 5: 提交**

```powershell
git add -- src/pets/outfits.tsx src/pets/behavior.ts src/pets/room.tsx src/pets/PetView.tsx tests/pets-draw.test.ts tests/pets-boundary.test.ts
git commit -m "feat: 宠物衣服、房间行为和绘制边界"
git status --short
```

预期：提交成功，工作区干净。

---

### Task 6: 家、换装、商店和领养页面

**Files:**
- Modify: `src/ui/store.ts`、`app.tsx`、`NavBar.tsx`、`Celebration.tsx`、`DexScreen.tsx`、`HomeScreen.tsx`、`dev/app.ts`、`dev/fixtures.ts`、`tests/ui-shell.test.ts`、`tests/visual/app.spec.ts`
- Create: `src/ui/model/pets.ts`、`DressScreen.tsx`、`ShopScreen.tsx`、`AdoptScreen.tsx`、`home.css`、`tests/ui-pets.test.ts`

换装、商店、领养和家放在同一个任务。`Route` 加上这三个名字之后，页面不接上，`app.tsx` 的分支就不全。

**Interfaces:**
- Consumes: `adoptPet` 等动作、`PetView`、`RoomBackdrop`、`herdBehavior`、`stillMoments`、`TOY_ANCHORS`、`getPet`、`adoptablePets`。
- Produces:
  - `Route` 增加 `dress`（`seriesId`）、`shop`（`tab`、`seriesId`、`focus`）、`adopt`（`seriesId`）。`tabOf` 把这三个都算成「家」。
  - `Action` 增加 `adoptPet`、`renamePet`、`patPet`、`feedPet`、`playWithPet`、`setOutfit`、`buyItem`。
  - `CelebrationInput` 是分开的联合，再 `& { id }` 得到 `Celebration`。不要写 `Omit<Celebration, 'id'>`，联合的 `keyof` 会丢掉 `level` 和 `ticket`。
  - `actionErrorText`：摸摸的 `daily_limit` 是「今天已经摸过 3 次啦」；喂食是「吃饱了」；玩玩具是「今天玩过这个了」；购买币不够是「还差 N 爪爪币」。
  - `levelEnds`、`giftLabel`、`petPanel`、`shopRows`、`adoptablePets`、`coinShortfall`。
  - 开发路由：`dress:`、`shop:wear` / `toy` / `snack`、`adopt:`。
  - 存档 `pets` 和 `adopt`。`midGame` 不动。空房间是 `save=new`。

页面行为（跟文件一致，不要另做一套）：
- 家：`data-screen="home"`。挂上后 `data-ready="true"`。减少动态效果用 `stillMoments`，否则 `herdBehavior(game.createdAt >>> 0, …)`。时钟在页面隐藏时停。点宠物 light。摸摸 light，同时升级再 medium。喂食 light。玩玩具 medium。浮动 `+N ♥`，姿势停 1600ms。没有宠物时标题「领养一只宠物」，说明「集齐任意系列 9 款日常版，就能领养一只宠物」，下面仍是日常进度前三。
- 换装：已拥有的立刻 `setOutfit`（light）。没有的跳到商店并带上 `focus`。专属只有主人能看到，不到 10 级是「Lv.10 解锁」。
- 商店：卡片是 `div`。点图标只是本地试穿，不写存档。另有「购买」。已拥有、币不够、零食会超过 999 时按钮禁用。`route.focus` 买到了之后显示「给 X 穿上」。
- 领养：减少动态效果直接打开（`data-ready` 为真）。否则 1500ms 后打开。输入框 `aria-label` 是「宠物名字」。成功后 medium，回到家。
- 集齐日常版的庆祝弹窗：这个系列能领养且还没领养时，次按钮是「领养{默认名}」。升级弹窗复用同一宿主，5 级以上用肚皮、7 级打滚、10 级特殊，其余坐姿。5 / 7 / 10 级的文案用 `giftLabel`，避免和币的那一行重复。
- 图鉴：只有可领养的系列显示按钮，`data-testid="dex-adopt"`。`midGame` 没有可领养的，所以图鉴基准图不用换。

- [ ] **Step 1: 写 `tests/ui-pets.test.ts`，并替换 `ui-shell` 和 `app.spec.ts`**


`tests/ui-pets.test.ts`（整文件替换）：

```ts
import { describe, expect, it } from 'vitest';
import { adoptablePets, coinShortfall, giftLabel, levelEnds, petPanel, shopRows } from '../src/ui/model/pets';
import { feedbackFor } from '../src/ui/store';
import { T0, days, freshState } from './helpers';
import { adoptPet } from '../src/engine/actions';

const ctx = { now: T0, rng: () => 0 };

function home() {
  const ready = freshState({ coins: 5000, rewards: { dailySet: ['cat-orange', 'cat-sweets'], fullSet: [] } });
  const adopted = adoptPet(ready, { seriesId: 'cat-orange', name: '橘子' }, ctx);
  if (!adopted.ok) throw new Error(adopted.error);
  adopted.state.pets.items = ['bow', 'yarn', 'wand'];
  adopted.state.pets.snacks = { fish: 2 };
  return adopted.state;
}

describe('宠物面板', () => {
  it('等级进度、今天的次数、还能玩的玩具', () => {
    const s = home();
    s.pets.adopted[0]!.affinity = 40;
    s.pets.adopted[0]!.giftedLevel = 2;
    s.pets.today.perPet['cat-orange'] = { pats: 2, snacks: 1, toys: ['yarn'] };
    const panel = petPanel(s, 'cat-orange', T0)!;
    expect(panel).toMatchObject({
      name: '橘子', level: 2, prev: 40, next: 120, nextGift: '普通盒免费券',
      pats: 2, patMax: 3, snacks: 1, toyPlays: 1, toyMax: 2, patEnabled: true,
    });
    expect(panel.toysLeft.map(t => t.id)).toEqual(['wand']);
    expect(panel.snacksOwned).toEqual([{ id: 'fish', name: '小鱼干', count: 2 }]);
    expect(petPanel(s, 'cat-orange', T0 + days(1))!.pats).toBe(0);
    expect(levelEnds(10)).toEqual({ prev: 2000, next: null });
    expect(giftLabel(10)).toBe('专属装扮和专属动作');
    expect(giftLabel(5)).toContain('翻肚皮');
  });

  it('可领养的是集齐了还没领的；商店行标出已拥有和还差多少', () => {
    const s = home();
    expect(adoptablePets(s).map(p => p.seriesId)).toEqual(['cat-sweets']);
    const wear = shopRows(s, 'wear');
    expect(wear.find(row => row.id === 'bow')).toMatchObject({ owned: true, shortfall: 0 });
    expect(shopRows({ ...s, coins: 100 }, 'wear').find(row => row.id === 'cape')!.shortfall).toBe(1900);
    expect(shopRows(s, 'snack').find(row => row.id === 'fish')).toMatchObject({ stock: 2, effect: '+5 亲密度' });
    expect(coinShortfall(100, 180, 2)).toBe(260);
    expect(coinShortfall(500, 180, 2)).toBe(0);
  });
});

describe('升级庆祝', () => {
  it('升级排进庆祝弹窗，加亲密度本身不弹提示', () => {
    const fb = feedbackFor([
      { type: 'affinityGained', seriesId: 'cat-orange', amount: 5, source: 'pat' },
      { type: 'petLevelUp', seriesId: 'cat-orange', level: 2, coins: 100 },
      { type: 'petLevelUp', seriesId: 'cat-orange', level: 3, ticket: 'basic' },
    ]);
    expect(fb.toasts).toEqual([]);
    expect(fb.celebrations).toEqual([
      { kind: 'level', seriesId: 'cat-orange', level: 2, coins: 100 },
      { kind: 'level', seriesId: 'cat-orange', level: 3, ticket: 'basic' },
    ]);
  });
});
```

`tests/ui-shell.test.ts`（整文件替换）：

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIXTURE_SAVES, fixtureKV, fixtureNow, midGame } from '../dev/fixtures';
import { getSeries } from '../src/content';
import { createNewSave } from '../src/engine/state';
import { mulberry32 } from '../src/engine/rng';
import { localDateKey } from '../src/engine/time';
import { loadSave } from '../src/save/storage';
import { validateSave } from '../src/save/schema';
import { TABS, tabOf } from '../src/ui/components/NavBar';
import { fmt, formatHours, seriesBadge, seriesShortName } from '../src/ui/model/format';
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
    expect(tabOf({ name: 'settings', back: { name: 'home' } })).toBe('home');
    expect(tabOf({ name: 'settings', back: { name: 'style', styleId: 'cat-orange-01', back: 'dex' } })).toBe('dex');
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
  it('Q 版系列角标是「Q版」，写实系列没有', () => {
    expect(seriesBadge(getSeries('cat-orange')!)).toBeNull();
    expect(seriesBadge(getSeries('cat-sweets')!)).toBe('Q版');
    expect(seriesBadge(getSeries('cat-wuxia')!)).toBe('Q版');
    expect(seriesBadge(getSeries('cat-office')!)).toBe('Q版');
  });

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
    ['pets', 'main', false, null],
    ['adopt', 'main', false, null],
  ] as const)('?save=%s 读出来是 source=%s corrupted=%s', async (save, source, corrupted, mainProblem) => {
    const loaded = await loadSave(fixtureKV(save, NOW), NOW);
    expect([loaded.source, loaded.corrupted, loaded.mainProblem]).toEqual([source, corrupted, mainProblem]);
  });

  it('每种存档都有用例', () => {
    expect([...FIXTURE_SAVES]).toEqual(['new', 'mid', 'corrupt', 'backup', 'future', 'pets', 'adopt']);
  });
});
```

`tests/visual/app.spec.ts`（整文件替换）：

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
  // 新玩家启动时就写一次，让新局成为主存档
  expect((await savedGame(page))!.coins).toBe(600);
  expect(errors).toEqual([]);
});

test('正常读到主存档：启动时不写存档（写过就会留下备份）', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid');
  await page.evaluate(() => window.__mzApp!.queue.idle());
  expect(await page.evaluate(() => Object.keys(window.__mzDev!.kv.data!))).toEqual(['mengzhua.save.main']);
  expect(await page.locator('.mz-toast').count()).toBe(0);
  expect(errors).toEqual([]);
});

test('新玩家启动时存档写不进去：提示「保存失败」', async ({ page }) => {
  const errors = watchErrors(page, [/存档写入失败/]);
  await openApp(page, 'save=new&kv=failing');
  await expect(page.locator('.mz-toast.error')).toHaveText('保存失败');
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
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=settings');
  await expect(page).toHaveScreenshot('app-settings.png');
  expect(errors).toEqual([]);
});

test('家：还没宠物时列出日常版进度前三的系列，点一行去图鉴并选中那个系列', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=home');
  await expect(page.getByText('集齐任意系列 9 款日常版，就能领养一只宠物')).toBeVisible();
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
  const errors = watchErrors(page);
  await openApp(page, 'save=backup');
  await expect(page.getByTestId('dialog').getByRole('heading')).toHaveText('存档已从备份恢复');
  await expect(page.getByTestId('coins').first()).toHaveText('12,860');
  expect((await savedGame(page))!.coins).toBe(12860);
  expect(errors).toEqual([]);
});

test('存档来自更新版本：说明读不了、新开了一局', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=future');
  const dialog = page.getByTestId('dialog');
  await expect(dialog.getByRole('heading')).toHaveText('存档版本太新');
  await expect(dialog).toContainText('来自更新版本的萌爪卡盒');
  expect(errors).toEqual([]);
});

test('WebView 太旧：提示更新 Android System WebView，可以关掉接着玩', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&webview=old');
  const dialog = page.getByTestId('dialog');
  await expect(dialog.getByRole('heading')).toHaveText('请更新 Android System WebView');
  await dialog.getByRole('button', { name: '知道了' }).click();
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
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
  const errors = watchErrors(page);
  await openApp(page, 'save=mid&route=home&celebrate=full:cat-orange');
  await expect(page.getByTestId('celebration').getByRole('heading')).toHaveText('橘猫系列全版本集齐！');
  await expect(page).toHaveScreenshot('app-celebrate-full.png');
  expect(errors).toEqual([]);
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
  const errors = watchErrors(page);
  await openApp(page, 'save=mid');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const now = await page.evaluate(() => window.__mzApp!.store.now());
  await expect.poll(async () => (await savedGame(page))?.wall.lastTick).toBe(now);
  expect((await savedGame(page))!.wall.bank).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
```



- [ ] **Step 2: 确认单测先失败**

```powershell
npx vitest run tests/ui-pets.test.ts tests/ui-shell.test.ts
```

预期：退出码非 0。还没有 `model/pets` 或新的路由。

- [ ] **Step 3: 写实现**


`src/ui/model/pets.ts`（整文件替换）：

```ts
import { ECONOMY } from '../../config/economy';
import { getSeries } from '../../content';
import { getPet, type BreedId } from '../../content/pets';
import { getItem, type ItemKind } from '../../content/shop';
import { findPet, petLevel } from '../../engine/pets';
import type { SaveState } from '../../engine/state';
import { localDateKey } from '../../engine/time';
import { TIER_NAME } from './format';

export function levelEnds(level: number): { prev: number; next: number | null } {
  const t = ECONOMY.pets.levelThresholds;
  if (level <= 1) return { prev: 0, next: t[0]! };
  if (level >= 10) return { prev: t[t.length - 1]!, next: null };
  return { prev: t[level - 2]!, next: t[level - 1]! };
}

/** 到达这一级时拿到的礼物说明。1 级没有 */
export function giftLabel(level: number): string {
  if (level === 5) return '精品盒免费券，解锁翻肚皮';
  if (level === 7) return '精品盒免费券，解锁打滚';
  if (level === 10) return '专属装扮和专属动作';
  const gift = ECONOMY.pets.levelGifts[level];
  if (!gift) return '';
  if ('coins' in gift) return `${gift.coins} 爪爪币`;
  return `${TIER_NAME[gift.ticket]}免费券`;
}

export interface PetPanel {
  seriesId: string;
  name: string;
  breed: BreedId;
  seriesName: string;
  level: number;
  affinity: number;
  prev: number;
  next: number | null;
  nextGift: string;
  pats: number;
  patMax: number;
  snacks: number;
  snackMax: number;
  toyPlays: number;
  toyMax: number;
  patEnabled: boolean;
  snacksOwned: { id: string; name: string; count: number }[];
  toysLeft: { id: string; name: string }[];
}

function countsFor(state: SaveState, seriesId: string, now: number) {
  if (localDateKey(now) > state.pets.today.date) return { pats: 0, snacks: 0, toys: [] as string[] };
  return state.pets.today.perPet[seriesId] ?? { pats: 0, snacks: 0, toys: [] };
}

export function petPanel(state: SaveState, seriesId: string, now: number): PetPanel | null {
  const pet = findPet(state, seriesId);
  const def = getPet(seriesId);
  const series = getSeries(seriesId);
  if (!pet || !def || !series) return null;
  const level = petLevel(pet.affinity);
  const ends = levelEnds(level);
  const day = countsFor(state, seriesId, now);
  const played = new Set(day.toys);
  const toyItems = state.pets.items.filter(id => getItem(id)?.kind === 'toy');
  const snacksOwned = Object.entries(state.pets.snacks)
    .filter(([, n]) => n > 0)
    .map(([id, count]) => ({ id, name: getItem(id)?.name ?? id, count }));
  return {
    seriesId,
    name: pet.name,
    breed: def.breed,
    seriesName: series.name,
    level,
    affinity: pet.affinity,
    prev: ends.prev,
    next: ends.next,
    nextGift: level >= 10 ? '已经满级' : giftLabel(level + 1),
    pats: day.pats,
    patMax: ECONOMY.pets.patsPerDay,
    snacks: day.snacks,
    snackMax: ECONOMY.pets.snacksPerDay,
    toyPlays: toyItems.filter(id => played.has(id)).length,
    toyMax: toyItems.length,
    patEnabled: day.pats < ECONOMY.pets.patsPerDay,
    snacksOwned,
    toysLeft: toyItems.filter(id => !played.has(id)).map(id => ({ id, name: getItem(id)?.name ?? id })),
  };
}

export interface ShopRow {
  id: string;
  name: string;
  kind: ItemKind;
  price: number;
  owned: boolean;
  stock: number;
  effect: string;
  shortfall: number;
}

export function shopRows(state: SaveState, kind: ItemKind): ShopRow[] {
  return Object.entries(ECONOMY.shop.price).flatMap(([id, price]) => {
    const item = getItem(id);
    if (!item || item.kind !== kind) return [];
    const owned = item.kind !== 'snack' && state.pets.items.includes(id);
    const stock = state.pets.snacks[id] ?? 0;
    const effect = item.kind === 'toy'
      ? `每天 +${ECONOMY.shop.toyAffinity[id]} 亲密度`
      : item.kind === 'snack'
        ? `+${ECONOMY.shop.snackAffinity[id]} 亲密度`
        : item.slot === 'head' ? '头饰' : item.slot === 'neck' ? '颈饰' : '身体';
    return [{
      id,
      name: item.name,
      kind,
      price,
      owned,
      stock,
      effect,
      shortfall: Math.max(0, price - state.coins),
    }];
  });
}

export function adoptablePets(state: SaveState): { seriesId: string; defaultName: string; breed: BreedId; seriesName: string }[] {
  const out = [];
  for (const seriesId of state.rewards.dailySet) {
    const def = getPet(seriesId);
    const series = getSeries(seriesId);
    if (!def || !series || findPet(state, seriesId)) continue;
    out.push({ seriesId, defaultName: def.defaultName, breed: def.breed, seriesName: series.name });
  }
  return out;
}

/** 买 qty 个还差多少。买得起是 0 */
export function coinShortfall(coins: number, price: number, qty: number): number {
  return Math.max(0, price * qty - coins);
}
```

`src/ui/store.ts`（整文件替换）：

```ts
import { SERIES } from '../content';
import type { BoxTier } from '../content/types';
import { ECONOMY } from '../config/economy';
import * as actions from '../engine/actions';
import type { ActionResult, Ctx, GameError, GameEvent } from '../engine/actions';
import type { Rng } from '../engine/rng';
import type { SaveState } from '../engine/state';
import { TIER_NAME } from './model/format';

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
  | { type: 'updateSettings'; patch: Partial<SaveState['settings']> }
  | { type: 'adoptPet'; seriesId: string; name: string }
  | { type: 'renamePet'; seriesId: string; name: string }
  | { type: 'patPet'; seriesId: string }
  | { type: 'feedPet'; seriesId: string; snackId: string }
  | { type: 'playWithPet'; seriesId: string; toyId: string }
  | { type: 'setOutfit'; seriesId: string; slot: 'head' | 'neck' | 'body'; itemId: string | null }
  | { type: 'buyItem'; itemId: string; quantity: number };

export type Dispatched =
  | { ok: true; state: SaveState; events: GameEvent[]; saved: boolean }
  | { ok: false; error: GameError };

/** 底部导航的五个入口（宠物设计文档 §6.1） */
export type Tab = 'open' | 'dex' | 'wall' | 'home' | 'tasks';

export type Route =
  | { name: Tab }
  | { name: 'style'; styleId: string; back: Tab }
  /** 设置页记着从哪一页进来的（完整路由，含款式详情），返回就回到那一页 */
  | { name: 'dress'; seriesId: string }
  | { name: 'shop'; tab: 'wear' | 'toy' | 'snack'; seriesId: string | null; focus: string | null }
  | { name: 'adopt'; seriesId: string }
  | { name: 'settings'; back: Route };

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error';
}

/** 还没编号的庆祝内容。分开写是因为 Omit 联合类型会丢掉只在某一支上的字段 */
export type CelebrationInput =
  | { kind: 'daily' | 'full'; seriesId: string; coins: number }
  | { kind: 'level'; seriesId: string; level: number; coins?: number; ticket?: BoxTier };

/** 集齐奖励和宠物升级共用的庆祝弹窗 */
export type Celebration = CelebrationInput & { id: number };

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
  not_adoptable: '还没集齐这个系列',
  already_adopted: '已经领养过了',
  bad_name: '名字要 1 到 8 个字',
  unknown_pet: '还没有这只宠物',
  daily_limit: '今天已经够了',
  no_snack: '零食不够了',
  unknown_item: '没有这件商品',
  not_owned: '还没买这件',
  wrong_slot: '这个部位穿不了',
  item_locked: '这件还不能穿',
  already_owned: '已经拥有了',
  bad_quantity: '数量不对',
};

const SAVE_FAILED_TEXT = '保存失败';

/** 提示条最多同时留几条；再来新的，最老的一条直接丢掉（不会等别的关了再冒出来） */
export const MAX_TOASTS = 3;

const COIN_SOURCE: Record<Extract<GameEvent, { type: 'coinsGained' }>['source'], string> = {
  collect: '收取',
  breakdown: '分解获得',
  checkin: '签到',
  task: '领取',
};

/** 事件该给的反馈：得币、得券弹提示（一次动作里同一来源的得币合成一条，如一次分解好几张）；集齐弹庆祝。抽到卡由开盒页自己显示，不在这里 */
export function feedbackFor(events: readonly GameEvent[]): { toasts: string[]; celebrations: CelebrationInput[] } {
  const toasts: string[] = [];
  const celebrations: CelebrationInput[] = [];
  const coinToast = new Map<keyof typeof COIN_SOURCE, { index: number; amount: number }>();
  for (const e of events) {
    if (e.type === 'coinsGained') {
      const prev = coinToast.get(e.source);
      const index = prev ? prev.index : toasts.push('') - 1;
      const amount = (prev?.amount ?? 0) + e.amount;
      coinToast.set(e.source, { index, amount });
      toasts[index] = `${COIN_SOURCE[e.source]} +${amount} 爪爪币`;
    }     else if (e.type === 'ticketGained') toasts.push(`获得${TIER_NAME[e.tier]}免费券 ×1`);
    else if (e.type === 'setCompleted') celebrations.push({ kind: e.kind, seriesId: e.seriesId, coins: e.coins });
    else if (e.type === 'petLevelUp') {
      celebrations.push({
        kind: 'level',
        seriesId: e.seriesId,
        level: e.level,
        ...(e.coins !== undefined ? { coins: e.coins } : {}),
        ...(e.ticket !== undefined ? { ticket: e.ticket } : {}),
      });
    }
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
    case 'adoptPet':
      return actions.adoptPet(state, action, ctx);
    case 'renamePet':
      return actions.renamePet(state, action, ctx);
    case 'patPet':
      return actions.patPet(state, action, ctx);
    case 'feedPet':
      return actions.feedPet(state, action, ctx);
    case 'playWithPet':
      return actions.playWithPet(state, action, ctx);
    case 'setOutfit':
      return actions.setOutfit(state, action, ctx);
    case 'buyItem':
      return actions.buyItem(state, action, ctx);
  }
}

/** 同一个错误码，不同动作说人话不一样 */
export function actionErrorText(action: Action, error: GameError, state: SaveState): string {
  if (error === 'daily_limit' && action.type === 'patPet') return '今天已经摸过 3 次啦';
  if (error === 'daily_limit' && action.type === 'feedPet') return '吃饱了';
  if (error === 'daily_limit' && action.type === 'playWithPet') return '今天玩过这个了';
  if (error === 'insufficient_coins' && action.type === 'buyItem') {
    const price = ECONOMY.shop.price[action.itemId] ?? 0;
    return `还差 ${Math.max(0, price * action.quantity - state.coins)} 爪爪币`;
  }
  return ERROR_TEXT[error];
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
      this.toast(actionErrorText(action, result.error, this.latest), 'error');
      return result;
    }
    this.latest = result.state;
    const seq = ++this.seq;
    const saved = await this.deps.save(result.state);
    if (seq > this.publishedSeq) {
      this.publishedSeq = seq;
      this.patch({ game: result.state });
    }
    if (!saved) this.saveFailedToast();
    const { toasts, celebrations } = feedbackFor(result.events);
    for (const text of toasts) this.toast(text);
    for (const c of celebrations) this.celebrate(c);
    return { ok: true, state: result.state, events: result.events, saved };
  }

  /** 不经过动作把当前存档写一次（启动时新开了局或换用了备份，让它成为主存档）；写失败提示「保存失败」 */
  async persist(): Promise<boolean> {
    const saved = await this.deps.save(this.latest);
    if (!saved) this.saveFailedToast();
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
    this.patch({ toasts: [...this.snap.toasts, { id: this.nextId++, text, tone }].slice(-MAX_TOASTS) });
  }

  dismissToast(id: number): void {
    this.patch({ toasts: this.snap.toasts.filter(t => t.id !== id) });
  }

  /** 排一个庆祝弹窗（集齐奖励由 dispatch 自动排；开发页也直接调） */
  celebrate(c: CelebrationInput): void {
    const id = this.nextId++;
    const next: Celebration = c.kind === 'level'
      ? { id, kind: 'level', seriesId: c.seriesId, level: c.level, coins: c.coins, ticket: c.ticket }
      : { id, kind: c.kind, seriesId: c.seriesId, coins: c.coins };
    this.patch({ celebrations: [...this.snap.celebrations, next] });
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

  /** 几次动作合并成一次写入、一起失败时只提示一次：已经有一条「保存失败」在显示就不再加，关掉之后再失败才会再弹 */
  private saveFailedToast(): void {
    if (!this.snap.toasts.some(t => t.text === SAVE_FAILED_TEXT)) this.toast(SAVE_FAILED_TEXT, 'error');
  }

  private patch(p: Partial<Snapshot>): void {
    this.snap = { ...this.snap, ...p };
    for (const listener of [...this.listeners]) listener();
  }
}
```

`src/ui/app.tsx`（整文件替换）：

```tsx
import { CelebrationHost } from './components/Celebration';
import { DialogHost } from './components/DialogHost';
import { NavBar } from './components/NavBar';
import { Toasts } from './components/Toasts';
import { Services, useSnapshot, type AppServices } from './hooks';
import { AdoptScreen } from './screens/AdoptScreen';
import { DexScreen } from './screens/DexScreen';
import { DressScreen } from './screens/DressScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ShopScreen } from './screens/ShopScreen';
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
    case 'dress':
      return <DressScreen seriesId={route.seriesId} />;
    case 'shop':
      return <ShopScreen route={route} />;
    case 'adopt':
      return <AdoptScreen seriesId={route.seriesId} />;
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

`src/ui/components/NavBar.tsx`（整文件替换）：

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

/** 当前页属于哪个入口：详情页和设置页算进打开它们的那个入口（设置页记的是完整路由，跟着往前追一层） */
export function tabOf(route: Route): Tab {
  if (route.name === 'settings') return tabOf(route.back);
  if (route.name === 'style') return route.back;
  if (route.name === 'dress' || route.name === 'shop' || route.name === 'adopt') return 'home';
  return route.name;
}

export function NavBar() {
  const { store } = useServices();
  const { route, game, immersive } = useSnapshot();
  // 每分钟看一次：过了零点，签到红点要亮起来
  const now = useNow(60_000);
  const current = tabOf(route);
  const dot: Partial<Record<Tab, boolean>> = { tasks: taskAttention(game, now) };
  return (
    // 沉浸（开盒动画、结果页）时导航收走了，键盘和读屏也进不来
    <nav class="mz-nav" aria-label="主导航" inert={immersive || undefined}>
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

`src/ui/components/Celebration.tsx`（整文件替换）：

```tsx
import type { ComponentChildren } from 'preact';
import { CardView } from '../../cards/CardView';
import { getSeries } from '../../content';
import { getPet } from '../../content/pets';
import { PetView } from '../../pets/PetView';
import type { PoseId } from '../../pets/poses';
import { useServices, useSnapshot } from '../hooks';
import { fmt, TIER_NAME } from '../model/format';
import { giftLabel } from '../model/pets';
import type { Celebration } from '../store';
import { Paw } from './icons';

interface ModalProps {
  art: ComponentChildren;
  title: string;
  sub?: string;
  rewards: readonly string[];
  button?: string;
  secondary?: { label: string; onClick(): void };
  onClose(): void;
}

/** 通用庆祝弹窗：一张图、标题、奖励列表、一个按钮（集齐奖励用；宠物升级以后也用它） */
export function CelebrationModal({ art, title, sub, rewards, button = '好的', secondary, onClose }: ModalProps) {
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
          {secondary && (
            <button class="mz-btn" onClick={secondary.onClick}>
              {secondary.label}
            </button>
          )}
          <button class="mz-btn pri" onClick={onClose}>
            {button}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 集齐奖励的内容：日常版集齐给限定卡背，全版本集齐给金色徽章 */
function SetCompleteModal({ c, onClose }: { c: Extract<Celebration, { kind: 'daily' | 'full' }>; onClose(): void }) {
  const { store } = useServices();
  const { game } = useSnapshot();
  const series = getSeries(c.seriesId);
  const pet = getPet(c.seriesId);
  const canAdopt = c.kind === 'daily' && pet !== undefined && !game.pets.adopted.some(p => p.seriesId === c.seriesId);
  const name = series?.name ?? '系列';
  const count = series?.styles.length ?? 9;
  if (c.kind === 'daily') {
    return (
      <CelebrationModal
        art={<CardView face={{ kind: 'back', edition: 'daily', rarity: 'n', seriesId: c.seriesId }} width={108} />}
        title={`集齐${name}日常版！`}
        rewards={[`+${fmt(c.coins)} 爪爪币`, `解锁限定卡背：${name}`]}
        sub={canAdopt ? `${count} 款日常版全部到手，可以领养${pet?.defaultName}了` : `${count} 款日常版全部到手`}
        secondary={canAdopt ? { label: `领养${pet?.defaultName}`, onClick: () => { onClose(); store.go({ name: 'adopt', seriesId: c.seriesId }); } } : undefined}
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

function levelPose(level: number): PoseId {
  if (level >= 10) return 'special';
  if (level >= 7) return 'roll';
  if (level >= 5) return 'belly';
  return 'sit';
}

function LevelModal({ c, onClose }: { c: Extract<Celebration, { kind: 'level' }>; onClose(): void }) {
  const pet = getPet(c.seriesId);
  const rewards = c.level === 5 || c.level === 7 || c.level === 10
    ? [giftLabel(c.level)]
    : [
      c.coins !== undefined ? `+${fmt(c.coins)} 爪爪币` : '',
      c.ticket !== undefined ? `${TIER_NAME[c.ticket]}免费券 ×1` : '',
    ].filter(line => line.length > 0);
  return (
    <CelebrationModal
      art={pet ? <PetView breed={pet.breed} pose={levelPose(c.level)} title={pet.defaultName} /> : null}
      title={`${pet?.defaultName ?? '宠物'}升到 ${c.level} 级！`}
      rewards={rewards}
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
  const close = () => store.dismissCelebration(first.id);
  if (first.kind === 'level') return <LevelModal key={first.id} c={first} onClose={close} />;
  return <SetCompleteModal key={first.id} c={first} onClose={close} />;
}
```

`src/ui/screens/DexScreen.tsx`（整文件替换）：

```tsx
import { CardView } from '../../cards/CardView';
import { cardFace, type CardFace } from '../../cards/face';
import { getSeries } from '../../content';
import type { Series } from '../../content/types';
import { boxesUntilPity } from '../../engine/gacha';
import { AnimalSwitch } from '../components/AnimalSwitch';
import { SeriesTabs } from '../components/SeriesTabs';
import { seriesBadge } from '../model/format';
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { dexBanner, dexCells, type DexBanner, type DexCell, type Progress } from '../model/dex';
import { adoptablePets } from '../model/pets';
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
        {b.chibi && <i class="mz-dex-badge q">Q版</i>}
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
  const waiting = adoptablePets(game).find(p => p.seriesId === series.id);
  return (
    <section class="mz-screen" data-screen="dex">
      <TopBar title="图鉴" sub={<AnimalSwitch />} />
      <div class="mz-dex-tabs">
        <SeriesTabs badgeOf={seriesBadge} />
      </div>
      <div class="mz-scroll">
        <Banner b={dexBanner(game, series)} />
        {waiting && (
          <button class="mz-btn pri" data-testid="dex-adopt" onClick={() => store.go({ name: 'adopt', seriesId: waiting.seriesId })}>
            可领养 {waiting.defaultName}
          </button>
        )}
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

`src/ui/screens/HomeScreen.tsx`（整文件替换）：

```tsx
import { useEffect, useState } from 'preact/hooks';
import { getPet } from '../../content/pets';
import type { PoseId } from '../../pets/poses';
import { PetView } from '../../pets/PetView';
import { TOY_ANCHORS, herdBehavior, stillMoments } from '../../pets/behavior';
import { ItemIcon } from '../../pets/outfits';
import { RoomBackdrop } from '../../pets/room';
import { TopBar } from '../components/TopBar';
import { useReducedMotion, useServices, useSnapshot } from '../hooks';
import { seriesShortName } from '../model/format';
import { topDailyProgress } from '../model/home';
import { adoptablePets, petPanel } from '../model/pets';
import './home.css';

const FLOOR_TOYS = ['tower', 'box', 'yarn', 'wand'];

function useHomeClock(reduced: boolean): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (reduced) return;
    let last = performance.now();
    let acc = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      if (document.visibilityState !== 'hidden') acc += now - last;
      last = now;
      setElapsed(acc);
    }, 200);
    return () => window.clearInterval(id);
  }, [reduced]);
  return reduced ? 0 : elapsed;
}

/** 家：房间、宠物、互动面板（宠物设计文档 §6.2–§6.3） */
export function HomeScreen() {
  const { store, haptics } = useServices();
  const { game } = useSnapshot();
  const reduced = useReducedMotion();
  const elapsed = useHomeClock(reduced);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [floatText, setFloatText] = useState<string | null>(null);
  const [menu, setMenu] = useState<'snack' | 'toy' | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');
  const [poseOf, setPoseOf] = useState<Record<string, PoseId>>({});
  const now = store.now();
  const pets = game.pets.adopted;
  const toys = game.pets.items.filter(id => FLOOR_TOYS.includes(id));
  const moments = reduced ? stillMoments(pets.length) : herdBehavior(game.createdAt >>> 0, pets.length, elapsed, game.pets.items);
  const waiting = adoptablePets(game);
  const panel = selected ? petPanel(game, selected, now) : null;

  useEffect(() => { setReady(true); }, []);

  const buzz = (kind: 'light' | 'medium') => {
    if (game.settings.haptics) haptics.impact(kind);
  };
  const holdPose = (seriesId: string, pose: PoseId) => {
    setPoseOf(prev => ({ ...prev, [seriesId]: pose }));
    window.setTimeout(() => {
      setPoseOf(prev => {
        const next = { ...prev };
        delete next[seriesId];
        return next;
      });
    }, 1600);
  };

  const pat = async () => {
    if (!selected) return;
    const r = await store.dispatch({ type: 'patPet', seriesId: selected });
    if (!r.ok) return;
    buzz('light');
    holdPose(selected, 'sit');
    const gain = r.events.find(e => e.type === 'affinityGained');
    if (gain && gain.type === 'affinityGained') setFloatText(`+${gain.amount} ♥`);
    if (r.events.some(e => e.type === 'petLevelUp')) buzz('medium');
  };

  return (
    <section class="mz-screen" data-screen="home" data-ready={ready ? 'true' : 'false'}>
      <TopBar
        title="家"
        sub={<button class="mz-shop-link" onClick={() => store.go({ name: 'shop', tab: 'wear', seriesId: pets.at(-1)?.seriesId ?? null, focus: null })}>商店</button>}
      />
      <div class="mz-home">
        <div class="mz-home-stage">
          <RoomBackdrop />
          {toys.map(id => {
            const at = TOY_ANCHORS[id]!;
            return (
              <div key={id} class="mz-toy" style={{ left: `${at.x}%`, top: `${at.y}%` }} data-toy={id}>
                <ItemIcon itemId={id} />
              </div>
            );
          })}
          {moments.some(m => m.prop === 'laser') && <i class="mz-laser" style={{ left: '48%', top: '78%' }} />}
          {pets.map((pet, index) => {
            const moment = moments[index];
            if (!moment) return null;
            return (
              <button
                key={pet.seriesId}
                class={`mz-pet-hit${index === pets.length - 1 ? ' newest' : ''}`}
                style={{ left: `${moment.x}%`, top: `${moment.y}%`, transform: `translate(-50%, -100%) scale(${moment.scale})` }}
                data-pet={pet.seriesId}
                onClick={() => { setSelected(pet.seriesId); setMenu(null); setRenaming(false); buzz('light'); }}
              >
                <PetView
                  breed={getPet(pet.seriesId)!.breed}
                  pose={poseOf[pet.seriesId] ?? moment.action}
                  facing={moment.facing}
                  outfit={pet.outfit}
                  title={pet.name}
                />
              </button>
            );
          })}
        </div>
        {waiting.length > 0 && (
          <button class="mz-adopt-banner" onClick={() => store.go({ name: 'adopt', seriesId: waiting[0]!.seriesId })}>
            有 {waiting.length} 只宠物等你领养
          </button>
        )}
        {pets.length === 0 && (
          <div class="mz-home-card">
            <h2>领养一只宠物</h2>
            <p>集齐任意系列 9 款日常版，就能领养一只宠物</p>
            {topDailyProgress(game).map(r => (
              <button
                key={r.seriesId}
                class="mz-progress-row"
                style={{ '--c': r.color }}
                onClick={() => { store.selectSeries(r.seriesId); store.go({ name: 'dex' }); }}
              >
                <b>{seriesShortName(r)}</b>
                <div class="mz-bar"><i style={{ width: `${(r.daily / r.total) * 100}%` }} /></div>
                <span>{r.daily}/{r.total}</span>
              </button>
            ))}
          </div>
        )}
        {panel && (
          <div class="mz-pet-panel" data-testid="pet-panel">
            {floatText && <div class="mz-float">{floatText}</div>}
            <header>
              {renaming ? (
                <form class="mz-rename" onSubmit={e => { e.preventDefault(); void store.dispatch({ type: 'renamePet', seriesId: panel.seriesId, name: draft }); setRenaming(false); }}>
                  <input value={draft} maxLength={16} onInput={e => setDraft((e.target as HTMLInputElement).value)} />
                  <button class="mz-btn pri" type="submit">好</button>
                </form>
              ) : (
                <button onClick={() => { setDraft(panel.name); setRenaming(true); }}>{panel.name}</button>
              )}
              <span class="mz-lv">Lv.{panel.level}</span>
              <small>{panel.seriesName}</small>
            </header>
            <div class="track"><i style={{ width: panel.next === null ? '100%' : `${((panel.affinity - panel.prev) / (panel.next - panel.prev)) * 100}%` }} /></div>
            <p>下一级：{panel.nextGift}</p>
            <div class="mz-counts">
              <span>摸摸 {panel.pats}/{panel.patMax}</span>
              <span>零食 {panel.snacks}/{panel.snackMax}</span>
              <span>玩具 {panel.toyPlays}/{panel.toyMax}</span>
            </div>
            <div class="mz-btns" style={{ marginTop: '8px' }}>
              <button class="mz-btn" disabled={!panel.patEnabled} onClick={() => void pat()}>{panel.patEnabled ? '摸摸' : '明天再来'}</button>
              <button class="mz-btn" onClick={() => {
                if (panel.snacksOwned.length === 0) store.go({ name: 'shop', tab: 'snack', seriesId: panel.seriesId, focus: null });
                else setMenu(menu === 'snack' ? null : 'snack');
              }}>{panel.snacksOwned.length === 0 ? '去商店买零食' : '喂零食'}</button>
              <button class="mz-btn" onClick={() => setMenu(menu === 'toy' ? null : 'toy')}>玩玩具</button>
              <button class="mz-btn" onClick={() => store.go({ name: 'dress', seriesId: panel.seriesId })}>换装</button>
            </div>
            {menu === 'snack' && panel.snacksOwned.length === 0 && (
              <button class="mz-btn pri" onClick={() => store.go({ name: 'shop', tab: 'snack', seriesId: panel.seriesId, focus: null })}>去商店买零食</button>
            )}
            {menu === 'snack' && panel.snacks >= panel.snackMax && <p>吃饱了</p>}
            {menu === 'snack' && panel.snacks < panel.snackMax && (
              <div class="mz-mini">
                {panel.snacksOwned.map(s => (
                  <button key={s.id} onClick={async () => {
                    const r = await store.dispatch({ type: 'feedPet', seriesId: panel.seriesId, snackId: s.id });
                    if (!r.ok) return;
                    buzz('light');
                    holdPose(panel.seriesId, 'eat');
                    const gain = r.events.find(e => e.type === 'affinityGained');
                    if (gain && gain.type === 'affinityGained') setFloatText(`+${gain.amount} ♥`);
                    setMenu(null);
                  }}>{s.name} ×{s.count}</button>
                ))}
              </div>
            )}
            {menu === 'toy' && (
              <div class="mz-mini">
                {panel.toysLeft.length === 0 && <span>今天的玩具都玩过了</span>}
                {panel.toysLeft.map(t => (
                  <button key={t.id} onClick={async () => {
                    const r = await store.dispatch({ type: 'playWithPet', seriesId: panel.seriesId, toyId: t.id });
                    if (!r.ok) return;
                    buzz('medium');
                    holdPose(panel.seriesId, 'play');
                    const gain = r.events.find(e => e.type === 'affinityGained');
                    if (gain && gain.type === 'affinityGained') setFloatText(`+${gain.amount} ♥`);
                    setMenu(null);
                  }}>{t.name}</button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
```

`src/ui/screens/DressScreen.tsx`（整文件替换）：

```tsx
import { useState } from 'preact/hooks';
import { ECONOMY } from '../../config/economy';
import { getPet } from '../../content/pets';
import { getItem, type Slot } from '../../content/shop';
import { petLevel } from '../../engine/pets';
import { PetView } from '../../pets/PetView';
import { ItemIcon } from '../../pets/outfits';
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { fmt } from '../model/format';
import './home.css';

const SLOTS: { id: Slot; label: string }[] = [
  { id: 'head', label: '头饰' },
  { id: 'neck', label: '颈饰' },
  { id: 'body', label: '身体' },
];

/** 换装：点已有的立刻穿上或脱下（宠物设计文档 §6.4） */
export function DressScreen({ seriesId }: { seriesId: string }) {
  const { store, haptics } = useServices();
  const { game } = useSnapshot();
  const [slot, setSlot] = useState<Slot>('head');
  const pet = game.pets.adopted.find(p => p.seriesId === seriesId);
  const def = getPet(seriesId);
  if (!pet || !def) {
    return (
      <section class="mz-screen" data-screen="dress">
        <TopBar title="换装" onBack={() => store.go({ name: 'home' })} />
        <p class="mz-page">还没有这只宠物</p>
      </section>
    );
  }
  const level = petLevel(pet.affinity);
  const items = Object.values(game.pets.items)
    .map(id => getItem(id))
    .filter(item => item && item.kind === 'wear' && item.slot === slot && !item.exclusiveFor);
  const exclusive = getItem(def.exclusiveItem);
  const showExclusive = exclusive?.slot === slot;
  const wearing = pet.outfit[slot];

  const toggle = async (itemId: string) => {
    const r = await store.dispatch({ type: 'setOutfit', seriesId, slot, itemId: wearing === itemId ? null : itemId });
    if (r.ok && game.settings.haptics) haptics.impact('light');
  };

  return (
    <section class="mz-screen" data-screen="dress" data-ready="true">
      <TopBar title={`${pet.name}的衣服`} onBack={() => store.go({ name: 'home' })} />
      <div class="mz-preview"><PetView breed={def.breed} pose="sit" outfit={pet.outfit} title={pet.name} /></div>
      <div class="mz-tabs">
        {SLOTS.map(s => (
          <button key={s.id} class={s.id === slot ? 'on' : ''} onClick={() => setSlot(s.id)}>{s.label}</button>
        ))}
      </div>
      <div class="mz-page mz-grid">
        {items.map(item => item && (
          <button key={item.id} class={`mz-item${wearing === item.id ? ' on' : ''}`} onClick={() => void toggle(item.id)}>
            <ItemIcon itemId={item.id} />
            <b>{item.name}</b>
            <small>{wearing === item.id ? '穿着' : '穿上'}</small>
          </button>
        ))}
        {showExclusive && exclusive && (
          <button
            class={`mz-item${wearing === exclusive.id ? ' on' : ''}`}
            disabled={level < ECONOMY.pets.unlockLevel.exclusive && wearing !== exclusive.id}
            onClick={() => void toggle(exclusive.id)}
          >
            <ItemIcon itemId={exclusive.id} />
            <b>{exclusive.name}</b>
            <small>{level < 10 ? 'Lv.10 解锁' : wearing === exclusive.id ? '穿着' : '专属'}</small>
          </button>
        )}
        {['bow', 'beret', 'strawberry-hat', 'duck-hat', 'wizard-hat', 'bell-collar', 'scarf', 'bowtie', 'pearls', 'sweater', 'raincoat', 'overalls', 'cape']
          .map(id => getItem(id))
          .filter(item => item && item.slot === slot && !game.pets.items.includes(item.id))
          .map(item => item && (
            <button key={item.id} class="mz-item" onClick={() => store.go({ name: 'shop', tab: 'wear', seriesId, focus: item.id })}>
              <ItemIcon itemId={item.id} />
              <b>{item.name}</b>
              <small>{fmt(ECONOMY.shop.price[item.id] ?? 0)} 爪爪币</small>
            </button>
          ))}
      </div>
    </section>
  );
}
```

`src/ui/screens/ShopScreen.tsx`（整文件替换）：

```tsx
import { useState } from 'preact/hooks';
import { ECONOMY } from '../../config/economy';
import { getPet } from '../../content/pets';
import { getItem, type Slot } from '../../content/shop';
import { PetView } from '../../pets/PetView';
import { ItemIcon } from '../../pets/outfits';
import { TopBar } from '../components/TopBar';
import { useServices, useSnapshot } from '../hooks';
import { fmt } from '../model/format';
import { coinShortfall, shopRows } from '../model/pets';
import type { Route } from '../store';
import './home.css';

type ShopRoute = Extract<Route, { name: 'shop' }>;

/** 宠物商店：服装、玩具、零食（宠物设计文档 §6.5） */
export function ShopScreen({ route }: { route: ShopRoute }) {
  const { store, haptics } = useServices();
  const { game } = useSnapshot();
  const [tab, setTab] = useState(route.tab);
  const [qty, setQty] = useState(1);
  const [tryOn, setTryOn] = useState<Partial<Record<Slot, string | null>>>({});
  const rows = shopRows(game, tab);
  const previewId = route.seriesId ?? game.pets.adopted.at(-1)?.seriesId ?? 'cat-orange';
  const def = getPet(previewId)!;
  const pet = game.pets.adopted.find(p => p.seriesId === previewId);
  const outfit = { head: null, neck: null, body: null, ...pet?.outfit, ...tryOn };
  const boughtFocus = route.focus && game.pets.items.includes(route.focus) ? route.focus : null;

  const buy = async (itemId: string, quantity: number) => {
    const r = await store.dispatch({ type: 'buyItem', itemId, quantity });
    if (r.ok && game.settings.haptics) haptics.impact('light');
  };

  return (
    <section class="mz-screen" data-screen="shop" data-tab={tab} data-ready="true">
      <TopBar title="商店" onBack={() => store.go({ name: 'home' })} />
      <div class="mz-tabs">
        {([['wear', '服装'], ['toy', '玩具'], ['snack', '零食']] as const).map(([id, label]) => (
          <button key={id} class={id === tab ? 'on' : ''} onClick={() => { setTab(id); setQty(1); }}>{label}</button>
        ))}
      </div>
      {tab === 'wear' && (
        <div class="mz-preview">
          <PetView breed={def.breed} pose="sit" outfit={outfit} title={pet?.name ?? def.defaultName} />
        </div>
      )}
      {boughtFocus && pet && (
        <div class="mz-page">
          <button class="mz-btn pri" onClick={() => {
            const item = getItem(boughtFocus);
            if (!item?.slot) return;
            void store.dispatch({ type: 'setOutfit', seriesId: pet.seriesId, slot: item.slot, itemId: boughtFocus });
          }}>给 {pet.name} 穿上</button>
        </div>
      )}
      <div class="mz-page mz-grid">
        {rows.map(row => {
          const item = getItem(row.id);
          const need = coinShortfall(game.coins, row.price, tab === 'snack' ? qty : 1);
          const stockRoom = ECONOMY.shop.maxSnackStock - (game.pets.snacks[row.id] ?? 0);
          const cant = row.owned || need > 0 || (tab === 'snack' && qty > stockRoom);
          return (
            <div key={row.id} class={`mz-item${route.focus === row.id || tryOn[item?.slot ?? 'head'] === row.id ? ' on' : ''}`} data-item={row.id}>
              <button class="mz-iconbtn" onClick={() => { if (tab === 'wear' && item?.slot) setTryOn(prev => ({ ...prev, [item.slot!]: row.id })); }}>
                <ItemIcon itemId={row.id} />
              </button>
              <b>{row.name}</b>
              <small>{row.effect}</small>
              <small>{row.owned ? '已拥有' : tab === 'snack' ? `有 ${row.stock} 个` : `${fmt(row.price)} 爪爪币`}</small>
              {!row.owned && (
                <button class="mz-btn" disabled={cant} onClick={() => void buy(row.id, tab === 'snack' ? qty : 1)}>
                  {need > 0 ? `还差 ${fmt(need)} 爪爪币` : '购买'}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {tab === 'snack' && (
        <div class="mz-qty mz-page">
          <span>数量</span>
          <input type="number" min={1} max={99} value={qty} onInput={e => setQty(Math.max(1, Math.min(99, Math.floor(Number((e.target as HTMLInputElement).value) || 1))))} />
        </div>
      )}
    </section>
  );
}
```

`src/ui/screens/AdoptScreen.tsx`（整文件替换）：

```tsx
import { useEffect, useState } from 'preact/hooks';
import { getPet } from '../../content/pets';
import { getSeries } from '../../content';
import { PetView } from '../../pets/PetView';
import { TopBar } from '../components/TopBar';
import { useReducedMotion, useServices, useSnapshot } from '../hooks';
import './home.css';

/** 领养：礼物盒打开，宠物跳出来，确认名字（宠物设计文档 §6.6） */
export function AdoptScreen({ seriesId }: { seriesId: string }) {
  const { store, haptics } = useServices();
  const { game } = useSnapshot();
  const reduced = useReducedMotion();
  const def = getPet(seriesId);
  const series = getSeries(seriesId);
  const [open, setOpen] = useState(reduced);
  const [name, setName] = useState(def?.defaultName ?? '');
  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => setOpen(true), 1500);
    return () => window.clearTimeout(id);
  }, [reduced]);
  if (!def || !series) {
    return (
      <section class="mz-screen" data-screen="adopt">
        <TopBar title="领养" onBack={() => store.go({ name: 'home' })} />
        <p class="mz-page">没有这只宠物</p>
      </section>
    );
  }
  return (
    <section class="mz-screen" data-screen="adopt" data-ready={open ? 'true' : 'false'}>
      <TopBar title={`领养${def.defaultName}`} onBack={() => store.go({ name: 'home' })} />
      <div class="mz-adopt">
        {open ? <PetView breed={def.breed} pose="special" title={def.defaultName} /> : <div class="mz-gift" aria-hidden="true">🎁</div>}
        <p>{series.name}的宠物</p>
        <input aria-label="宠物名字" value={name} onInput={e => setName((e.target as HTMLInputElement).value)} />
        <button
          class="mz-btn pri"
          onClick={async () => {
            const r = await store.dispatch({ type: 'adoptPet', seriesId, name });
            if (!r.ok) return;
            if (game.settings.haptics) haptics.impact('medium');
            store.go({ name: 'home' });
          }}
        >领养</button>
      </div>
    </section>
  );
}
```

`src/ui/screens/home.css`（整文件替换）：

```css
.mz-shop-link {
  border: 0;
  background: none;
  color: var(--mz-accent-dark);
  font-weight: 800;
  font-size: 15px;
}
.mz-iconbtn {
  border: 0;
  background: none;
  padding: 0;
}
.mz-home {
  position: relative;
  flex: 1;
  min-height: 0;
}
.mz-home-stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.mz-home-stage .mzp-room {
  width: 100%;
  height: 100%;
}
.mz-toy, .mz-pet-hit {
  position: absolute;
  transform: translate(-50%, -100%);
}
.mz-toy {
  width: 54px;
  pointer-events: none;
}
.mz-pet-hit {
  width: 128px;
  border: 0;
  padding: 0;
  background: none;
}
.mz-pet-hit.newest {
  filter: drop-shadow(0 0 8px #f08a38);
}
.mz-laser {
  position: absolute;
  width: 14px;
  height: 14px;
  margin: -7px 0 0 -7px;
  border-radius: 50%;
  background: #e23b3b;
  box-shadow: 0 0 8px #e23b3b;
}
.mz-adopt-banner, .mz-home-card {
  position: absolute;
  left: 16px;
  right: 16px;
  z-index: 2;
}
.mz-adopt-banner {
  top: 8px;
  border: 0;
  border-radius: 14px;
  padding: 10px 12px;
  background: #fff;
  color: #b4532a;
  font-weight: 800;
  box-shadow: 0 4px 14px rgba(80, 40, 10, 0.12);
}
.mz-home-card {
  bottom: 16px;
}
.mz-pet-panel {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 12px;
  z-index: 3;
  background: rgba(255, 252, 248, 0.96);
  border-radius: 18px;
  padding: 12px;
  box-shadow: 0 8px 24px rgba(80, 40, 10, 0.18);
}
.mz-pet-panel header {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.mz-pet-panel header button {
  border: 0;
  background: none;
  font-size: 18px;
  font-weight: 800;
  padding: 0;
}
.mz-lv {
  background: #f29340;
  color: #fff;
  border-radius: 10px;
  padding: 2px 8px;
  font-size: 13px;
  font-weight: 800;
}
.mz-pet-panel .track {
  height: 8px;
  border-radius: 99px;
  background: #f1e3d3;
  overflow: hidden;
  margin: 8px 0;
}
.mz-pet-panel .track i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #ff9aa8, #f2668b);
}
.mz-counts {
  display: flex;
  gap: 10px;
  color: var(--mz-muted);
  font-size: 13px;
}
.mz-float {
  position: absolute;
  right: 12px;
  top: -8px;
  color: #e2557a;
  font-weight: 800;
}
.mz-mini {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.mz-mini button {
  border: 0;
  border-radius: 999px;
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--mz-line);
  padding: 4px 10px;
  font-size: 13px;
}
.mz-rename {
  display: flex;
  gap: 8px;
}
.mz-rename input {
  flex: 1;
  border-radius: 10px;
  border: 1px solid var(--mz-line);
  padding: 6px 8px;
  font: inherit;
}
.mz-page {
  flex: 1;
  overflow: auto;
  padding: 0 16px 20px;
}
.mz-preview {
  width: 180px;
  margin: 0 auto;
}
.mz-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.mz-item {
  border: 0;
  border-radius: 14px;
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--mz-line);
  padding: 8px;
  text-align: left;
}
.mz-item.on {
  box-shadow: inset 0 0 0 2px var(--mz-accent);
}
.mz-item .mzp-icon {
  width: 64px;
  height: 64px;
}
.mz-item b { display: block; }
.mz-item small { color: var(--mz-muted); }
.mz-tabs {
  display: flex;
  gap: 8px;
  padding: 0 16px 8px;
}
.mz-tabs button {
  border: 0;
  background: #fff;
  border-radius: 999px;
  padding: 6px 12px;
  box-shadow: inset 0 0 0 1px var(--mz-line);
}
.mz-tabs button.on {
  background: var(--mz-accent);
  color: #fff;
}
.mz-qty {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
}
.mz-qty input {
  width: 72px;
  font: inherit;
  padding: 6px;
  border-radius: 8px;
  border: 1px solid var(--mz-line);
}
.mz-adopt {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 16px;
  gap: 12px;
}
.mz-adopt .mzp-pet {
  width: 220px;
}
.mz-gift {
  font-size: 64px;
  line-height: 1;
}
.mz-adopt input {
  width: 100%;
  max-width: 280px;
  font: inherit;
  font-size: 18px;
  text-align: center;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid var(--mz-line);
}
/* 全局 .mz-btn { flex: 1 } 在竖排 .mz-adopt 里会把按钮拉成一整条；这里关掉 */
.mz-adopt .mz-btn {
  flex: none;
  width: 100%;
  max-width: 280px;
}
```

`dev/app.ts`（整文件替换）：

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
```

`dev/fixtures.ts`（整文件替换）：

```ts
import type { Variant } from '../src/content/types';
import { createNewSave, type CardInstance, type SaveState } from '../src/engine/state';
import { HOUR_MS, localDateKey } from '../src/engine/time';
import { BACKUP_KEY, MAIN_KEY, memoryKV, type KV } from '../src/save/storage';

/** 开发页 ?save= 的几种存档 */
export const FIXTURE_SAVES = ['new', 'mid', 'corrupt', 'backup', 'future', 'pets', 'adopt'] as const;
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

/** 三只宠物、几件衣服和地板上的玩具。喵喵甜品屋已集齐但还没领养 */
export function petsGame(now: number): SaveState {
  const s = createNewSave(now - 6 * DAY_MS);
  s.coins = 8600;
  s.rewards.dailySet = ['cat-orange', 'cat-ragdoll', 'cat-office'];
  s.pets = {
    adopted: [
      { seriesId: 'cat-orange', name: '橘子', affinity: 160, giftedLevel: 3, outfit: { head: null, neck: 'scarf', body: null }, worn: ['scarf'], adoptedAt: now - 5 * DAY_MS },
      { seriesId: 'cat-ragdoll', name: '雪球', affinity: 80, giftedLevel: 2, outfit: { head: 'beret', neck: null, body: null }, worn: ['beret'], adoptedAt: now - 3 * DAY_MS },
      { seriesId: 'cat-office', name: '奥利奥', affinity: 20, giftedLevel: 1, outfit: { head: null, neck: 'bowtie', body: null }, worn: ['bowtie'], adoptedAt: now - DAY_MS },
    ],
    items: ['scarf', 'beret', 'bowtie', 'yarn', 'wand', 'box', 'tower'],
    snacks: { fish: 4, stick: 2 },
    today: { date: localDateKey(now), perPet: { 'cat-orange': { pats: 2, snacks: 1, toys: ['yarn'] } } },
  };
  return s;
}

/** 甜品屋日常版已集齐，还没领养 */
export function adoptGame(now: number): SaveState {
  const s = createNewSave(now);
  s.rewards.dailySet = ['cat-sweets'];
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
    case 'pets':
      return memoryKV({ [MAIN_KEY]: JSON.stringify(petsGame(now)) });
    case 'adopt':
      return memoryKV({ [MAIN_KEY]: JSON.stringify(adoptGame(now)) });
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



- [ ] **Step 4: 跑单测，并更新被家和庆祝弹窗改到的基准图**

```powershell
npm test
npm run typecheck
```

预期：`Tests  658 passed`。`tsc` 退出码 0。

然后更新截图。先确认 5287 和 5288 没有在听。这一步还没有 `home.spec.ts`，条数仍是 133。家的文案、庆祝弹窗的领养按钮、以及入口 CSS 会让下面四张图变：

```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual:update
```

预期：133 passed。变了的图是：

- `tests/visual/__screenshots__/win32/app-home.png`
- `tests/visual/__screenshots__/win32/app-celebrate-daily.png`
- `tests/visual/__screenshots__/win32/app-celebrate-full.png`
- `tests/visual/__screenshots__/win32/app-dialog-corrupt.png`

`app-dex.png` 和 `app-open-new.png` 不应变化。再跑一次不更新的：

```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```

预期：133 passed。

- [ ] **Step 5: 提交**

```powershell
git add -- src/ui/model/pets.ts src/ui/store.ts src/ui/app.tsx src/ui/components/NavBar.tsx src/ui/components/Celebration.tsx src/ui/screens/DexScreen.tsx src/ui/screens/HomeScreen.tsx src/ui/screens/DressScreen.tsx src/ui/screens/ShopScreen.tsx src/ui/screens/AdoptScreen.tsx src/ui/screens/home.css dev/app.ts dev/fixtures.ts tests/ui-pets.test.ts tests/ui-shell.test.ts tests/visual/app.spec.ts tests/visual/__screenshots__/win32/app-home.png tests/visual/__screenshots__/win32/app-celebrate-daily.png tests/visual/__screenshots__/win32/app-celebrate-full.png tests/visual/__screenshots__/win32/app-dialog-corrupt.png
git commit -m "feat: 家、换装、商店和领养页面"
git status --short
```

预期：提交成功，工作区干净。

---

### Task 7: 宠物画廊、页面截图和 README

**Files:**
- Create: `dev/pets.html`、`dev/pets.css`、`dev/pets.tsx`、`tests/visual/home.spec.ts`、`tests/visual/pets-lab.spec.ts`
- Modify: `vite.config.ts`、`README.md`

**Interfaces:**
- Consumes: `PetView`、`ItemIcon`、`RoomBackdrop`、`stillMoments`、`PETS`、`ITEMS`。
- Produces: `PET_SHOTS = ['shot=breeds', 'shot=actions', 'shot=clothes', 'shot=icons', 'shot=closeup', 'shot=room']`，挂在 `window.__PET_SHOTS__`。`dev/pets.html` 同时加进 Vite 的 `entries` 和 `devPages` 的 `rollupOptions.input`。

- [ ] **Step 1: 写画廊和两个截图文件，并替换 README、`vite.config.ts`**


`dev/pets.html`（整文件替换）：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="data:," />
    <title>萌爪卡盒 · 宠物画廊</title>
  </head>
  <body>
    <div id="lab"></div>
    <script type="module" src="/dev/pets.tsx"></script>
  </body>
</html>
```

`dev/pets.css`（整文件替换）：

```css
html, body { margin: 0; background: #fff8f0; }
body { font-family: system-ui, "Microsoft YaHei", sans-serif; color: #3d2b1f; }
#shot { padding: 12px; }
#shot h2 { margin: 8px 0; font-size: 16px; }
.row { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; }
.cell { width: 120px; text-align: center; font-size: 12px; }
.cell.big { width: 220px; }
.cell svg { width: 100%; height: auto; }
.room {
  position: relative;
  width: 390px;
  height: 640px;
  overflow: hidden;
  border-radius: 16px;
}
.room .mzp-room { width: 100%; height: 100%; }
.room .actor, .room .toy {
  position: absolute;
  width: 120px;
  transform: translate(-50%, -100%);
}
.room .toy { width: 52px; pointer-events: none; }
```

`dev/pets.tsx`（整文件替换）：

```tsx
import { render } from 'preact';
import { ITEMS, PETS } from '../src/content';
import { PetView } from '../src/pets/PetView';
import { stillMoments } from '../src/pets/behavior';
import { ItemIcon } from '../src/pets/outfits';
import { POSE_IDS } from '../src/pets/poses';
import { RoomBackdrop } from '../src/pets/room';
import './pets.css';

declare global {
  interface Window { __PET_SHOTS__?: string[]; }
}

export const PET_SHOTS = ['shot=breeds', 'shot=actions', 'shot=clothes', 'shot=icons', 'shot=closeup', 'shot=room'] as const;
export type PetShot = 'breeds' | 'actions' | 'clothes' | 'icons' | 'closeup' | 'room';
window.__PET_SHOTS__ = [...PET_SHOTS];

const CLOTHES = ['beret', 'scarf', 'sweater', 'cape'] as const;
const CLOTH_POSES = ['sit', 'lie', 'sleep', 'belly'] as const;
const CLOTH_BREEDS = ['orange', 'calico', 'tuxedo'] as const;

function parseShot(value: string | null): PetShot {
  if (value === 'actions' || value === 'clothes' || value === 'icons' || value === 'closeup' || value === 'room') return value;
  return 'breeds';
}

function Breeds() {
  return (
    <div>
      <h2>七个品种 · 坐姿</h2>
      <div class="row">
        {PETS.map(pet => (
          <div class="cell" key={pet.breed}>
            <PetView breed={pet.breed} pose="sit" title={pet.defaultName} />
            <div>{pet.defaultName}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Actions() {
  return (
    <div>
      <h2>橘猫 · 全部动作</h2>
      <div class="row">
        {POSE_IDS.map(id => (
          <div class="cell" key={id}>
            <PetView breed="orange" pose={id} title={id} />
            <div>{id}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Clothes() {
  return (
    <div>
      <h2>衣服贴合</h2>
      {CLOTH_BREEDS.map(breed => (
        <div class="row" key={breed}>
          {CLOTH_POSES.map(pose => (
            <div class="cell" key={`${breed}-${pose}`}>
              <PetView
                breed={breed}
                pose={pose}
                outfit={{ head: 'beret', neck: 'scarf', body: pose === 'belly' ? 'cape' : 'sweater' }}
                title={`${breed} ${pose}`}
              />
            </div>
          ))}
        </div>
      ))}
      <div class="row">
        {CLOTHES.map(id => (
          <div class="cell" key={id}><ItemIcon itemId={id} /><div>{id}</div></div>
        ))}
      </div>
    </div>
  );
}

function Icons() {
  return (
    <div>
      <h2>商品图标</h2>
      <div class="row">
        {ITEMS.map(item => (
          <div class="cell" key={item.id}>
            <ItemIcon itemId={item.id} />
            <div>{item.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Closeup() {
  return (
    <div class="cell big">
      <PetView breed="orange" pose="sit" outfit={{ head: null, neck: 'scarf', body: null }} title="橘子 · 条纹围巾" />
    </div>
  );
}

function Room() {
  const pets = PETS.slice(0, 3);
  const moments = stillMoments(3);
  return (
    <div class="room">
      <RoomBackdrop />
      {['tower', 'box', 'yarn', 'wand'].map(id => {
        const at = id === 'tower' ? { x: 16, y: 62 } : id === 'box' ? { x: 80, y: 72 } : id === 'yarn' ? { x: 40, y: 84 } : { x: 64, y: 60 };
        return <div class="toy" key={id} style={{ left: `${at.x}%`, top: `${at.y}%` }}><ItemIcon itemId={id} /></div>;
      })}
      {pets.map((pet, i) => {
        const m = moments[i]!;
        return (
          <div class="actor" key={pet.breed} style={{ left: `${m.x}%`, top: `${m.y}%`, transform: `translate(-50%, -100%) scale(${m.scale})` }}>
            <PetView breed={pet.breed} pose="sit" outfit={i === 0 ? { neck: 'scarf' } : i === 1 ? { head: 'beret' } : { neck: 'bowtie' }} title={pet.defaultName} />
          </div>
        );
      })}
    </div>
  );
}

function Shot() {
  const shot = parseShot(new URLSearchParams(location.search).get('shot'));
  return (
    <div id="shot" data-ready="true" data-shot={shot}>
      {shot === 'breeds' && <Breeds />}
      {shot === 'actions' && <Actions />}
      {shot === 'clothes' && <Clothes />}
      {shot === 'icons' && <Icons />}
      {shot === 'closeup' && <Closeup />}
      {shot === 'room' && <Room />}
    </div>
  );
}

render(<Shot />, document.getElementById('lab')!);
```

`tests/visual/home.spec.ts`（整文件替换）：

```ts
import { expect, test } from '@playwright/test';
import { PHONE, openApp, watchErrors } from './app-helpers';

test.use({ viewport: PHONE });

test('空房间：没有宠物，提示去集齐', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=new&route=home');
  await expect(page.locator('[data-screen="home"]')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByText('集齐任意系列 9 款日常版，就能领养一只宠物')).toBeVisible();
  await expect(page.locator('[data-pet]')).toHaveCount(0);
  await expect(page).toHaveScreenshot('app-home-empty.png');
  expect(errors).toEqual([]);
});

test('三只宠物和玩具', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=pets&route=home');
  await expect(page.locator('[data-screen="home"]')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('[data-pet]')).toHaveCount(3);
  await expect(page.locator('[data-toy]')).toHaveCount(4);
  await expect(page).toHaveScreenshot('app-home-pets.png');
  expect(errors).toEqual([]);
});

test('点宠物打开面板', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=pets&route=home');
  await page.locator('[data-pet="cat-orange"]').click();
  await expect(page.getByTestId('pet-panel')).toBeVisible();
  await expect(page.getByTestId('pet-panel')).toContainText('橘子');
  await expect(page.getByTestId('pet-panel')).toContainText('摸摸 2/3');
  await expect(page).toHaveScreenshot('app-home-panel.png');
  expect(errors).toEqual([]);
});

test('换装页', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=pets&route=dress:cat-orange');
  await expect(page.locator('[data-screen="dress"]')).toHaveAttribute('data-ready', 'true');
  await page.getByRole('button', { name: '颈饰' }).click();
  await expect(page.getByText('条纹围巾')).toBeVisible();
  await expect(page).toHaveScreenshot('app-dress.png');
  expect(errors).toEqual([]);
});

for (const tab of ['wear', 'toy', 'snack'] as const) {
  test(`商店 ${tab}`, async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, `save=pets&route=shop:${tab}`);
    await expect(page.locator('[data-screen="shop"]')).toHaveAttribute('data-tab', tab);
    await expect(page).toHaveScreenshot(`app-shop-${tab}.png`);
    expect(errors).toEqual([]);
  });
}

test('领养页直接看到打开后的宠物', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, 'save=adopt&route=adopt:cat-sweets');
  await expect(page.locator('[data-screen="adopt"]')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByLabel('宠物名字')).toHaveValue('团子');
  await expect(page).toHaveScreenshot('app-adopt.png');
  expect(errors).toEqual([]);
});
```

`tests/visual/pets-lab.spec.ts`（整文件替换）：

```ts
import { expect, test, type Page } from '@playwright/test';

const SHOTS = [
  { name: 'breeds', query: 'shot=breeds' },
  { name: 'actions', query: 'shot=actions' },
  { name: 'clothes', query: 'shot=clothes' },
  { name: 'icons', query: 'shot=icons' },
  { name: 'closeup', query: 'shot=closeup' },
  { name: 'room', query: 'shot=room' },
];

test.use({ viewport: { width: 390, height: 844 } });

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    errors.push(m.text());
  });
  return errors;
}

test('宠物画廊的截图列表和 PET_SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/pets.html?shot=breeds');
  await expect.poll(() => page.evaluate(() => window.__PET_SHOTS__)).toEqual(SHOTS.map(s => s.query));
});

for (const shot of SHOTS) {
  test(`宠物画廊 ${shot.name}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/dev/pets.html?${shot.query}`);
    await expect(page.locator('#shot')).toHaveAttribute('data-ready', 'true');
    await expect(page).toHaveScreenshot(`pets-lab-${shot.name}.png`);
    expect(errors).toEqual([]);
  });
}
```

`vite.config.ts`（整文件替换）：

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
      rollupOptions: { input: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html', 'dev/wall.html', 'dev/pets.html'] },
    }),
  },
  optimizeDeps: {
    // 开发页也是入口：启动时一起扫描它们的依赖，免得第一次打开时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html', 'dev/opening.html', 'dev/app.html', 'dev/wall.html', 'dev/pets.html'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'tests/visual/**'],
    environment: 'node',
    passWithNoTests: true,
  },
});
```

`README.md`（整文件替换）：

````markdown
# 萌爪卡盒

原创动物卡片盲盒 Android 单机游戏：花爪爪币开盲盒，收集真实感萌猫卡片和 Q 版漫画卡片，把喜欢的卡摆上展示墙产出爪爪币；集齐一个系列就能领养一只 Q 版宠物，在家里养。

> **开发中。** 第 1～6 阶段（游戏逻辑、卡面渲染、3D 开盒动画、界面、3D 展示墙、宠物之家）已完成，可以在电脑浏览器里玩（见「试玩」）。Q 版系列的插画和第 7 阶段的正式照片还没有，缺图时显示系列色占位。「卡面画廊」和「开盒动画」两节是程序实际渲染的截图（桌面 Chrome 里的开发页面，不是 Android 真机截图）；「预览（设计稿）」里是设计阶段的效果图，图里的名称、价格和数字有的还是占位，以设计文档为准。卡片里的猫咪照片由 AI 生成。

## 试玩

第 6 阶段的成果：家不再是占位页。集齐一个系列的 9 款日常版就能领养对应的 Q 版宠物，在房间里摸摸、喂零食、玩玩具、换装；商店卖衣服、玩具和零食。宠物是 SVG，不使用 three.js，入口包里仍然没有 three。展示墙仍是 three.js 的 3D 墙面。运行 `npm run dev` 后打开 http://localhost:5173/dev/app.html ，用的是设计稿里的照片和一份玩了一阵的存档（1 万多爪爪币、展示墙上 6 张卡）；`?save=pets` 是三只宠物和几件玩具，`?save=adopt` 是可以领养团子的存档。存档只在内存里，刷新就回到开头。宠物画廊在 http://localhost:5173/dev/pets.html ，展示墙近景在 http://localhost:5173/dev/wall.html 。

地址后面可以加参数换存档和环境（多个参数用 `&` 连起来）：

- `?save=new` 新玩家（第一次打开），`?save=corrupt` 主存档和备份都坏了、`?save=backup` 主存档坏了但备份完好、`?save=future` 存档来自更新的版本
- `?kv=local` 用浏览器真正的 localStorage 存档，刷新后还在（这时忽略 `save`）
- `?route=dex`、`wall`、`home`、`tasks`、`settings`、`style:cat-orange-01`、`dress:cat-orange`、`shop:wear`（或 `shop:toy`、`shop:snack`）、`adopt:cat-sweets` 直接打开某一页
- `?gl=0` 开盒舞台用 2D 版本、展示墙用平面网格，`?seed=1` 固定开盒结果，`?now=fixed` 把时间固定在 2026-12-01 10:00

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
| 4 | 界面：Preact 外壳和五个入口，开盒（结果页、跳过、震动）、图鉴、款式详情、展示墙（先用 CSS 网格）、任务、设置、集齐庆祝弹窗，接上存档，浏览器里可玩；家是占位页；新增 135 个单测（现共 581 个）、18 张页面和卡面截图比对 + 40 项检查 | 已完成 |
| 5 | 3D 展示墙：暖色条纹墙纸、木质挂镜线、三列相框和小射灯；多于一屏时上下滑动；气泡和按钮仍是 DOM。没有 WebGL 或上下文丢失时退回 CSS 网格。展示墙进页面才建、离开就释放。新增 18 个单测（现共 603 个）；重拍展示墙页，另加新玩家、平面网格降级和 3 张实验室图，截图测试现共 133 个 | 已完成 |
| 6 | 宠物之家：3 套 Q 版系列数据（图片先用系列色占位）、存档第 2 版、领养和亲密度、商店、SVG 宠物和家 / 换装 / 领养页面；新增 55 个单测（现共 658 个）、15 个页面和画廊截图（截图测试现共 148 个） | 已完成 |
| 7 | 内容生产：全部款式图（含 Q 版插画）、毛发图和花纹特写、字体子集 | 未开始 |
| 8 | Android 打包：Capacitor 生成 APK | 未开始 |

## 技术栈

- TypeScript + Vite，单测用 Vitest，卡面、开盒和页面截图测试用 Playwright（本机 Chrome）
- 界面 Preact（第 4 阶段），3D 场景 three.js（第 3 阶段开盒，第 5 阶段展示墙；开盒和展示墙按需加载，three 打进同一个共享包，不进入口包），宠物是 SVG + CSS 动画（第 6 阶段）
- Android 用 Capacitor 打包（第 8 阶段）

游戏逻辑是不依赖界面的纯函数：每个动作接收当前存档、参数和 `{ now, rng }`，返回新存档和事件，不修改传入的存档，所以时间和随机结果在测试里都能固定。所有数值集中在 `src/config/economy.ts`。

## 本地开发

开发环境是 Node 26、npm 11。

```bash
npm install
npm test                    # 单元测试
npm run typecheck           # 类型检查
npm run dev                 # 浏览器预览；开发版 App 在 /dev/app.html，卡面画廊在 /dev/gallery.html，开盒实验室在 /dev/opening.html，展示墙实验室在 /dev/wall.html，宠物画廊在 /dev/pets.html
npm run test:visual         # 卡面、开盒和页面截图测试（需要本机装有 Chrome）
npm run test:visual:update  # 有意改了卡面、开盒或页面后重拍基准图
npm run test:visual:preview # 同一套截图测试跑在生产包上：连开发页一起打包到 dist-dev/，再用 vite preview 起服务
npm run build               # 类型检查 + 构建到 dist/，最后检查 three 不在入口包里
```

`test:visual:update` 只重拍超过容差的图；改了样式想让基准图完全跟上时用 `npx playwright test --update-snapshots=all`，看过新图再提交。

本平台还没有基准图时（`tests/visual/__screenshots__/{平台}/`），`npm run test:visual` 第一次运行会写入基准图并报失败；看过图确认没问题后，再运行一次（或运行 `npm run test:visual:update`）。

截图测试默认在 5199 端口起 Vite，端口已经被占着时会直接复用那个服务器（可能是另一份检出；`test:visual:preview` 不复用，端口被占就报错）。同时开着别的开发服务器时换一个端口：PowerShell 里先 `$env:MZ_VISUAL_PORT = '5287'`，再运行上面的命令。Vite 8 同一个项目同时只能开一个开发服务器，跑截图测试前先关掉这份检出里自己开着的 `npm run dev`。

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
  content/      动物、系列、款式、宠物和商店商品（第一季 7 个猫系列）
  config/       economy.ts：价格、概率、产量、奖励等全部数值
  engine/       纯逻辑：抽卡、图鉴、展示墙、每日、宠物、商店、玩家动作
  pets/         矢量 Q 版宠物：动作模板、品种、衣服、房间和行为
  save/         存档校验、版本迁移、主存档 + 备份 + 恢复位读写
  three/        3D 场景：opening/ 是开盒舞台，wall/ 是展示墙；不支持 WebGL 时分别降级为 2D 翻卡和 CSS 网格
  ui/           界面：store（状态和存档队列）、model（页面数据的纯函数）、components、screens
  native/       震动、存储、前后台切换的封装（第 8 阶段换成 Capacitor 插件）
dev/            开发版 App、开发画廊、开盒实验室、展示墙实验室和宠物画廊（npm run dev 下使用；只有 test:visual:preview 会把它们打包到 dist-dev/）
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



- [ ] **Step 2: 生成新基准图，再跑两遍开发服务器和一遍生产包**

先确认 5287 和 5288 没有在听。不要手写 PNG。

```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual:update
```

预期：148 passed。新出现这些文件（都在 `tests/visual/__screenshots__/win32/`）：

- `app-home-empty.png`、`app-home-pets.png`、`app-home-panel.png`、`app-dress.png`
- `app-shop-wear.png`、`app-shop-toy.png`、`app-shop-snack.png`、`app-adopt.png`
- `pets-lab-breeds.png`、`pets-lab-actions.png`、`pets-lab-clothes.png`、`pets-lab-icons.png`、`pets-lab-closeup.png`、`pets-lab-room.png`

再跑一遍，不要更新：

```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual
```

预期：148 passed。

```powershell
npm test
npm run typecheck
npm run build
```

预期：

- `Tests  658 passed`
- `tsc` 退出码 0（`build` 里已经包含一次）
- 入口包大约 148.5 KB（`assets/index-*.js`）。哈希会变，大小要对。
- `assets/three.module-*.js` 大约 571.5 KB，并且只有这一个文件含 three
- 开盒大约 37.8 KB，展示墙大约 9.0 KB
- 最后一行是 `three 只在一个共享的按需包里`

生产包再跑一遍截图（会自己起预览，不要留着 5287 上的开发服务器）：

```powershell
$env:MZ_VISUAL_PORT = '5287'
npm run test:visual:preview
```

预期：148 passed。

```powershell
netstat -ano | Select-String 'LISTENING' | Select-String ':5287 |:5288 '
```

预期：没有输出。

- [ ] **Step 3: 提交**

```powershell
git add -- README.md vite.config.ts dev/pets.html dev/pets.css dev/pets.tsx tests/visual/home.spec.ts tests/visual/pets-lab.spec.ts tests/visual/__screenshots__/win32/app-home-empty.png tests/visual/__screenshots__/win32/app-home-pets.png tests/visual/__screenshots__/win32/app-home-panel.png tests/visual/__screenshots__/win32/app-dress.png tests/visual/__screenshots__/win32/app-shop-wear.png tests/visual/__screenshots__/win32/app-shop-toy.png tests/visual/__screenshots__/win32/app-shop-snack.png tests/visual/__screenshots__/win32/app-adopt.png tests/visual/__screenshots__/win32/pets-lab-breeds.png tests/visual/__screenshots__/win32/pets-lab-actions.png tests/visual/__screenshots__/win32/pets-lab-clothes.png tests/visual/__screenshots__/win32/pets-lab-icons.png tests/visual/__screenshots__/win32/pets-lab-closeup.png tests/visual/__screenshots__/win32/pets-lab-room.png
git commit -m "feat: 宠物画廊、页面截图和 README"
git status --short
```

预期：提交成功，工作区干净。不要提交本计划文件，也不要提交 `.superpowers/` 或 `graphify-out/`。

---

## 和设计文档不一致的地方

1. **买专属返回 `unknown_item`。** 没有单独的 `not_for_sale`。专属本来就不在 `sellableItems` 里。
2. **走位是一整群一起算的。** 设计稿的签名像是每只宠物单独算。单独算会抢同一个点，所以是 `herdBehavior` 再加 `petBehavior(..., petCount)`。
3. **走路是两个姿势 id：`walk-a` 和 `walk-b`。** 每 400ms 换一次。不是一条路径里的帧动画。
4. **减少动态效果时，领养页直接显示打开后的宠物。** 不播 1.5 秒礼盒，截图才稳。
5. **房间种子是 `createdAt`。** `?seed=1` 只固定开盒。Playwright 开着减少动态效果，页面截图走 `stillMoments`，不跟时钟走。
6. **宠物留在入口包。** 没有新的动态 import。入口从 107.1 KB 涨到 148.5 KB。three 仍是 571.5 KB，不进家的页面。
7. **披风是身体槽，画在脖子锚点、身体后面。** 这样坐和躺都能披在身后。
8. **校验比 §8.2 那一行稍严。** `worn` 必须是不重复的已知衣服 id（不能是玩具）。`today.perPet` 的值必须是非负整数的摸摸、零食，加上字符串数组的玩具。不拒绝「今天摸了 4 次」这种超过上限的计数（上限只在动作里拦）。不查 `giftedLevel` 是否和亲密度一致，也不查专属是不是 10 级才穿上。
9. **升级送的币和券只写在 `petLevelUp` 上。** 不再另发 `coinsGained` / `ticketGained`。
10. **`midGame` 不加宠物。** 新的开发存档是 `pets` 和 `adopt`。空房间是 `save=new`。
11. **画廊整页是 47 张，不是每个新款式一张。** 每个新系列多一张限定卡背和一张未开出的隐藏款。系列标签的无障碍名称把角标接在后面，例如「喵喵甜品屋Q版」。
12. **动作模板是同一套路径做变换。** 坐姿对齐原型。其他动作是移动、缩放、旋转，不是各自一条新路径。

## 自检

**设计文档覆盖：**

| 设计 | 内容 | Task |
|---|---|---|
| §3 | 三套 Q 版、`art: 'chibi'`、缺图用系列色、角标 | 1 |
| §4 | 领养、改名、四种亲密度、每日上限、等级和礼物、10 级专属、第一次穿 | 3、6 |
| §5 | 商店三页、价格、数量、专属不卖 | 1、3、6 |
| §6 | 家、面板、换装、商店、领养、升级庆祝 | 6 |
| §7 | SVG、七个品种、动作、衣服、房间、不用 WebGL、不用宠物图片 | 4、5、7 |
| §8.1–§8.2 | 存档第 2 版、迁移留下旧字段和 `createdAt`、坏档 | 2 |
| §8.3 | `src/pets/` 的边界；store 才调动作 | 3、5、6 |
| §8.5 | 时钟回拨不清每日计数 | 3 |
| §9 | 内容、领养、亲密度、等级、第一次穿、购买、迁移、绘制、边界、截图 | 1～7 |
| §10 | 本阶段要做的都在上面 | 1～7 |
| §11 | 家具、多房间、旅行、生病、一个系列多只、宠物每日任务、分享、季节商店、宠物音效 | 不做 |

**第 5 阶段遗留：** 灯泡中途脉冲、布局 Infinity / NaN、实验室 `lockText`、减少动态效果恢复帧、丢失上下文的 rAF 闩，都留到第 8 阶段。

**排练时改过、计划里已经是改后的写法：**

- `schema.ts` 的 `worn` 要先断言成 `string[]`。排练的存档提交漏了，typecheck 不过；补在画宠物那个提交里。计划写在 Task 2，Task 4 不再改 schema。
- 喂食先查每日上限，再查库存。先查库存时，库存也是 0 会返回 `no_snack`，测试要的是 `daily_limit`。
- `Celebration` 拆成 `CelebrationInput` 再带 `id`。`Omit` 联合类型会丢掉 `level` 和 `ticket`。
- `behavior.ts` 里从 `as const` 点位取出的坐标标成 `number`。
- `cards.spec.ts` 的 47 张、`open.spec.ts` 的七个系列名，排练时跟画廊一起提交。计划放在 Task 1，这样中途的截图测试仍然是 133 并且能过。
- 家和庆祝弹窗改掉的四张基准图，排练时跟画廊一起提交。计划放在 Task 6，和引起变化的 CSS 一起提交。

**占位：** 代码步骤都是整文件。没有把实现留成「参照某一任务」或空着以后再填。

**名称一致性：**

- `adoptPet`、`renamePet`、`patPet`、`feedPet`、`playWithPet`、`setOutfit`、`buyItem`（Task 3 的函数，Task 6 的 `Action` 用同样的名字）。
- `PoseId` 十个值（Task 4 定义，Task 5 的衣服和 Task 6 的面板用它们）。
- `herdBehavior`、`stillMoments`、`TOY_ANCHORS`（Task 5 定义，Task 6 的家和 Task 7 的画廊用它们）。
- `pets`、`adopt` 两个开发存档（Task 6 的夹具，Task 7 的截图查询用它们）。
- `data-screen` 是 `home` / `dress` / `shop` / `adopt`，面板是 `data-testid="pet-panel"`。

**测试数：**

- Vitest：603 → 626 → 632 → 645 → 648 → 653 → 658 → 658。
- Playwright：133 → 133 → 133 → 133 → 133 → 133 → 133 → 148。
- 新增单测 55。新增截图测试 15。

**边界：** 入口包没有 three。three 只在一个共享按需包。`src/pets/` 不 import config、three、cards、ui、save、engine/rng。宠物数字只在 `ECONOMY.pets` 和 `ECONOMY.shop`。开盒和展示墙的规则没改。
