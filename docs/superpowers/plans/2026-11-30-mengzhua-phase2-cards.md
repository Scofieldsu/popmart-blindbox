# 萌爪卡盒 第 2 阶段：卡面渲染 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用 Canvas 把每个版本的卡面、卡背和图鉴里没开出的隐藏款画成 600×840 的静态卡面（缓存后给界面、开盒动画、展示墙共用），在 DOM 卡片组件上叠加跟随倾斜的反光、镭射、折射纹、金箔流光和毛发视差效果层，并做一个开发画廊页面和截图测试。

**Architecture:** `src/cards/` 分三层：纯逻辑（`color`、`text`、`layout`、`face`、`tilt`，全部单测）；Canvas 画家（`paint/*`，每种卡框一个函数，用记录调用的假 context 测试）；浏览器层（`assets`、`fonts`、`render` 负责加载和缓存，`CardView.tsx` + `effects.css` 负责效果层）。`renderCardFace` 的流程是：解析卡面 → 加载照片（失败就画系列色占位）→ 等字体 → 画到 600×840 画布（有金箔的卡另画一张金箔遮罩）→ 按 `(styleId, variant, serial)` 缓存。开发画廊 `dev/gallery.html` 只在开发服务器上跑；Playwright 用本机 Chrome 给固定倾斜角的单卡截图比对。

**Tech Stack:** Node 26、npm 11、TypeScript 7、Vite 8、Vitest 5（已有）；本阶段新增 Preact 11.2 + @preact/preset-vite 2.10、@playwright/test 1.65（用本机 Chrome）。

本计划是 7 个阶段中的第 2 个。第 1 阶段（脚手架与游戏逻辑）已完成，当前 122 个单测全绿。后续阶段：3 3D 开盒 → 4 界面 → 5 3D 展示墙 → 6 内容生产（正式图片、毛发图、WebP、字体子集）→ 7 Android 打包，都不在本计划范围内。

设计文档：`docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`（卡面设计在第 4 节，错误处理在第 9 节，测试在第 10.2 节）。设计稿：`docs/superpowers/specs/2026-11-30-mengzhua-prototypes/cards-v3.html`（三档卡框，卡宽 240px）和 `editions-v1.html`（版本和卡背，卡宽 230px），效果图截图 `docs/images/cards.jpg`、`docs/images/editions.jpg`。本计划里的尺寸都已经换算到 600px 卡宽：cards-v3 的 px × 2.5，editions-v1 的 cqw × 6、px × 2.609。

## Global Constraints

- 游戏名「萌爪卡盒」；代码注释和用户可见文案用中文。
- 卡面画布固定 600×840（5:7），所有绘制坐标以它为准；DOM 效果层的尺寸用 `cqw` 和百分比，不写死像素。
- `src/cards/` 只能 import：`src/cards/` 内部文件、`src/content/`、`src/config/economy.ts`（只读收藏编号上限 `ECONOMY.serialMax`）、`src/engine/state.ts` 的类型（必须写 `import type`）、`preact`、`preact/hooks`。不得 import `src/engine/` 的其他文件、`src/save/`、`three`。`tests/cards-boundary.test.ts` 会检查这一条。
- 第 1 阶段的约束仍然有效：`src/engine/` 不访问 DOM、不调用 `Date.now()` / `Math.random()`，数值只在 `src/config/economy.ts`。本阶段不改 `src/engine/`、`src/save/`、`src/content/`、`src/config/`。
- 缺图是正常路径：款式照片或毛发图加载失败时画「系列色渐变 + 款式名」占位，不抛错、不 `console.error`（设计文档 §9）。
- 画布上的字统一用 `src/cards/fonts.ts` 的 `canvasFont` 拼字体串；画字前先 `await waitForCardFonts()`（`render.ts` 统一处理）。
- 卡面画布是静态的，动态效果只在 DOM 层（`effects.css` + `CardView.tsx`）。第 3、5 阶段直接拿 `FaceArt.canvas` 当 three.js 贴图。
- 设计文档 §9 的 WebView 要求：支持容器查询单位、`@property`、`mask-composite` 和 Canvas `createConicGradient`（`color-mix` 不在要求里，混色在 `src/cards/color.ts` 用 JS 做）。效果层可以用这些特性。
- 测试命令：`npm test`（Vitest，只收集 `tests/**/*.test.ts`，排除 `tests/visual/**`）；类型检查 `npm run typecheck`；截图测试 `npm run test:visual`（Playwright，只跑 `tests/visual/*.spec.ts`，用本机 Chrome）。
- 环境：Windows + PowerShell，Node 26、npm 11、TypeScript 7、Vite 8、Vitest 5。直接在 `main` 分支上提交（用户已同意）。

## 本阶段的决定

- **图片：** 现在只有 12 张设计稿 jpg（橘猫 01–08 和隐藏款、布偶 01、英短 01、橘猫毛发），正式 WebP 在第 6 阶段生成。本阶段**不往 `public/` 复制任何图片**，内容路径仍是 `.webp`。开发画廊用 `dev/devAssets.ts`：它用 `import.meta.glob` 把这 12 张设计稿映射到对应的内容路径，只在画廊里生效。其他路径照常解析，加载失败后走占位。这样做有两个原因：设计稿图不是正式资源，没必要在仓库里再存一份 3.4 MB；而暹罗猫系列一张图都没有，占位路径在画廊里自然会出现，也有截图测试覆盖。
- **字体：** `FONT_STACK` 把霞鹜文楷（LXGW WenKai）和马善政（Ma Shan Zheng）排在最前，后面是系统楷体和无衬线字体兜底。`FONT_FILES` 现在是空数组，是第 6 阶段放子集字体的唯一位置。`waitForCardFonts()` 先注册 `FONT_FILES`，再对每种字体调用 `document.fonts.load`；它只执行一次（结果缓存），永不 reject，在 Node 里直接完成。
- **Playwright：** 装 `@playwright/test@^1.65.1`，配置 `channel: 'chrome'` 用本机已装的 Chrome：不用下载约 150 MB 的浏览器，离线也能跑。代价是 Chrome 自动更新可能让渲染有细微变化，用 `maxDiffPixelRatio: 0.01`、`threshold: 0.2` 吸收；变化大时运行 `npm run test:visual:update` 重拍。截图测试放在 `tests/visual/*.spec.ts`，Vitest 配置里排除这个目录。
- **基准图：** 提交入库，路径 `tests/visual/__screenshots__/{platform}/`。现在只有一台 Windows 开发机，所以只有 `win32/` 一套（16 张，每张约 300×400，合计约 2–3 MB）；其他平台第一次运行会生成自己的那套。
- **开发画廊：** `dev/gallery.html` 是 Vite 开发服务器上的第二个页面，不进 `vite build`；`tsconfig` 的 `include` 加上 `dev`，所以它也要过类型检查。页面有三种模式。默认模式按区块展示：当前系列的 7 个变体 × 普通 / 稀有 / 隐藏（点一下翻到卡背）、3 种通用卡背和 4 种系列限定卡背、4 个系列的锁定隐藏款、缺图占位、3 种显示尺寸；顶部可以切换系列、开关动态效果和自动摆动。`?shot=<id>` 只放一张 240px 的卡，固定倾斜点，给截图测试用。`?view=readme` 是两行六张的展示图，用来生成 README 的 `docs/images/gallery.jpg`。
- **卡背圆角跟正面走：** 翻面时卡的形状不能变，所以卡背带上稀有度，圆角和同版本同稀有度的正面一致（日常版 13 / 40 / 55，闪耀版 37，珍藏版 31）。开盒时光柱颜色本来就预示了稀有度，卡背圆角不同不算剧透。
- **补稀有度文字：** 设计文档 §4.3 要求闪耀版和珍藏版都用文字徽标标出款式稀有度（★ 普通 / ★★ 稀有 / ✦ 隐藏），原型里毛毛卡、签名卡、至尊卡没画，本计划补上。
- **金箔流光：** 卡面画布上画静态金箔渐变；同时把所有金箔元素的白色剪影画进第二张「金箔遮罩」画布，转成 blob URL 当 CSS `mask-image`。流光层就只会在金箔字和金边上扫过。
- **卡面缓存：** 最多 64 张，按最近使用淘汰，淘汰时释放金箔遮罩的 blob URL。

---

## File Structure

| 文件 | 职责 |
|---|---|
| `src/cards/color.ts` | `#RRGGBB` 解析、`mix`（同 `color-mix(in srgb)`）、`lighten`、`darken`、`rgba` |
| `src/cards/text.ts` | 稀有度徽标、版本名、变体名、款式编号、收藏编号格式、`fitText`（缩字号再截断） |
| `src/cards/layout.ts` | 卡面尺寸、卡框类型、各卡框版式矩形、卡背版式、效果层分配表、几何换算（渐变线、cover 裁切、CSS 百分比、遮罩挖洞） |
| `src/cards/face.ts` | `CardFace`（正面 / 锁定 / 卡背）、`cardFace`、`backFace`、`faceKey`、`resolveFace` |
| `src/cards/assets.ts` | 内容路径 → URL（可替换）、图片加载（失败返回 null）、按 URL 去重、`loadCardAssets` |
| `src/cards/fonts.ts` | 字体栈、`canvasFont`、`FONT_FILES`（第 6 阶段填）、`waitForCardFonts` |
| `src/cards/cache.ts` | `FaceCache`：并发去重 + LRU + 失败不缓存 |
| `src/cards/paint/common.ts` | 画家共用：圆角路径、渐变、阴影、cover 贴图、文字、金箔字、胶囊标签、编号小牌、爪印、四角星、点阵、金边照片窗 |
| `src/cards/paint/photo.ts` | 照片窗（有图贴图、没图画占位）、毛发窗、占位配色 |
| `src/cards/paint/daily.ts` | 日常版三档：拍立得、收藏闪卡、隐藏款（含和锁定卡共用的隐藏款外壳） |
| `src/cards/paint/shine.ts` | 闪耀版银色 / 金色、静态折射纹 |
| `src/cards/paint/treasure.ts` | 珍藏版烫金厚卡、毛毛卡、爪印签名卡、至尊 1/1 |
| `src/cards/paint/locked.ts` | 图鉴里没开出的隐藏款（紫色星空 + 金色问号） |
| `src/cards/paint/back.ts` | 通用卡背（三种版本）和系列限定卡背 |
| `src/cards/paint/index.ts` | 按卡框分派的 `paintCard`，汇总导出 |
| `src/cards/render.ts` | `renderCardFace`、`getCardFace`（缓存）、`clearCardFaces`、浏览器依赖 |
| `src/cards/tilt.ts` | 指针 / 自动摆动 / 陀螺仪 → 倾斜角和光点、CSS 变量 |
| `src/cards/effects.css` | 卡片 3D 倾斜、翻面、所有动态效果层 |
| `src/cards/CardView.tsx` | Preact 卡片组件：贴卡面画布、叠效果层、处理倾斜和翻面 |
| `dev/gallery.html`、`dev/gallery.tsx`、`dev/gallery.css` | 开发画廊（三种模式） |
| `dev/shots.ts` | 截图测试用的 16 张卡面和固定倾斜点、README 截图用的 12 张 |
| `dev/devAssets.ts` | 开发用资源解析：有设计稿照片的内容路径换成设计稿 |
| `playwright.config.ts`、`tests/visual/cards.spec.ts`、`tests/visual/__screenshots__/win32/*.png` | 截图测试和基准图 |
| `tests/canvas-fake.ts` | 记录调用的假 Canvas context、假图片、画家输入工具 |
| `tests/cards-*.test.ts` | 各模块单测和模块边界检查 |

---

### Task 1: 颜色和文字工具

**Files:**
- Create: `src/cards/color.ts`、`src/cards/text.ts`
- Test: `tests/cards-color.test.ts`、`tests/cards-text.test.ts`

**Interfaces:**
- Consumes: `src/content/types.ts` 的 `Edition`、`Rarity`、`Style`、`Variant`、`EDITIONS`、`VARIANTS`、`editionOf`；`src/config/economy.ts` 的 `ECONOMY.serialMax`（`{ shine_gold: 50, tr_fur: 25, tr_auto: 25, tr_one: 1 }`）
- Produces:
  - `color.ts`：`type RGB = [number, number, number]`、`parseHex(hex): RGB`（非法时抛 `bad color <hex>`）、`toHex(c: RGB): string`（大写）、`mix(a, b, w): string`（w 是 a 的占比）、`lighten(hex, amount)`、`darken(hex, amount)`、`rgba(hex, alpha): string`
  - `text.ts`：`RARITY_BADGE: Record<Rarity, string>`、`EDITION_NAME: Record<Edition, string>`、`VARIANT_NAME: Record<Variant, string>`、`styleNoLabel(style): string`、`formatSerial(variant, serial?): string | null`、`type Measure = (text: string, size: number) => number`、`fitText(measure, text, maxWidth, size, minSize): { text: string; size: number }`

- [ ] **Step 1: 写失败的测试 tests/cards-color.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { darken, lighten, mix, parseHex, rgba, toHex } from '../src/cards/color';

describe('卡面颜色', () => {
  it('十六进制颜色解析和输出', () => {
    expect(parseHex('#F29340')).toEqual([242, 147, 64]);
    expect(parseHex('#f29340')).toEqual([242, 147, 64]);
    expect(toHex([242, 147, 64])).toBe('#F29340');
    expect(toHex([300, -5, 127.6])).toBe('#FF0080');
    expect(() => parseHex('red')).toThrow('bad color red');
  });

  it('mix 同 CSS color-mix(in srgb)：权重是第一个颜色的占比', () => {
    expect(mix('#F29340', '#FFFFFF', 0.55)).toBe('#F8C496');
    expect(mix('#F29340', '#000000', 0.7)).toBe('#A9672D');
    expect(mix('#F29340', '#6F93C9', 1)).toBe('#F29340');
    expect(mix('#F29340', '#6F93C9', 0)).toBe('#6F93C9');
  });

  it('lighten / darken 是和白色、黑色混合', () => {
    expect(lighten('#F29340', 0.45)).toBe('#F8C496');
    expect(darken('#F29340', 0.3)).toBe('#A9672D');
  });

  it('rgba 输出带透明度的颜色', () => {
    expect(rgba('#F29340', 0.5)).toBe('rgba(242, 147, 64, 0.5)');
    expect(rgba('#B8621F', 0.55)).toBe('rgba(184, 98, 31, 0.55)');
  });
});
```

- [ ] **Step 2: 写失败的测试 tests/cards-text.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { getStyle } from '../src/content';
import { EDITIONS, VARIANTS, editionOf } from '../src/content/types';
import { EDITION_NAME, RARITY_BADGE, VARIANT_NAME, fitText, formatSerial, styleNoLabel, type Measure } from '../src/cards/text';

const measure: Measure = (t, size) => [...t].length * size;

describe('卡面文字', () => {
  it('稀有度徽标、版本名和变体名', () => {
    expect(RARITY_BADGE).toEqual({ n: '★ 普通', r: '★★ 稀有', sp: '✦ 隐藏' });
    expect(EDITIONS.map(e => EDITION_NAME[e])).toEqual(['日常版', '闪耀版', '珍藏版']);
    for (const v of VARIANTS) expect(VARIANT_NAME[v].startsWith(EDITION_NAME[editionOf(v)])).toBe(true);
  });

  it('款式编号：常规款 No.01，隐藏款显示「隐藏款」', () => {
    expect(styleNoLabel(getStyle('cat-orange-01')!.style)).toBe('No.01');
    expect(styleNoLabel(getStyle('cat-ragdoll-08')!.style)).toBe('No.08');
    expect(styleNoLabel(getStyle('cat-orange-sp')!.style)).toBe('隐藏款');
  });

  it('收藏编号按上限补零，至尊固定 1 / 1，没有编号的变体返回 null', () => {
    expect(formatSerial('shine_gold', 23)).toBe('23/50');
    expect(formatSerial('shine_gold', 7)).toBe('07/50');
    expect(formatSerial('tr_fur', 8)).toBe('08/25');
    expect(formatSerial('tr_auto', 25)).toBe('25/25');
    expect(formatSerial('tr_one', 1)).toBe('1 / 1');
    expect(formatSerial('tr_one', undefined)).toBe('1 / 1');
    expect(formatSerial('shine_gold', undefined)).toBeNull();
    expect(formatSerial('shine_silver', undefined)).toBeNull();
    expect(formatSerial('daily', 3)).toBeNull();
    expect(formatSerial('tr_base', undefined)).toBeNull();
  });

  it('放得下时原样返回', () => {
    expect(fitText(measure, '揣手面包', 480, 60, 40)).toEqual({ text: '揣手面包', size: 60 });
  });

  it('放不下时按 1px 缩小字号', () => {
    expect(fitText(measure, '暹罗小魔术师呀', 300, 60, 30)).toEqual({ text: '暹罗小魔术师呀', size: 42 });
  });

  it('缩到最小字号还放不下就截断加省略号', () => {
    expect(fitText(measure, '一二三四五六七八九十', 100, 20, 16)).toEqual({ text: '一二三四五…', size: 16 });
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/cards-color.test.ts tests/cards-text.test.ts`
Expected: FAIL（找不到 `src/cards/color.ts`、`src/cards/text.ts`）

- [ ] **Step 4: 写 src/cards/color.ts**

```ts
/** 卡面配色小工具，颜色都用 #RRGGBB */
export type RGB = [number, number, number];

export function parseHex(hex: string): RGB {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`bad color ${hex}`);
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function toHex(c: RGB): string {
  return `#${c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** 同 CSS color-mix(in srgb, a w, b)：w 是 a 的占比 */
export function mix(a: string, b: string, w: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  return toHex([0, 1, 2].map(i => x[i] * w + y[i] * (1 - w)) as RGB);
}

/** 和白色混合，amount 是白色的占比 */
export function lighten(hex: string, amount: number): string {
  return mix(hex, '#FFFFFF', 1 - amount);
}

