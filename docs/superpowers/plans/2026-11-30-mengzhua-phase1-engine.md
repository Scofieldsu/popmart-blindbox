# 萌爪卡盒 第 1 阶段：脚手架与游戏逻辑 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把旧网页版移到 `legacy-web/`，搭好 Vite + TypeScript + Vitest 工程，实现萌爪卡盒的全部纯逻辑（内容数据、数值配置、抽卡、图鉴、展示墙经济、签到和每日任务、存档），全部有单元测试。

**Architecture:** `src/content/` 放动物 → 系列 → 款式数据；`src/config/economy.ts` 放全部数值；`src/engine/` 是纯函数逻辑，时间 `now` 和随机源 `rng` 由调用方注入；`src/save/` 负责存档校验、版本迁移、主存档 + 备份的读写。每个动作是 `(state, 参数, ctx) → { ok, state, events } | { ok: false, error }`，输入状态不被修改。

**Tech Stack:** Node 26、npm 11、TypeScript 7、Vite 8、Vitest 5。

本计划是 7 个阶段中的第 1 个。后续阶段（各自单独写计划）：2 卡面渲染（Canvas 绘制 + 效果层）→ 3 3D 开盒（移植 box-v2 + 2D 降级）→ 4 界面（Preact 各页面接逻辑，浏览器可玩）→ 5 3D 展示墙 → 6 内容生产（剩余款式图、毛发图、WebP、字体子集）→ 7 Android 打包（Capacitor、SDK、APK）。

设计文档：`docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`。

## Global Constraints

- 游戏名「萌爪卡盒」，货币「爪爪币」；代码注释和用户可见文案用中文。
- `src/engine/` 不访问 DOM、不调用 `Date.now()`、不调用 `Math.random()`；时间和随机源只从参数 `ctx: { now, rng }` 进来。
- 所有数值只在 `src/config/economy.ts` 定义，其他文件引用 `ECONOMY`，不写死数字。
- 动作函数不修改传入的 `state`（内部先 `structuredClone` 再改）。
- 本地日期用 `YYYY-MM-DD`（按设备本地时区），每日重置只在日期前进时发生。
- 存档键：主存档 `mengzhua.save.main`，备份 `mengzhua.save.backup`；存档 `version` 当前为 `1`。
- 测试命令：`npm test`（Vitest，只收集 `tests/**/*.test.ts`）；类型检查：`npm run typecheck`。
- 旧网页版测试在 `legacy-web/` 下用 `node --test tests/` 运行，本阶段不改旧代码。

---

## File Structure

| 文件 | 职责 |
|---|---|
| `package.json`、`tsconfig.json`、`vite.config.ts`、`index.html`、`src/main.ts` | 工程脚手架（`main.ts` 只显示「开发中」） |
| `src/content/types.ts` | 稀有度、盒子档位、版本、变体、动物、系列、款式类型，版本换算 |
| `src/content/define.ts` | `defineSeries`：用简表生成系列数据和图片路径 |
| `src/content/cat/{orange,ragdoll,british,siamese}.ts` | 第一季 4 个猫系列 |
| `src/content/index.ts` | `ANIMALS`、`SERIES`、`getSeries`、`getStyle`、`seriesOfAnimal` |
| `src/config/economy.ts` | `ECONOMY` 全部数值 |
| `src/engine/rng.ts` | `mulberry32`、`cryptoRng`、`pickWeighted`、`pickOne`、`randInt` |
| `src/engine/time.ts` | `HOUR_MS`、`localDateKey` |
| `src/engine/state.ts` | `SaveState` 等状态类型，`createNewSave` |
| `src/engine/gacha.ts` | `rollCard`、`variantOddsFor`、`boxesUntilPity` |
| `src/engine/collection.ts` | 图鉴进度、可分解判定、分解所得、集齐奖励 |
| `src/engine/wall.ts` | 单卡产量、加成、`tickWall`、气泡金额 |
| `src/engine/daily.ts` | 每日重置、签到判定、每日任务进度 |
| `src/engine/actions.ts` | 对外动作：开盒、上墙、取下、解锁、收取、分解、签到、领任务、改设置 |
| `src/save/schema.ts` | `validateSave` |
| `src/save/migrate.ts` | `MIGRATIONS`、`migrate` |
| `src/save/storage.ts` | `KV` 接口、`memoryKV`、`localStorageKV`、`loadSave`、`writeSave` |
| `tests/helpers.ts` | 测试用时间、随机源、造卡工具 |
| `tests/*.test.ts` | 各模块单测 |

---

### Task 1: 移走旧版并搭建工程

**Files:**
- Move: `index.html`、`css/`、`js/`、`data/`、`assets/`、`tests/`、`scripts/`、`README.md` → `legacy-web/`（未跟踪的 `serve.cmd` 也移进去）
- Create: `package.json`、`tsconfig.json`、`vite.config.ts`、`index.html`、`src/main.ts`、`README.md`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: 无
- Produces: `npm test`、`npm run typecheck`、`npm run build`、`npm run dev` 四个脚本；Vitest 只收集 `tests/**/*.test.ts`

- [ ] **Step 1: 把旧版移进 legacy-web**

```powershell
New-Item -ItemType Directory legacy-web | Out-Null
git mv index.html css js data assets tests scripts README.md legacy-web/
if (Test-Path serve.cmd) { Move-Item serve.cmd legacy-web/ }
```

- [ ] **Step 2: 确认旧版测试在新位置仍然全绿**

Run: `Set-Location legacy-web; node --test tests/; Set-Location ..`
Expected: 输出末尾 `# fail 0`

- [ ] **Step 3: 写 package.json**

```json
{
  "name": "mengzhua-kahe",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  }
}
```

- [ ] **Step 4: 安装开发依赖**

Run: `npm install -D typescript@^7 vite@^8 vitest@^5`
Expected: 生成 `package-lock.json`，`package.json` 出现 `devDependencies`。然后运行 `npx tsc -v`，Expected: `Version 7.x`。如果 `typescript@7` 不提供 `tsc` 命令，改装 `npm install -D typescript@^6` 再确认。

- [ ] **Step 5: 写 tsconfig.json**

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
    "types": []
  },
  "include": ["src", "tests", "vite.config.ts"]
}
```

- [ ] **Step 6: 写 vite.config.ts**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    passWithNoTests: true,
  },
});
```

- [ ] **Step 7: 写 index.html 和 src/main.ts**

`index.html`：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>萌爪卡盒</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

`src/main.ts`：

```ts
const app = document.getElementById('app');
if (app) app.textContent = '萌爪卡盒 · 开发中';
```

- [ ] **Step 8: 写新的 README.md**

```markdown
# 萌爪卡盒

原创动物卡片盲盒 Android 单机游戏（重做中）。

- 设计文档：`docs/superpowers/specs/2026-11-30-mengzhua-android-app-design.md`
- 实现计划：`docs/superpowers/plans/`

## 开发

```bash
npm install
npm test            # 逻辑单测
npm run typecheck   # 类型检查
npm run dev         # 浏览器预览
```

## 旧版

旧网页版（泡泡马特盲盒模拟站）移到了 `legacy-web/`，新版功能覆盖后删除。
```

- [ ] **Step 9: .gitignore 追加三行**

在 `.gitignore` 末尾追加：

```
node_modules/
dist/
.superpowers/
```

- [ ] **Step 10: 验证脚手架**

Run: `npm test`
Expected: `No test files found`，退出码 0。
Run: `npm run build`
Expected: 生成 `dist/index.html`，无类型错误。

- [ ] **Step 11: Commit**

`git add -u` 只暂存已跟踪文件的移动和修改，未跟踪的 `serve.cmd` 不入库：

```powershell
git add -u
git add package.json package-lock.json tsconfig.json vite.config.ts index.html src/main.ts README.md
git commit -m "chore: move legacy web app to legacy-web and scaffold Vite + TypeScript project"
```

---

### Task 2: 内容数据

**Files:**
- Create: `src/content/types.ts`、`src/content/define.ts`、`src/content/cat/orange.ts`、`src/content/cat/ragdoll.ts`、`src/content/cat/british.ts`、`src/content/cat/siamese.ts`、`src/content/index.ts`
- Test: `tests/content.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - 类型 `Rarity = 'n' | 'r' | 'sp'`、`BoxTier = 'basic' | 'premium' | 'deluxe'`、`Edition = 'daily' | 'shine' | 'treasure'`、`Variant = 'daily' | 'shine_silver' | 'shine_gold' | 'tr_base' | 'tr_fur' | 'tr_auto' | 'tr_one'`
  - `interface Animal { id; name; status: 'live' | 'coming' }`、`interface Style { id; no; name; quote; rarity; image; signName }`、`interface Series { id; animalId; name; color; colorDark; tape: [string, string]; furImage; styles: Style[] }`
  - 常量 `BOX_TIERS`、`EDITIONS`、`VARIANTS`、`TIER_EDITION`；函数 `editionOf(v: Variant): Edition`
  - `ANIMALS`、`SERIES`、`getSeries(id): Series | undefined`、`getStyle(id): { series: Series; style: Style } | undefined`、`seriesOfAnimal(animalId): Series[]`
  - 款式 id 规则：`<seriesId>-01` … `<seriesId>-08`，隐藏款 `<seriesId>-sp`（`no` 为 9）；图片 `assets/content/<animal>/<key>/<01..08|sp>.webp`，毛发 `.../fur.webp`

- [ ] **Step 1: 写失败的测试 tests/content.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { ANIMALS, SERIES, editionOf, getSeries, getStyle, seriesOfAnimal } from '../src/content';

describe('内容数据', () => {
  it('第一季是 4 个猫系列', () => {
    expect(SERIES.map(s => s.id)).toEqual(['cat-orange', 'cat-ragdoll', 'cat-british', 'cat-siamese']);
    expect(seriesOfAnimal('cat')).toHaveLength(4);
    expect(seriesOfAnimal('dog')).toHaveLength(0);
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
    expect(new Set(ids).size).toBe(36);
    for (const id of ids) expect(getStyle(id)?.style.id).toBe(id);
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
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/content.test.ts`
Expected: FAIL，提示无法解析 `../src/content`