/** 和黑色混合，amount 是黑色的占比 */
export function darken(hex: string, amount: number): string {
  return mix(hex, '#000000', 1 - amount);
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
```

- [ ] **Step 5: 写 src/cards/text.ts**

```ts
import { ECONOMY } from '../config/economy';
import type { Edition, Rarity, Style, Variant } from '../content/types';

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

- [ ] **Step 6: 运行测试确认通过**

Run: `npx vitest run tests/cards-color.test.ts tests/cards-text.test.ts`
Expected: PASS（10 个测试：颜色 4 个、文字 6 个）

- [ ] **Step 7: 全量测试、类型检查并提交**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 132 个测试），类型检查退出码 0

```powershell
git add src/cards/color.ts src/cards/text.ts tests/cards-color.test.ts tests/cards-text.test.ts
git commit -m "feat: add card color and text helpers"
```

---

### Task 2: 卡框版式和效果层分配表

**Files:**
- Create: `src/cards/layout.ts`
- Test: `tests/cards-layout.test.ts`

**Interfaces:**
- Consumes: `src/content/types.ts` 的 `Edition`、`Rarity`、`Variant`、`EDITIONS`、`VARIANTS`
- Produces（全部从 `src/cards/layout.ts` 导出）:
  - `CARD_W = 600`、`CARD_H = 840`、`interface Rect { x; y; w; h }`、`FULL: Rect`
  - `type FrameKind = 'polaroid' | 'rare' | 'hidden' | 'shine_silver' | 'shine_gold' | 'tr_base' | 'tr_fur' | 'tr_auto' | 'tr_one'`、`FRAMES: readonly FrameKind[]`（按这个顺序）、`frameOf(variant, rarity): FrameKind`
  - `interface CardLayout { radius: number; photo: Rect | null; photoRadius: number; plate: Rect | null; fur: Rect | null; sticker: Rect | null }`、`layoutOf(frame): CardLayout`、`backLayout(edition, rarity): CardLayout`
  - `interface EdgeSpec { width: number; palette: 'rainbow' | 'gold' }`、`interface EffectSpec { glare: boolean; holo: number; photoHolo: number; prizm: number; shimmer: boolean; fur: boolean; sticker: boolean; edge: EdgeSpec | null; thick: boolean; pulse: boolean }`、`effectsOf(frame): EffectSpec`、`LOCKED_EFFECTS: EffectSpec`、`backEffects(edition): EffectSpec`
  - `gradientLine(angleDeg, r): { x0; y0; x1; y1 }`、`coverCrop(srcW, srcH, dstW, dstH): { sx; sy; sw; sh }`、`inset(r, d): Rect`、`pctRect(r): { left; top; width; height }`（字符串百分比）、`pctRadius(radius, rect = FULL): string`、`maskHole(r): { size: string; position: string }`

- [ ] **Step 1: 写失败的测试 tests/cards-layout.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { EDITIONS, VARIANTS, type Rarity } from '../src/content/types';
import {
  CARD_H, CARD_W, FRAMES, LOCKED_EFFECTS, backEffects, backLayout, coverCrop, effectsOf, frameOf, gradientLine,
  layoutOf, maskHole, pctRadius, pctRect, type Rect,
} from '../src/cards/layout';

const RARITIES: Rarity[] = ['n', 'r', 'sp'];
const inside = (r: Rect) => r.x >= 0 && r.y >= 0 && r.x + r.w <= CARD_W + 1e-9 && r.y + r.h <= CARD_H + 1e-9;
const expectLine = (l: { x0: number; y0: number; x1: number; y1: number }, e: [number, number, number, number]) => {
  [l.x0, l.y0, l.x1, l.y1].forEach((v, i) => expect(v).toBeCloseTo(e[i]!));
};

describe('卡框', () => {
  it('日常版按稀有度选卡框，其他变体各用自己的卡框', () => {
    expect(RARITIES.map(r => frameOf('daily', r))).toEqual(['polaroid', 'rare', 'hidden']);
    for (const v of VARIANTS.filter(x => x !== 'daily')) {
      for (const r of RARITIES) expect(frameOf(v, r)).toBe(v);
    }
  });

  it('卡面 600×840（5:7），各窗口都在卡内，照片窗左右居中', () => {
    expect(CARD_W / CARD_H).toBeCloseTo(5 / 7);
    for (const f of FRAMES) {
      const l = layoutOf(f);
      for (const r of [l.photo, l.plate, l.fur, l.sticker]) if (r) expect(inside(r)).toBe(true);
      expect(l.photo!.x + l.photo!.w / 2).toBeCloseTo(CARD_W / 2);
      expect(l.radius).toBeGreaterThan(0);
    }
  });

  it('只有毛毛卡和至尊有毛发窗，只有签名卡和至尊有签名贴纸，都在照片下方', () => {
    const withFur = FRAMES.filter(f => layoutOf(f).fur);
    const withSticker = FRAMES.filter(f => layoutOf(f).sticker);
    expect(withFur).toEqual(['tr_fur', 'tr_one']);
    expect(withSticker).toEqual(['tr_auto', 'tr_one']);
    for (const f of new Set([...withFur, ...withSticker])) {
      const l = layoutOf(f);
      for (const r of [l.fur, l.sticker]) if (r) expect(r.y).toBeGreaterThanOrEqual(l.photo!.y + l.photo!.h);
    }
  });

  it('卡背圆角和同版本同稀有度的正面一致，卡背没有照片窗', () => {
    expect(backLayout('daily', 'n').radius).toBe(layoutOf('polaroid').radius);
    expect(backLayout('daily', 'r').radius).toBe(layoutOf('rare').radius);
    expect(backLayout('daily', 'sp').radius).toBe(layoutOf('hidden').radius);
    expect(backLayout('shine', 'sp').radius).toBe(layoutOf('shine_gold').radius);
    expect(backLayout('treasure', 'n').radius).toBe(layoutOf('tr_one').radius);
    expect(backLayout('treasure', 'n').photo).toBeNull();
  });
});

describe('效果层', () => {
  it('按设计文档 4.5 节分配效果层', () => {
    for (const f of FRAMES) expect(effectsOf(f).glare).toBe(true);
    expect(FRAMES.filter(f => effectsOf(f).holo > 0)).toEqual(['rare', 'hidden', 'tr_one']);
    expect(effectsOf('rare').holo).toBeLessThan(effectsOf('hidden').holo);
    expect(FRAMES.filter(f => effectsOf(f).prizm > 0)).toEqual(['shine_silver', 'shine_gold']);
    expect(FRAMES.filter(f => effectsOf(f).fur)).toEqual(['tr_fur', 'tr_one']);
    expect(FRAMES.filter(f => effectsOf(f).sticker)).toEqual(['tr_auto', 'tr_one']);
    expect(FRAMES.filter(f => effectsOf(f).shimmer)).toEqual(['shine_gold', 'tr_base', 'tr_fur', 'tr_auto', 'tr_one']);
    expect(FRAMES.filter(f => effectsOf(f).thick)).toEqual(['tr_base', 'tr_fur', 'tr_auto', 'tr_one']);
    expect(FRAMES.filter(f => effectsOf(f).edge)).toEqual(['hidden', 'tr_one']);
    expect(LOCKED_EFFECTS.pulse).toBe(true);
    expect(LOCKED_EFFECTS.edge?.palette).toBe('rainbow');
    expect(EDITIONS.map(e => backEffects(e).thick)).toEqual([false, false, true]);
  });
});

describe('几何换算', () => {
  it('gradientLine 同 CSS linear-gradient 的角度（0deg 朝上，顺时针）', () => {
    expectLine(gradientLine(180, { x: 0, y: 0, w: 100, h: 200 }), [50, 0, 50, 200]);
    expectLine(gradientLine(90, { x: 0, y: 0, w: 100, h: 200 }), [0, 100, 100, 100]);
    expectLine(gradientLine(135, { x: 0, y: 0, w: 100, h: 100 }), [0, 0, 100, 100]);
  });

  it('coverCrop 同 object-fit: cover，居中裁切', () => {
    const c = coverCrop(768, 1024, 516, 588);
    expect(c.sx).toBeCloseTo(0);
    expect(c.sw).toBeCloseTo(768);
    expect(c.sh).toBeCloseTo(875.163, 2);
    expect(c.sy).toBeCloseTo(74.419, 2);
    expect(coverCrop(800, 400, 200, 200)).toEqual({ sx: 200, sy: 0, sw: 400, sh: 400 });
  });

  it('pctRect / pctRadius 把卡面像素换成 CSS 百分比', () => {
    expect(pctRect({ x: 42, y: 84, w: 516, h: 420 })).toEqual({ left: '7%', top: '10%', width: '86%', height: '50%' });
    expect(pctRadius(30)).toBe('5% / 3.571%');
    expect(pctRadius(16, { x: 0, y: 0, w: 200, h: 100 })).toBe('8% / 16%');
  });

  it('maskHole 算出在整卡遮罩上挖洞用的 mask-size / mask-position', () => {
    expect(maskHole({ x: 42, y: 84, w: 516, h: 420 })).toEqual({ size: '86% 50%', position: '50% 20%' });
    expect(maskHole({ x: 0, y: 0, w: 600, h: 840 })).toEqual({ size: '100% 100%', position: '0% 0%' });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/cards-layout.test.ts`
Expected: FAIL（找不到 `src/cards/layout.ts`）

- [ ] **Step 3: 写 src/cards/layout.ts**

数值来源：拍立得、收藏闪卡、隐藏款取自 `cards-v3.html`（px × 2.5），闪耀版、珍藏版取自 `editions-v1.html`（百分比照搬，px × 2.609）。效果强度取自两个原型里各层的 `opacity`。

```ts
import type { Edition, Rarity, Variant } from '../content/types';

/** 卡面画布尺寸（5:7）。所有绘制坐标都以它为准，显示时再缩放 */
export const CARD_W = 600;
export const CARD_H = 840;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FULL: Rect = { x: 0, y: 0, w: CARD_W, h: CARD_H };

/** 卡框：日常版按稀有度分三档（拍立得 / 收藏闪卡 / 圆角全图），其他变体各一种 */
export type FrameKind = 'polaroid' | 'rare' | 'hidden' | 'shine_silver' | 'shine_gold' | 'tr_base' | 'tr_fur' | 'tr_auto' | 'tr_one';

export const FRAMES: readonly FrameKind[] = ['polaroid', 'rare', 'hidden', 'shine_silver', 'shine_gold', 'tr_base', 'tr_fur', 'tr_auto', 'tr_one'];

const DAILY_FRAME: Record<Rarity, FrameKind> = { n: 'polaroid', r: 'rare', sp: 'hidden' };

export function frameOf(variant: Variant, rarity: Rarity): FrameKind {
  return variant === 'daily' ? DAILY_FRAME[rarity] : variant;
}

export interface CardLayout {
  /** 卡片圆角 */
  radius: number;
  /** 照片窗 */
  photo: Rect | null;
  photoRadius: number;
  /** 名牌（闪耀版的折射纹要避开它；隐藏款是毛玻璃名牌） */
  plate: Rect | null;
  /** 毛发窗 */
  fur: Rect | null;
  /** 爪印签名贴纸 */
  sticker: Rect | null;
}

/** 按卡面百分比取矩形（原型 CSS 里的 left / top / width / height 百分比） */
function pct(left: number, top: number, width: number, height: number): Rect {
  return { x: (left * CARD_W) / 100, y: (top * CARD_H) / 100, w: (width * CARD_W) / 100, h: (height * CARD_H) / 100 };
}

const BLANK = { photo: null, photoRadius: 0, plate: null, fur: null, sticker: null };
const treasurePhoto = (height: number): Rect => pct(11, 14.5, 78, height);

const LAYOUTS: Record<FrameKind, CardLayout> = {
  polaroid: { ...BLANK, radius: 13, photo: pct(7, 6, 86, 70) },
  rare: { ...BLANK, radius: 40, photo: pct(7, 11, 86, 60), photoRadius: 25, plate: pct(7, 74.5, 86, 21.5) },
  hidden: { ...BLANK, radius: 55, photo: { x: 10, y: 10, w: 580, h: 820 }, photoRadius: 45, plate: { x: 30, y: 656.4, w: 540, h: 150 } },
  shine_silver: { ...BLANK, radius: 37, photo: pct(7, 11, 86, 63), photoRadius: 21, plate: pct(7, 77.5, 86, 18) },
  shine_gold: { ...BLANK, radius: 37, photo: pct(7, 11, 86, 63), photoRadius: 21, plate: pct(7, 77.5, 86, 18) },
  tr_base: { ...BLANK, radius: 31, photo: treasurePhoto(56), photoRadius: 16 },
  tr_fur: { ...BLANK, radius: 31, photo: treasurePhoto(47), photoRadius: 16, fur: pct(12, 66, 38, 19) },
  tr_auto: { ...BLANK, radius: 31, photo: treasurePhoto(45), photoRadius: 16, sticker: pct(11, 63.5, 78, 21) },
  tr_one: { ...BLANK, radius: 31, photo: treasurePhoto(45), photoRadius: 16, fur: pct(13, 63.5, 30, 21), sticker: pct(47, 63.5, 40, 21) },
};

export function layoutOf(frame: FrameKind): CardLayout {
  return LAYOUTS[frame];
}

/**
 * 卡背版式：圆角和同版本同稀有度的正面一致，翻面时卡的形状不变。
 * 开盒时光柱颜色已经预示了稀有度，卡背圆角跟着变不算剧透。
 */
export function backLayout(edition: Edition, rarity: Rarity): CardLayout {
  const front = edition === 'daily' ? DAILY_FRAME[rarity] : edition === 'shine' ? 'shine_silver' : 'tr_base';
  return { ...BLANK, radius: LAYOUTS[front].radius };
}

/** 转动的流光边：宽度是卡面像素 */
export interface EdgeSpec {
  width: number;
  palette: 'rainbow' | 'gold';
}

/** 一张卡在 DOM 上叠哪些动态效果层（设计文档 4.5 节）；数字是层的不透明度，0 表示没有 */
export interface EffectSpec {
  /** 反光：所有卡都有 */
  glare: boolean;
  /** 整卡镭射 */
  holo: number;
  /** 照片窗里的镭射 */
  photoHolo: number;
  /** 闪耀版折射纹（只在金属边框上） */
  prizm: number;
  /** 金箔流光（只在金箔字和金边上） */
  shimmer: boolean;
  /** 毛发视差 + 光泽 */
  fur: boolean;
  /** 签名贴纸的反光 */
  sticker: boolean;
  /** 转动的流光边 */
  edge: EdgeSpec | null;
  /** 珍藏版厚卡的金色侧边 */
  thick: boolean;
  /** 图鉴锁定隐藏款的问号光晕 */
  pulse: boolean;
}

const NO_EFFECTS: EffectSpec = {
  glare: true, holo: 0, photoHolo: 0, prizm: 0, shimmer: false, fur: false, sticker: false, edge: null, thick: false, pulse: false,
};
const TREASURE: EffectSpec = { ...NO_EFFECTS, photoHolo: 0.14, shimmer: true, thick: true };

const EFFECTS: Record<FrameKind, EffectSpec> = {
  polaroid: NO_EFFECTS,
  rare: { ...NO_EFFECTS, holo: 0.3 },
  hidden: { ...NO_EFFECTS, holo: 0.34, edge: { width: 10, palette: 'rainbow' } },
  shine_silver: { ...NO_EFFECTS, photoHolo: 0.22, prizm: 0.8 },
  shine_gold: { ...NO_EFFECTS, photoHolo: 0.22, prizm: 0.55, shimmer: true },
  tr_base: TREASURE,
  tr_fur: { ...TREASURE, fur: true },
  tr_auto: { ...TREASURE, sticker: true },
  tr_one: { ...TREASURE, holo: 0.22, fur: true, sticker: true, edge: { width: 10.4, palette: 'gold' } },
};

export function effectsOf(frame: FrameKind): EffectSpec {
  return EFFECTS[frame];
}

/** 图鉴里没开出的隐藏款：隐藏款卡框的彩虹边 + 镭射 + 问号光晕 */
export const LOCKED_EFFECTS: EffectSpec = { ...NO_EFFECTS, holo: 0.25, edge: { width: 10, palette: 'rainbow' }, pulse: true };

export function backEffects(edition: Edition): EffectSpec {
  return { ...NO_EFFECTS, thick: edition === 'treasure' };
}

/** CSS linear-gradient(角度) 铺在矩形 r 上的起止点（0deg 朝上，顺时针） */
export function gradientLine(angleDeg: number, r: Rect): { x0: number; y0: number; x1: number; y1: number } {
  const a = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const half = (Math.abs(r.w * dx) + Math.abs(r.h * dy)) / 2;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  return { x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half };
}

/** 同 object-fit: cover：在源图里居中裁出和目标同比例的一块 */
export function coverCrop(srcW: number, srcH: number, dstW: number, dstH: number): { sx: number; sy: number; sw: number; sh: number } {
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const sw = dstW / scale;
  const sh = dstH / scale;
  return { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh };
}

/** 四边各缩进 d（d 为负时向外扩） */
export function inset(r: Rect, d: number): Rect {
  return { x: r.x + d, y: r.y + d, w: r.w - 2 * d, h: r.h - 2 * d };
}

const pc = (v: number, total: number): string => `${+((v / total) * 100).toFixed(3)}%`;

/** 卡面矩形 → CSS 百分比定位（DOM 效果层用，任何显示尺寸都对得上） */
export function pctRect(r: Rect): { left: string; top: string; width: string; height: string } {
  return { left: pc(r.x, CARD_W), top: pc(r.y, CARD_H), width: pc(r.w, CARD_W), height: pc(r.h, CARD_H) };
}

/** 圆角 → CSS 椭圆圆角百分比（相对 rect 的宽和高） */
export function pctRadius(radius: number, rect: Rect = FULL): string {
  return `${pc(radius, rect.w)} / ${pc(radius, rect.h)}`;
}

/** 在整卡遮罩上为矩形 r 挖洞用的 mask-size / mask-position */
export function maskHole(r: Rect): { size: string; position: string } {
  const pos = (v: number, size: number, total: number) => (size >= total ? '0%' : pc(v, total - size));
  return { size: `${pc(r.w, CARD_W)} ${pc(r.h, CARD_H)}`, position: `${pos(r.x, r.w, CARD_W)} ${pos(r.y, r.h, CARD_H)}` };
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/cards-layout.test.ts`
Expected: PASS（9 个测试）

- [ ] **Step 5: 全量测试、类型检查并提交**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 141 个测试），类型检查退出码 0

```powershell
git add src/cards/layout.ts tests/cards-layout.test.ts
git commit -m "feat: add card frame layouts, effect table and geometry helpers"
```

---

### Task 3: 卡面描述、资源加载、字体和缓存

**Files:**
- Create: `src/cards/face.ts`、`src/cards/assets.ts`、`src/cards/fonts.ts`、`src/cards/cache.ts`
- Modify: `tsconfig.json`（`types` 加 `vite/client`，`import.meta.env` 要用）
- Test: `tests/cards-face.test.ts`、`tests/cards-assets.test.ts`、`tests/cards-fonts.test.ts`、`tests/cards-cache.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `frameOf`、`FrameKind`；`src/content` 的 `getSeries`、`getStyle`、`editionOf` 和类型；`src/engine/state.ts` 的 `CardInstance { id; styleId; variant; serial?; obtainedAt }`（只用类型）
- Produces:
  - `face.ts`：`type CardFace = { kind: 'card'; styleId; variant; serial? } | { kind: 'locked'; seriesId } | { kind: 'back'; edition; rarity; seriesId? }`、`type ResolvedFace = { kind: 'card'; series; style; variant; serial?; frame } | { kind: 'locked'; series } | { kind: 'back'; edition; rarity; series: Series | null }`、`cardFace(c: Pick<CardInstance, 'styleId' | 'variant' | 'serial'>): CardFace`、`backFace(c: Pick<CardInstance, 'styleId' | 'variant'>, unlockedBacks: readonly string[]): CardFace`、`faceKey(face): string`、`resolveFace(face): ResolvedFace`（查不到抛 `unknown style <id>` / `unknown series <id>`）
  - `assets.ts`：`interface CardImage { source: CanvasImageSource; width; height }`、`type ImageLoader = (url) => Promise<CardImage | null>`、`type AssetResolver = (path) => string`、`defaultResolve`、`setAssetResolver(r | null)`、`resolveAsset(path)`、`loadImageElement: ImageLoader`、`memoLoader(load): ImageLoader`、`interface CardAssets { photo; fur; furUrl: string | null }`、`loadCardAssets(series, style, needFur, load): Promise<CardAssets>`
  - `fonts.ts`：`type FontRole = 'sans' | 'kai' | 'brush'`、`FONT_STACK: Record<FontRole, string>`、`canvasFont(role, size, weight = 400, italic = false): string`、`interface FontFile { family; url; weight? }`、`FONT_FILES: readonly FontFile[]`、`waitForCardFonts(): Promise<void>`
  - `cache.ts`：`class FaceCache<T> { constructor(capacity: number, onEvict?: (value: T) => void); readonly size: number; get(key, make: () => Promise<T>): Promise<T>; clear(): void }`

- [ ] **Step 1: 改 tsconfig.json**

把 `"types": []` 改成 `"types": ["vite/client"]`，其他不变：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "types": ["vite/client"]
  },
  "include": ["src", "tests", "vite.config.ts"]
}
```

- [ ] **Step 2: 写失败的测试 tests/cards-face.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { backFace, cardFace, faceKey, resolveFace } from '../src/cards/face';

describe('卡面描述', () => {
  it('从卡片实例得到卡面，key 区分款式、变体和编号', () => {
    const gold = cardFace({ styleId: 'cat-orange-02', variant: 'shine_gold', serial: 23 });
    expect(gold).toEqual({ kind: 'card', styleId: 'cat-orange-02', variant: 'shine_gold', serial: 23 });
    expect(faceKey(gold)).toBe('card:cat-orange-02:shine_gold:23');
    expect(faceKey(cardFace({ styleId: 'cat-orange-02', variant: 'shine_gold', serial: 7 }))).toBe('card:cat-orange-02:shine_gold:7');
    expect(faceKey(cardFace({ styleId: 'cat-orange-02', variant: 'shine_silver' }))).toBe('card:cat-orange-02:shine_silver:-');
  });

  it('锁定隐藏款和卡背的 key', () => {
    expect(faceKey({ kind: 'locked', seriesId: 'cat-orange' })).toBe('locked:cat-orange');
    expect(faceKey({ kind: 'back', edition: 'shine', rarity: 'r' })).toBe('back:shine:r:-');
    expect(faceKey({ kind: 'back', edition: 'daily', rarity: 'n', seriesId: 'cat-orange' })).toBe('back:daily:n:cat-orange');
  });

  it('卡背按变体选版本，集齐日常版解锁后换系列限定卡背', () => {
    const c = { styleId: 'cat-orange-03', variant: 'tr_fur' as const };
    expect(backFace(c, [])).toEqual({ kind: 'back', edition: 'treasure', rarity: 'r' });
    expect(backFace(c, ['cat-orange'])).toEqual({ kind: 'back', edition: 'treasure', rarity: 'r', seriesId: 'cat-orange' });
    expect(backFace({ styleId: 'cat-ragdoll-sp', variant: 'daily' }, ['cat-orange'])).toEqual({ kind: 'back', edition: 'daily', rarity: 'sp' });
  });

  it('resolveFace 查出系列、款式和卡框；查不到时抛错', () => {
    const r = resolveFace({ kind: 'card', styleId: 'cat-orange-sp', variant: 'daily' });
    expect(r.kind === 'card' && [r.series.id, r.style.name, r.frame]).toEqual(['cat-orange', '橘猫小国王', 'hidden']);
    const b = resolveFace({ kind: 'back', edition: 'daily', rarity: 'n', seriesId: 'cat-british' });
    expect(b.kind === 'back' && b.series?.name).toBe('英短蓝猫系列');
    expect(() => resolveFace({ kind: 'card', styleId: 'cat-orange-99', variant: 'daily' })).toThrow('unknown style');
    expect(() => resolveFace({ kind: 'locked', seriesId: 'cat-nope' })).toThrow('unknown series');
  });
});
```

- [ ] **Step 3: 写失败的测试 tests/cards-assets.test.ts**

```ts
import { afterEach, describe, expect, it } from 'vitest';
import { defaultResolve, loadCardAssets, memoLoader, resolveAsset, setAssetResolver, type CardImage, type ImageLoader } from '../src/cards/assets';
import { getStyle } from '../src/content';

const img = (w = 768, h = 1024): CardImage => ({ source: {} as CanvasImageSource, width: w, height: h });
const { series, style } = getStyle('cat-orange-01')!;

afterEach(() => setAssetResolver(null));

describe('卡面资源', () => {
  it('内容路径按 BASE_URL 解析，可以换成别的解析方式', () => {
    expect(defaultResolve('assets/content/cat/orange/01.webp')).toBe('/assets/content/cat/orange/01.webp');
    expect(resolveAsset('assets/content/cat/orange/01.webp')).toBe('/assets/content/cat/orange/01.webp');
    setAssetResolver(p => `https://cdn.test/${p}`);
    expect(resolveAsset('a.webp')).toBe('https://cdn.test/a.webp');
    setAssetResolver(null);
    expect(resolveAsset('a.webp')).toBe('/a.webp');
  });

  it('图片都加载失败时返回 null（走系列色占位），不抛错', async () => {
    const asked: string[] = [];
    const fail: ImageLoader = async url => { asked.push(url); return null; };
    expect(await loadCardAssets(series, style, true, fail)).toEqual({ photo: null, fur: null, furUrl: null });
    expect(asked).toEqual(['/assets/content/cat/orange/01.webp', '/assets/content/cat/orange/fur.webp']);
  });

  it('只有需要毛发窗时才加载毛发图，加载成功才给出毛发图 URL', async () => {
    const asked: string[] = [];
    const ok: ImageLoader = async url => { asked.push(url); return img(); };
    const noFur = await loadCardAssets(series, style, false, ok);
    expect(noFur.fur).toBeNull();
    expect(noFur.furUrl).toBeNull();
    expect(asked).toEqual(['/assets/content/cat/orange/01.webp']);
    const withFur = await loadCardAssets(series, style, true, ok);
    expect(withFur.photo).not.toBeNull();
    expect(withFur.furUrl).toBe('/assets/content/cat/orange/fur.webp');
  });

  it('memoLoader：同一 URL 只加载一次，加载抛错当作失败', async () => {
    let calls = 0;
    const flaky = memoLoader(async url => { calls++; if (url === 'bad') throw new Error('boom'); return img(); });
    const [a, b] = await Promise.all([flaky('x'), flaky('x')]);
    expect(a).toBe(b);
    expect(calls).toBe(1);
    expect(await flaky('bad')).toBeNull();
    expect(await flaky('bad')).toBeNull();
    expect(calls).toBe(2);
  });
});
```

- [ ] **Step 4: 写失败的测试 tests/cards-fonts.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { FONT_STACK, canvasFont, waitForCardFonts } from '../src/cards/fonts';

describe('卡面字体', () => {
  it('canvasFont 拼出 canvas 字体串，楷体和毛笔字把第 6 阶段的子集字体排在最前', () => {
    expect(canvasFont('kai', 57.5, 700)).toBe(`700 57.5px ${FONT_STACK.kai}`);
    expect(canvasFont('sans', 30)).toBe(`400 30px ${FONT_STACK.sans}`);
    expect(canvasFont('sans', 66, 900, true)).toBe(`italic 900 66px ${FONT_STACK.sans}`);
    expect(canvasFont('brush', 51.04)).toBe(`400 51px ${FONT_STACK.brush}`);
    expect(FONT_STACK.kai.startsWith('"LXGW WenKai"')).toBe(true);
    expect(FONT_STACK.brush.startsWith('"Ma Shan Zheng"')).toBe(true);
    for (const stack of Object.values(FONT_STACK)) expect(stack).toMatch(/(sans-serif|serif)$/);
  });

  it('没有 document（Vitest 的 node 环境）时 waitForCardFonts 直接完成', async () => {
    await expect(waitForCardFonts()).resolves.toBeUndefined();
  });
});
```

- [ ] **Step 5: 写失败的测试 tests/cards-cache.test.ts**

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

- [ ] **Step 6: 运行测试确认失败**

Run: `npx vitest run tests/cards-face.test.ts tests/cards-assets.test.ts tests/cards-fonts.test.ts tests/cards-cache.test.ts`
Expected: FAIL（找不到 `src/cards/face.ts`、`assets.ts`、`fonts.ts`、`cache.ts`）

- [ ] **Step 7: 写 src/cards/face.ts**

```ts
import { getSeries, getStyle } from '../content';
import { editionOf, type Edition, type Rarity, type Series, type Style, type Variant } from '../content/types';
import type { CardInstance } from '../engine/state';
import { frameOf, type FrameKind } from './layout';

/** 要画的一面：卡片正面、图鉴里没开出的隐藏款、卡背 */
export type CardFace =
  | { kind: 'card'; styleId: string; variant: Variant; serial?: number }
  | { kind: 'locked'; seriesId: string }
  | { kind: 'back'; edition: Edition; rarity: Rarity; seriesId?: string };

/** 查好内容数据的卡面 */
export type ResolvedFace =
  | { kind: 'card'; series: Series; style: Style; variant: Variant; serial?: number; frame: FrameKind }
  | { kind: 'locked'; series: Series }
  | { kind: 'back'; edition: Edition; rarity: Rarity; series: Series | null };

export function cardFace(c: Pick<CardInstance, 'styleId' | 'variant' | 'serial'>): CardFace {
  return { kind: 'card', styleId: c.styleId, variant: c.variant, serial: c.serial };
}

/**
 * 一张卡的背面：版本跟变体走，稀有度决定圆角（和正面一致）。
 * 这个系列的限定卡背解锁后（存档 cosmetics.cardBacks 里有系列 id）换成限定卡背。
 */
export function backFace(c: Pick<CardInstance, 'styleId' | 'variant'>, unlockedBacks: readonly string[]): CardFace {
  const found = getStyle(c.styleId);
  if (!found) throw new Error(`unknown style ${c.styleId}`);
  const edition = editionOf(c.variant);
  const rarity = found.style.rarity;
  return unlockedBacks.includes(found.series.id)
    ? { kind: 'back', edition, rarity, seriesId: found.series.id }
    : { kind: 'back', edition, rarity };
}

/** 缓存 key：正面按 (styleId, variant, serial)（设计文档 4.5 节） */
export function faceKey(face: CardFace): string {
  switch (face.kind) {
    case 'card': return `card:${face.styleId}:${face.variant}:${face.serial ?? '-'}`;
    case 'locked': return `locked:${face.seriesId}`;
    case 'back': return `back:${face.edition}:${face.rarity}:${face.seriesId ?? '-'}`;
  }
}

function requireSeries(id: string): Series {
  const series = getSeries(id);
  if (!series) throw new Error(`unknown series ${id}`);
  return series;
}

export function resolveFace(face: CardFace): ResolvedFace {
  switch (face.kind) {
    case 'card': {
      const found = getStyle(face.styleId);
      if (!found) throw new Error(`unknown style ${face.styleId}`);
      return {
        kind: 'card', series: found.series, style: found.style, variant: face.variant, serial: face.serial,
        frame: frameOf(face.variant, found.style.rarity),
      };
    }
    case 'locked':
      return { kind: 'locked', series: requireSeries(face.seriesId) };
    case 'back':
      return { kind: 'back', edition: face.edition, rarity: face.rarity, series: face.seriesId ? requireSeries(face.seriesId) : null };
  }
}
```

- [ ] **Step 8: 写 src/cards/assets.ts**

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

/** 换资源解析方式（开发画廊用设计稿照片顶替）；传 null 恢复默认 */
export function setAssetResolver(r: AssetResolver | null): void {
  resolver = r ?? defaultResolve;
}

export function resolveAsset(path: string): string {
  return resolver(path);
}

export const loadImageElement: ImageLoader = url => new Promise(resolve => {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight });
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

- [ ] **Step 9: 写 src/cards/fonts.ts**

```ts
/**
 * 卡面字体。第 6 阶段把霞鹜文楷、马善政的子集字体文件写进 FONT_FILES，
 * 这里是唯一要改的地方；字体栈已经把它们排在最前，没有时用系统字体。
 */
export type FontRole = 'sans' | 'kai' | 'brush';

export const FONT_STACK: Record<FontRole, string> = {
  sans: 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  kai: '"LXGW WenKai", KaiTi, STKaiti, "Kaiti SC", serif',
  brush: '"Ma Shan Zheng", "LXGW WenKai", KaiTi, STKaiti, "Kaiti SC", serif',
};

/** canvas 的 ctx.font 字符串；字号保留一位小数 */
export function canvasFont(role: FontRole, size: number, weight = 400, italic = false): string {
  return `${italic ? 'italic ' : ''}${weight} ${+size.toFixed(1)}px ${FONT_STACK[role]}`;
}

export interface FontFile {
  family: string;
  /** 相对 BASE_URL 的路径，如 assets/fonts/lxgw-wenkai-subset.woff2 */
  url: string;
  weight?: string;
}

/** 第 6 阶段的子集字体；现在为空，卡面用系统字体 */
export const FONT_FILES: readonly FontFile[] = [];

const PROBE: Record<FontRole, string> = { sans: '萌爪卡盒 No.01 ★', kai: '揣手面包', brush: '小国王' };

let ready: Promise<void> | null = null;

/** canvas 不会自己等字体：画字前等卡面字体可用。只执行一次，不会 reject；没有 document 时直接完成 */
export function waitForCardFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  ready ??= (async () => {
    for (const f of FONT_FILES) {
      try {
        const face = new FontFace(f.family, `url(${import.meta.env.BASE_URL}${f.url})`, { weight: f.weight ?? '400', display: 'swap' });
        document.fonts.add(await face.load());
      } catch {
        // 字体文件加载失败就用字体栈里的后备字体
      }
    }
    const roles = Object.keys(FONT_STACK) as FontRole[];
    await Promise.all(roles.map(role => document.fonts.load(canvasFont(role, 40, role === 'sans' ? 400 : 700), PROBE[role]).catch(() => [])));
  })();
  return ready;
}
```

- [ ] **Step 10: 写 src/cards/cache.ts**

```ts
/** 卡面缓存：同一 key 并发请求只生成一次；超过容量淘汰最久没用的；生成失败不缓存 */
export class FaceCache<T> {
  private readonly entries = new Map<string, Promise<T>>();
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
    p.catch(() => {
      if (this.entries.get(key) === p) this.entries.delete(key);
    });
    while (this.entries.size > this.capacity) this.evict(this.entries.keys().next().value as string);
    return p;
  }

  clear(): void {
    for (const key of [...this.entries.keys()]) this.evict(key);
  }

  private evict(key: string): void {
    const p = this.entries.get(key);
    this.entries.delete(key);
    if (p && this.onEvict) p.then(this.onEvict, () => {});
  }
}
```

- [ ] **Step 11: 运行测试确认通过**

Run: `npx vitest run tests/cards-face.test.ts tests/cards-assets.test.ts tests/cards-fonts.test.ts tests/cards-cache.test.ts`
Expected: PASS（14 个测试：卡面描述 4 个、资源 4 个、字体 2 个、缓存 4 个）

- [ ] **Step 12: 全量测试、类型检查并提交**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 155 个测试），类型检查退出码 0

```powershell
git add tsconfig.json src/cards/face.ts src/cards/assets.ts src/cards/fonts.ts src/cards/cache.ts tests/cards-face.test.ts tests/cards-assets.test.ts tests/cards-fonts.test.ts tests/cards-cache.test.ts
git commit -m "feat: add card face descriptors, asset loading, font readiness and face cache"
```

---

### Task 4: 画家公共工具、照片窗占位和日常版三档卡框

**Files:**
- Create: `src/cards/paint/common.ts`、`src/cards/paint/photo.ts`、`src/cards/paint/daily.ts`、`tests/canvas-fake.ts`
- Test: `tests/cards-paint-daily.test.ts`

**Interfaces:**
- Consumes: Task 1 的 `lighten`、`mix`、`rgba`、`RARITY_BADGE`、`styleNoLabel`、`fitText`；Task 2 的 `CARD_W`、`CARD_H`、`FULL`、`Rect`、`CardLayout`、`FrameKind`、`inset`、`coverCrop`、`gradientLine`、`layoutOf`；Task 3 的 `CardImage`、`canvasFont`、`FontRole`、`resolveFace`
- Produces:
  - `paint/common.ts`：`interface PaintTarget { ctx: CanvasRenderingContext2D; gold: CanvasRenderingContext2D | null }`、`interface CardPaintInput { series; style; variant; serial?; frame; layout; photo: CardImage | null; fur: CardImage | null }`、`type Paint = string | CanvasGradient`、`type Stops`、`GOLD_TEXT`、`GOLD_LINE`、`RAINBOW`、`PINK_BLUE`、`rad(deg)`、`roundRectPath(ctx, r, radius)`、`linear(ctx, angleDeg, r, stops)`、`radial(ctx, cx, cy, radius, stops)`、`conic(ctx, fromDeg, cx, cy, stops)`、`fillRoundRect(ctx, r, radius, style)`、`strokeRoundRect(ctx, r, radius, style, width)`、`interface Shadow { color; blur; x?; y? }`、`withShadow(ctx, s, draw)`、`innerShadow(ctx, r, radius, s)`、`drawCover(ctx, img, r, radius)`、`interface TextStyle`、`drawText(ctx, text, x, y, s): { width; size }`、`drawGoldText(p, text, x, y, s)`、`goldShape(p, bounds, draw)`、`interface PillStyle`、`pill(ctx, text, x, cy, p): Rect`、`serialChip(p, text, x, cy, align, look: 'shine' | 'treasure'): Rect`、`drawPaw(ctx, x, y, size, rotateDeg, color)`、`sparklePath(ctx, cx, cy, r)`、`dotGrid(ctx, area, step, r, color, offset = 0)`、`goldWindow(ctx, r, radius)`
  - `paint/photo.ts`：`interface PlaceholderPalette { top; bottom; text; paw; shadow }`、`placeholderPalette(series)`、`paintPhotoPlaceholder(ctx, r, radius, series, style)`、`paintPhoto(ctx, c, r, radius)`、`paintFur(ctx, c, r, radius)`
  - `paint/daily.ts`：`paintPolaroid(p, c)`、`paintRare(p, c)`、`paintHidden(p, c)`、`interface HiddenShell { chips: [string, string]; name; quote; badge; inner(ctx, r, radius) }`、`paintHiddenShell(ctx, layout, s)`
  - `tests/canvas-fake.ts`：`interface Call { op: string; args: unknown[] }`、`interface FakeContext { ctx; calls; texts(): string[]; images(): unknown[] }`、`fakeContext()`、`fakeTarget(): { target; face; gold }`、`fakeImage(width = 768, height = 1024): CardImage`、`paintInput(styleId, variant, serial?, images?): CardPaintInput`、`fakeCanvas(width, height): { canvas: HTMLCanvasElement; fake: FakeContext }`；导入时如果没有全局 `Path2D` 就装一个记录路径的替身

假 context 的规则：所有方法调用按顺序记进 `calls`，属性赋值记成 `set:<属性名>`；`measureText` 按「字数 × 当前字号」估宽；`fillText` 的文字可以用 `texts()` 取出（带字间距的文字是逐字画的，断言时把 `texts()` 拼起来再找）。

- [ ] **Step 1: 写测试工具 tests/canvas-fake.ts**

```ts
import type { CardImage } from '../src/cards/assets';
import { resolveFace } from '../src/cards/face';
import { layoutOf } from '../src/cards/layout';
import type { CardPaintInput, PaintTarget } from '../src/cards/paint/common';
import type { Variant } from '../src/content/types';

/** Node 里没有 Path2D：装一个只记住路径字符串的替身 */
class FakePath2D {
  readonly d: string | undefined;
  constructor(d?: string) {
    this.d = d;
  }
}
if (typeof globalThis.Path2D === 'undefined') (globalThis as { Path2D?: unknown }).Path2D = FakePath2D;

export interface Call {
  op: string;
  args: unknown[];
}

export interface FakeContext {
  ctx: CanvasRenderingContext2D;
  calls: Call[];
  /** fillText 画过的文字（按顺序） */
  texts(): string[];
  /** drawImage 画过的图片源（按顺序） */
  images(): unknown[];
}

const DEFAULTS: Record<string, unknown> = {
  fillStyle: '#000000', strokeStyle: '#000000', globalAlpha: 1, globalCompositeOperation: 'source-over',
  lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic',
  shadowColor: 'rgba(0, 0, 0, 0)', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, filter: 'none',
  imageSmoothingEnabled: true, imageSmoothingQuality: 'low',
};

/** 记录所有调用的假 CanvasRenderingContext2D */
export function fakeContext(): FakeContext {
  const calls: Call[] = [];
  let state: Record<string, unknown> = { ...DEFAULTS };
  const stack: Record<string, unknown>[] = [];
  const gradient = () => ({
    addColorStop: (offset: number, color: string) => { calls.push({ op: 'addColorStop', args: [offset, color] }); },
  });
  const special: Record<string, (...args: unknown[]) => unknown> = {
    save: () => { stack.push({ ...state }); },
    restore: () => { state = stack.pop() ?? state; },
    measureText: (t: unknown) => {
      const px = /(\d+(?:\.\d+)?)px/.exec(String(state.font));
      return { width: [...String(t)].length * (px ? Number(px[1]) : 10) };
    },
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    createConicGradient: gradient,
  };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(_, prop) {
      if (typeof prop !== 'string' || prop === 'then') return undefined;
      if (prop in state) return state[prop];
      return (...args: unknown[]) => {
        calls.push({ op: prop, args });
        return special[prop]?.(...args);
      };
    },
    set(_, prop, value) {
      if (typeof prop === 'string') {
        state[prop] = value;
        calls.push({ op: `set:${prop}`, args: [value] });
      }
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    calls,
    texts: () => calls.filter(c => c.op === 'fillText').map(c => String(c.args[0])),
    images: () => calls.filter(c => c.op === 'drawImage').map(c => c.args[0]),
  };
}

/** 卡面 + 金箔遮罩两个假画布 */
export function fakeTarget(): { target: PaintTarget; face: FakeContext; gold: FakeContext } {
  const face = fakeContext();
  const gold = fakeContext();
  return { target: { ctx: face.ctx, gold: gold.ctx }, face, gold };
}

let imageId = 0;

/** 假图片：source 是带编号的普通对象，toEqual 能区分不同的图 */
export function fakeImage(width = 768, height = 1024): CardImage {
  imageId++;
  return { source: { fakeImage: imageId } as unknown as CanvasImageSource, width, height };
}

/** 直接调画家函数用的输入（不经过资源加载） */
export function paintInput(
  styleId: string,
  variant: Variant,
  serial?: number,
  images: { photo?: CardImage | null; fur?: CardImage | null } = {},
): CardPaintInput {
  const r = resolveFace({ kind: 'card', styleId, variant, serial });
  if (r.kind !== 'card') throw new Error('not a card');
  return { series: r.series, style: r.style, variant, serial, frame: r.frame, layout: layoutOf(r.frame), photo: images.photo ?? null, fur: images.fur ?? null };
}

/** 假 canvas 元素：getContext('2d') 返回一个假 context */
export function fakeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; fake: FakeContext } {
  const fake = fakeContext();
  const canvas = { width, height, getContext: (type: string) => (type === '2d' ? fake.ctx : null) } as unknown as HTMLCanvasElement;
  return { canvas, fake };
}
```

- [ ] **Step 2: 写失败的测试 tests/cards-paint-daily.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import { paintHidden, paintPolaroid, paintRare } from '../src/cards/paint/daily';
import { placeholderPalette } from '../src/cards/paint/photo';
import { fakeImage, fakeTarget, paintInput } from './canvas-fake';

const count = (list: string[], text: string) => list.filter(t => t === text).length;

describe('日常版卡框', () => {
  it('缺图占位配色：系列色渐变底、白字', () => {
    expect(placeholderPalette(getSeries('cat-orange')!)).toEqual({
      top: '#F8C496', bottom: '#F29340', text: '#FFFFFF', paw: 'rgba(255, 255, 255, 0.18)', shadow: 'rgba(184, 98, 31, 0.55)',
    });
  });

  it('拍立得：画照片、名字、台词、系列编号和稀有度贴纸', () => {
    const photo = fakeImage();
    const { target, face } = fakeTarget();
    paintPolaroid(target, paintInput('cat-orange-01', 'daily', undefined, { photo }));
    expect(face.images()).toEqual([photo.source]);
    expect(face.texts()).toEqual(expect.arrayContaining(['揣手面包', '今天也不想动', '橘猫系列 · No.01', '★ 普通']));
    expect(count(face.texts(), '揣手面包')).toBe(1);
  });

  it('拍立得缺图：照片窗画系列色占位和款式名，不画图片', () => {
    const { target, face } = fakeTarget();
    paintPolaroid(target, paintInput('cat-siamese-01', 'daily'));
    expect(face.images()).toEqual([]);
    expect(count(face.texts(), '小煤球脸')).toBe(2);
  });

  it('收藏闪卡：顶栏系列名和编号、白色名牌、RARE 斜带', () => {
    const photo = fakeImage();
    const { target, face } = fakeTarget();
    paintRare(target, paintInput('cat-orange-03', 'daily', undefined, { photo }));
    expect(face.images()).toEqual([photo.source]);
    expect(face.texts()).toEqual(expect.arrayContaining(['橘猫系列', 'No.03', '粉肉垫击掌', '给你摸一下下', '★★ 稀有']));
    expect(face.texts().join('')).toContain('RARE');
  });

  it('隐藏款：两枚小标签、毛玻璃名牌（照片再画一次做模糊底）', () => {
    const photo = fakeImage();
    const { target, face } = fakeTarget();
    paintHidden(target, paintInput('cat-orange-sp', 'daily', undefined, { photo }));
    expect(face.images()).toEqual([photo.source, photo.source]);
    expect(face.texts()).toEqual(expect.arrayContaining(['橘猫系列', '隐藏款', '橘猫小国王', '整个猫窝都是朕的', '✦ 隐藏']));
    expect(face.calls).toContainEqual({ op: 'set:filter', args: ['blur(24px)'] });
  });

  it('隐藏款缺图也能画，名牌下面是模糊的占位底', () => {
    const { target, face } = fakeTarget();
    paintHidden(target, paintInput('cat-siamese-sp', 'daily'));
    expect(face.images()).toEqual([]);
    expect(count(face.texts(), '暹罗小魔术师')).toBe(3);
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/cards-paint-daily.test.ts`
Expected: FAIL（找不到 `src/cards/paint/daily.ts`、`src/cards/paint/photo.ts`，`tests/canvas-fake.ts` 也找不到 `src/cards/paint/common.ts`）

- [ ] **Step 4: 写 src/cards/paint/common.ts**

```ts
import type { Series, Style, Variant } from '../../content/types';
import type { CardImage } from '../assets';
import { canvasFont, type FontRole } from '../fonts';
import { coverCrop, gradientLine, inset, type CardLayout, type FrameKind, type Rect } from '../layout';
import { fitText } from '../text';

/** 画家函数的画布：ctx 是卡面；gold 是金箔遮罩（只画金箔元素的白色剪影），没有金箔流光的卡为 null */
export interface PaintTarget {
  ctx: CanvasRenderingContext2D;
  gold: CanvasRenderingContext2D | null;
}

/** 画一张卡正面需要的全部输入；photo / fur 为 null 表示缺图，画占位 */
export interface CardPaintInput {
  series: Series;
  style: Style;
  variant: Variant;
  serial?: number;
  frame: FrameKind;
  layout: CardLayout;
  photo: CardImage | null;
  fur: CardImage | null;
}

export type Paint = string | CanvasGradient;

/** 渐变色标：[位置 0–1, 颜色] */
export type Stops = readonly (readonly [number, string])[];

/** 金箔字（原型 .gold-text 在光点居中时的色标） */
export const GOLD_TEXT: Stops = [[0, '#B9852A'], [0.38, '#FFF3C4'], [0.54, '#E2B04A'], [0.72, '#FFF8DE'], [1, '#A87420']];
/** 金线（原型 .gold-line） */
export const GOLD_LINE: Stops = [[0, '#FFF0B8'], [0.3, '#C9952E'], [0.5, '#FFF6D6'], [0.75, '#A8741C'], [1, '#F3D27A']];
export const RAINBOW: Stops = [[0, '#FF8FD8'], [0.25, '#8FD8FF'], [0.5, '#FFF08F'], [0.75, '#FFB38F'], [1, '#FF8FD8']];
export const PINK_BLUE: Stops = [[0, '#FF7AC6'], [1, '#7AD7FF']];

export const rad = (deg: number): number => (deg * Math.PI) / 180;

export function roundRectPath(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  const k = Math.max(0, Math.min(radius, r.w / 2, r.h / 2));
  ctx.beginPath();
  ctx.moveTo(r.x + k, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, k);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, k);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, k);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, k);
  ctx.closePath();
}

function addStops(g: CanvasGradient, stops: Stops): CanvasGradient {
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

/** 同 CSS linear-gradient(angleDeg, ...)，铺在矩形 r 上 */
export function linear(ctx: CanvasRenderingContext2D, angleDeg: number, r: Rect, stops: Stops): CanvasGradient {
  const l = gradientLine(angleDeg, r);
  return addStops(ctx.createLinearGradient(l.x0, l.y0, l.x1, l.y1), stops);
}

export function radial(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, stops: Stops): CanvasGradient {
  return addStops(ctx.createRadialGradient(cx, cy, 0, cx, cy, radius), stops);
}

/** 同 CSS conic-gradient(from fromDeg at cx cy, ...)；canvas 的 0 度朝右，CSS 的 0 度朝上 */
export function conic(ctx: CanvasRenderingContext2D, fromDeg: number, cx: number, cy: number, stops: Stops): CanvasGradient {
  return addStops(ctx.createConicGradient(rad(fromDeg - 90), cx, cy), stops);
}

export function fillRoundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number, style: Paint): void {
  roundRectPath(ctx, r, radius);
  ctx.fillStyle = style;
  ctx.fill();
}

export function strokeRoundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number, style: Paint, width: number): void {
  roundRectPath(ctx, r, radius);
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** 阴影参数；blur 和 CSS 的模糊半径数值相同 */
export interface Shadow {
  color: string;
  blur: number;
  x?: number;
  y?: number;
}

/** 带外阴影画一次（同 CSS box-shadow / drop-shadow） */
export function withShadow(ctx: CanvasRenderingContext2D, s: Shadow, draw: () => void): void {
  ctx.save();
  ctx.shadowColor = s.color;
  ctx.shadowBlur = s.blur;
  ctx.shadowOffsetX = s.x ?? 0;
  ctx.shadowOffsetY = s.y ?? 0;
  draw();
  ctx.restore();
}

/** 内阴影（同 CSS box-shadow: inset）：裁到 r 里面，在 r 外面画一圈粗线，只让它的阴影落进来 */
export function innerShadow(ctx: CanvasRenderingContext2D, r: Rect, radius: number, s: Shadow): void {
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  ctx.shadowColor = s.color;
  ctx.shadowBlur = s.blur;
  ctx.shadowOffsetX = s.x ?? 0;
  ctx.shadowOffsetY = s.y ?? 0;
  roundRectPath(ctx, inset(r, -20), radius + 20);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 40;
  ctx.stroke();
  ctx.restore();
}

/** 照片按 object-fit: cover 画进圆角矩形 */
export function drawCover(ctx: CanvasRenderingContext2D, img: CardImage, r: Rect, radius: number): void {
  const c = coverCrop(img.width, img.height, r.w, r.h);
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  ctx.drawImage(img.source, c.sx, c.sy, c.sw, c.sh, r.x, r.y, r.w, r.h);
  ctx.restore();
}

export interface TextStyle {
  role: FontRole;
  size: number;
  weight?: number;
  italic?: boolean;
  /** 颜色；传函数时按文字实际占的矩形生成渐变 */
  color: Paint | ((box: Rect) => Paint);
  align?: 'left' | 'center' | 'right';
  /** 给了就先缩字号（不小于 minSize，默认 size 的 70%）再截断 */
  maxWidth?: number;
  minSize?: number;
  /** 字间距（像素）；有字间距时逐字画 */
  spacing?: number;
}

function measureWith(ctx: CanvasRenderingContext2D, text: string, font: string, spacing: number): number {
  ctx.font = font;
  if (!spacing) return ctx.measureText(text).width;
  const chars = [...text];
  return chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1);
}