- [ ] **Step 3: 写 src/content/types.ts**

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

export interface Series {
  id: string;
  animalId: string;
  name: string;
  color: string;
  colorDark: string;
  tape: [string, string];
  furImage: string;
  styles: Style[];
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

- [ ] **Step 4: 写 src/content/define.ts**

```ts
import type { Rarity, Series, Style } from './types';

/** [编号或 'sp', 名字, 台词, 稀有度, 签名名字] */
export type StyleSpec = [no: number | 'sp', name: string, quote: string, rarity: Rarity, signName: string];

export interface SeriesBase {
  id: string;
  animalId: string;
  name: string;
  color: string;
  colorDark: string;
  tape: [string, string];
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

- [ ] **Step 5: 写 4 个系列文件**

`src/content/cat/orange.ts`：

```ts
import { defineSeries } from '../define';

export const ORANGE = defineSeries(
  { id: 'cat-orange', animalId: 'cat', name: '橘猫系列', color: '#F29340', colorDark: '#B8621F', tape: ['#FBD3AE', '#FDE7D2'], dir: 'assets/content/cat/orange' },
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

`src/content/cat/ragdoll.ts`：

```ts
import { defineSeries } from '../define';

export const RAGDOLL = defineSeries(
  { id: 'cat-ragdoll', animalId: 'cat', name: '布偶猫系列', color: '#E58DB0', colorDark: '#B85C82', tape: ['#F7C9DA', '#FBE3EC'], dir: 'assets/content/cat/ragdoll' },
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

`src/content/cat/british.ts`：

```ts
import { defineSeries } from '../define';

export const BRITISH = defineSeries(
  { id: 'cat-british', animalId: 'cat', name: '英短蓝猫系列', color: '#6F93C9', colorDark: '#476A9E', tape: ['#C9D8EE', '#E3ECF7'], dir: 'assets/content/cat/british' },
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

`src/content/cat/siamese.ts`：

```ts
import { defineSeries } from '../define';

export const SIAMESE = defineSeries(
  { id: 'cat-siamese', animalId: 'cat', name: '暹罗猫系列', color: '#8C6A54', colorDark: '#5E4434', tape: ['#DCCBBE', '#EEE4DC'], dir: 'assets/content/cat/siamese' },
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

- [ ] **Step 6: 写 src/content/index.ts**

```ts
import { BRITISH } from './cat/british';
import { ORANGE } from './cat/orange';
import { RAGDOLL } from './cat/ragdoll';
import { SIAMESE } from './cat/siamese';
import type { Animal, Series, Style } from './types';

export * from './types';

export const ANIMALS: readonly Animal[] = [
  { id: 'cat', name: '猫', status: 'live' },
  { id: 'dog', name: '狗', status: 'coming' },
  { id: 'smallpet', name: '小宠', status: 'coming' },
];

export const SERIES: readonly Series[] = [ORANGE, RAGDOLL, BRITISH, SIAMESE];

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

- [ ] **Step 7: 运行测试确认通过**

Run: `npx vitest run tests/content.test.ts`
Expected: PASS（14 个测试）

- [ ] **Step 8: 类型检查并提交**

Run: `npm run typecheck`
Expected: 无输出，退出码 0

```powershell
git add src/content tests/content.test.ts
git commit -m "feat: add season-1 cat content data model"
```

---

### Task 3: 数值配置、随机源、存档状态与抽卡

**Files:**
- Create: `src/engine/rng.ts`、`src/config/economy.ts`、`src/engine/time.ts`、`src/engine/state.ts`、`src/engine/gacha.ts`、`tests/helpers.ts`
- Test: `tests/rng.test.ts`、`tests/gacha.test.ts`

**Interfaces:**
- Consumes: Task 2 的类型、`getSeries`、`getStyle`
- Produces:
  - `type Rng = () => number`（返回 [0, 1)）；`type Weighted<T> = readonly (readonly [T, number])[]`
  - `mulberry32(seed: number): Rng`、`cryptoRng(): Rng`、`pickWeighted<T>(rng, entries: Weighted<T>): T`（无论几项都恰好消耗一次 `rng()`）、`pickOne<T>(rng, items: readonly T[]): T`、`randInt(rng, min, max): number`（含两端）
  - `ECONOMY: EconomyConfig`（字段见 Step 5）；`type CheckinReward = { coins: number } | { ticket: BoxTier }`；`interface DailyTaskDef { id; label; counter: 'opened' | 'collected' | 'brokeDown'; target; reward }`
  - `HOUR_MS = 3_600_000`、`localDateKey(ms: number): string`
  - `interface CardInstance { id; styleId; variant; serial?; obtainedAt }`、`WallState`、`DailyState`、`SaveState`、`SAVE_VERSION = 1`、`createNewSave(now: number): SaveState`
  - `interface RollResult { styleId; rarity; variant; serial?; pityTriggered }`、`rollCard(state, seriesId, tier, rng): RollResult`（未知系列抛错）、`variantOddsFor(state, styleId, tier): Weighted<Variant>`、`boxesUntilPity(state, seriesId): number`
  - 抽卡消耗随机数的顺序：稀有度（被保底强制时跳过）→ 款式 → 变体 → 编号（只有有编号的变体）

- [ ] **Step 1: 写测试工具 tests/helpers.ts**

```ts
import type { Variant } from '../src/content/types';
import type { Rng } from '../src/engine/rng';
import { createNewSave, type CardInstance, type SaveState } from '../src/engine/state';
import { HOUR_MS } from '../src/engine/time';

/** 2026-11-30 09:00 本地时间 */
export const T0 = new Date(2026, 10, 30, 9, 0, 0).getTime();
export const hours = (h: number) => h * HOUR_MS;
export const days = (d: number) => d * 24 * HOUR_MS;

/** 按顺序返回给定的值，用完再取会抛错 */
export function seq(...values: number[]): Rng {
  let i = 0;
  return () => {
    if (i >= values.length) throw new Error('rng 序列已用完');
    return values[i++]!;
  };
}

export const constRng = (v: number): Rng => () => v;

let autoId = 1000;
export function card(styleId: string, variant: Variant = 'daily', extra: Partial<CardInstance> = {}): CardInstance {
  return { id: `t${autoId++}`, styleId, variant, obtainedAt: T0, ...extra };
}

export function freshState(patch: Partial<SaveState> = {}): SaveState {
  return { ...createNewSave(T0), ...patch };
}

/** 把卡放进库存并依次放上展示墙前几格 */
export function withWall(state: SaveState, cards: CardInstance[]): SaveState {
  const s = structuredClone(state);
  s.cards.push(...cards);
  cards.forEach((c, i) => { s.wall.slots[i] = c.id; });
  return s;
}
```

- [ ] **Step 2: 写失败的测试 tests/rng.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { cryptoRng, mulberry32, pickOne, pickWeighted, randInt } from '../src/engine/rng';
import { seq } from './helpers';

describe('随机源', () => {
  it('同一种子得到同一序列，值在 [0, 1)', () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 1000; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  it('cryptoRng 值在 [0, 1)', () => {
    const r = cryptoRng();
    for (let i = 0; i < 100; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('pickWeighted 按累计权重取值，每次只消耗一个随机数', () => {
    const entries = [['a', 0.5], ['b', 0.3], ['c', 0.2]] as const;
    const r = seq(0, 0.49, 0.5, 0.79, 0.8, 0.999);
    expect([1, 2, 3, 4, 5, 6].map(() => pickWeighted(r, entries))).toEqual(['a', 'a', 'b', 'b', 'c', 'c']);
    expect(pickWeighted(seq(0.7), [['only', 1]] as const)).toBe('only');
  });

  it('pickWeighted 大样本接近权重', () => {
    const r = mulberry32(7), n = 100_000;
    let a = 0;
    for (let i = 0; i < n; i++) if (pickWeighted(r, [['a', 0.25], ['b', 0.75]] as const) === 'a') a++;
    expect(a / n).toBeCloseTo(0.25, 2);
  });

  it('randInt 含两端，pickOne 均匀取元素', () => {
    expect(randInt(seq(0), 1, 50)).toBe(1);
    expect(randInt(seq(0.9999), 1, 50)).toBe(50);
    expect(pickOne(seq(0.99), ['x', 'y', 'z'])).toBe('z');
    expect(pickOne(seq(0), ['x', 'y', 'z'])).toBe('x');
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/rng.test.ts`
Expected: FAIL，提示无法解析 `../src/engine/rng`

- [ ] **Step 4: 写 src/engine/rng.ts**

```ts
export type Rng = () => number;
export type Weighted<T> = readonly (readonly [T, number])[];

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cryptoRng(): Rng {
  const buf = new Uint32Array(1);
  return () => {
    crypto.getRandomValues(buf);
    return buf[0]! / 4294967296;
  };
}

export function pickWeighted<T>(rng: Rng, entries: Weighted<T>): T {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * total;
  for (const [value, w] of entries) {
    if (r < w) return value;
    r -= w;
  }
  return entries[entries.length - 1]![0];
}

export function pickOne<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}

export function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}
```

- [ ] **Step 5: 写 src/config/economy.ts**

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
};
```

- [ ] **Step 6: 写 src/engine/time.ts**

```ts
export const HOUR_MS = 3_600_000;

/** 设备本地时区的日期，YYYY-MM-DD */
export function localDateKey(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
```

- [ ] **Step 7: 写 src/engine/state.ts**

```ts
import type { BoxTier, Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import { localDateKey } from './time';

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

export interface SaveState {
  version: 1;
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
}

export const SAVE_VERSION = 1;

export function createNewSave(now: number): SaveState {
  return {
    version: 1,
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
  };
}
```

- [ ] **Step 8: 运行 rng 测试确认通过**

Run: `npx vitest run tests/rng.test.ts`
Expected: PASS（5 个测试）

- [ ] **Step 9: 写失败的测试 tests/gacha.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import type { Variant } from '../src/content/types';
import { boxesUntilPity, rollCard, variantOddsFor } from '../src/engine/gacha';
import { mulberry32 } from '../src/engine/rng';
import { createNewSave } from '../src/engine/state';
import { T0, card, constRng, freshState } from './helpers';

const N = 100_000;
const TOL = 0.005;

function freq<T extends string>(values: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const v of values) out[v] = (out[v] ?? 0) + 1 / values.length;
  return out;
}

describe('抽卡概率', () => {
  it('保底剩余盒数：新存档 40，计数 39 时剩 1', () => {
    expect(boxesUntilPity(createNewSave(T0), 'cat-orange')).toBe(40);
    expect(boxesUntilPity(freshState({ pity: { 'cat-orange': 39 } }), 'cat-orange')).toBe(1);
  });

  it('款式稀有度 80 / 17 / 3，普通盒全是日常版', () => {
    const s = freshState(), rng = mulberry32(1);
    const rolls = Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'basic', rng));
    const f = freq(rolls.map(r => r.rarity));
    expect(Math.abs(f.n! - 0.8)).toBeLessThan(TOL);
    expect(Math.abs(f.r! - 0.17)).toBeLessThan(TOL);
    expect(Math.abs(f.sp! - 0.03)).toBeLessThan(TOL);
    expect(rolls.every(r => r.variant === 'daily' && r.serial === undefined)).toBe(true);
    expect(rolls.every(r => !r.pityTriggered)).toBe(true);
  });

  it('同稀有度内各款等概率', () => {
    const s = freshState(), rng = mulberry32(2);
    const f = freq(Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'basic', rng).styleId));
    const series = getSeries('cat-orange')!;
    for (const style of series.styles.filter(x => x.rarity === 'n')) expect(Math.abs(f[style.id]! - 0.16)).toBeLessThan(TOL);
    for (const style of series.styles.filter(x => x.rarity === 'r')) expect(Math.abs(f[style.id]! - 0.17 / 3)).toBeLessThan(TOL);
  });

  it('精品盒：银 90% / 金 10%，金色编号 1–50', () => {
    const s = freshState(), rng = mulberry32(3);
    const rolls = Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'premium', rng));
    const f = freq(rolls.map(r => r.variant));
    expect(Math.abs(f.shine_silver! - 0.9)).toBeLessThan(TOL);
    expect(Math.abs(f.shine_gold! - 0.1)).toBeLessThan(TOL);
    const golds = rolls.filter(r => r.variant === 'shine_gold');
    expect(golds.every(r => r.serial! >= 1 && r.serial! <= 50)).toBe(true);
    expect(new Set(golds.map(r => r.serial)).size).toBe(50);
    expect(rolls.filter(r => r.variant === 'shine_silver').every(r => r.serial === undefined)).toBe(true);
  });

  it('豪华盒：烫金 75 / 毛毛 12 / 签名 12 / 1/1 1', () => {
    const s = freshState(), rng = mulberry32(4);
    const rolls = Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'deluxe', rng));
    const f = freq(rolls.map(r => r.variant));
    expect(Math.abs(f.tr_base! - 0.75)).toBeLessThan(TOL);
    expect(Math.abs(f.tr_fur! - 0.12)).toBeLessThan(TOL);
    expect(Math.abs(f.tr_auto! - 0.12)).toBeLessThan(TOL);
    expect(Math.abs(f.tr_one! - 0.01)).toBeLessThan(TOL);
    for (const r of rolls) {
      if (r.variant === 'tr_fur' || r.variant === 'tr_auto') expect(r.serial! >= 1 && r.serial! <= 25).toBe(true);
      if (r.variant === 'tr_one') expect(r.serial).toBe(1);
      if (r.variant === 'tr_base') expect(r.serial).toBeUndefined();
    }
  });

  it('已拥有 1/1 的款不再出 1/1，概率平分给毛毛卡和签名卡', () => {
    const owned = getSeries('cat-orange')!.styles.map(x => card(x.id, 'tr_one', { serial: 1 }));
    const s = freshState({ cards: owned }), rng = mulberry32(5);
    const f = freq(Array.from({ length: N }, () => rollCard(s, 'cat-orange', 'deluxe', rng).variant));
    expect(f.tr_one).toBeUndefined();
    expect(Math.abs(f.tr_fur! - 0.125)).toBeLessThan(TOL);
    expect(Math.abs(f.tr_auto! - 0.125)).toBeLessThan(TOL);
    const odds = variantOddsFor(s, 'cat-orange-01', 'deluxe');
    expect(odds.map(([v]) => v)).toEqual<Variant[]>(['tr_base', 'tr_fur', 'tr_auto']);
    expect(variantOddsFor(freshState(), 'cat-orange-01', 'deluxe')).toHaveLength(4);
  });

  it('保底：计数到 39 时下一盒必出隐藏款', () => {
    const s = freshState({ pity: { 'cat-orange': 39 } });
    const r = rollCard(s, 'cat-orange', 'basic', constRng(0));
    expect(r.rarity).toBe('sp');
    expect(r.styleId).toBe('cat-orange-sp');
    expect(r.pityTriggered).toBe(true);
    const normal = rollCard(freshState({ pity: { 'cat-orange': 38 } }), 'cat-orange', 'basic', constRng(0));
    expect(normal.rarity).toBe('n');
    expect(normal.pityTriggered).toBe(false);
  });

  it('保底计数按系列独立', () => {
    const s = freshState({ pity: { 'cat-ragdoll': 39 } });
    expect(rollCard(s, 'cat-orange', 'basic', constRng(0)).rarity).toBe('n');
    expect(rollCard(s, 'cat-ragdoll', 'basic', constRng(0)).rarity).toBe('sp');
  });

  it('未知系列抛错', () => {
    expect(() => rollCard(freshState(), 'cat-nope', 'basic', constRng(0))).toThrow('unknown series');
  });
});
```

- [ ] **Step 10: 运行测试确认失败**

Run: `npx vitest run tests/gacha.test.ts`
Expected: FAIL，提示无法解析 `../src/engine/gacha`

- [ ] **Step 11: 写 src/engine/gacha.ts**

```ts
import { getSeries } from '../content';
import type { BoxTier, Rarity, Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import { pickOne, pickWeighted, randInt, type Rng, type Weighted } from './rng';
import type { SaveState } from './state';

export interface RollResult {
  styleId: string;
  rarity: Rarity;
  variant: Variant;
  serial?: number;
  pityTriggered: boolean;
}

/** 某款在某档盒子里的变体概率；已拥有该款 1/1 时，1/1 的概率平分给毛毛卡和签名卡 */
export function variantOddsFor(state: SaveState, styleId: string, tier: BoxTier): Weighted<Variant> {
  const odds = ECONOMY.variantOdds[tier];
  const ownsOne = state.cards.some(c => c.styleId === styleId && c.variant === 'tr_one');
  if (!ownsOne) return odds;
  const oneWeight = odds.find(([v]) => v === 'tr_one')?.[1] ?? 0;
  return odds
    .filter(([v]) => v !== 'tr_one')
    .map(([v, w]) => [v, v === 'tr_fur' || v === 'tr_auto' ? w + oneWeight / 2 : w] as const);
}

/** 再开几盒必出隐藏款（含必出的那一盒） */
export function boxesUntilPity(state: SaveState, seriesId: string): number {
  return ECONOMY.pityThreshold - (state.pity[seriesId] ?? 0);
}

export function rollCard(state: SaveState, seriesId: string, tier: BoxTier, rng: Rng): RollResult {
  const series = getSeries(seriesId);
  if (!series) throw new Error(`unknown series ${seriesId}`);
  const forced = (state.pity[seriesId] ?? 0) >= ECONOMY.pityThreshold - 1;
  const rarity: Rarity = forced ? 'sp' : pickWeighted(rng, ECONOMY.rarityOdds);
  const style = pickOne(rng, series.styles.filter(s => s.rarity === rarity));
  const variant = pickWeighted(rng, variantOddsFor(state, style.id, tier));
  const result: RollResult = { styleId: style.id, rarity, variant, pityTriggered: forced };
  const max = ECONOMY.serialMax[variant];
  if (max !== undefined) result.serial = randInt(rng, 1, max);
  return result;
}
```

- [ ] **Step 12: 运行测试确认通过**

Run: `npx vitest run tests/rng.test.ts tests/gacha.test.ts`
Expected: PASS（14 个测试）

- [ ] **Step 13: 类型检查并提交**

Run: `npm run typecheck`
Expected: 退出码 0

```powershell
git add src/config src/engine tests/helpers.ts tests/rng.test.ts tests/gacha.test.ts
git commit -m "feat: add economy config, seeded rng, save state and gacha rolls"
```

---

### Task 4: 图鉴进度、分解与集齐奖励

**Files:**
- Create: `src/engine/wall.ts`（本任务只放 `cardBaseRate`，Task 5 补全）、`src/engine/collection.ts`
- Test: `tests/collection.test.ts`

**Interfaces:**
- Consumes: Task 2 内容、Task 3 的 `ECONOMY`、`SaveState`、`CardInstance`
- Produces:
  - `cardBaseRate(styleId: string, variant: Variant): number`（不含加成；未知款抛错）
  - `ownedEditions(state, styleId): Set<Edition>`
  - `seriesProgress(state, seriesId): { daily: number; full: number; dailyTotal: number; fullTotal: number }`
  - `isOnWall(state, cardId): boolean`
  - `canBreakDown(state, card: CardInstance): boolean`
  - `breakableCount(state, styleId): number`
  - `breakdownValue(card: CardInstance): number`
  - `interface SetCompletion { seriesId; kind: 'daily' | 'full'; coins }`、`grantSetRewards(state, seriesId): SetCompletion[]`（**直接修改传入的 state**，调用方传克隆）

- [ ] **Step 1: 写失败的测试 tests/collection.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import {
  breakableCount, breakdownValue, canBreakDown, grantSetRewards, isOnWall, ownedEditions, seriesProgress,
} from '../src/engine/collection';
import { cardBaseRate } from '../src/engine/wall';
import { card, freshState, withWall } from './helpers';

const orange = getSeries('cat-orange')!;

describe('单卡基础产量', () => {
  it('稀有度基础 × 变体倍率', () => {
    expect(cardBaseRate('cat-orange-01', 'daily')).toBe(10);
    expect(cardBaseRate('cat-orange-03', 'shine_gold')).toBe(90);
    expect(cardBaseRate('cat-orange-sp', 'tr_one')).toBe(800);
    expect(cardBaseRate('cat-ragdoll-06', 'tr_auto')).toBe(180);
    expect(() => cardBaseRate('cat-orange-99', 'daily')).toThrow('unknown style');
  });
});

describe('图鉴进度', () => {
  it('统计日常版和全版本点亮数', () => {
    const s = freshState({
      cards: [
        card('cat-orange-01'), card('cat-orange-01'), card('cat-orange-01', 'shine_gold', { serial: 3 }),
        card('cat-orange-02', 'tr_base'), card('cat-ragdoll-01'),
      ],
    });
    expect([...ownedEditions(s, 'cat-orange-01')].sort()).toEqual(['daily', 'shine']);
    expect(seriesProgress(s, 'cat-orange')).toEqual({ daily: 1, full: 3, dailyTotal: 9, fullTotal: 27 });
    expect(seriesProgress(s, 'cat-ragdoll')).toEqual({ daily: 1, full: 1, dailyTotal: 9, fullTotal: 27 });
  });
});

describe('分解', () => {
  it('同变体至少留一张，墙上的卡不能分解', () => {
    const a = card('cat-orange-01'), b = card('cat-orange-01'), c = card('cat-orange-01');
    const s = withWall(freshState(), [a]);
    s.cards.push(b, c);
    expect(isOnWall(s, a.id)).toBe(true);
    expect(canBreakDown(s, a)).toBe(false);
    expect(canBreakDown(s, b)).toBe(true);
    expect(breakableCount(s, 'cat-orange-01')).toBe(2);
  });

  it('只剩一张或两张都在墙上时不能分解', () => {
    const only = card('cat-orange-02');
    expect(canBreakDown(freshState({ cards: [only] }), only)).toBe(false);
    const x = card('cat-orange-04'), y = card('cat-orange-04');
    expect(breakableCount(withWall(freshState(), [x, y]), 'cat-orange-04')).toBe(0);
  });

  it('银色和金色是不同变体，各一张都不能分解', () => {
    const s = freshState({ cards: [card('cat-orange-05', 'shine_silver'), card('cat-orange-05', 'shine_gold', { serial: 9 })] });
    expect(breakableCount(s, 'cat-orange-05')).toBe(0);
  });

  it('分解所得 = 单卡基础产量 × 2', () => {
    expect(breakdownValue(card('cat-orange-01'))).toBe(20);
    expect(breakdownValue(card('cat-orange-03', 'tr_fur', { serial: 2 }))).toBe(360);
  });
});

describe('集齐奖励', () => {
  it('日常版 9/9 发 500 + 限定卡背，只发一次', () => {
    const s = freshState({ cards: orange.styles.map(x => card(x.id)) });
    const coins = s.coins;
    expect(grantSetRewards(s, 'cat-orange')).toEqual([{ seriesId: 'cat-orange', kind: 'daily', coins: 500 }]);
    expect(s.coins).toBe(coins + 500);
    expect(s.rewards.dailySet).toEqual(['cat-orange']);
    expect(s.cosmetics.cardBacks).toEqual(['cat-orange']);
    expect(grantSetRewards(s, 'cat-orange')).toEqual([]);
    expect(s.coins).toBe(coins + 500);
  });

  it('全版本 27/27 发 5000，只发一次', () => {
    const cards = orange.styles.flatMap(x => [card(x.id), card(x.id, 'shine_silver'), card(x.id, 'tr_base')]);
    const s = freshState({ cards, rewards: { dailySet: ['cat-orange'], fullSet: [] } });
    const coins = s.coins;
    expect(grantSetRewards(s, 'cat-orange')).toEqual([{ seriesId: 'cat-orange', kind: 'full', coins: 5000 }]);
    expect(s.coins).toBe(coins + 5000);
    expect(s.rewards.fullSet).toEqual(['cat-orange']);
    expect(grantSetRewards(s, 'cat-orange')).toEqual([]);
  });

  it('差一款时不发', () => {
    const s = freshState({ cards: orange.styles.slice(0, 8).map(x => card(x.id)) });
    expect(grantSetRewards(s, 'cat-orange')).toEqual([]);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/collection.test.ts`
Expected: FAIL，提示无法解析 `../src/engine/collection`

- [ ] **Step 3: 写 src/engine/wall.ts（第一部分）**

```ts
import { getStyle } from '../content';
import type { Variant } from '../content/types';
import { ECONOMY } from '../config/economy';

/** 单卡每小时基础产量（不含系列和集满加成） */
export function cardBaseRate(styleId: string, variant: Variant): number {
  const found = getStyle(styleId);
  if (!found) throw new Error(`unknown style ${styleId}`);
  return ECONOMY.baseRate[found.style.rarity] * ECONOMY.variantMultiplier[variant];
}
```

- [ ] **Step 4: 写 src/engine/collection.ts**

```ts
import { getSeries } from '../content';
import { EDITIONS, editionOf, type Edition, type Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import type { CardInstance, SaveState } from './state';
import { cardBaseRate } from './wall';

export function ownedEditions(state: SaveState, styleId: string): Set<Edition> {
  return new Set(state.cards.filter(c => c.styleId === styleId).map(c => editionOf(c.variant)));
}

export function seriesProgress(state: SaveState, seriesId: string) {
  const series = getSeries(seriesId);
  if (!series) throw new Error(`unknown series ${seriesId}`);
  let daily = 0;
  let full = 0;
  for (const style of series.styles) {
    const owned = ownedEditions(state, style.id);
    if (owned.has('daily')) daily++;
    full += owned.size;
  }
  return { daily, full, dailyTotal: series.styles.length, fullTotal: series.styles.length * EDITIONS.length };
}

export function isOnWall(state: SaveState, cardId: string): boolean {
  return state.wall.slots.includes(cardId);
}

/** 不在墙上，且同款同变体还有别的卡 */
export function canBreakDown(state: SaveState, card: CardInstance): boolean {
  if (isOnWall(state, card.id)) return false;
  return state.cards.some(c => c.id !== card.id && c.styleId === card.styleId && c.variant === card.variant);
}

/** 该款可分解的张数：每个变体保留一张，墙上的卡不算 */
export function breakableCount(state: SaveState, styleId: string): number {
  const byVariant = new Map<Variant, CardInstance[]>();
  for (const c of state.cards) {
    if (c.styleId !== styleId) continue;
    byVariant.set(c.variant, [...(byVariant.get(c.variant) ?? []), c]);
  }
  let n = 0;
  for (const cards of byVariant.values()) {
    const offWall = cards.filter(c => !isOnWall(state, c.id)).length;
    n += Math.min(cards.length - 1, offWall);
  }
  return n;
}

export function breakdownValue(card: CardInstance): number {
  return cardBaseRate(card.styleId, card.variant) * ECONOMY.breakdownFactor;
}

export interface SetCompletion {
  seriesId: string;
  kind: 'daily' | 'full';
  coins: number;
}

/** 发放尚未发放的集齐奖励。直接修改传入的 state，调用方应传入克隆 */
export function grantSetRewards(state: SaveState, seriesId: string): SetCompletion[] {
  const p = seriesProgress(state, seriesId);
  const out: SetCompletion[] = [];
  if (p.daily === p.dailyTotal && !state.rewards.dailySet.includes(seriesId)) {
    state.rewards.dailySet.push(seriesId);
    state.cosmetics.cardBacks.push(seriesId);
    state.coins += ECONOMY.setRewards.dailySet;
    out.push({ seriesId, kind: 'daily', coins: ECONOMY.setRewards.dailySet });
  }
  if (p.full === p.fullTotal && !state.rewards.fullSet.includes(seriesId)) {
    state.rewards.fullSet.push(seriesId);
    state.coins += ECONOMY.setRewards.fullSet;
    out.push({ seriesId, kind: 'full', coins: ECONOMY.setRewards.fullSet });
  }
  return out;
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/collection.test.ts`
Expected: PASS（9 个测试）

- [ ] **Step 6: 类型检查并提交**

Run: `npm run typecheck`
Expected: 退出码 0

```powershell
git add src/engine/wall.ts src/engine/collection.ts tests/collection.test.ts
git commit -m "feat: add collection progress, breakdown rules and set rewards"
```

---

### Task 5: 展示墙产量与离线累计

**Files:**
- Modify: `src/engine/wall.ts`（在 `cardBaseRate` 之后追加）
- Test: `tests/wall.test.ts`

**Interfaces:**
- Consumes: Task 4 的 `cardBaseRate`，Task 3 的 `SaveState`、`HOUR_MS`
- Produces:
  - `interface WallRates { perCard: Record<string, number>; total: number; seriesBonus: Record<string, number>; fullBonus: number }`
  - `wallRates(state): WallRates`（只统计已解锁格里的卡）
  - `tickWall(state, now): void`（**直接修改传入的 state**：按当前产量结算到 `now`）
  - `bubbleAmounts(state): Record<string, number>`（每张墙上卡头顶显示的整数金额）

- [ ] **Step 1: 写失败的测试 tests/wall.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { bubbleAmounts, tickWall, wallRates } from '../src/engine/wall';
import { T0, card, freshState, hours, withWall } from './helpers';

const o = (no: string) => card(`cat-orange-${no}`);
const r = (no: string) => card(`cat-ragdoll-${no}`);

describe('展示墙产量', () => {
  it('不同系列各 1 张，无加成', () => {
    const w = wallRates(withWall(freshState(), [o('01'), r('01')]));
    expect(w.total).toBe(20);
    expect(w.fullBonus).toBe(0);
    expect(w.seriesBonus).toEqual({ 'cat-orange': 0, 'cat-ragdoll': 0 });
  });

  it('同系列 3 张 +10%，4 张 +20%', () => {
    expect(wallRates(withWall(freshState(), [o('01'), o('02'), o('04')])).total).toBeCloseTo(33);
    const four = wallRates(withWall(freshState(), [o('01'), o('02'), o('04'), o('06')]));
    expect(four.total).toBeCloseTo(48);
    expect(four.seriesBonus['cat-orange']).toBe(0.2);
  });

  it('集满所有已解锁格再 +10%', () => {
    const w = wallRates(withWall(freshState(), [o('01'), o('02'), o('04'), o('06'), r('01'), r('02')]));
    expect(w.fullBonus).toBe(0.1);
    expect(w.total).toBeCloseTo(4 * 12 * 1.1 + 2 * 10 * 1.1);
    expect(Object.keys(w.perCard)).toHaveLength(6);
  });

  it('空墙产量为 0', () => {
    expect(wallRates(freshState()).total).toBe(0);
  });
});

describe('离线累计', () => {
  it('按小时累计，最多 8 小时', () => {
    const s = withWall(freshState(), [o('01')]);
    tickWall(s, T0 + hours(2));
    expect(s.wall.bank).toBeCloseTo(20);
    tickWall(s, T0 + hours(12));
    expect(s.wall.bank).toBeCloseTo(80);
    expect(s.wall.lastTick).toBe(T0 + hours(12));
  });

  it('一次离开很久也只算 8 小时', () => {
    const s = withWall(freshState(), [o('01')]);
    tickWall(s, T0 + hours(100));
    expect(s.wall.bank).toBeCloseTo(80);
  });

  it('时钟往回调：不发放，只更新时间', () => {
    const s = withWall(freshState(), [o('01')]);
    tickWall(s, T0 + hours(1));
    tickWall(s, T0 - hours(5));
    expect(s.wall.bank).toBeCloseTo(10);
    expect(s.wall.lastTick).toBe(T0 - hours(5));
  });

  it('取下卡后上限变低，已累计的不扣', () => {
    const s = withWall(freshState(), [o('01'), o('02')]);
    tickWall(s, T0 + hours(8));
    expect(s.wall.bank).toBeCloseTo(160);
    s.wall.slots[1] = null;
    tickWall(s, T0 + hours(9));
    expect(s.wall.bank).toBeCloseTo(160);
  });
});

describe('气泡金额', () => {
  it('按单卡产量占比分配并取整，bank 不足 1 时为空', () => {
    const s = withWall(freshState(), [o('01'), o('02'), o('04')]);
    s.wall.bank = 33.9;
    expect(Object.values(bubbleAmounts(s))).toEqual([11, 11, 11]);
    s.wall.bank = 0.5;
    expect(bubbleAmounts(s)).toEqual({});
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/wall.test.ts`
Expected: FAIL，`wallRates` / `tickWall` / `bubbleAmounts` 未导出

- [ ] **Step 3: 在 src/engine/wall.ts 追加实现**

文件顶部 import 改为：

```ts
import { getStyle } from '../content';
import type { Variant } from '../content/types';
import { ECONOMY } from '../config/economy';
import type { CardInstance, SaveState } from './state';
import { HOUR_MS } from './time';
```

在 `cardBaseRate` 之后追加：

```ts
export interface WallRates {
  perCard: Record<string, number>;
  total: number;
  seriesBonus: Record<string, number>;
  fullBonus: number;
}

function placedCards(state: SaveState): CardInstance[] {
  const out: CardInstance[] = [];
  for (const id of state.wall.slots.slice(0, state.wall.unlocked)) {
    if (id === null) continue;
    const c = state.cards.find(x => x.id === id);
    if (c) out.push(c);
  }
  return out;
}

const seriesIdOf = (c: CardInstance) => getStyle(c.styleId)!.series.id;

export function wallRates(state: SaveState): WallRates {
  const placed = placedCards(state);
  const count: Record<string, number> = {};
  for (const c of placed) count[seriesIdOf(c)] = (count[seriesIdOf(c)] ?? 0) + 1;
  const seriesBonus: Record<string, number> = {};
  for (const [sid, n] of Object.entries(count)) seriesBonus[sid] = ECONOMY.seriesBonus.find(b => n >= b.minCards)?.bonus ?? 0;
  const fullBonus = placed.length === state.wall.unlocked ? ECONOMY.fullWallBonus : 0;
  const perCard: Record<string, number> = {};
  let total = 0;
  for (const c of placed) {
    const rate = cardBaseRate(c.styleId, c.variant) * (1 + seriesBonus[seriesIdOf(c)]!) * (1 + fullBonus);
    perCard[c.id] = rate;
    total += rate;
  }
  return { perCard, total, seriesBonus, fullBonus };
}

/** 按当前产量结算到 now。直接修改传入的 state，调用方应传入克隆 */
export function tickWall(state: SaveState, now: number): void {
  const w = state.wall;
  const capMs = ECONOMY.offlineCapHours * HOUR_MS;
  const dt = Math.min(Math.max(0, now - w.lastTick), capMs);
  const { total } = wallRates(state);
  const cap = total * ECONOMY.offlineCapHours;
  w.bank = Math.max(w.bank, Math.min(w.bank + total * (dt / HOUR_MS), cap));
  w.lastTick = now;
}

/** 每张墙上卡头顶显示的金额：bank 按单卡产量占比分配，取整，为 0 的不显示 */
export function bubbleAmounts(state: SaveState): Record<string, number> {
  const { perCard, total } = wallRates(state);
  const out: Record<string, number> = {};
  if (total <= 0 || state.wall.bank < 1) return out;
  for (const [id, rate] of Object.entries(perCard)) {
    const amount = Math.floor((state.wall.bank * rate) / total);
    if (amount > 0) out[id] = amount;
  }
  return out;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/wall.test.ts tests/collection.test.ts`
Expected: PASS（18 个测试）

- [ ] **Step 5: 类型检查并提交**

Run: `npm run typecheck`
Expected: 退出码 0

```powershell
git add src/engine/wall.ts tests/wall.test.ts
git commit -m "feat: add display wall rates, bonuses and capped offline accrual"
```

---

### Task 6: 每日重置、签到判定与每日任务进度

**Files:**
- Create: `src/engine/daily.ts`
- Test: `tests/daily.test.ts`

**Interfaces:**
- Consumes: Task 3 的 `ECONOMY`、`DailyTaskDef`、`SaveState`、`localDateKey`
- Produces:
  - `rollDaily(state, now): void`（**直接修改**：本地日期前进时清零每日计数和已领记录）
  - `canCheckin(state, now): boolean`
  - `ALL_BONUS_ID = 'all'`
  - `interface TaskStatus extends DailyTaskDef { progress: number; done: boolean; claimed: boolean }`
  - `dailyTasks(state, now): TaskStatus[]`（不修改 state；存档日期早于今天时按全 0 显示）

- [ ] **Step 1: 写失败的测试 tests/daily.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { canCheckin, dailyTasks, rollDaily } from '../src/engine/daily';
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/daily.test.ts`
Expected: FAIL，提示无法解析 `../src/engine/daily`

- [ ] **Step 3: 写 src/engine/daily.ts**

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

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/daily.test.ts`
Expected: PASS（6 个测试）

- [ ] **Step 5: 类型检查并提交**

Run: `npm run typecheck`
Expected: 退出码 0

```powershell
git add src/engine/daily.ts tests/daily.test.ts
git commit -m "feat: add daily reset, check-in eligibility and daily task progress"
```

---

### Task 7: 游戏动作

**Files:**
- Create: `src/engine/actions.ts`
- Test: `tests/actions.test.ts`

**Interfaces:**
- Consumes: Task 2–6 的全部导出
- Produces:
  - `interface Ctx { now: number; rng: Rng }`
  - `type GameError = 'unknown_series' | 'insufficient_coins' | 'no_ticket' | 'card_not_found' | 'card_on_wall' | 'last_copy' | 'slot_locked' | 'max_slots' | 'already_checked_in' | 'unknown_task' | 'task_not_done' | 'already_claimed'`
  - `type GameEvent = { type: 'cardObtained'; card: CardInstance; isNew: boolean; pityTriggered: boolean } | { type: 'setCompleted'; seriesId; kind: 'daily' | 'full'; coins } | { type: 'coinsGained'; amount; source: 'collect' | 'breakdown' | 'checkin' | 'task' } | { type: 'ticketGained'; tier: BoxTier; source: 'checkin' }`
  - `type ActionResult = { ok: true; state: SaveState; events: GameEvent[] } | { ok: false; error: GameError }`
  - `openBox(state, { seriesId, tier, useTicket }, ctx)`、`placeOnWall(state, { slot, cardId }, ctx)`、`removeFromWall(state, { slot }, ctx)`、`unlockWallSlot(state, ctx)`、`collectWall(state, ctx)`、`breakDown(state, { cardId }, ctx)`、`checkin(state, ctx)`、`claimDailyTask(state, { taskId }, ctx)`、`claimDailyAllBonus(state, ctx)` 都返回 `ActionResult`
  - `updateSettings(state, patch: Partial<SaveState['settings']>): SaveState`
  - 新卡 id 为 `c<nextCardId>`

- [ ] **Step 1: 写失败的测试 tests/actions.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import {
  breakDown, checkin, claimDailyAllBonus, claimDailyTask, collectWall, openBox, placeOnWall, removeFromWall,
  unlockWallSlot, updateSettings, type ActionResult, type GameEvent,
} from '../src/engine/actions';
import { mulberry32 } from '../src/engine/rng';
import type { SaveState } from '../src/engine/state';
import { T0, card, constRng, days, freshState, hours, seq, withWall } from './helpers';

function ok(r: ActionResult): { state: SaveState; events: GameEvent[] } {
  if (!r.ok) throw new Error(`期望成功，实际失败：${r.error}`);
  return r;
}
const ctx = (now = T0, rng = mulberry32(9)) => ({ now, rng });
const orange = getSeries('cat-orange')!;

describe('开盒', () => {
  it('扣币、发卡、计数，不修改输入', () => {
    const s0 = freshState();
    const before = structuredClone(s0);
    const { state, events } = ok(openBox(s0, { seriesId: 'cat-orange', tier: 'premium', useTicket: false }, ctx()));
    expect(s0).toEqual(before);
    expect(state.coins).toBe(300);
    expect(state.cards).toHaveLength(1);
    expect(state.cards[0]!.id).toBe('c1');
    expect(state.nextCardId).toBe(2);
    expect(state.daily.opened).toBe(1);
    expect(events[0]).toMatchObject({ type: 'cardObtained', isNew: true, pityTriggered: false });
    expect(['shine_silver', 'shine_gold']).toContain(state.cards[0]!.variant);
  });

  it('用免费券不扣币；没券或币不够报错', () => {
    const { state } = ok(openBox(freshState(), { seriesId: 'cat-orange', tier: 'basic', useTicket: true }, ctx()));
    expect(state.coins).toBe(600);
    expect(state.tickets.basic).toBe(2);
    expect(openBox(freshState(), { seriesId: 'cat-orange', tier: 'deluxe', useTicket: true }, ctx())).toEqual({ ok: false, error: 'no_ticket' });
    expect(openBox(freshState(), { seriesId: 'cat-orange', tier: 'deluxe', useTicket: false }, ctx())).toEqual({ ok: false, error: 'insufficient_coins' });
    expect(openBox(freshState(), { seriesId: 'cat-nope', tier: 'basic', useTicket: false }, ctx())).toEqual({ ok: false, error: 'unknown_series' });
  });

  it('同款同版本第二张不是 NEW', () => {
    const p = { seriesId: 'cat-orange', tier: 'basic' as const, useTicket: false };
    const a = ok(openBox(freshState(), p, ctx(T0, constRng(0.1))));
    const b = ok(openBox(a.state, p, ctx(T0, constRng(0.1))));
    expect(a.events[0]).toMatchObject({ isNew: true });
    expect(b.events[0]).toMatchObject({ isNew: false });
    expect(b.state.cards.map(c => c.id)).toEqual(['c1', 'c2']);
  });

  it('连续 39 盒没出隐藏款，第 40 盒必出，之后计数归零', () => {
    let s = freshState({ coins: 100_000 });
    const p = { seriesId: 'cat-orange', tier: 'basic' as const, useTicket: false };
    for (let i = 0; i < 39; i++) s = ok(openBox(s, p, ctx(T0, constRng(0.1)))).state;
    expect(s.pity['cat-orange']).toBe(39);
    expect(s.cards.every(c => c.styleId === 'cat-orange-01')).toBe(true);
    const last = ok(openBox(s, p, ctx(T0, constRng(0.1))));
    expect(last.events[0]).toMatchObject({ type: 'cardObtained', pityTriggered: true });
    expect(last.state.cards.at(-1)!.styleId).toBe('cat-orange-sp');
    expect(last.state.pity['cat-orange']).toBe(0);
  });

  it('开出最后一款日常版时发集齐奖励事件', () => {
    const missing = 'cat-orange-07';
    const s = freshState({ cards: orange.styles.filter(x => x.id !== missing).map(x => card(x.id)) });
    // 稀有度 n → 普通款第 5 个（07）→ 日常版
    const { state, events } = ok(openBox(s, { seriesId: 'cat-orange', tier: 'basic', useTicket: false }, ctx(T0, seq(0, 0.9, 0))));
    expect(state.cards.at(-1)!.styleId).toBe(missing);
    expect(events).toContainEqual({ type: 'setCompleted', seriesId: 'cat-orange', kind: 'daily', coins: 500 });
    expect(state.coins).toBe(600 - 100 + 500);
    expect(state.cosmetics.cardBacks).toEqual(['cat-orange']);
  });

  it('开出最后一个版本格时发全版本奖励', () => {
    const cards = orange.styles.flatMap(x => [card(x.id), card(x.id, 'shine_silver'), ...(x.rarity === 'sp' ? [] : [card(x.id, 'tr_base')])]);
    const s = freshState({ cards, coins: 800, rewards: { dailySet: ['cat-orange'], fullSet: [] } });
    // 稀有度 sp → 唯一的隐藏款 → 烫金厚卡
    const { events } = ok(openBox(s, { seriesId: 'cat-orange', tier: 'deluxe', useTicket: false }, ctx(T0, seq(0.99, 0.5, 0))));
    expect(events).toContainEqual({ type: 'setCompleted', seriesId: 'cat-orange', kind: 'full', coins: 5000 });
  });
});

describe('展示墙动作', () => {
  it('放卡前先按旧产量结算，再换卡', () => {
    const a = card('cat-orange-01'), b = card('cat-orange-03');
    const s = withWall(freshState(), [a]);
    s.cards.push(b);
    const { state } = ok(placeOnWall(s, { slot: 0, cardId: b.id }, ctx(T0 + hours(2))));
    expect(state.wall.bank).toBeCloseTo(20);
    expect(state.wall.slots[0]).toBe(b.id);
    expect(state.wall.lastTick).toBe(T0 + hours(2));
  });

  it('放卡报错：锁定格、不存在的卡、已在墙上', () => {
    const a = card('cat-orange-01');
    const s = withWall(freshState(), [a]);
    expect(placeOnWall(s, { slot: 6, cardId: a.id }, ctx())).toEqual({ ok: false, error: 'slot_locked' });
    expect(placeOnWall(s, { slot: 1, cardId: 'nope' }, ctx())).toEqual({ ok: false, error: 'card_not_found' });
    expect(placeOnWall(s, { slot: 1, cardId: a.id }, ctx())).toEqual({ ok: false, error: 'card_on_wall' });
  });

  it('取下卡', () => {
    const s = withWall(freshState(), [card('cat-orange-01')]);
    expect(ok(removeFromWall(s, { slot: 0 }, ctx(T0 + hours(1)))).state.wall.slots[0]).toBeNull();
    expect(removeFromWall(s, { slot: 7 }, ctx())).toEqual({ ok: false, error: 'slot_locked' });
  });

  it('解锁第 7 格花 2000，币不够报错，满 12 格报错', () => {
    expect(unlockWallSlot(freshState(), ctx())).toEqual({ ok: false, error: 'insufficient_coins' });
    const { state } = ok(unlockWallSlot(freshState({ coins: 2500 }), ctx()));
    expect(state.wall.unlocked).toBe(7);
    expect(state.coins).toBe(500);
    const full = freshState({ coins: 1e9 });
    full.wall.unlocked = 12;
    expect(unlockWallSlot(full, ctx())).toEqual({ ok: false, error: 'max_slots' });
  });

  it('收取整数部分，计入每日任务；不足 1 时不计', () => {
    const s = withWall(freshState(), [card('cat-orange-01')]);
    const { state, events } = ok(collectWall(s, ctx(T0 + hours(2.55))));
    expect(events).toEqual([{ type: 'coinsGained', amount: 25, source: 'collect' }]);
    expect(state.coins).toBe(625);
    expect(state.wall.bank).toBeCloseTo(0.5);
    expect(state.daily.collected).toBe(1);
    const again = ok(collectWall(state, ctx(T0 + hours(2.56))));
    expect(again.events).toEqual([]);
    expect(again.state.daily.collected).toBe(1);
  });
});

describe('分解', () => {
  it('分解重复卡得币并计数；最后一张和墙上的卡报错', () => {
    const a = card('cat-orange-01'), b = card('cat-orange-01');
    const s = withWall(freshState(), [a]);
    s.cards.push(b);
    expect(breakDown(s, { cardId: a.id }, ctx())).toEqual({ ok: false, error: 'card_on_wall' });
    const { state, events } = ok(breakDown(s, { cardId: b.id }, ctx()));
    expect(events).toEqual([{ type: 'coinsGained', amount: 20, source: 'breakdown' }]);
    expect(state.coins).toBe(620);
    expect(state.cards.map(c => c.id)).toEqual([a.id]);
    expect(state.daily.brokeDown).toBe(1);
    const lone = card('cat-orange-02');
    expect(breakDown(freshState({ cards: [lone] }), { cardId: lone.id }, ctx())).toEqual({ ok: false, error: 'last_copy' });
    expect(breakDown(freshState(), { cardId: 'nope' }, ctx())).toEqual({ ok: false, error: 'card_not_found' });
  });
});

describe('签到', () => {
  it('7 天循环：100…400，第 7 天精品盒券，第 8 天回到 100', () => {
    let s = freshState();
    const got: (number | string)[] = [];
    for (let d = 0; d < 8; d++) {
      const { state, events } = ok(checkin(s, ctx(T0 + days(d))));
      const e = events[0]!;
      got.push(e.type === 'coinsGained' ? e.amount : e.type === 'ticketGained' ? e.tier : '?');
      s = state;
    }
    expect(got).toEqual([100, 150, 200, 250, 300, 400, 'premium', 100]);
    expect(s.tickets.premium).toBe(1);
  });

  it('同一天不能签两次，漏签不重置，时钟往回调不能签', () => {
    const a = ok(checkin(freshState(), ctx(T0))).state;
    expect(checkin(a, ctx(T0 + hours(3)))).toEqual({ ok: false, error: 'already_checked_in' });
    const b = ok(checkin(a, ctx(T0 + days(3))));
    expect(b.events[0]).toEqual({ type: 'coinsGained', amount: 150, source: 'checkin' });
    expect(checkin(b.state, ctx(T0 + days(1)))).toEqual({ ok: false, error: 'already_checked_in' });
  });
});

describe('每日任务', () => {
  it('完成后领取，不能重复领；三项都完成才能领额外奖励', () => {
    let s = freshState({ coins: 1000 });
    expect(claimDailyTask(s, { taskId: 'open3' }, ctx())).toEqual({ ok: false, error: 'task_not_done' });
    expect(claimDailyTask(s, { taskId: 'nope' }, ctx())).toEqual({ ok: false, error: 'unknown_task' });
    for (let i = 0; i < 3; i++) s = ok(openBox(s, { seriesId: 'cat-orange', tier: 'basic', useTicket: true }, ctx())).state;
    const claimed = ok(claimDailyTask(s, { taskId: 'open3' }, ctx()));
    expect(claimed.events).toEqual([{ type: 'coinsGained', amount: 100, source: 'task' }]);
    expect(claimDailyTask(claimed.state, { taskId: 'open3' }, ctx())).toEqual({ ok: false, error: 'already_claimed' });
    expect(claimDailyAllBonus(claimed.state, ctx())).toEqual({ ok: false, error: 'task_not_done' });
    const done = structuredClone(claimed.state);
    done.daily.collected = 1;
    done.daily.brokeDown = 1;
    const bonus = ok(claimDailyAllBonus(done, ctx()));
    expect(bonus.events).toEqual([{ type: 'coinsGained', amount: 150, source: 'task' }]);
    expect(claimDailyAllBonus(bonus.state, ctx())).toEqual({ ok: false, error: 'already_claimed' });
  });

  it('第二天任务重置', () => {
    let s = freshState();
    for (let i = 0; i < 3; i++) s = ok(openBox(s, { seriesId: 'cat-orange', tier: 'basic', useTicket: true }, ctx())).state;
    s = ok(claimDailyTask(s, { taskId: 'open3' }, ctx())).state;
    expect(claimDailyTask(s, { taskId: 'open3' }, ctx(T0 + days(1)))).toEqual({ ok: false, error: 'task_not_done' });
  });
});

describe('设置', () => {
  it('合并补丁，不修改输入', () => {
    const s = freshState();
    const next = updateSettings(s, { skipAnimation: true });
    expect(next.settings).toEqual({ haptics: true, skipAnimation: true });
    expect(s.settings.skipAnimation).toBe(false);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/actions.test.ts`
Expected: FAIL，提示无法解析 `../src/engine/actions`

- [ ] **Step 3: 写 src/engine/actions.ts**

```ts
import { getSeries } from '../content';
import { editionOf, type BoxTier } from '../content/types';
import { ECONOMY } from '../config/economy';
import { breakdownValue, canBreakDown, grantSetRewards, ownedEditions } from './collection';
import { ALL_BONUS_ID, canCheckin, dailyTasks, rollDaily } from './daily';
import { rollCard } from './gacha';
import type { Rng } from './rng';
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
  | 'already_checked_in' | 'unknown_task' | 'task_not_done' | 'already_claimed';

export type GameEvent =
  | { type: 'cardObtained'; card: CardInstance; isNew: boolean; pityTriggered: boolean }
  | { type: 'setCompleted'; seriesId: string; kind: 'daily' | 'full'; coins: number }
  | { type: 'coinsGained'; amount: number; source: 'collect' | 'breakdown' | 'checkin' | 'task' }
  | { type: 'ticketGained'; tier: BoxTier; source: 'checkin' };

export type ActionResult =
  | { ok: true; state: SaveState; events: GameEvent[] }
  | { ok: false; error: GameError };

const fail = (error: GameError): ActionResult => ({ ok: false, error });
const done = (state: SaveState, events: GameEvent[] = []): ActionResult => ({ ok: true, state, events });

function begin(state: SaveState, now: number): SaveState {
  const s = structuredClone(state);
  rollDaily(s, now);
  return s;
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
  const reward = ECONOMY.checkin[s.checkin.dayIndex]!;
  s.checkin.lastDate = localDateKey(ctx.now);
  s.checkin.dayIndex = (s.checkin.dayIndex + 1) % ECONOMY.checkin.length;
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

export function updateSettings(state: SaveState, patch: Partial<SaveState['settings']>): SaveState {
  const s = structuredClone(state);
  s.settings = { ...s.settings, ...patch };
  return s;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/actions.test.ts`
Expected: PASS（17 个测试）

- [ ] **Step 5: 全量测试、类型检查并提交**

Run: `npm test; npm run typecheck`
Expected: 全部 PASS，类型检查退出码 0

```powershell
git add src/engine/actions.ts tests/actions.test.ts
git commit -m "feat: add game actions for opening, wall, breakdown, check-in and daily tasks"
```

---

### Task 8: 存档校验、版本迁移与读写

**Files:**
- Create: `src/save/schema.ts`、`src/save/migrate.ts`、`src/save/storage.ts`
- Test: `tests/save.test.ts`

**Interfaces:**
- Consumes: Task 3 的 `SaveState`、`SAVE_VERSION`、`createNewSave`，Task 2 的 `VARIANTS`、`BOX_TIERS`
- Produces:
  - `validateSave(x: unknown): x is SaveState`
  - `type Migration = (old: Record<string, unknown>) => Record<string, unknown>`、`MIGRATIONS: Record<number, Migration>`（`MIGRATIONS[v]` 把 v 升到 v + 1，当前为空）、`migrate(raw: unknown, migrations?): SaveState | null`
  - `interface KV { get(key): Promise<string | null>; set(key, value): Promise<void> }`、`memoryKV(initial?)`（返回值带 `data` 字段便于测试）、`localStorageKV()`
  - `MAIN_KEY = 'mengzhua.save.main'`、`BACKUP_KEY = 'mengzhua.save.backup'`
  - `interface LoadResult { state: SaveState; source: 'main' | 'backup' | 'new'; corrupted: boolean }`、`loadSave(kv, now): Promise<LoadResult>`、`writeSave(kv, state): Promise<void>`

- [ ] **Step 1: 写失败的测试 tests/save.test.ts**

```ts
import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { validateSave } from '../src/save/schema';
import { BACKUP_KEY, MAIN_KEY, loadSave, memoryKV, writeSave } from '../src/save/storage';
import { T0, card, freshState } from './helpers';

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

describe('版本迁移', () => {
  it('当前版本直接通过', () => {
    expect(migrate(freshState())).toEqual(freshState());
  });

  it('更高版本、缺版本号、非对象返回 null', () => {
    expect(migrate({ ...freshState(), version: 2 })).toBeNull();
    const { version: _v, ...noVersion } = freshState();
    expect(migrate(noVersion)).toBeNull();
    expect(migrate('save')).toBeNull();
  });

  it('按迁移表逐级升级', () => {
    const { settings: _s, ...v0 } = { ...freshState(), version: 0 };
    const migrations = { 0: (old: Record<string, unknown>) => ({ ...old, version: 1, settings: { haptics: true, skipAnimation: false } }) };
    expect(migrate(v0, migrations)).toEqual(freshState());
    expect(migrate(v0, {})).toBeNull();
  });
});

describe('存档读写', () => {
  it('没有存档时新开一局', async () => {
    const r = await loadSave(memoryKV(), T0);
    expect(r).toMatchObject({ source: 'new', corrupted: false });
    expect(r.state.coins).toBe(600);
    expect(r.state.tickets.basic).toBe(3);
  });

  it('写入后读回主存档；第二次写入把上一份转为备份', async () => {
    const kv = memoryKV();
    const a = freshState({ coins: 111 }), b = freshState({ coins: 222 });
    await writeSave(kv, a);
    await writeSave(kv, b);
    expect(JSON.parse(kv.data[BACKUP_KEY]!).coins).toBe(111);
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'main', corrupted: false });
    expect(r.state.coins).toBe(222);
  });

  it('主存档损坏时读备份', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify(freshState({ coins: 333 })) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'backup', corrupted: true });
    expect(r.state.coins).toBe(333);
  });

  it('主存档和备份都坏时新开一局并标记损坏', async () => {
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: JSON.stringify({ version: 1 }) });
    const r = await loadSave(kv, T0);
    expect(r).toMatchObject({ source: 'new', corrupted: true });
  });

  it('主存档损坏时写入不覆盖好的备份', async () => {
    const good = JSON.stringify(freshState({ coins: 444 }));
    const kv = memoryKV({ [MAIN_KEY]: '{oops', [BACKUP_KEY]: good });
    await writeSave(kv, freshState({ coins: 555 }));
    expect(kv.data[BACKUP_KEY]).toBe(good);
    expect(JSON.parse(kv.data[MAIN_KEY]!).coins).toBe(555);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/save.test.ts`
Expected: FAIL，提示无法解析 `../src/save/migrate`

- [ ] **Step 3: 写 src/save/schema.ts**

```ts
import { BOX_TIERS, VARIANTS } from '../content/types';
import { SAVE_VERSION, type SaveState } from '../engine/state';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isStr = (x: unknown): x is string => typeof x === 'string';
const isBool = (x: unknown): x is boolean => typeof x === 'boolean';
const isStrArr = (x: unknown): boolean => Array.isArray(x) && x.every(isStr);

function isCard(c: unknown): boolean {
  return isObj(c) && isStr(c.id) && isStr(c.styleId) && (VARIANTS as readonly unknown[]).includes(c.variant)
    && isNum(c.obtainedAt) && (c.serial === undefined || isNum(c.serial));
}

export function validateSave(x: unknown): x is SaveState {
  if (!isObj(x) || x.version !== SAVE_VERSION) return false;
  const { tickets, pity, wall, checkin, daily, rewards, cosmetics, settings } = x;
  return isNum(x.createdAt) && isNum(x.coins) && isNum(x.nextCardId)
    && isObj(tickets) && BOX_TIERS.every(t => isNum(tickets[t]))
    && Array.isArray(x.cards) && x.cards.every(isCard)
    && isObj(pity) && Object.values(pity).every(isNum)
    && isObj(wall) && isNum(wall.unlocked) && isNum(wall.bank) && isNum(wall.lastTick)
    && Array.isArray(wall.slots) && wall.slots.every(v => v === null || isStr(v))
    && isObj(checkin) && (checkin.lastDate === null || isStr(checkin.lastDate)) && isNum(checkin.dayIndex)
    && isObj(daily) && isStr(daily.date) && isNum(daily.opened) && isNum(daily.collected) && isNum(daily.brokeDown)
    && isStrArr(daily.claimed)
    && isObj(rewards) && isStrArr(rewards.dailySet) && isStrArr(rewards.fullSet)
    && isObj(cosmetics) && isStrArr(cosmetics.cardBacks)
    && isObj(settings) && isBool(settings.haptics) && isBool(settings.skipAnimation);
}
```

- [ ] **Step 4: 写 src/save/migrate.ts**

```ts
import { SAVE_VERSION, type SaveState } from '../engine/state';
import { validateSave } from './schema';

export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/** MIGRATIONS[v] 把版本 v 的存档升级到 v + 1。改存档结构时在这里加一步，并把 SAVE_VERSION 加一 */
export const MIGRATIONS: Record<number, Migration> = {};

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

- [ ] **Step 5: 写 src/save/storage.ts**

```ts
import { createNewSave, type SaveState } from '../engine/state';
import { migrate } from './migrate';

export interface KV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export const MAIN_KEY = 'mengzhua.save.main';
export const BACKUP_KEY = 'mengzhua.save.backup';

export function memoryKV(initial: Record<string, string> = {}): KV & { data: Record<string, string> } {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    async get(key) { return key in data ? data[key]! : null; },
    async set(key, value) { data[key] = value; },
  };
}

export function localStorageKV(): KV {
  return {
    async get(key) { return localStorage.getItem(key); },
    async set(key, value) { localStorage.setItem(key, value); },
  };
}

function parse(raw: string | null): SaveState | null {
  if (raw === null) return null;
  try {
    return migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

export interface LoadResult {
  state: SaveState;
  source: 'main' | 'backup' | 'new';
  corrupted: boolean;
}

export async function loadSave(kv: KV, now: number): Promise<LoadResult> {
  const mainRaw = await kv.get(MAIN_KEY);
  const main = parse(mainRaw);
  if (main) return { state: main, source: 'main', corrupted: false };
  const backupRaw = await kv.get(BACKUP_KEY);
  const backup = parse(backupRaw);
  if (backup) return { state: backup, source: 'backup', corrupted: mainRaw !== null };
  return { state: createNewSave(now), source: 'new', corrupted: mainRaw !== null || backupRaw !== null };
}

/** 先把当前主存档（仅当它完好）转为备份，再写新主存档 */
export async function writeSave(kv: KV, state: SaveState): Promise<void> {
  const current = await kv.get(MAIN_KEY);
  if (current !== null && parse(current)) await kv.set(BACKUP_KEY, current);
  await kv.set(MAIN_KEY, JSON.stringify(state));
}
```

- [ ] **Step 6: 运行测试确认通过**

Run: `npx vitest run tests/save.test.ts`
Expected: PASS（10 个测试）

- [ ] **Step 7: 全量测试、类型检查、构建并提交**

Run: `npm test; npm run typecheck; npm run build`
Expected: 全部 PASS（共 79 个测试），类型检查退出码 0，构建成功

```powershell
git add src/save tests/save.test.ts
git commit -m "feat: add save validation, versioned migration and main/backup storage"
```