/** 画一行字，y 是竖直中线；返回实际宽度和字号 */
export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, s: TextStyle): { width: number; size: number } {
  const weight = s.weight ?? 400;
  const spacing = s.spacing ?? 0;
  const font = (size: number) => canvasFont(s.role, size, weight, s.italic);
  const fit = s.maxWidth === undefined
    ? { text, size: s.size }
    : fitText((t, size) => measureWith(ctx, t, font(size), spacing), text, s.maxWidth, s.size, s.minSize ?? s.size * 0.7);
  const width = measureWith(ctx, fit.text, font(fit.size), spacing);
  const align = s.align ?? 'left';
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  ctx.fillStyle = typeof s.color === 'function' ? s.color({ x: left, y: y - fit.size / 2, w: width, h: fit.size }) : s.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (!spacing) {
    ctx.fillText(fit.text, left, y);
  } else {
    let cx = left;
    for (const ch of fit.text) {
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + spacing;
    }
  }
  return { width, size: fit.size };
}

/** 金箔字：卡面上画金色渐变，金箔遮罩上在同一位置画白色剪影 */
export function drawGoldText(p: PaintTarget, text: string, x: number, y: number, s: Omit<TextStyle, 'color'>): { width: number; size: number } {
  const out = drawText(p.ctx, text, x, y, { ...s, color: box => linear(p.ctx, 100, box, GOLD_TEXT) });
  if (p.gold) drawText(p.gold, text, x, y, { ...s, color: '#FFFFFF' });
  return out;
}

/** 金色图形：卡面上用金线渐变，金箔遮罩上用白色；draw 对两张画布各调用一次 */
export function goldShape(p: PaintTarget, bounds: Rect, draw: (ctx: CanvasRenderingContext2D, style: Paint) => void): void {
  draw(p.ctx, linear(p.ctx, 135, bounds, GOLD_LINE));
  if (p.gold) draw(p.gold, '#FFFFFF');
}

export interface PillStyle {
  size: number;
  weight?: number;
  padX: number;
  padY: number;
  color: string;
  bg?: Paint | ((box: Rect) => Paint);
  ring?: { color: string; width: number };
  spacing?: number;
  /** x 是标签的左边、右边还是中线，默认左边 */
  align?: 'left' | 'center' | 'right';
}

/** 胶囊形小标签，cy 是竖直中线；返回标签占的矩形 */
export function pill(ctx: CanvasRenderingContext2D, text: string, x: number, cy: number, p: PillStyle): Rect {
  const weight = p.weight ?? 800;
  const spacing = p.spacing ?? 0;
  const w = measureWith(ctx, text, canvasFont('sans', p.size, weight), spacing) + p.padX * 2;
  const h = p.size * 1.2 + p.padY * 2;
  const align = p.align ?? 'left';
  const box: Rect = { x: align === 'left' ? x : align === 'right' ? x - w : x - w / 2, y: cy - h / 2, w, h };
  if (p.bg) fillRoundRect(ctx, box, h / 2, typeof p.bg === 'function' ? p.bg(box) : p.bg);
  if (p.ring) strokeRoundRect(ctx, inset(box, p.ring.width / 2), h / 2 - p.ring.width / 2, p.ring.color, p.ring.width);
  drawText(ctx, text, box.x + w / 2, cy, { role: 'sans', size: p.size, weight, color: p.color, align: 'center', spacing });
  return box;
}

const CHIPS = {
  shine: { size: 36, padX: 18.3, padY: 5.2, radius: 15.7, bg: 'rgba(20, 14, 4, 0.62)', ring: '#F1CF73' },
  treasure: { size: 27.6, padX: 15.7, padY: 2.6, radius: 13, bg: 'rgba(0, 0, 0, 0.3)', ring: 'rgba(240, 200, 110, 0.75)' },
} as const;

/** 收藏编号小牌：深色底 + 金色细边 + 金箔字。x 是 align 那一边，cy 是竖直中线；返回小牌矩形 */
export function serialChip(p: PaintTarget, text: string, x: number, cy: number, align: 'left' | 'right', look: keyof typeof CHIPS): Rect {
  const s = CHIPS[look];
  const w = measureWith(p.ctx, text, canvasFont('sans', s.size, 900), 0) + s.padX * 2;
  const h = s.size * 1.2 + s.padY * 2;
  const box: Rect = { x: align === 'right' ? x - w : x, y: cy - h / 2, w, h };
  fillRoundRect(p.ctx, box, s.radius, s.bg);
  strokeRoundRect(p.ctx, inset(box, 1.3), s.radius - 1.3, s.ring, 2.6);
  drawGoldText(p, text, box.x + w / 2, cy, { role: 'sans', size: s.size, weight: 900, align: 'center' });
  return box;
}

/** 猫爪印（原型 SVG，viewBox 100×100）。第一版只有猫，以后每种动物换自己的爪印 */
const PAW_PAD = 'M50 50 C36 50 26 62 27 72 C28 82 38 84 50 81 C62 84 72 82 73 72 C74 62 64 50 50 50Z';
const PAW_TOES: readonly (readonly [number, number, number, number, number])[] = [
  [22, 42, 8.5, 11, -24], [38, 27, 9, 12, -8], [62, 27, 9, 12, 8], [78, 42, 8.5, 11, 24],
];
let pawPad: Path2D | null = null;

/** 画爪印：(x, y) 是左上角，size 是边长，绕中心旋转 rotateDeg */
export function drawPaw(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rotateDeg: number, color: string): void {
  pawPad ??= new Path2D(PAW_PAD);
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate(rad(rotateDeg));
  ctx.scale(size / 100, size / 100);
  ctx.translate(-50, -50);
  ctx.fillStyle = color;
  ctx.fill(pawPad);
  for (const [cx, cy, rx, ry, rot] of PAW_TOES) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rad(rot), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 四角星路径（卡背花纹、锁定卡星空），中心 (cx, cy)，半径 r；只加路径不填充 */
export function sparklePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
}

/** 点阵（同 CSS radial-gradient 圆点 + background-size 平铺） */
export function dotGrid(ctx: CanvasRenderingContext2D, area: Rect, step: number, r: number, color: string, offset = 0): void {
  ctx.beginPath();
  for (let y = area.y + offset; y < area.y + area.h; y += step) {
    for (let x = area.x + offset; x < area.x + area.w; x += step) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  ctx.fillStyle = color;
  ctx.fill();
}

/** 珍藏版窗口的三层金边 + 投影（原型 box-shadow: 0 0 0 2px #E9C468, 0 0 0 3.5px #6E4C14, 0 0 0 5px #F5D98A, 0 6px 12px） */
export function goldWindow(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  const ring = (d: number, color: string) => fillRoundRect(ctx, inset(r, -d), radius + d, color);
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.55)', blur: 31, y: 16 }, () => ring(13, '#F5D98A'));
  ring(9.1, '#6E4C14');
  ring(5.2, '#E9C468');
}
```

- [ ] **Step 5: 写 src/cards/paint/photo.ts**

```ts
import type { Series, Style } from '../../content/types';
import { lighten, mix, rgba } from '../color';
import type { Rect } from '../layout';
import { drawCover, drawPaw, drawText, innerShadow, linear, roundRectPath, type CardPaintInput } from './common';

export interface PlaceholderPalette {
  top: string;
  bottom: string;
  text: string;
  paw: string;
  shadow: string;
}

/** 缺图占位的配色：系列色竖向渐变、淡白爪印、白色款式名 */
export function placeholderPalette(series: Series): PlaceholderPalette {
  return { top: lighten(series.color, 0.45), bottom: series.color, text: '#FFFFFF', paw: 'rgba(255, 255, 255, 0.18)', shadow: rgba(series.colorDark, 0.55) };
}

/** 照片缺失时的占位：系列色渐变底、爪印平铺、居中款式名（设计文档 §9） */
export function paintPhotoPlaceholder(ctx: CanvasRenderingContext2D, r: Rect, radius: number, series: Series, style: Style): void {
  const p = placeholderPalette(series);
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  ctx.fillStyle = linear(ctx, 180, r, [[0, p.top], [1, p.bottom]]);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  for (let row = 0, y = r.y + 18; y < r.y + r.h; row++, y += 96) {
    for (let x = r.x + (row % 2 ? 66 : 18); x < r.x + r.w; x += 96) drawPaw(ctx, x, y, 44, -14, p.paw);
  }
  ctx.shadowColor = p.shadow;
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  drawText(ctx, style.name, r.x + r.w / 2, r.y + r.h / 2, {
    role: 'kai', size: Math.min(72, r.w / 6), weight: 700, color: p.text, align: 'center', maxWidth: r.w * 0.8,
  });
  ctx.restore();
}

/** 照片窗：有照片按 cover 贴图，没有就画占位 */
export function paintPhoto(ctx: CanvasRenderingContext2D, c: CardPaintInput, r: Rect, radius: number): void {
  if (c.photo) drawCover(ctx, c.photo, r, radius);
  else paintPhotoPlaceholder(ctx, r, radius, c.series, c.style);
}

/** 毛发窗：毛发图放大 2.4 倍取中间一块（同原型 background-size: 240%），缺图时画系列色细斜线；最后加内阴影 */
export function paintFur(ctx: CanvasRenderingContext2D, c: CardPaintInput, r: Rect, radius: number): void {
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  if (c.fur) {
    const sw = c.fur.width / 2.4;
    const sh = (sw * r.h) / r.w;
    ctx.drawImage(c.fur.source, (c.fur.width - sw) / 2, Math.max(0, (c.fur.height - sh) / 2), sw, sh, r.x, r.y, r.w, r.h);
  } else {
    ctx.fillStyle = linear(ctx, 160, r, [[0, lighten(c.series.color, 0.2)], [1, c.series.colorDark]]);
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = rgba(mix(c.series.color, '#FFFFFF', 0.4), 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = r.x - r.h; x < r.x + r.w; x += 9) {
      ctx.moveTo(x, r.y + r.h);
      ctx.lineTo(x + r.h * 0.7, r.y);
    }
    ctx.stroke();
  }
  ctx.restore();
  innerShadow(ctx, r, radius, { color: 'rgba(0, 0, 0, 0.65)', blur: 26, y: 13 });
}
```

- [ ] **Step 6: 写 src/cards/paint/daily.ts**

文字位置是原型里文字框的竖直中线（文字框顶 + 0.65 × 字号）。

```ts
import { mix } from '../color';
import { CARD_H, CARD_W, FULL, inset, type CardLayout, type Rect } from '../layout';
import { RARITY_BADGE, styleNoLabel } from '../text';
import {
  PINK_BLUE, RAINBOW, conic, drawText, fillRoundRect, linear, pill, rad, roundRectPath, strokeRoundRect, withShadow,
  type CardPaintInput, type PaintTarget,
} from './common';
import { paintPhoto } from './photo';

/** 日常版普通款：拍立得 */
export function paintPolaroid({ ctx }: PaintTarget, c: CardPaintInput): void {
  const photo = c.layout.photo!;
  fillRoundRect(ctx, FULL, c.layout.radius, '#FFFDF7');
  paintPhoto(ctx, c, photo, 0);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(photo.x + 1.25, photo.y + 1.25, photo.w - 2.5, photo.h - 2.5);
  tape(ctx, c.series.tape);
  drawText(ctx, c.style.name, 48, 702, { role: 'kai', size: 60, color: '#4A3B2A', maxWidth: 504 });
  drawText(ctx, c.style.quote, 48, 761, { role: 'kai', size: 33.6, color: '#9A8A78', maxWidth: 372 });
  drawText(ctx, `${c.series.name} · ${styleNoLabel(c.style)}`, 552, 793, { role: 'sans', size: 26.4, color: c.series.color, align: 'right' });
  badge(ctx, c, 513, 626);
}

/** 拍立得顶上的胶带：系列胶带色斜条纹，旋转 -4° */
function tape(ctx: CanvasRenderingContext2D, [base, stripe]: [string, string]): void {
  const w = 240;
  const h = 67.2;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.translate(CARD_W / 2, 10.08 + h / 2);
  ctx.rotate(rad(-4));
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = stripe;
  ctx.beginPath();
  for (let x = -w / 2 - h; x < w / 2; x += 42) {
    ctx.moveTo(x, -h / 2);
    ctx.lineTo(x + 21, -h / 2);
    ctx.lineTo(x + 21 + h, h / 2);
    ctx.lineTo(x + h, h / 2);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

/** 拍立得右下的圆形稀有度贴纸（系列色，旋转 12°） */
function badge(ctx: CanvasRenderingContext2D, c: CardPaintInput, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad(12));
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.2)', blur: 21, y: 8 }, () => {
    ctx.beginPath();
    ctx.arc(0, 0, 63, 0, Math.PI * 2);
    ctx.fillStyle = c.series.color;
    ctx.fill();
  });
  drawText(ctx, RARITY_BADGE[c.style.rarity], 0, 0, { role: 'sans', size: 28.8, weight: 700, color: '#FFFFFF', align: 'center', maxWidth: 110 });
  ctx.restore();
}

/** 日常版稀有款：系列色收藏闪卡 */
export function paintRare({ ctx }: PaintTarget, c: CardPaintInput): void {
  const photo = c.layout.photo!;
  const plate = c.layout.plate!;
  const sc = c.series.color;
  fillRoundRect(ctx, FULL, c.layout.radius, linear(ctx, 160, FULL, [[0, mix(sc, '#FFFFFF', 0.55)], [0.55, sc], [1, mix(sc, '#000000', 0.7)]]));
  strokeRoundRect(ctx, inset(FULL, 3.75), c.layout.radius - 3.75, 'rgba(255, 255, 255, 0.55)', 7.5);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2.5;
  drawText(ctx, c.series.name, 42, 54.6, { role: 'sans', size: 30, weight: 800, color: '#FFFFFF', maxWidth: 360 });
  drawText(ctx, styleNoLabel(c.style), 558, 54.6, { role: 'sans', size: 30, weight: 800, color: '#FFFFFF', align: 'right' });
  ctx.restore();
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.25)', blur: 25, y: 10 }, () => fillRoundRect(ctx, inset(photo, -7.5), c.layout.photoRadius + 7.5, '#FFFFFF'));
  paintPhoto(ctx, c, photo, c.layout.photoRadius);
  fillRoundRect(ctx, plate, 25, '#FFFFFF');
  drawText(ctx, c.style.name, plate.x + 25, 672.5, { role: 'sans', size: 45, weight: 800, color: '#333333', maxWidth: 300 });
  drawText(ctx, c.style.quote, plate.x + 25, 727, { role: 'sans', size: 27.5, color: '#888888', maxWidth: plate.w - 50 });
  drawText(ctx, RARITY_BADGE[c.style.rarity], 540, 660.5, { role: 'sans', size: 27.5, weight: 800, color: sc, align: 'right' });
  ribbon(ctx);
}

/** 稀有款右上角的 RARE 斜彩带 */
function ribbon(ctx: CanvasRenderingContext2D): void {
  const box: Rect = { x: -129, y: -22.5, w: 258, h: 45 };
  ctx.save();
  ctx.translate(546, 148.5);
  ctx.rotate(rad(40));
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.25)', blur: 15, y: 5 }, () => {
    ctx.fillStyle = linear(ctx, 90, box, [[0, '#FFE38A'], [1, '#E9A93A']]);
    ctx.fillRect(box.x, box.y, box.w, box.h);
  });
  ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
  ctx.shadowBlur = 2.5;
  ctx.shadowOffsetY = 2.5;
  drawText(ctx, 'RARE', 0, 0, { role: 'sans', size: 25, weight: 900, color: '#FFFFFF', align: 'center', spacing: 5 });
  ctx.restore();
}

/** 隐藏款卡框的内容（日常版隐藏款和图鉴锁定卡共用） */
export interface HiddenShell {
  chips: [string, string];
  name: string;
  quote: string;
  badge: string;
  /** 画照片窗里的内容（照片、占位或星空）。会调用两次：一次正常画，一次在名牌里做毛玻璃底 */
  inner: (ctx: CanvasRenderingContext2D, r: Rect, radius: number) => void;
}

/** 隐藏款卡框：彩虹边 + 圆角全图 + 左上两枚小标签 + 底部毛玻璃名牌 + 粉蓝稀有度胶囊 */
export function paintHiddenShell(ctx: CanvasRenderingContext2D, layout: CardLayout, s: HiddenShell): void {
  const photo = layout.photo!;
  const plate = layout.plate!;
  fillRoundRect(ctx, FULL, layout.radius, conic(ctx, 0, CARD_W / 2, CARD_H / 2, RAINBOW));
  s.inner(ctx, photo, layout.photoRadius);
  let x = 36;
  for (const text of s.chips) {
    x += pill(ctx, text, x, 57.6, { size: 27.5, padX: 22.5, padY: 7.5, color: '#8A5A00', bg: 'rgba(255, 255, 255, 0.78)' }).w + 12.5;
  }
  ctx.save();
  roundRectPath(ctx, plate, 40);
  ctx.clip();
  ctx.filter = 'blur(24px)';
  s.inner(ctx, photo, layout.photoRadius);
  ctx.filter = 'none';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.66)';
  ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
  ctx.restore();
  drawText(ctx, s.name, plate.x + 30, 710.4, { role: 'sans', size: 45, weight: 800, color: '#2B2B2B', maxWidth: plate.w - 60 });
  drawText(ctx, s.quote, plate.x + 30, 762.4, { role: 'sans', size: 27.5, color: '#555555', maxWidth: plate.w - 230 });
  pill(ctx, s.badge, 552, 755, { size: 27.5, padX: 20, padY: 5, color: '#FFFFFF', bg: box => linear(ctx, 90, box, PINK_BLUE), align: 'right' });
}

/** 日常版隐藏款：圆角全图 */
export function paintHidden({ ctx }: PaintTarget, c: CardPaintInput): void {
  paintHiddenShell(ctx, c.layout, {
    chips: [c.series.name, styleNoLabel(c.style)],
    name: c.style.name,
    quote: c.style.quote,
    badge: RARITY_BADGE[c.style.rarity],
    inner: (g, r, radius) => paintPhoto(g, c, r, radius),
  });
}
```

- [ ] **Step 7: 运行测试确认通过**

Run: `npx vitest run tests/cards-paint-daily.test.ts`
Expected: PASS（6 个测试）

- [ ] **Step 8: 全量测试、类型检查并提交**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 161 个测试），类型检查退出码 0

```powershell
git add src/cards/paint/common.ts src/cards/paint/photo.ts src/cards/paint/daily.ts tests/canvas-fake.ts tests/cards-paint-daily.test.ts
git commit -m "feat: paint daily card frames with image-missing placeholder"
```

---

### Task 5: 闪耀版和珍藏版卡框

**Files:**
- Create: `src/cards/paint/shine.ts`、`src/cards/paint/treasure.ts`
- Test: `tests/cards-paint-editions.test.ts`

**Interfaces:**
- Consumes: Task 1 的 `RARITY_BADGE`、`formatSerial`、`styleNoLabel`；Task 2 的 `CARD_W`、`CARD_H`、`FULL`、`inset`、`Rect`；Task 4 的 `paint/common.ts` 全部工具、`paintPhoto`、`paintFur`，以及 `tests/canvas-fake.ts` 的 `fakeTarget`、`fakeImage`、`paintInput`
- Produces:
  - `paint/shine.ts`：`paintShine(p: PaintTarget, c: CardPaintInput): void`（`shine_silver`、`shine_gold` 共用）、`paintPrism(ctx, alpha): void`
  - `paint/treasure.ts`：`paintTreasure(p: PaintTarget, c: CardPaintInput): void`（`tr_base`、`tr_fur`、`tr_auto`、`tr_one` 共用）

- [ ] **Step 1: 写失败的测试 tests/cards-paint-editions.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { paintShine } from '../src/cards/paint/shine';
import { paintTreasure } from '../src/cards/paint/treasure';
import { RARITY_BADGE } from '../src/cards/text';
import { VARIANTS, type Variant } from '../src/content/types';
import { fakeImage, fakeTarget, paintInput } from './canvas-fake';

const joined = (texts: string[]) => texts.join('');

describe('闪耀版', () => {
  it('银色折射：金属底 + 静态折射纹、标题、深色名牌，没有编号', () => {
    const { target, face } = fakeTarget();
    paintShine(target, paintInput('cat-orange-01', 'shine_silver', undefined, { photo: fakeImage() }));
    const all = joined(face.texts());
    for (const t of ['闪耀版', 'SHINE', 'No.01', '揣手面包', '★ 普通', '橘猫系列 · 今天也不想动']) expect(all).toContain(t);
    expect(all).not.toContain('/50');
    expect(face.calls.some(c => c.op === 'createConicGradient')).toBe(true);
    expect(face.calls).toContainEqual({ op: 'set:globalCompositeOperation', args: ['overlay'] });
  });

  it('金色限量：编号小牌用金箔字，同时画进金箔遮罩', () => {
    const { target, face, gold } = fakeTarget();
    paintShine(target, paintInput('cat-orange-02', 'shine_gold', 23, { photo: fakeImage() }));
    expect(face.texts()).toContain('23/50');
    expect(gold.texts()).toEqual(['23/50']);
  });
});

describe('珍藏版', () => {
  it('烫金厚卡：金箔标题和名字、楷体台词、底部系列编号和稀有度', () => {
    const { target, face, gold } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-01', 'tr_base', undefined, { photo: fakeImage() }));
    const all = joined(face.texts());
    for (const t of ['珍藏版', 'TREASURE EDITION', '揣手面包', '今天也不想动', '橘猫系列 · No.01 · ★ 普通']) expect(all).toContain(t);
    const goldAll = joined(gold.texts());
    for (const t of ['珍藏版', 'TREASURE EDITION', '揣手面包']) expect(goldAll).toContain(t);
    expect(gold.calls.some(c => c.op === 'fillRect' || c.op === 'stroke')).toBe(true);
  });

  it('毛毛卡：毛发窗画毛发图，标签、名字、系列稀有度和编号', () => {
    const photo = fakeImage();
    const fur = fakeImage(768, 768);
    const { target, face } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-02', 'tr_fur', 12, { photo, fur }));
    expect(face.images()).toEqual([photo.source, fur.source]);
    const all = joined(face.texts());
    for (const t of ['毛发质感', 'FUR PATCH', '歪头杀', '12/25', '橘猫系列 · ★ 普通']) expect(all).toContain(t);
  });

  it('毛毛卡缺毛发图：毛发窗画系列色细斜线占位', () => {
    const photo = fakeImage();
    const { target, face } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-02', 'tr_fur', 12, { photo }));
    expect(face.images()).toEqual([photo.source]);
    expect(face.calls.filter(c => c.op === 'lineTo').length).toBeGreaterThan(20);
  });

  it('爪印签名卡：签名贴纸（爪印、手写签名、认证小字）和编号', () => {
    const { target, face } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-03', 'tr_auto', 8, { photo: fakeImage() }));
    expect(face.texts()).toEqual(expect.arrayContaining(['粉肉垫', '粉肉垫击掌', '08/25']));
    const all = joined(face.texts());
    for (const t of ['爪印认证 · PAW AUTOGRAPH', '橘猫系列 · ★★ 稀有']) expect(all).toContain(t);
    expect(face.calls.some(c => c.op === 'fill' && c.args[0] instanceof Path2D)).toBe(true);
  });

  it('至尊 1/1：1/1 印章、稀有度胶囊、毛发窗 + 签名贴纸、底栏编号', () => {
    const photo = fakeImage();
    const fur = fakeImage(768, 768);
    const { target, face } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-sp', 'tr_one', 1, { photo, fur }));
    expect(face.images()).toEqual([photo.source, fur.source]);
    expect(face.texts()).toEqual(expect.arrayContaining(['1/1', '1 / 1', '小国王', '橘猫小国王', '✦ 隐藏']));
    const all = joined(face.texts());
    expect(all).toContain('珍藏版 · 至尊');
    expect(all).toContain('ONE OF ONE');
  });

  it('闪耀版和珍藏版都用文字徽标标出款式稀有度', () => {
    const serial: Partial<Record<Variant, number>> = { shine_gold: 23, tr_fur: 12, tr_auto: 8, tr_one: 1 };
    for (const v of VARIANTS.filter(x => x !== 'daily')) {
      for (const id of ['cat-orange-01', 'cat-orange-03', 'cat-orange-sp']) {
        const { target, face } = fakeTarget();
        const input = paintInput(id, v, serial[v], { photo: fakeImage(), fur: fakeImage(768, 768) });
        (v.startsWith('shine') ? paintShine : paintTreasure)(target, input);
        expect(joined(face.texts())).toContain(RARITY_BADGE[input.style.rarity]);
      }
    }
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/cards-paint-editions.test.ts`
Expected: FAIL（找不到 `src/cards/paint/shine.ts`、`src/cards/paint/treasure.ts`）

- [ ] **Step 3: 写 src/cards/paint/shine.ts**

金属底和颜色取自原型 `--chrome`、`--ink`；静态折射纹是 DOM 折射层（会动）的弱化版，让缩略图和 3D 贴图上也看得出是闪耀版。

```ts
import { CARD_H, CARD_W, FULL, inset } from '../layout';
import { RARITY_BADGE, formatSerial, styleNoLabel } from '../text';
import {
  conic, drawText, fillRoundRect, linear, rad, serialChip, strokeRoundRect, withShadow,
  type CardPaintInput, type PaintTarget, type Stops,
} from './common';
import { paintPhoto } from './photo';

interface Chrome {
  stops: Stops;
  ink: string;
  badge: string;
  prism: number;
}

const CHROME: Record<'shine_silver' | 'shine_gold', Chrome> = {
  shine_silver: {
    stops: [[0, '#E6EBF1'], [0.22, '#9AA6B5'], [0.42, '#F2F5F9'], [0.64, '#7F8B9C'], [0.82, '#D5DBE3'], [1, '#A4AEBB']],
    ink: '#2E3642', badge: '#DDE6F2', prism: 0.45,
  },
  shine_gold: {
    stops: [[0, '#FFF0B0'], [0.22, '#D29A30'], [0.42, '#FFF4CC'], [0.64, '#A87018'], [0.82, '#F1CF6E'], [1, '#C08A28']],
    ink: '#4A2F06', badge: '#FFE08A', prism: 0.3,
  },
};

/** 闪耀版：金属卡面 + 静态折射纹 + 深色名牌；金色限量多一块编号小牌 */
export function paintShine(p: PaintTarget, c: CardPaintInput): void {
  const { ctx } = p;
  const look = CHROME[c.frame === 'shine_gold' ? 'shine_gold' : 'shine_silver'];
  const photo = c.layout.photo!;
  const plate = c.layout.plate!;
  fillRoundRect(ctx, FULL, c.layout.radius, linear(ctx, 135, FULL, look.stops));
  paintPrism(ctx, look.prism);
  strokeRoundRect(ctx, inset(FULL, 1.95), c.layout.radius - 1.95, 'rgba(255, 255, 255, 0.75)', 3.9);
  const title = drawText(ctx, '闪耀版', 42, 54.6, { role: 'sans', size: 38.4, weight: 900, color: look.ink, spacing: 3 });
  ctx.save();
  ctx.globalAlpha = 0.75;
  drawText(ctx, 'SHINE', 42 + title.width + 10.4, 60.5, { role: 'sans', size: 21.6, weight: 900, color: look.ink, spacing: 4.3 });
  ctx.restore();
  drawText(ctx, styleNoLabel(c.style), 558, 54.6, { role: 'sans', size: 31.2, weight: 900, color: look.ink, align: 'right' });
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.3)', blur: 21, y: 8 }, () => fillRoundRect(ctx, inset(photo, -5.2), c.layout.photoRadius + 5.2, 'rgba(255, 255, 255, 0.9)'));
  paintPhoto(ctx, c, photo, c.layout.photoRadius);
  const serial = formatSerial(c.variant, c.serial);
  if (serial) serialChip(p, serial, 540, 136, 'right', 'shine');
  fillRoundRect(ctx, plate, 21, linear(ctx, 180, plate, [[0, 'rgba(22, 26, 36, 0.9)'], [1, 'rgba(44, 50, 64, 0.94)']]));
  strokeRoundRect(ctx, inset(plate, 1.3), 21 - 1.3, 'rgba(255, 255, 255, 0.25)', 2.6);
  drawText(ctx, c.style.name, 66, 698, { role: 'sans', size: 46.8, weight: 800, color: '#FFFFFF', maxWidth: 340 });
  drawText(ctx, RARITY_BADGE[c.style.rarity], 540, 693.4, { role: 'sans', size: 26.4, weight: 800, color: look.badge, align: 'right' });
  drawText(ctx, `${c.series.name} · ${c.style.quote}`, 66, 760.6, { role: 'sans', size: 26.4, color: 'rgba(255, 255, 255, 0.7)', maxWidth: 468 });
}

/** 静态折射纹：重复的彩色锥形色带（每 6° 一种颜色）+ 两组细斜线，用 overlay 叠在金属底上 */
export function paintPrism(ctx: CanvasRenderingContext2D, alpha: number): void {
  const colors = ['#FF4FB8', '#4FD8FF', '#FFE94F', '#7CFF9E', '#B07CFF'];
  const stops: [number, string][] = [];
  for (let i = 0; i < 60; i++) {
    const color = colors[i % colors.length]!;
    stops.push([i / 60, color], [(i + 1) / 60, color]);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = conic(ctx, 0, CARD_W / 2, CARD_H * 0.4, stops);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  hatch(ctx, 60, 34, 'rgba(255, 255, 255, 0.55)');
  hatch(ctx, -60, 44, 'rgba(255, 255, 255, 0.4)');
  ctx.restore();
}

/** 平行细线，同 CSS repeating-linear-gradient(angleDeg, 色 0 1px, transparent 1px step) */
function hatch(ctx: CanvasRenderingContext2D, angleDeg: number, step: number, color: string): void {
  const half = Math.hypot(CARD_W, CARD_H) / 2;
  ctx.save();
  ctx.translate(CARD_W / 2, CARD_H / 2);
  ctx.rotate(rad(angleDeg - 90));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let x = -half; x <= half; x += step) {
    ctx.moveTo(x, -half);
    ctx.lineTo(x, half);
  }
  ctx.stroke();
  ctx.restore();
}
```

- [ ] **Step 4: 写 src/cards/paint/treasure.ts**

```ts
import type { Rarity } from '../../content/types';
import { CARD_H, CARD_W, FULL, inset, type Rect } from '../layout';
import { RARITY_BADGE, formatSerial, styleNoLabel } from '../text';
import {
  PINK_BLUE, RAINBOW, conic, dotGrid, drawGoldText, drawPaw, drawText, fillRoundRect, goldShape, goldWindow, linear, pill, rad,
  radial, roundRectPath, serialChip, strokeRoundRect, withShadow, type CardPaintInput, type PaintTarget, type Stops,
} from './common';
import { paintFur, paintPhoto } from './photo';

const DOTS = 'rgba(240, 200, 110, 0.1)';
const DIM_GOLD = 'rgba(240, 200, 110, 0.7)';
const GOLD_PILL: Stops = [[0, '#E9C468'], [1, '#B9852A']];
/** 底栏（名字 + 编号小牌）的竖直中线 */
const BAR_Y = 782;

/** 珍藏版四种：烫金厚卡、毛毛卡、爪印签名卡、至尊 1/1（厚卡的金色侧边在 DOM 效果层） */
export function paintTreasure(p: PaintTarget, c: CardPaintInput): void {
  const one = c.frame === 'tr_one';
  const photo = c.layout.photo!;
  background(p.ctx, c.layout.radius, one);
  goldFrame(p, one ? 23.5 : 15.65, one ? 36.5 : 28.7);
  drawGoldText(p, one ? '珍藏版 · 至尊' : '珍藏版', CARD_W / 2, 60.4, { role: 'sans', size: 33.6, weight: 900, align: 'center', spacing: 15.1 });
  drawGoldText(p, one ? 'ONE OF ONE' : 'TREASURE EDITION', CARD_W / 2, 95.8, { role: 'sans', size: 16.8, weight: 700, align: 'center', spacing: 6.7 });
  goldWindow(p.ctx, photo, c.layout.photoRadius);
  paintPhoto(p.ctx, c, photo, c.layout.photoRadius);
  if (c.frame === 'tr_fur') furBottom(p, c);
  else if (c.frame === 'tr_auto') autoBottom(p, c);
  else if (one) oneBottom(p, c);
  else baseBottom(p, c);
}

/** 深靛蓝点阵底；至尊是彩虹金外圈 + 深色内底 */
function background(ctx: CanvasRenderingContext2D, radius: number, one: boolean): void {
  if (!one) {
    fillRoundRect(ctx, FULL, radius, radial(ctx, CARD_W / 2, 0, Math.hypot(CARD_W / 2, CARD_H), [[0, '#3B3584'], [0.62, '#1C1846'], [1, '#120F2E']]));
    dotGrid(ctx, FULL, 23.5, 3, DOTS, 11.75);
    return;
  }
  fillRoundRect(ctx, FULL, radius, conic(ctx, 0, CARD_W / 2, CARD_H / 2, [
    [0, '#FFE9A8'], [1 / 6, '#E2B04A'], [2 / 6, '#FFF6D8'], [3 / 6, '#FFA6DA'], [4 / 6, '#C48A2C'], [5 / 6, '#A6E6FF'], [1, '#FFE9A8'],
  ]));
  const inner = inset(FULL, 10.4);
  fillRoundRect(ctx, inner, 23.5, radial(ctx, CARD_W / 2, inner.y, Math.hypot(inner.w / 2, inner.h), [[0, '#2A2236'], [0.65, '#0F0B16'], [1, '#0F0B16']]));
  ctx.save();
  roundRectPath(ctx, inner, 23.5);
  ctx.clip();
  dotGrid(ctx, inner, 23.5, 3, DOTS, 11.75);
  ctx.restore();
}

/** 烫金边框：外圈金线（画进金箔遮罩）、内圈细金线、四角菱形 */
function goldFrame(p: PaintTarget, outer: number, innerInset: number): void {
  const ring = inset(FULL, outer + 2.6);
  goldShape(p, FULL, (g, style) => {
    roundRectPath(g, ring, 20.9 - 2.6);
    g.strokeStyle = style;
    g.lineWidth = 5.2;
    g.stroke();
  });
  strokeRoundRect(p.ctx, inset(FULL, innerInset + 1.3), 13 - 1.3, 'rgba(240, 200, 110, 0.5)', 2.6);
  for (const [x, y] of [[43, 43], [CARD_W - 43, 43], [43, CARD_H - 43], [CARD_W - 43, CARD_H - 43]] as const) {
    goldShape(p, FULL, (g, style) => {
      g.save();
      g.translate(x, y);
      g.rotate(rad(45));
      g.fillStyle = style;
      g.fillRect(-9.15, -9.15, 18.3, 18.3);
      g.restore();
    });
  }
}

/** 编号小牌（右对齐到 right），返回小牌宽度；没有编号返回 0 */
function chip(p: PaintTarget, c: CardPaintInput, right: number): number {
  const serial = formatSerial(c.variant, c.serial);
  return serial ? serialChip(p, serial, right, BAR_Y, 'right', 'treasure').w : 0;
}

/** 烫金厚卡：金箔名字、楷体台词、系列 · 编号 · 稀有度 */
function baseBottom(p: PaintTarget, c: CardPaintInput): void {
  drawGoldText(p, c.style.name, CARD_W / 2, 679.4, { role: 'kai', size: 63, weight: 700, align: 'center', maxWidth: 480 });
  drawText(p.ctx, c.style.quote, CARD_W / 2, 737.7, { role: 'kai', size: 30, color: 'rgba(240, 222, 178, 0.75)', align: 'center', maxWidth: 480 });
  drawText(p.ctx, `${c.series.name} · ${styleNoLabel(c.style)} · ${RARITY_BADGE[c.style.rarity]}`, CARD_W / 2, 780.6, {
    role: 'sans', size: 21.6, color: DIM_GOLD, align: 'center', spacing: 3.24,
  });
}

/** 毛毛卡：左下毛发窗，右边「毛发质感」和名字，底栏系列稀有度 + 编号 */
function furBottom(p: PaintTarget, c: CardPaintInput): void {
  const fur = c.layout.fur!;
  goldWindow(p.ctx, fur, c.layout.photoRadius);
  paintFur(p.ctx, c, fur, c.layout.photoRadius);
  drawGoldText(p, '毛发质感', 336, 576.6, { role: 'sans', size: 27.6, weight: 900, spacing: 3.3 });
  drawText(p.ctx, 'FUR PATCH', 336, 608, { role: 'sans', size: 16.8, weight: 700, color: 'rgba(240, 200, 110, 0.75)', spacing: 5 });
  drawGoldText(p, c.style.name, 336, 668, { role: 'kai', size: 45.6, weight: 700, maxWidth: 210 });
  const w = chip(p, c, 540);
  drawText(p.ctx, `${c.series.name} · ${RARITY_BADGE[c.style.rarity]}`, 60, BAR_Y, {
    role: 'sans', size: 21.6, color: DIM_GOLD, spacing: 3.24, maxWidth: 480 - w - 20,
  });
}

/** 爪印签名卡：签名贴纸，系列稀有度，底栏名字 + 编号 */
function autoBottom(p: PaintTarget, c: CardPaintInput): void {
  paintSticker(p.ctx, c.layout.sticker!, c, { sig: { x: 0.33, y: 0.18, size: 66 }, swoosh: true, cert: '爪印认证 · PAW AUTOGRAPH', certSpacing: 4.2 });
  drawText(p.ctx, `${c.series.name} · ${RARITY_BADGE[c.style.rarity]}`, CARD_W / 2, 735, { role: 'sans', size: 21.6, color: DIM_GOLD, align: 'center', spacing: 3.24 });
  const w = chip(p, c, 540);
  drawGoldText(p, c.style.name, 60, BAR_Y, { role: 'kai', size: 42, weight: 700, maxWidth: 480 - w - 20 });
}

/** 至尊 1/1：照片右下 1/1 印章、左上稀有度胶囊、毛发窗 + 小签名贴纸、底栏名字 + 1 / 1 */
function oneBottom(p: PaintTarget, c: CardPaintInput): void {
  const { ctx } = p;
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.7)', blur: 7.8, y: 5.2 }, () => {
    drawGoldText(p, '1/1', 516, 454.6, { role: 'sans', size: 66, weight: 900, italic: true, align: 'right' });
  });
  rarityTag(ctx, c.style.rarity, 78, 161.7);
  const fur = c.layout.fur!;
  goldWindow(ctx, fur, c.layout.photoRadius);
  paintFur(ctx, c, fur, c.layout.photoRadius);
  paintSticker(ctx, c.layout.sticker!, c, { sig: { x: 0.3, y: 0.3, size: 51 }, swoosh: false, cert: '爪印认证', certSpacing: 1.7 });
  const w = chip(p, c, 522);
  drawGoldText(p, c.style.name, 78, BAR_Y, { role: 'kai', size: 42, weight: 700, maxWidth: 444 - w - 20 });
}

/** 稀有度胶囊：隐藏款粉蓝渐变，其他金色 */
function rarityTag(ctx: CanvasRenderingContext2D, rarity: Rarity, x: number, cy: number): void {
  const stops = rarity === 'sp' ? PINK_BLUE : GOLD_PILL;
  pill(ctx, RARITY_BADGE[rarity], x, cy, { size: 22.8, padX: 18.3, padY: 5.2, color: '#FFFFFF', bg: box => linear(ctx, 90, box, stops) });
}

interface StickerOpts {
  /** 签名位置（相对贴纸的比例）和字号 */
  sig: { x: number; y: number; size: number };
  swoosh: boolean;
  cert: string;
  certSpacing: number;
}

/** 爪印签名贴纸：粉色印泥爪印、毛笔签名、签名花线（可选）、认证小字、镭射防伪圆标 */
function paintSticker(ctx: CanvasRenderingContext2D, s: Rect, c: CardPaintInput, o: StickerOpts): void {
  withShadow(ctx, { color: 'rgba(0, 0, 0, 0.45)', blur: 15.7, y: 5.2 }, () => fillRoundRect(ctx, s, 16, linear(ctx, 160, s, [[0, '#FFFFFF'], [1, '#F2EEE6']])));
  ctx.save();
  roundRectPath(ctx, s, 16);
  ctx.clip();
  ctx.globalAlpha = 0.9;
  drawPaw(ctx, s.x + s.w * 0.06, s.y + s.h * 0.08, s.w * 0.34, -16, '#E8508A');
  ctx.globalAlpha = 1;
  if (o.swoosh) swoosh(ctx, s.x + s.w * 0.3, s.y + s.h * 0.5, s.w * 0.64);
  ctx.save();
  ctx.translate(s.x + s.w * o.sig.x, s.y + s.h * o.sig.y + o.sig.size * 0.65);
  ctx.rotate(rad(-8));
  ctx.transform(1, 0, Math.tan(rad(-14)), 1, 0, 0);
  drawText(ctx, c.style.signName, 0, 0, { role: 'brush', size: o.sig.size, weight: 700, color: '#1F2A6B' });
  ctx.restore();
  drawText(ctx, o.cert, s.x + s.w / 2, s.y + s.h * 0.95 - 10.9, { role: 'sans', size: 16.8, color: '#8B8475', align: 'center', spacing: o.certSpacing });
  const sx = s.x + s.w * 0.95 - 24;
  const sy = s.y + s.h * 0.9 - 24;
  ctx.beginPath();
  ctx.arc(sx, sy, 24, 0, Math.PI * 2);
  ctx.fillStyle = conic(ctx, 0, sx, sy, RAINBOW);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
  strokeRoundRect(ctx, inset(s, 1.3), 16 - 1.3, 'rgba(255, 255, 255, 0.7)', 2.6);
}

/** 签名下面的花线（原型 SVG，viewBox 200×40），(x, y) 是左上角 */
function swoosh(ctx: CanvasRenderingContext2D, x: number, y: number, width: number): void {
  const k = width / 200;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.strokeStyle = '#1F2A6B';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(4, 30);
  ctx.bezierCurveTo(40, 12, 80, 34, 120, 22);
  ctx.bezierCurveTo(150, 13, 172, 10, 196, 16);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(150, 26);
  ctx.bezierCurveTo(162, 30, 176, 30, 190, 26);
  ctx.stroke();
  ctx.restore();
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/cards-paint-editions.test.ts`
Expected: PASS（8 个测试）

- [ ] **Step 6: 全量测试、类型检查并提交**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 169 个测试），类型检查退出码 0

```powershell
git add src/cards/paint/shine.ts src/cards/paint/treasure.ts tests/cards-paint-editions.test.ts
git commit -m "feat: paint shine and treasure card frames"
```

---

### Task 6: 锁定卡、卡背、渲染入口和模块边界检查

**Files:**
- Create: `src/cards/paint/locked.ts`、`src/cards/paint/back.ts`、`src/cards/paint/index.ts`、`src/cards/render.ts`
- Test: `tests/cards-render.test.ts`、`tests/cards-boundary.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `CARD_W`、`CARD_H`、`FULL`、`inset`、`layoutOf`、`backLayout`、`effectsOf`、`backEffects`、`LOCKED_EFFECTS`、`CardLayout`、`EffectSpec`、`FrameKind`；Task 3 的 `CardFace`、`faceKey`、`resolveFace`、`loadCardAssets`、`loadImageElement`、`memoLoader`、`ImageLoader`、`CardImage`、`waitForCardFonts`、`FaceCache`；Task 1 的 `RARITY_BADGE`、`EDITION_NAME`；Task 4、5 的画家函数和 `paint/common.ts` 工具；`tests/canvas-fake.ts` 的 `fakeCanvas`、`fakeImage`、`FakeContext`
- Produces:
  - `paint/locked.ts`：`interface LockedPaintInput { series: Series; layout: CardLayout }`、`paintLocked(p: PaintTarget, c: LockedPaintInput): void`
  - `paint/back.ts`：`interface BackPaintInput { edition: Edition; series: Series | null; layout: CardLayout }`、`paintBack(p: PaintTarget, c: BackPaintInput): void`
  - `paint/index.ts`：`paintCard(p: PaintTarget, c: CardPaintInput): void`，并转出 `paintBack`、`BackPaintInput`、`paintLocked`、`LockedPaintInput`、`CardPaintInput`、`PaintTarget`
  - `render.ts`：`interface FaceArt { key: string; canvas: HTMLCanvasElement; frame: FrameKind | null; layout: CardLayout; effects: EffectSpec; goldMaskUrl: string | null; furUrl: string | null; placeholder: boolean }`、`interface RenderDeps { createCanvas(width, height): HTMLCanvasElement; loadImage: ImageLoader; waitFonts(): Promise<void>; toUrl(canvas): Promise<string> }`、`browserDeps: RenderDeps`、`renderCardFace(face: CardFace, deps: RenderDeps): Promise<FaceArt>`、`getCardFace(face: CardFace, deps = browserDeps): Promise<FaceArt>`（缓存 64 张）、`clearCardFaces(): void`

- [ ] **Step 1: 写失败的测试 tests/cards-render.test.ts**

```ts
import { beforeEach, describe, expect, it } from 'vitest';
import type { CardImage } from '../src/cards/assets';
import { clearCardFaces, getCardFace, renderCardFace, type RenderDeps } from '../src/cards/render';
import { VARIANTS, type Variant } from '../src/content/types';
import { fakeCanvas, fakeImage, type FakeContext } from './canvas-fake';

const ORANGE: Record<string, CardImage> = {
  '/assets/content/cat/orange/01.webp': fakeImage(),
  '/assets/content/cat/orange/03.webp': fakeImage(),
  '/assets/content/cat/orange/sp.webp': fakeImage(),
  '/assets/content/cat/orange/fur.webp': fakeImage(768, 768),
};
const SERIAL: Partial<Record<Variant, number>> = { shine_gold: 23, tr_fur: 12, tr_auto: 8, tr_one: 1 };
const photoUrl = (styleId: string) => `/assets/content/cat/orange/${styleId.split('-').pop()}.webp`;
const joined = (fake: FakeContext) => fake.texts().join('');

function fakeDeps(images: Record<string, CardImage> = {}) {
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

  it('只有带金箔流光的卡才另画金箔遮罩并生成 URL', async () => {
    for (const v of VARIANTS) {
      const { deps, canvases } = fakeDeps(ORANGE);
      const art = await renderCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: v, serial: SERIAL[v] }, deps);
      expect(art.goldMaskUrl).toBe(art.effects.shimmer ? 'blob:gold-mask' : null);
      expect(canvases.length).toBe(art.effects.shimmer ? 2 : 1);
      if (art.effects.shimmer) expect(canvases[1]!.texts().length).toBeGreaterThan(0);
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

    const treasure = fakeDeps();
    const b = await renderCardFace({ kind: 'back', edition: 'treasure', rarity: 'n' }, treasure.deps);
    expect([b.layout.radius, b.effects.thick]).toEqual([31, true]);
    expect(joined(treasure.canvases[0]!)).toContain('珍藏版');

    const limited = fakeDeps();
    const c = await renderCardFace({ kind: 'back', edition: 'shine', rarity: 'n', seriesId: 'cat-orange' }, limited.deps);
    expect(c.layout.radius).toBe(37);
    for (const t of ['橘猫系列', '限定卡背', '闪耀版']) expect(joined(limited.canvases[0]!)).toContain(t);
  });

  it('锁定隐藏款：不加载图片，画问号和系列名，带问号光晕', async () => {
    const { deps, canvases, asked } = fakeDeps(ORANGE);
    const art = await renderCardFace({ kind: 'locked', seriesId: 'cat-ragdoll' }, deps);
    expect(asked).toEqual([]);
    expect([art.frame, art.placeholder, art.effects.pulse]).toEqual([null, false, true]);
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
```

- [ ] **Step 2: 写失败的测试 tests/cards-boundary.test.ts**

```ts
import { describe, expect, it } from 'vitest';

const files = import.meta.glob<string>('../src/cards/**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' });
const IMPORT = /^(?:import|export)\s+(type\s+)?(?:[^'";]*?\s+from\s+)?'([^']+)'/gm;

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

function allowed(target: string, typeOnly: boolean): boolean {
  return target.startsWith('../src/cards/')
    || target === '../src/content' || target.startsWith('../src/content/')
    || target === '../src/config/economy'
    || (typeOnly && target === '../src/engine/state')
    || target === 'preact' || target === 'preact/hooks';
}

describe('卡面模块边界', () => {
  it('src/cards 只依赖卡面自己、内容数据、经济配置、引擎状态类型和 Preact', () => {
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(16);
    const bad: string[] = [];
    for (const [file, source] of Object.entries(files)) {
      for (const m of source.matchAll(IMPORT)) {
        const target = resolve(file, m[2]!);
        if (!allowed(target, Boolean(m[1]))) bad.push(`${file} → ${m[2]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/cards-render.test.ts tests/cards-boundary.test.ts`
Expected: FAIL（`cards-render` 找不到 `src/cards/render.ts`；`cards-boundary` 因为 `src/cards` 现在只有 12 个文件、不到 16 个而失败）

- [ ] **Step 4: 写 src/cards/paint/locked.ts**

```ts
import type { Series } from '../../content/types';
import type { CardLayout, Rect } from '../layout';
import { RARITY_BADGE } from '../text';
import { dotGrid, drawText, linear, radial, roundRectPath, sparklePath, type PaintTarget } from './common';
import { paintHiddenShell } from './daily';

export interface LockedPaintInput {
  series: Series;
  layout: CardLayout;
}

const SPARKLES: readonly (readonly [number, number, number])[] = [[0.18, 0.16, 14], [0.8, 0.24, 18], [0.26, 0.62, 11], [0.74, 0.7, 15], [0.5, 0.12, 9]];

/** 图鉴里没开出的隐藏款：隐藏款卡框 + 紫色星空 + 金色问号，不透露款式名和图片 */
export function paintLocked({ ctx }: PaintTarget, c: LockedPaintInput): void {
  paintHiddenShell(ctx, c.layout, {
    chips: [c.series.name, '隐藏款'],
    name: '？？？',
    quote: '开出后才会揭晓',
    badge: RARITY_BADGE.sp,
    inner: mystery,
  });
}

function mystery(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  ctx.save();
  roundRectPath(ctx, r, radius);
  ctx.clip();
  ctx.fillStyle = radial(ctx, r.x + r.w / 2, r.y + r.h * 0.45, Math.hypot(r.w / 2, r.h * 0.55), [[0, '#6A4AB4'], [0.75, '#22123F'], [1, '#170C2C']]);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  dotGrid(ctx, r, 46, 1.6, 'rgba(255, 255, 255, 0.55)', 9);
  dotGrid(ctx, r, 71, 2.4, 'rgba(255, 236, 180, 0.4)', 33);
  ctx.beginPath();
  for (const [fx, fy, size] of SPARKLES) sparklePath(ctx, r.x + r.w * fx, r.y + r.h * fy, size);
  ctx.fillStyle = 'rgba(255, 240, 200, 0.8)';
  ctx.fill();
  ctx.shadowColor = 'rgba(255, 214, 102, 0.65)';
  ctx.shadowBlur = 35;
  drawText(ctx, '?', r.x + r.w / 2, r.y + r.h * 0.45, {
    role: 'sans', size: 230, weight: 900, align: 'center',
    color: box => linear(ctx, 180, box, [[0, '#FFF3BF'], [0.6, '#E9B949'], [1, '#B9801E']]),
  });
  ctx.restore();
}
```

- [ ] **Step 5: 写 src/cards/paint/back.ts**

```ts
import type { Edition, Series } from '../../content/types';
import { CARD_H, CARD_W, FULL, inset, type CardLayout } from '../layout';
import { EDITION_NAME } from '../text';
import { drawText, linear, pill, radial, roundRectPath, sparklePath, strokeRoundRect, type PaintTarget } from './common';

export interface BackPaintInput {
  edition: Edition;
  /** 系列限定卡背（集齐日常版解锁）；null 是通用卡背 */
  series: Series | null;
  layout: CardLayout;
}

const BACK_BG: Record<Edition, string> = { daily: '#2B2340', shine: '#4A5566', treasure: '#1C1846' };

/** 卡背：底色（限定卡背用系列色渐变）+ 四角星花纹 + 金色内框 + 徽记 + 名字 + 版本胶囊 */
export function paintBack({ ctx }: PaintTarget, c: BackPaintInput): void {
  const radius = c.layout.radius;
  ctx.save();
  roundRectPath(ctx, FULL, radius);
  ctx.clip();
  if (c.series) {
    ctx.fillStyle = linear(ctx, 160, FULL, [[0, c.series.color], [1, c.series.colorDark]]);
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    ctx.fillStyle = radial(ctx, CARD_W / 2, CARD_H / 2, Math.hypot(CARD_W, CARD_H) / 2, [[0, 'rgba(0, 0, 0, 0)'], [0.6, 'rgba(0, 0, 0, 0)'], [1, 'rgba(0, 0, 0, 0.28)']]);
  } else {
    ctx.fillStyle = BACK_BG[c.edition];
  }
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.beginPath();
  for (let y = 0; y < CARD_H; y += 125.2) {
    for (let x = 0; x < CARD_W; x += 125.2) {
      sparklePath(ctx, x + 31.3, y + 31.3, 20.9);
      sparklePath(ctx, x + 93.9, y + 88.7, 15.65);
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.restore();
  strokeRoundRect(ctx, inset(FULL, 20.25), radius, 'rgba(240, 200, 110, 0.7)', 3.9);

  const limited = c.series !== null;
  const ink = limited ? '#FFE9B0' : '#F0C86E';
  emblem(ctx, CARD_W / 2, 335, 228, ink);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  drawText(ctx, c.series?.name ?? '萌爪卡盒', CARD_W / 2, 489, { role: 'sans', size: 54, weight: 900, color: ink, align: 'center', spacing: 8.1, maxWidth: 460 });
  ctx.globalAlpha = 0.8;
  drawText(ctx, limited ? '萌爪卡盒 · 限定卡背' : 'MENGZHUA KAHE', CARD_W / 2, 543, { role: 'sans', size: 21.6, color: ink, align: 'center', spacing: 6.5 });
  ctx.restore();
  pill(ctx, EDITION_NAME[c.edition], CARD_W / 2, 598, {
    size: 24, weight: 400, padX: 26, padY: 5.2, color: ink, spacing: 4.8, align: 'center',
    ring: { color: limited ? 'rgba(255, 233, 176, 0.6)' : 'rgba(240, 200, 110, 0.6)', width: 2.6 },
  });
}

/** 卡背中间的圆形徽记（原型 SVG，viewBox 100×100）：双圈 + 问号 + 三颗四角星 */
function emblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, ink: string): void {
  const k = size / 100;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(k, k);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(50, 50, 33, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(50, 50, 27.5, 0, Math.PI * 2);
  ctx.stroke();
  drawText(ctx, '?', 50, 53, { role: 'sans', size: 40, weight: 900, color: ink, align: 'center' });
  ctx.beginPath();
  sparklePath(ctx, 83, 21, 8);
  sparklePath(ctx, 15, 76, 6);
  sparklePath(ctx, 86, 82, 4);
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.restore();
}
```

- [ ] **Step 6: 写 src/cards/paint/index.ts**

```ts
import type { FrameKind } from '../layout';
import type { CardPaintInput, PaintTarget } from './common';
import { paintHidden, paintPolaroid, paintRare } from './daily';
import { paintShine } from './shine';
import { paintTreasure } from './treasure';

const PAINTERS: Record<FrameKind, (p: PaintTarget, c: CardPaintInput) => void> = {
  polaroid: paintPolaroid,
  rare: paintRare,
  hidden: paintHidden,
  shine_silver: paintShine,
  shine_gold: paintShine,
  tr_base: paintTreasure,
  tr_fur: paintTreasure,
  tr_auto: paintTreasure,
  tr_one: paintTreasure,
};

/** 按卡框画卡片正面 */
export function paintCard(p: PaintTarget, c: CardPaintInput): void {
  PAINTERS[c.frame](p, c);
}

export { paintBack, type BackPaintInput } from './back';
export { paintLocked, type LockedPaintInput } from './locked';
export type { CardPaintInput, PaintTarget } from './common';
```

- [ ] **Step 7: 写 src/cards/render.ts**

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
  key: string;
  /** 600×840 卡面；第 3、5 阶段直接当 three.js 贴图 */
  canvas: HTMLCanvasElement;
  /** 正面的卡框；锁定卡和卡背为 null */
  frame: FrameKind | null;
  layout: CardLayout;
  effects: EffectSpec;
  /** 金箔遮罩的 blob URL，只有带金箔流光的卡有 */
  goldMaskUrl: string | null;
  /** 毛发图 URL（毛发视差层用），缺图时为 null */
  furUrl: string | null;
  /** 照片缺失，照片窗画的是占位 */
  placeholder: boolean;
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
  return {
    key: faceKey(face),
    canvas,
    frame,
    layout,
    effects,
    goldMaskUrl: goldCanvas ? await deps.toUrl(goldCanvas) : null,
    furUrl: assets.furUrl,
    placeholder: r.kind === 'card' && assets.photo === null,
  };
}

const cache = new FaceCache<FaceArt>(64, art => {
  if (art.goldMaskUrl) URL.revokeObjectURL(art.goldMaskUrl);
});

/** 取一面（带缓存）：同一张卡并发请求只画一次，最多缓存 64 张 */
export function getCardFace(face: CardFace, deps: RenderDeps = browserDeps): Promise<FaceArt> {
  return cache.get(faceKey(face), () => renderCardFace(face, deps));
}

/** 清空卡面缓存并释放金箔遮罩 URL */
export function clearCardFaces(): void {
  cache.clear();
}
```

- [ ] **Step 8: 运行测试确认通过**

Run: `npx vitest run tests/cards-render.test.ts tests/cards-boundary.test.ts`
Expected: PASS（9 个测试：渲染 8 个、边界 1 个）

- [ ] **Step 9: 全量测试、类型检查并提交**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 178 个测试），类型检查退出码 0

```powershell
git add src/cards/paint/locked.ts src/cards/paint/back.ts src/cards/paint/index.ts src/cards/render.ts tests/cards-render.test.ts tests/cards-boundary.test.ts
git commit -m "feat: render card faces, backs and locked hidden cards with caching"
```

---

### Task 7: 接入 Preact、倾斜计算、效果层样式和卡片组件

**Files:**
- Modify: `package.json`、`package-lock.json`（npm 自动改）、`tsconfig.json`、`vite.config.ts`
- Create: `src/cards/tilt.ts`、`src/cards/effects.css`、`src/cards/CardView.tsx`
- Test: `tests/cards-tilt.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `pctRect`、`pctRadius`、`maskHole`、`Rect`；Task 3 的 `CardFace`、`faceKey`；Task 6 的 `getCardFace`、`FaceArt`
- Produces:
  - `tilt.ts`：`interface Point { x: number; y: number }`（0–1，左上为 0,0）、`interface Tilt { rx; ry; mx; my }`、`tiltFromPoint(p): Tilt`、`idlePoint(t, phase): Point`、`pointFromOrientation(beta, gamma, rest: { beta; gamma }): Point`、`tiltVars(t): Record<'--rx' | '--ry' | '--mx' | '--my', string>`、`phaseOf(key): number`（0 到 6.28）
  - `CardView.tsx`：`interface CardViewProps { face: CardFace; back?: CardFace; flipped?: boolean; width?: number | string; effects?: boolean; interactive?: boolean; idle?: boolean; gyro?: boolean; fixedPoint?: Point; onClick?: () => void }`、`CardView(props)`。根元素是 `.mz-card`，带 `data-face`（正面的 `faceKey`）和 `data-ready`（正面和背面都画好时为 `"true"`）
  - `effects.css`：类名 `mz-card`、`mz-interactive`、`mz-tilt`、`mz-flip`、`mz-flipped`、`mz-face`、`mz-back`、`mz-thick`、`mz-art`、`mz-loading`、`mz-error`、`mz-full`、`mz-rect`、`mz-glare`、`mz-holo`、`mz-prizm`、`mz-fur`、`mz-fur-sheen`、`mz-sticker`、`mz-shimmer`、`mz-edge`、`mz-edge-rainbow`、`mz-edge-gold`、`mz-pulse`

- [ ] **Step 1: 安装 Preact**

Run:
```powershell
npm install preact@^11.2.0
npm install -D @preact/preset-vite@^2.10.6
```
Expected: 两条命令都成功，`package.json` 的 `dependencies` 出现 `preact`，`devDependencies` 出现 `@preact/preset-vite`（它的 peer 依赖 `@babel/core` 由 npm 自动装上）

- [ ] **Step 2: 改 tsconfig.json**

加上 `"jsx": "react-jsx"` 和 `"jsxImportSource": "preact"`，改完是：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx",
    "jsxImportSource": "preact",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "types": ["vite/client"]
  },
  "include": ["src", "tests", "vite.config.ts"]
}
```

- [ ] **Step 3: 改 vite.config.ts**

```ts
import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [preact()],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    passWithNoTests: true,
  },
});
```

- [ ] **Step 4: 确认插件没有影响现有测试**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 178 个测试），类型检查退出码 0

如果 Vitest 因为 Preact 插件报错，就只在非测试模式加载插件：

```ts
import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  plugins: mode === 'test' ? [] : [preact()],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    passWithNoTests: true,
  },
}));
```

如果是类型检查报插件类型不兼容，就改成从 `vite` 导入 `defineConfig`，并在第一行加 `/// <reference types="vitest/config" />`，其他内容不变。

- [ ] **Step 5: 写失败的测试 tests/cards-tilt.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { idlePoint, phaseOf, pointFromOrientation, tiltFromPoint, tiltVars } from '../src/cards/tilt';

describe('卡片倾斜', () => {
  it('光点在中间时不倾斜；在角上时上下 ±9°、左右 ±11°；超出卡面按边算', () => {
    expect(tiltFromPoint({ x: 0.5, y: 0.5 })).toEqual({ rx: 0, ry: 0, mx: 50, my: 50 });
    expect(tiltFromPoint({ x: 0, y: 0 })).toEqual({ rx: 9, ry: -11, mx: 0, my: 0 });
    expect(tiltFromPoint({ x: 1, y: 1 })).toEqual({ rx: -9, ry: 11, mx: 100, my: 100 });
    expect(tiltFromPoint({ x: 2, y: -1 })).toEqual({ rx: 9, ry: 11, mx: 100, my: 0 });
  });

  it('自动摆动在卡面中上部画椭圆，同样的时间和相位结果相同', () => {
    const p0 = idlePoint(0, 0);
    expect(p0.x).toBeCloseTo(0.5);
    expect(p0.y).toBeCloseTo(0.65);
    for (let t = 0; t < 20; t += 0.37) {
      const p = idlePoint(t, 1.3);
      expect(p.x).toBeGreaterThanOrEqual(0.25);
      expect(p.x).toBeLessThanOrEqual(0.75);
      expect(p.y).toBeGreaterThanOrEqual(0.25);
      expect(p.y).toBeLessThanOrEqual(0.65);
    }
    expect(idlePoint(3.2, 0.7)).toEqual(idlePoint(3.2, 0.7));
  });

  it('陀螺仪：以开始时的姿态为中心，偏 20° 到边', () => {
    const rest = { beta: 40, gamma: -5 };
    expect(pointFromOrientation(40, -5, rest)).toEqual({ x: 0.5, y: 0.5 });
    expect(pointFromOrientation(50, 15, rest)).toEqual({ x: 1, y: 0.75 });
    expect(pointFromOrientation(-100, -90, rest)).toEqual({ x: 0, y: 0 });
  });

  it('CSS 变量：角度保留两位小数，光点保留一位', () => {
    expect(tiltVars({ rx: 9, ry: -11, mx: 0, my: 33.333 })).toEqual({ '--rx': '9.00deg', '--ry': '-11.00deg', '--mx': '0.0%', '--my': '33.3%' });
  });

  it('相位按卡面 key 固定，不同的卡不同', () => {
    const a = phaseOf('card:cat-orange-01:daily:-');
    expect(phaseOf('card:cat-orange-01:daily:-')).toBe(a);
    expect(phaseOf('card:cat-orange-03:daily:-')).not.toBe(a);
    for (const key of ['', 'locked:cat-orange', 'back:daily:n:-', a.toString()]) {
      const p = phaseOf(key);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(Math.PI * 2);
    }
  });
});
```

- [ ] **Step 6: 运行测试确认失败**

Run: `npx vitest run tests/cards-tilt.test.ts`
Expected: FAIL（找不到 `src/cards/tilt.ts`）

- [ ] **Step 7: 写 src/cards/tilt.ts**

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
export function pointFromOrientation(beta: number, gamma: number, rest: { beta: number; gamma: number }): Point {
  return { x: clamp01(0.5 + (gamma - rest.gamma) / 40), y: clamp01(0.5 + (beta - rest.beta) / 40) };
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

- [ ] **Step 8: 运行测试确认通过**

Run: `npx vitest run tests/cards-tilt.test.ts`
Expected: PASS（5 个测试）

- [ ] **Step 9: 写 src/cards/effects.css**

数值来自 `cards-v3.html`、`editions-v1.html` 的 `.glare`、`.holo`、`.prizm`、`.fur`、`.auto::after`、`.gold-text`、`spin` 动画，px 换成 cqw（cards-v3 ÷ 2.4，editions-v1 ÷ 2.3）。各层的不透明度由 `CardView` 按 `EffectSpec` 写在行内样式上。

```css
/* 卡片 3D 倾斜、翻面和动态效果层。长度用 cqw（卡宽的 1%），任何显示尺寸都成比例 */

@property --mz-ang {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.mz-card {
  --rx: 0deg;
  --ry: 0deg;
  --mx: 50%;
  --my: 50%;
  position: relative;
  width: 100%;
  aspect-ratio: 5 / 7;
  container-type: inline-size;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.mz-interactive {
  touch-action: none;
  cursor: pointer;
}

.mz-tilt {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transform: perspective(375cqw) rotateX(var(--rx)) rotateY(var(--ry));
}

.mz-flip {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.mz-flipped .mz-flip {
  transform: rotateY(180deg);
}

.mz-face {
  position: absolute;
  inset: 0;
  overflow: hidden;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  box-shadow: 0 4.5cqw 10.5cqw rgba(0, 0, 0, 0.22);
}

.mz-back {
  transform: rotateY(180deg);
}

/* 珍藏版厚卡：五层金色侧边 + 深投影 */
.mz-thick {
  box-shadow:
    0 0.43cqw 0 #D9AE52,
    0 0.87cqw 0 #C39538,
    0 1.3cqw 0 #A97E2C,
    0 1.74cqw 0 #8E6822,
    0 2.17cqw 0 #77561C,
    0 7cqw 12.2cqw rgba(0, 0, 0, 0.4);
}

.mz-art {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

.mz-loading {
  position: absolute;
  inset: 0;
  background: linear-gradient(110deg, #EDE7DF 30%, #F7F3EE 50%, #EDE7DF 70%) 0 0 / 300% 100%;
  animation: mz-loading 1.4s linear infinite;
}

@keyframes mz-loading {
  to { background-position: -300% 0; }
}

.mz-error {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: #E9E4DC;
  color: #9A8A78;
  font-size: 7cqw;
}

.mz-full,
.mz-rect {
  position: absolute;
  pointer-events: none;
}

.mz-full {
  inset: 0;
  border-radius: inherit;
}

/* 反光：所有卡都有 */
.mz-glare {
  background: radial-gradient(circle at var(--mx) var(--my), rgba(255, 255, 255, 0.5), transparent 48%);
  mix-blend-mode: soft-light;
}

/* 镭射：彩虹斜带跟着光点移动 + 两层细闪点 */
.mz-holo {
  mix-blend-mode: color-dodge;
  background:
    linear-gradient(115deg, transparent 22%, rgba(255, 90, 200, 0.55) 36%, rgba(90, 225, 255, 0.55) 50%, rgba(255, 240, 100, 0.55) 64%, transparent 78%),
    radial-gradient(circle at 20% 30%, rgba(255, 255, 255, 0.9) 0 0.42cqw, transparent 0.83cqw),
    radial-gradient(circle at 60% 70%, rgba(255, 255, 255, 0.8) 0 0.42cqw, transparent 0.83cqw);
  background-size: 300% 300%, 9.6cqw 9.6cqw, 12.9cqw 12.9cqw;
  background-position: var(--mx) var(--my), 0 0, 0 0;
}

/* 闪耀版折射纹：只在金属边框上，照片窗和名牌用遮罩挖掉（--mz-hole1/2-size、-pos 由 CardView 写入） */
.mz-prizm {
  mix-blend-mode: overlay;
  background:
    repeating-linear-gradient(60deg, rgba(255, 255, 255, 0.55) 0 0.43cqw, transparent 0.43cqw 5.65cqw),
    repeating-linear-gradient(-60deg, rgba(255, 255, 255, 0.4) 0 0.43cqw, transparent 0.43cqw 7.39cqw),
    repeating-conic-gradient(from 0deg at var(--mx) var(--my), #FF4FB8 0deg 6deg, #4FD8FF 6deg 12deg, #FFE94F 12deg 18deg, #7CFF9E 18deg 24deg, #B07CFF 24deg 30deg);
  -webkit-mask-image: linear-gradient(#000, #000), linear-gradient(#000, #000), linear-gradient(#000, #000);
  -webkit-mask-size: 100% 100%, var(--mz-hole1-size, 0 0), var(--mz-hole2-size, 0 0);
  -webkit-mask-position: 0 0, var(--mz-hole1-pos, 0 0), var(--mz-hole2-pos, 0 0);
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-composite: xor;
  mask-image: linear-gradient(#000, #000), linear-gradient(#000, #000), linear-gradient(#000, #000);
  mask-size: 100% 100%, var(--mz-hole1-size, 0 0), var(--mz-hole2-size, 0 0);
  mask-position: 0 0, var(--mz-hole1-pos, 0 0), var(--mz-hole2-pos, 0 0);
  mask-repeat: no-repeat;
  mask-composite: exclude;
}

/* 毛发视差：毛发图放大 2.4 倍，跟着光点反向移动；背景图由 CardView 写入 */
.mz-fur {
  background-repeat: no-repeat;
  background-size: 240% auto;
  background-position: calc(var(--mx) * 0.6 + 20%) calc(var(--my) * 0.6 + 20%);
  box-shadow: inset 0 2.2cqw 4.3cqw rgba(0, 0, 0, 0.65), inset 0 -0.87cqw 1.74cqw rgba(255, 255, 255, 0.2);
}

.mz-fur-sheen {
  background: linear-gradient(110deg, transparent 38%, rgba(255, 246, 225, 0.55) 50%, transparent 62%) var(--mx) 0 / 260% 100%;
  mix-blend-mode: soft-light;
}

/* 签名贴纸的反光 */
.mz-sticker {
  background: linear-gradient(115deg, transparent 40%, rgba(255, 255, 255, 0.8) 50%, transparent 60%) var(--mx) 0 / 280% 100%;
  mix-blend-mode: overlay;
}

/* 金箔流光：亮带跟着光点扫过，只在金箔遮罩（--mz-gold-mask，由 CardView 写入）白色的地方显示 */
.mz-shimmer {
  background: linear-gradient(100deg, transparent calc(var(--mx) - 22%), rgba(255, 250, 225, 0.95) var(--mx), transparent calc(var(--mx) + 22%));
  mix-blend-mode: overlay;
  -webkit-mask: var(--mz-gold-mask) 0 0 / 100% 100% no-repeat;
  mask: var(--mz-gold-mask) 0 0 / 100% 100% no-repeat;
}

/* 转动的流光边：只显示 padding 那一圈（--mz-edge 由 CardView 写入） */
.mz-edge {
  padding: var(--mz-edge);
  background: conic-gradient(from var(--mz-ang), var(--mz-edge-colors));
  -webkit-mask: linear-gradient(#000, #000) content-box, linear-gradient(#000, #000);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000, #000) content-box exclude, linear-gradient(#000, #000);
  animation: mz-spin 4s linear infinite;
}

.mz-edge-rainbow {
  --mz-edge-colors: #FF8FD8, #8FD8FF, #FFF08F, #FFB38F, #FF8FD8;
}

.mz-edge-gold {
  --mz-edge-colors: #FFE9A8, #E2B04A, #FFF6D8, #FFA6DA, #C48A2C, #A6E6FF, #FFE9A8;
  animation-duration: 5s;
}

@keyframes mz-spin {
  to { --mz-ang: 360deg; }
}

/* 锁定隐藏款的问号光晕 */
.mz-pulse {
  background: radial-gradient(circle at 50% 45%, rgba(255, 214, 102, 0.55), rgba(255, 214, 102, 0) 24%);
  mix-blend-mode: screen;
  transform-origin: 50% 45%;
  animation: mz-pulse 2.4s ease-in-out infinite;
}

@keyframes mz-pulse {
  50% { transform: scale(1.08); opacity: 0.35; }
}

@media (prefers-reduced-motion: reduce) {
  .mz-edge,
  .mz-pulse,
  .mz-loading {
    animation: none;
  }

  .mz-flip {
    transition: none;
  }
}
```

- [ ] **Step 10: 写 src/cards/CardView.tsx**

```tsx
import type { CSSProperties, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './effects.css';
import { faceKey, type CardFace } from './face';
import { maskHole, pctRadius, pctRect, type Rect } from './layout';
import { getCardFace, type FaceArt } from './render';
import { idlePoint, phaseOf, pointFromOrientation, tiltFromPoint, tiltVars, type Point } from './tilt';

export interface CardViewProps {
  face: CardFace;
  /** 背面；给了才能翻面 */
  back?: CardFace;
  flipped?: boolean;
  /** 显示宽度（数字是像素）；不给就撑满父元素 */
  width?: number | string;
  /** 动态效果层，默认开；小缩略图可以关掉省性能 */
  effects?: boolean;
  /** 跟随指针倾斜 */
  interactive?: boolean;
  /** 没有指针输入时自动摆动 */
  idle?: boolean;
  /** 跟随陀螺仪 */
  gyro?: boolean;
  /** 固定光点（截图测试用）；给了就不再响应输入 */
  fixedPoint?: Point;
  onClick?: () => void;
}

type ArtState = FaceArt | 'loading' | 'error';

const isArt = (s: ArtState | null): s is FaceArt => s !== null && typeof s === 'object';

function useFaceArt(face: CardFace | undefined): ArtState | null {
  const key = face ? faceKey(face) : null;
  const [state, setState] = useState<ArtState | null>(face ? 'loading' : null);
  useEffect(() => {
    if (!face) {
      setState(null);
      return;
    }
    let alive = true;
    setState('loading');
    getCardFace(face).then(
      art => {
        if (alive) setState(art);
      },
      err => {
        console.error('卡面绘制失败', err);
        if (alive) setState('error');
      },
    );
    return () => {
      alive = false;
    };
  }, [key]);
  return state;
}

interface TiltOptions {
  key: string;
  interactive: boolean;
  idle: boolean;
  gyro: boolean;
  fixedPoint?: Point;
}

/** 把倾斜写成根元素上的 CSS 变量：固定光点 > 指针 > 陀螺仪 > 自动摆动 > 居中 */
function useTilt(ref: { current: HTMLDivElement | null }, o: TiltOptions): void {
  const fx = o.fixedPoint?.x;
  const fy = o.fixedPoint?.y;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = (p: Point) => {
      for (const [name, value] of Object.entries(tiltVars(tiltFromPoint(p)))) el.style.setProperty(name, value);
    };
    if (fx !== undefined && fy !== undefined) {
      apply({ x: fx, y: fy });
      return;
    }
    if (!o.interactive && !o.idle && !o.gyro) {
      apply({ x: 0.5, y: 0.5 });
      return;
    }
    let pointer: Point | null = null;
    let tilted: Point | null = null;
    let rest: { beta: number; gamma: number } | null = null;
    const phase = phaseOf(o.key);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number): void => {
      apply(pointer ?? tilted ?? (o.idle ? idlePoint((now - start) / 1000, phase) : { x: 0.5, y: 0.5 }));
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
      rest ??= { beta: e.beta, gamma: e.gamma };
      tilted = pointFromOrientation(e.beta, e.gamma, rest);
    };
    if (o.interactive) {
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerdown', move);
      el.addEventListener('pointerleave', leave);
      el.addEventListener('pointercancel', leave);
    }
    if (o.gyro) window.addEventListener('deviceorientation', orient);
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

/** 缓存里的卡面画布可能同时用在好几处，所以按显示尺寸 × 设备像素比复制一份 */
function ArtCanvas({ art }: { art: FaceArt }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let size = '';
    const draw = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth * devicePixelRatio));
      const h = Math.max(1, Math.round(canvas.clientHeight * devicePixelRatio));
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

/** 按 EffectSpec 叠动态效果层（顺序就是叠放顺序） */
function Layers({ art }: { art: FaceArt }) {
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
      {fx.sticker && layout.sticker && <div class="mz-rect mz-sticker" style={box(layout.sticker, 16)} />}
      {fx.shimmer && art.goldMaskUrl && <div class="mz-full mz-shimmer" style={{ '--mz-gold-mask': `url("${art.goldMaskUrl}")` }} />}
      {fx.holo > 0 && <div class="mz-full mz-holo" style={{ opacity: fx.holo }} />}
      {fx.edge && <div class={`mz-full mz-edge mz-edge-${fx.edge.palette}`} style={{ '--mz-edge': `${+(fx.edge.width / 6).toFixed(3)}cqw` }} />}
      {fx.pulse && <div class="mz-full mz-pulse" />}
      {fx.glare && <div class="mz-full mz-glare" />}
    </>
  );
}

function FaceSide({ art, effects, back = false }: { art: ArtState | null; effects: boolean; back?: boolean }) {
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
      {effects && <Layers art={art} />}
    </div>
  );
}

/** 一张卡：静态卡面画布 + 动态效果层 + 3D 倾斜 + 翻面 */
export function CardView(props: CardViewProps): JSX.Element {
  const { face, back, flipped = false, width, effects = true, interactive = false, idle = false, gyro = false, fixedPoint, onClick } = props;
  const key = faceKey(face);
  const front = useFaceArt(face);
  const rear = useFaceArt(back);
  const root = useRef<HTMLDivElement>(null);
  useTilt(root, { key, interactive, idle, gyro, fixedPoint });
  const ready = isArt(front) && (back === undefined || isArt(rear));
  const classes = `mz-card${interactive ? ' mz-interactive' : ''}${flipped ? ' mz-flipped' : ''}`;
  return (
    <div
      ref={root}
      class={classes}
      style={width === undefined ? undefined : { width: typeof width === 'number' ? `${width}px` : width }}
      data-face={key}
      data-ready={String(ready)}
      onClick={onClick}
    >
      <div class="mz-tilt">
        <div class="mz-flip">
          <FaceSide art={front} effects={effects} />
          {back && <FaceSide art={rear} effects={effects} back />}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 11: 全量测试、类型检查和构建**

Run: `npm test; npm run typecheck; npm run build`
Expected: 全部 PASS（共 183 个测试），类型检查退出码 0，构建成功（构建入口还是 `index.html`，这一步主要确认配置改动没有破坏构建）

- [ ] **Step 12: 提交**

```powershell
git add package.json package-lock.json tsconfig.json vite.config.ts src/cards/tilt.ts src/cards/effects.css src/cards/CardView.tsx tests/cards-tilt.test.ts
git commit -m "feat: add Preact card view with tilt-driven effect layers"
```

---

### Task 8: 开发画廊（安装 Playwright 做冒烟检查）

**Files:**
- Modify: `package.json`、`package-lock.json`（npm 自动改）、`tsconfig.json`、`vite.config.ts`、`src/main.ts`
- Create: `dev/devAssets.ts`、`dev/shots.ts`、`dev/gallery.html`、`dev/gallery.tsx`、`dev/gallery.css`

**Interfaces:**
- Consumes: Task 3 的 `setAssetResolver`、`defaultResolve`、`AssetResolver`、`backFace`、`CardFace`；Task 1 的 `VARIANT_NAME`、`EDITION_NAME`、`RARITY_BADGE`；Task 7 的 `CardView`、`Point`；`src/content` 的 `SERIES`、`VARIANTS`、`EDITIONS`
- Produces:
  - `dev/devAssets.ts`：`devResolve: AssetResolver`
  - `dev/shots.ts`：`interface Shot { id: string; caption: string; face: CardFace }`、`SHOTS: readonly Shot[]`（16 张，id 依次是 `daily-n`、`daily-r`、`daily-sp`、`shine-silver`、`shine-gold`、`tr-base`、`tr-fur`、`tr-auto`、`tr-one`、`locked`、`back-daily`、`back-shine`、`back-treasure`、`back-limited`、`placeholder-daily`、`placeholder-fur`）、`SHOT_POINT: Point`、`README_SHOTS: readonly string[]`（12 个 id）。这个文件只能有 `import type`，Playwright 测试不直接导入它，但要保持它不依赖 Vite
  - `dev/gallery.tsx`：设置 `window.__SHOT_IDS__`（`SHOTS` 的 id 列表）；三种模式：默认画廊（41 张卡）、`?shot=<id>`（`#shot` 里一张 240px 的卡，固定光点）、`?view=readme`（两行六张，每张 180px）

本任务没有新的 Vitest 测试，靠类型检查、构建和浏览器截图检查。截图测试要用的 Playwright 在这一步装上，用它的命令行截图来人工检查画廊。

- [ ] **Step 1: 安装 Playwright 并确认能用本机 Chrome**

Run:
```powershell
npm install -D @playwright/test@^1.65.1
npx playwright --version
```
Expected: 安装成功，打印 `Version 1.65.1`。

后面的截图命令都用 `--channel chrome`（本机 Chrome）。如果报找不到 Chrome，就运行 `npx playwright install chromium` 下载 Playwright 自带的 Chromium，再把本任务和 Task 9 里所有 `--channel chrome` 去掉、把 `playwright.config.ts` 里的 `channel: 'chrome'` 删掉，并在 Task 9 的提交说明里写明。

- [ ] **Step 2: 改 tsconfig.json 和 vite.config.ts**

`tsconfig.json` 的 `include` 加上 `dev`：

```json
  "include": ["src", "tests", "dev", "vite.config.ts"]
```

`vite.config.ts` 改成：

```ts
import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [preact()],
  optimizeDeps: {
    // 画廊是第二个页面：启动时一起扫描它的依赖，免得第一次打开画廊时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    passWithNoTests: true,
  },
});
```

如果 Task 7 Step 4 已经把配置改成了 `defineConfig(({ mode }) => ({ ... }))` 的函数形式，就保持函数形式，只在返回的对象里加 `optimizeDeps`。

- [ ] **Step 3: 写 dev/devAssets.ts**

```ts
import { defaultResolve, type AssetResolver } from '../src/cards/assets';

/** 设计稿里 AI 生成的照片（第 6 阶段出正式 WebP 之前只有这 12 张） */
const PROTOTYPES = import.meta.glob<string>('../docs/superpowers/specs/2026-11-30-mengzhua-prototypes/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** 内容路径 → 设计稿文件名 */
const DEV_FIXTURES: Record<string, string> = {
  'assets/content/cat/orange/01.webp': 'card-orange-loaf',
  'assets/content/cat/orange/02.webp': 'card-orange-tilt',
  'assets/content/cat/orange/03.webp': 'card-orange-paw',
  'assets/content/cat/orange/04.webp': 'card-orange-stretch',
  'assets/content/cat/orange/05.webp': 'card-orange-fishhug',
  'assets/content/cat/orange/06.webp': 'card-orange-yarn',
  'assets/content/cat/orange/07.webp': 'card-orange-sunbath',
  'assets/content/cat/orange/08.webp': 'card-orange-bellyup',
  'assets/content/cat/orange/sp.webp': 'card-orange-king-hidden',
  'assets/content/cat/orange/fur.webp': 'fur-orange',
  'assets/content/cat/ragdoll/01.webp': 'card-ragdoll-box',
  'assets/content/cat/british/01.webp': 'card-british-lookup',
};

const byName = new Map(Object.entries(PROTOTYPES).map(([file, url]) => [file.slice(file.lastIndexOf('/') + 1, -'.jpg'.length), url]));

/** 开发画廊用：有设计稿照片的内容路径换成设计稿，其他照常解析（加载失败后画占位） */
export const devResolve: AssetResolver = path => {
  const name = DEV_FIXTURES[path];
  return (name && byName.get(name)) || defaultResolve(path);
};
```

- [ ] **Step 4: 写 dev/shots.ts**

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

/** 截图时的固定光点：偏左上，反光和镭射都看得出来 */
export const SHOT_POINT: Point = { x: 0.35, y: 0.3 };

/** README 展示图的 12 张（两行六张） */
export const README_SHOTS: readonly string[] = [
  'daily-n', 'daily-r', 'daily-sp', 'shine-silver', 'shine-gold', 'locked',
  'tr-base', 'tr-fur', 'tr-auto', 'tr-one', 'back-daily', 'placeholder-daily',
];
```

- [ ] **Step 5: 写 dev/gallery.html**

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>萌爪卡盒 · 卡面画廊</title>
  </head>
  <body>
    <div id="gallery"></div>
    <script type="module" src="/dev/gallery.tsx"></script>
  </body>
</html>
```

- [ ] **Step 6: 写 dev/gallery.css**

```css
body {
  margin: 0;
  background: #FBF7F1;
  color: #3D2B1F;
  font-family: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
}

.gl {
  padding: 0 28px 60px;
}

.gl-head {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
  padding: 14px 0 10px;
  background: rgba(251, 247, 241, 0.94);
  border-bottom: 1px solid #EFE4D6;
}

.gl-head h1 {
  margin: 0 12px 0 0;
  font-size: 20px;
}

.gl-head label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

.gl-hint {
  flex-basis: 100%;
  font-size: 12px;
  color: #9A8A78;
}

.gl h2 {
  margin: 28px 0 14px;
  font-size: 16px;
  color: #8A5A2C;
}

.gl-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 28px 24px;
}

.gl-tile,
.gl-readme figure {
  margin: 0;
}

.gl-tile figcaption,
.gl-readme figcaption {
  margin-top: 8px;
  font-size: 12px;
  text-align: center;
  color: #8A7360;
}

.gl-shot-mode {
  background: #F4F1EC;
}

#shot {
  display: inline-block;
  padding: 28px 28px 52px;
}

.gl-readme {
  display: grid;
  grid-template-columns: repeat(6, 180px);
  gap: 26px 20px;
  padding: 30px 30px 44px;
}

.gl-missing {
  padding: 20px;
  color: #B04A3A;
}
```

- [ ] **Step 7: 写 dev/gallery.tsx**

```tsx
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { setAssetResolver } from '../src/cards/assets';
import { CardView } from '../src/cards/CardView';
import { backFace, type CardFace } from '../src/cards/face';
import { EDITION_NAME, RARITY_BADGE, VARIANT_NAME } from '../src/cards/text';
import { SERIES } from '../src/content';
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

/** 缺图占位：暹罗猫系列一张照片都没有，布偶猫只有 01，毛发图只有橘猫 */
const PLACEHOLDERS: readonly { caption: string; face: CardFace }[] = [
  { caption: '暹罗 · 日常版普通', face: { kind: 'card', styleId: 'cat-siamese-01', variant: 'daily' } },
  { caption: '暹罗 · 日常版稀有', face: { kind: 'card', styleId: 'cat-siamese-03', variant: 'daily' } },
  { caption: '暹罗 · 日常版隐藏', face: { kind: 'card', styleId: 'cat-siamese-sp', variant: 'daily' } },
  { caption: '暹罗 · 闪耀版银色', face: { kind: 'card', styleId: 'cat-siamese-02', variant: 'shine_silver' } },
  { caption: '暹罗 · 毛毛卡（毛发图也缺）', face: { kind: 'card', styleId: 'cat-siamese-03', variant: 'tr_fur', serial: 5 } },
  { caption: '布偶 · 至尊 1/1', face: { kind: 'card', styleId: 'cat-ragdoll-03', variant: 'tr_one', serial: 1 } },
];

interface TileProps {
  caption: string;
  face: CardFace;
  back?: CardFace;
  width?: number;
  effects: boolean;
  idle: boolean;
}

function Tile({ caption, face, back, width = 200, effects, idle }: TileProps) {
  const [flipped, setFlipped] = useState(false);
  return (
    <figure class="gl-tile" style={{ width: `${width}px` }}>
      <CardView
        face={face}
        back={back}
        flipped={flipped}
        effects={effects}
        idle={idle}
        interactive
        onClick={back ? () => setFlipped(f => !f) : undefined}
      />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function Gallery() {
  const [seriesId, setSeriesId] = useState('cat-orange');
  const [effects, setEffects] = useState(true);
  const [idle, setIdle] = useState(true);
  const series = SERIES.find(s => s.id === seriesId) ?? SERIES[0]!;
  const picks = (['n', 'r', 'sp'] as const).map(r => series.styles.find(s => s.rarity === r)!);
  const showcase: CardFace = { kind: 'card', styleId: 'cat-orange-sp', variant: 'tr_one', serial: 1 };
  return (
    <main class="gl">
      <header class="gl-head">
        <h1>萌爪卡盒 · 卡面画廊</h1>
        <label>
          系列
          <select value={seriesId} onChange={e => setSeriesId(e.currentTarget.value)}>
            {SERIES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={effects} onChange={e => setEffects(e.currentTarget.checked)} />
          动态效果
        </label>
        <label>
          <input type="checkbox" checked={idle} onChange={e => setIdle(e.currentTarget.checked)} />
          自动摆动
        </label>
        <span class="gl-hint">鼠标移到卡上会倾斜，点一下翻到卡背。照片暂用设计稿里 AI 生成的图，没有照片的款式显示系列色占位。</span>
      </header>
      {VARIANTS.map(v => (
        <section key={v}>
          <h2>{VARIANT_NAME[v]}</h2>
          <div class="gl-row">
            {picks.map(style => (
              <Tile
                key={`${style.id}:${v}`}
                caption={`${style.name} · ${RARITY_BADGE[style.rarity]}`}
                face={{ kind: 'card', styleId: style.id, variant: v, serial: DEMO_SERIAL[v] }}
                back={backFace({ styleId: style.id, variant: v }, [])}
                effects={effects}
                idle={idle}
              />
            ))}
          </div>
        </section>
      ))}
      <section>
        <h2>卡背</h2>
        <div class="gl-row">
          {EDITIONS.map(ed => (
            <Tile key={ed} caption={`通用卡背 · ${EDITION_NAME[ed]}`} face={{ kind: 'back', edition: ed, rarity: 'n' }} effects={effects} idle={idle} />
          ))}
          {SERIES.map(s => (
            <Tile key={s.id} caption={`限定卡背 · ${s.name}`} face={{ kind: 'back', edition: 'daily', rarity: 'n', seriesId: s.id }} effects={effects} idle={idle} />
          ))}
        </div>
      </section>
      <section>
        <h2>图鉴 · 未开出的隐藏款</h2>
        <div class="gl-row">
          {SERIES.map(s => <Tile key={s.id} caption={s.name} face={{ kind: 'locked', seriesId: s.id }} effects={effects} idle={idle} />)}
        </div>
      </section>
      <section>
        <h2>缺图占位</h2>
        <div class="gl-row">
          {PLACEHOLDERS.map(p => <Tile key={p.caption} caption={p.caption} face={p.face} effects={effects} idle={idle} />)}
        </div>
      </section>
      <section>
        <h2>显示尺寸</h2>
        <div class="gl-row">
          <Tile caption="84px 列表（无效果层）" face={showcase} width={84} effects={false} idle={false} />
          <Tile caption="120px 图鉴格子（无效果层）" face={showcase} width={120} effects={false} idle={false} />
          <Tile caption="300px 详情页" face={showcase} width={300} effects={effects} idle={idle} />
        </div>
      </section>
    </main>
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

/** ?view=readme：README 展示图，两行六张，每张光点稍有不同 */
function ReadmeSheet() {
  return (
    <div class="gl-readme">
      {README_SHOTS.map((id, i) => {
        const shot = SHOTS.find(s => s.id === id)!;
        return (
          <figure key={id}>
            <CardView face={shot.face} width={180} fixedPoint={{ x: 0.5 + 0.22 * Math.sin(i * 1.7), y: 0.42 + 0.16 * Math.cos(i * 1.7) }} />
            <figcaption>{shot.caption}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}

const params = new URLSearchParams(location.search);
const shotId = params.get('shot');
const readme = params.get('view') === 'readme';
if (shotId !== null || readme) document.body.classList.add('gl-shot-mode');

function App() {
  if (shotId !== null) return <ShotView id={shotId} />;
  if (readme) return <ReadmeSheet />;
  return <Gallery />;
}

render(<App />, document.getElementById('gallery')!);
```

- [ ] **Step 8: 占位页加画廊入口 src/main.ts**

```ts
const app = document.getElementById('app');
if (app) {
  app.textContent = '萌爪卡盒 · 开发中';
  if (import.meta.env.DEV) {
    const link = document.createElement('a');
    link.href = '/dev/gallery.html';
    link.textContent = '卡面画廊';
    link.style.marginLeft = '12px';
    app.append(link);
  }
}
```

- [ ] **Step 9: 类型检查、单测和构建**

Run: `npm run typecheck; npm test; npm run build; Test-Path dist/dev`
Expected: 类型检查退出码 0；全部 PASS（共 183 个测试，本任务不加单测）；构建成功；最后一行打印 `False`（画廊不进构建产物）

- [ ] **Step 10: 在浏览器里截图检查画廊**

启动开发服务器（端口 5199，和 Task 9 的截图测试一致），等它能访问后截三张图，最后关掉服务器：

```powershell
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', '5199', '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest http://localhost:5199/dev/gallery.html -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
npx playwright screenshot --channel chrome --full-page --viewport-size "1280, 900" --wait-for-selector ".mz-card[data-ready='true']" --wait-for-timeout 4000 "http://localhost:5199/dev/gallery.html" "$env:TEMP\mz-gallery.png"
npx playwright screenshot --channel chrome --viewport-size "1240, 660" --wait-for-selector ".mz-card[data-ready='true']" --wait-for-timeout 2500 "http://localhost:5199/dev/gallery.html?view=readme" "$env:TEMP\mz-readme.png"
npx playwright screenshot --channel chrome --viewport-size "420, 560" --wait-for-selector ".mz-card[data-ready='true']" --wait-for-timeout 1500 "http://localhost:5199/dev/gallery.html?shot=tr-one" "$env:TEMP\mz-shot-tr-one.png"
taskkill /PID $server.Id /T /F
```

Expected: 三张 PNG 都生成。用 Read 工具打开逐张看：
- 画廊：7 个变体区块各 3 张卡，然后是 7 张卡背、4 张锁定卡、6 张占位卡、3 种尺寸；没有一直停在加载动画的卡，也没有「卡面加载失败」。
- 卡面上的中文都正常显示（没有方框），文字不超出卡框、不互相压住。
- 暹罗猫和缺图卡的照片窗是系列色渐变 + 淡白爪印 + 白色款式名；橘猫、布偶 01、英短 01 显示照片。
- 至尊 1/1 单卡：彩虹金外框、金色流光边、照片右下的 1/1 印章、左上稀有度胶囊、左下毛发窗、右下签名贴纸、底栏名字和 `1 / 1` 小牌。

发现问题就修对应的画家函数或 `effects.css`，改完重新跑 `npm test` 和这一步。

- [ ] **Step 11: 提交**

```powershell
git add package.json package-lock.json tsconfig.json vite.config.ts src/main.ts dev/devAssets.ts dev/shots.ts dev/gallery.html dev/gallery.tsx dev/gallery.css
git commit -m "feat: add dev card gallery with shot and readme views"
```

如果 Step 10 改了 `src/cards/` 下的文件，一并 `git add`。

---

### Task 9: 截图测试、基准图和 README

**Files:**
- Create: `playwright.config.ts`、`tests/visual/cards.spec.ts`、`tests/visual/__screenshots__/win32/*.png`（16 张，测试生成）、`docs/images/gallery.jpg`（命令生成）
- Modify: `vite.config.ts`、`tsconfig.json`、`package.json`、`.gitignore`、`README.md`

**Interfaces:**
- Consumes: Task 8 的画廊页面（`?shot=<id>` 里的 `#shot`、`?view=readme`、默认画廊 41 张卡、`window.__SHOT_IDS__`）；Task 7 的 `.mz-card[data-ready="true"]`
- Produces: `npm run test:visual`（18 个 Playwright 测试：截图列表核对 1 个、单卡截图 16 个、完整画廊 1 个）、`npm run test:visual:update`

- [ ] **Step 1: Vitest 排除截图测试目录 vite.config.ts**

```ts
import preact from '@preact/preset-vite';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [preact()],
  optimizeDeps: {
    // 画廊是第二个页面：启动时一起扫描它的依赖，免得第一次打开画廊时依赖重新预构建、页面整体刷新
    entries: ['index.html', 'dev/gallery.html'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'tests/visual/**'],
    environment: 'node',
    passWithNoTests: true,
  },
});
```

如果之前改成了函数形式，就保持函数形式，只在 `test` 里加 `exclude`（`configDefaults` 同样从 `vitest/config` 导入）。

- [ ] **Step 2: tsconfig.json、package.json 和 .gitignore**

`tsconfig.json` 的 `include` 改成：

```json
  "include": ["src", "tests", "dev", "vite.config.ts", "playwright.config.ts"]
```

`package.json` 的 `scripts` 改成：

```json
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:visual": "playwright test",
    "test:visual:update": "playwright test --update-snapshots"
  },
```

`.gitignore` 末尾加两行：

```
test-results/
playwright-report/
```

- [ ] **Step 3: 写 playwright.config.ts**

```ts
import { defineConfig } from '@playwright/test';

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
    baseURL: 'http://localhost:5199',
    channel: 'chrome',
    viewport: { width: 420, height: 560 },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    locale: 'zh-CN',
  },
  webServer: {
    command: 'npx vite --port 5199 --strictPort',
    url: 'http://localhost:5199/dev/gallery.html',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
```

如果 Task 8 Step 1 因为找不到本机 Chrome 改用了 Playwright 自带的 Chromium（`npx playwright install chromium`），就删掉 `channel: 'chrome'` 这一行，本任务命令里的 `--channel chrome` 也去掉。

- [ ] **Step 4: 写 tests/visual/cards.spec.ts**

```ts
import { expect, test } from '@playwright/test';

/** 和 dev/shots.ts 的 SHOTS 一一对应，第一个测试会核对 */
const SHOT_IDS = [
  'daily-n', 'daily-r', 'daily-sp', 'shine-silver', 'shine-gold', 'tr-base', 'tr-fur', 'tr-auto', 'tr-one',
  'locked', 'back-daily', 'back-shine', 'back-treasure', 'back-limited', 'placeholder-daily', 'placeholder-fur',
];

test('截图列表和画廊里的 SHOTS 一致', async ({ page }) => {
  await page.goto('/dev/gallery.html?shot=daily-n');
  await expect.poll(() => page.evaluate(() => window.__SHOT_IDS__)).toEqual(SHOT_IDS);
});

for (const id of SHOT_IDS) {
  test(`卡面截图 ${id}`, async ({ page }) => {
    await page.goto(`/dev/gallery.html?shot=${id}`);
    await expect(page.locator('#shot .mz-card[data-ready="true"]')).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(page.locator('#shot')).toHaveScreenshot(`${id}.png`);
  });
}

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
  await expect(page.locator('.mz-card[data-ready="true"]')).toHaveCount(41);
  expect(errors).toEqual([]);
});
```

- [ ] **Step 5: 确认 Vitest 不收集截图测试，类型检查通过**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS（共 183 个测试，没有 `tests/visual` 下的文件）；类型检查退出码 0

如果类型检查报 Playwright 类型里找不到 `child_process`、`fs`、`stream` 之类的 Node 模块，就运行 `npm install -D @types/node`，把 `tsconfig.json` 的 `types` 改成 `["vite/client", "node"]`，再跑一次。

- [ ] **Step 6: 第一次运行，生成基准图**

Run: `npm run test:visual`
Expected: 2 个测试通过（截图列表核对、完整画廊），16 个单卡截图测试失败，每个都提示 `A snapshot doesn't exist at ...tests\visual\__screenshots__\win32\<id>.png, writing actual.`。`tests/visual/__screenshots__/win32/` 下生成 16 张 PNG，每张约 296×416

- [ ] **Step 7: 逐张检查基准图**

基准图一旦提交，以后的截图都以它为准，所以必须先确认它是对的。用 Read 工具逐张打开 16 张 PNG，对照下面的清单和设计稿截图 `docs/images/cards.jpg`、`docs/images/editions.jpg`：

- `daily-n`：米白拍立得、顶上斜贴橘色条纹胶带、照片是揣手面包的橘猫、楷体名字和台词、照片右下角斜贴的圆形「★ 普通」贴纸、右下「橘猫系列 · No.01」。
- `daily-r`：橘色渐变卡、白色顶栏文字、白边照片、白色名牌（名字、台词、「★★ 稀有」）、右上角斜着的金色 RARE 彩带。
- `daily-sp`：彩虹边、圆角全图、左上两枚白色小标签、底部毛玻璃名牌（能透出模糊的照片）、粉蓝渐变「✦ 隐藏」胶囊、整卡淡淡的镭射。
- `shine-silver`：银色金属卡面、彩色折射纹只出现在金属边框上（照片和深色名牌上没有）、「闪耀版 SHINE」标题、No.01。
- `shine-gold`：金色金属卡面、照片右上的深色编号小牌「23/50」是金字。
- `tr-base`：深靛蓝点阵底、金色外框和四角菱形、字间距很宽的「珍藏版」、三层金边照片窗、金色楷体名字、卡底有金色厚边。
- `tr-fur`：左下毛发窗里是橘猫毛发、右边「毛发质感 / FUR PATCH」和名字、底栏「橘猫系列 · ★ 普通」和「12/25」。
- `tr-auto`：白色签名贴纸上有粉色爪印、深蓝色斜体签名「粉肉垫」、签名下的花线、右下彩虹防伪圆标、认证小字；底栏名字和「08/25」。
- `tr-one`：彩虹金外框 + 金色流光边、照片右下斜体「1/1」、左上「✦ 隐藏」胶囊、左下毛发窗、右下小签名贴纸、底栏名字和「1 / 1」。
- `locked`：彩虹边、紫色星空、大金色问号和光晕、名牌「？？？ / 开出后才会揭晓」。
- `back-daily`、`back-shine`、`back-treasure`：底色分别是深紫、灰蓝、深靛蓝，四角星花纹、金色内框、圆形徽记、「萌爪卡盒」「MENGZHUA KAHE」、版本胶囊；珍藏版卡背有金色厚边。
- `back-limited`：橘色渐变底、「橘猫系列」「萌爪卡盒 · 限定卡背」。
- `placeholder-daily`：拍立得照片窗是暹罗猫系列的棕色渐变 + 淡白爪印 + 白色「小煤球脸」。
- `placeholder-fur`：照片窗是棕色占位，毛发窗是棕色细斜线占位。
- 所有卡：中文正常显示（没有方框），文字不出框、不重叠，卡片都朝同一方向微微倾斜，左上有反光。

发现问题就修对应的画家函数或 `effects.css`。可以调整位置、字号等数值，但要能说明理由（例如「Windows 楷体比原型宽，名字压到了编号小牌」），并写进提交说明；单测断言的文字内容不要改。修完删掉有问题的 PNG，重新运行 `npm run test:visual` 生成，再检查一遍。

- [ ] **Step 8: 第二次运行，确认全部通过**

Run: `npm run test:visual`
Expected: `18 passed`

- [ ] **Step 9: 生成 README 展示图**

```powershell
$server = Start-Process npx.cmd -ArgumentList 'vite', '--port', '5199', '--strictPort' -PassThru -WindowStyle Hidden
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest http://localhost:5199/dev/gallery.html -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
npx playwright screenshot --channel chrome --viewport-size "1240, 660" --wait-for-selector ".mz-card[data-ready='true']" --wait-for-timeout 2500 "http://localhost:5199/dev/gallery.html?view=readme" docs/images/gallery.jpg
taskkill /PID $server.Id /T /F
```

Expected: 生成 `docs/images/gallery.jpg`（1240×660）。用 Read 工具打开确认：两行各六张卡，下面有说明文字，没有截断的卡。

- [ ] **Step 10: 更新 README.md**

1. 开头的说明改成：

```markdown
> **开发中。** 第 1 阶段（游戏逻辑）和第 2 阶段（卡面渲染）已完成，还没有可玩的界面。「卡面画廊」一节是实机渲染截图；「预览（设计稿）」里是设计阶段的效果图，图里的名称、价格和数字有的还是占位，以设计文档为准。卡片里的猫咪照片由 AI 生成。
```

2. 在 `## 玩法` 前面加一节：

```markdown
## 卡面画廊（实机渲染）

第 2 阶段的成果：卡面用 Canvas 画成静态图，再在上面叠反光、镭射、折射纹、金箔流光和毛发视差几层动态效果，跟着鼠标、陀螺仪或自动摆动倾斜。照片暂时用设计稿里的 AI 图；暹罗猫系列还没有照片，显示系列色占位。

![卡面画廊](docs/images/gallery.jpg)

运行 `npm run dev` 后打开 http://localhost:5173/dev/gallery.html ，能看到全部变体、卡背、锁定隐藏款、缺图占位和不同显示尺寸。
```

3. 开发进度表第 2 行改成：

```markdown
| 2 | 卡面渲染：Canvas 绘制各版本卡面和卡背，反光、折射、金箔、毛发等效果层，开发画廊；61 个单测、18 个截图测试 | 已完成 |
```

4. 技术栈前两条改成：

```markdown
- TypeScript + Vite，单测用 Vitest，卡面截图测试用 Playwright（本机 Chrome）
- 界面 Preact（第 2 阶段先接入卡片组件），3D 场景 three.js（第 3～5 阶段接入）
```

5. 本地开发的命令块改成：

```bash
npm install
npm test                    # 单元测试
npm run typecheck           # 类型检查
npm run dev                 # 浏览器预览；卡面画廊在 /dev/gallery.html
npm run test:visual         # 卡面截图测试（需要本机装有 Chrome）
npm run test:visual:update  # 有意改了卡面后重拍基准图
npm run build               # 类型检查 + 构建到 dist/
```

6. 目录结构改成：

```
src/
  cards/        卡面渲染：Canvas 画家、效果层、卡片组件
  content/      动物、系列、款式数据（第一季 4 个猫系列）
  config/       economy.ts：价格、概率、产量、奖励等全部数值
  engine/       纯逻辑：抽卡、图鉴、展示墙、每日、玩家动作
  save/         存档校验、版本迁移、主存档 + 备份 + 恢复位读写
dev/            开发画廊（只在 npm run dev 下使用，不进构建）
tests/          Vitest 单测
  visual/       Playwright 卡面截图测试和基准图
docs/
  images/       README 用图
  superpowers/  设计文档、各阶段实现计划、设计稿源文件
```

- [ ] **Step 11: 最终检查**

Run: `npm test; npm run typecheck; npm run build; npm run test:visual`
Expected: Vitest 全部 PASS（共 183 个测试）；类型检查退出码 0；构建成功；Playwright `18 passed`

- [ ] **Step 12: 提交**

```powershell
git add playwright.config.ts tests/visual/cards.spec.ts tests/visual/__screenshots__ vite.config.ts tsconfig.json package.json .gitignore README.md docs/images/gallery.jpg
git commit -m "test: add card screenshot tests, baselines and README gallery"
```

如果 Step 5 装了 `@types/node`，一并 `git add package-lock.json`；如果 Step 7 改了 `src/cards/` 下的文件，也一并 `git add`，并在提交说明里写清改了哪些数值、为什么。
