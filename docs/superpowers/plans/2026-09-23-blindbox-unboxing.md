# 拆盲盒体验改造 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把「单抽/十连」抽卡模式替换为「买盒入架 → 点击拆盒（摇盒→开盖→弹出）」的拆盲盒体验。

**Architecture:** 新增 `js/shelf.js` 纯逻辑盒子架状态机（UMD、无 DOM、可测试）；`main.js` 负责货架渲染、购买入架、拆盒动画编排与按钮状态；`gacha.js`/`flow.js`/`storage.js`/`gallery.js`/`records.js` 完全不动。购买时即调用 `flow.play` 完成开奖与入库（方案 A），拆盒只是揭晓动画。

**Tech Stack:** 原生 JS（UMD IIFE）、CSS 动画、Node `--test`、零依赖零构建。

## Global Constraints

- 零后端、零构建、零依赖（spec §9）
- `js/gacha.js`、`js/flow.js`、`js/storage.js`、`js/gallery.js`、`js/records.js` 一律不修改（spec §3）
- 现有 6 个测试文件一律不修改；最终验收 `node --test tests/` 全绿（spec §8）
- 货架容量 24 格；空格不足 n 时 `addBoxes(n)` 整批拒绝（spec §6.1/§7）
- 文案按 spec §4.1 表格替换（标题、页签、按钮、确认框）
- 动画时长固定：摇盒 500ms / 开盖 400ms / 弹出 350ms（spec §5），JS 常量与 CSS keyframes 一致
- 新模块遵循现有 UMD 模式：`(function (global) { … if (typeof module !== 'undefined' && module.exports) { module.exports = … } else { global.PopMartShelf = … } })(typeof window !== 'undefined' ? window : globalThis);`
- 工作目录：`C:/harper/popmart-blindbox`；本地预览 `python -m http.server 8000`

## File Structure

| 文件 | 动作 | 职责 |
|---|---|---|
| `js/shelf.js` | 新建 | 盒子架状态机（纯逻辑，无 DOM） |
| `tests/shelf.test.mjs` | 新建 | 货架状态机单元测试 |
| `index.html` | 修改 | 拆盒页结构（货架/购买按钮）+ 去抽卡化文案 + 引用 shelf.js |
| `css/style.css` | 修改 | 货架网格、格子三态、开盖/弹出动画；移除废弃的 `.blind-box` |
| `js/main.js` | 修改 | 购买入架、拆盒动画编排、按钮 disabled 逻辑、文案 |
| `README.md` | 修改 | 标题/描述去抽卡化 + 拆盒体验说明 |

**接口约定（跨任务）**：
- `PopMartShelf.createShelf(capacity?)` → shelf 对象：`{ capacity, boxes, emptyCount(), addBoxes(n, results?), openAt(i), finishAt(i), clearShelf() }`
- `boxes[i]` = `{ status: 'sealed'|'opening'|'opened', result? }`，`result` 为 gacha 结果对象（含 `image/name/isHidden`）
- 说明：spec §6.1 写的 `finishAt(index, result)` 在实现中拆为「购买时 `addBoxes(n, results)` 按序绑定结果（spec §3.1）+ `finishAt(i)` 只做状态转移」，与 spec §3 数据流一致
- DOM id 约定：`#shelf`（货架容器）、`#shelf-count`（`n/24` 计数）、`#shelf-hint`（提示文案）、`#btn-one`（+1 盒）、`#btn-end`（整端 12 盒）、`#btn-clear-shelf`（清空盒子架）；格子按钮 class 为 `box <status>`（+ `is-hidden`）

---

### Task 1: js/shelf.js 盒子架状态机（TDD）

**Files:**
- Create: `js/shelf.js`
- Test: `tests/shelf.test.mjs`

**Interfaces:**
- Consumes: 无（纯逻辑，不依赖其他模块）
- Produces: `createShelf(capacity?)`、`CAPACITY = 24`（见上方接口约定）

- [ ] **Step 1: 写失败测试**

创建 `tests/shelf.test.mjs`：

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createShelf, CAPACITY } = require('../js/shelf.js');

test('容量常量为 24', () => {
  assert.equal(CAPACITY, 24);
  const shelf = createShelf();
  assert.equal(shelf.capacity, 24);
});

test('addBoxes：整批入架并按序绑定结果', () => {
  const shelf = createShelf();
  assert.equal(shelf.emptyCount(), 24);
  assert.equal(shelf.addBoxes(2, [{ name: 'A' }, { name: 'B' }]), true);
  assert.equal(shelf.boxes.length, 2);
  assert.equal(shelf.boxes[0].status, 'sealed');
  assert.equal(shelf.boxes[1].status, 'sealed');
  assert.equal(shelf.boxes[0].result.name, 'A');
  assert.equal(shelf.boxes[1].result.name, 'B');
});

test('addBoxes：空格不足整批拒绝', () => {
  const shelf = createShelf(4);
  assert.equal(shelf.addBoxes(3), true);
  assert.equal(shelf.addBoxes(2), false, '只剩 1 格，2 盒整批拒绝');
  assert.equal(shelf.boxes.length, 3, '不允许部分入架');
});

test('addBoxes：恰好填满成功，再多一盒拒绝', () => {
  const shelf = createShelf(3);
  assert.equal(shelf.addBoxes(3), true);
  assert.equal(shelf.emptyCount(), 0);
  assert.equal(shelf.addBoxes(1), false);
});

test('状态机：sealed → opening → opened', () => {
  const shelf = createShelf();
  shelf.addBoxes(1, [{ name: 'X' }]);
  assert.equal(shelf.openAt(0), true);
  assert.equal(shelf.boxes[0].status, 'opening');
  assert.equal(shelf.openAt(0), false, '重复点击被忽略');
  assert.equal(shelf.finishAt(0), true);
  assert.equal(shelf.boxes[0].status, 'opened');
  assert.equal(shelf.boxes[0].result.name, 'X');
});

test('状态机：非法转移全部拦截', () => {
  const shelf = createShelf();
  assert.equal(shelf.openAt(0), false, '空架越界索引');
  shelf.addBoxes(1);
  assert.equal(shelf.finishAt(0), false, 'sealed 不能直接 finish');
  shelf.openAt(0);
  assert.equal(shelf.openAt(0), false, 'opening 不能重复 open');
  assert.equal(shelf.finishAt(0), true);
  assert.equal(shelf.finishAt(0), false, 'opened 不能重复 finish');
});

test('clearShelf：清空全部格子', () => {
  const shelf = createShelf();
  shelf.addBoxes(5);
  shelf.openAt(0);
  shelf.clearShelf();
  assert.equal(shelf.boxes.length, 0);
  assert.equal(shelf.emptyCount(), 24);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test tests/shelf.test.mjs`
Expected: FAIL — `Cannot find module '../js/shelf.js'`（MODULE_NOT_FOUND）

- [ ] **Step 3: 写最小实现**

创建 `js/shelf.js`：

```js
/* 盲盒货架：sealed → opening → opened 状态机。浏览器与 Node 通用（UMD），无 DOM。 */
(function (global) {
  'use strict';

  const CAPACITY = 24;

  function createShelf(capacity) {
    capacity = capacity || CAPACITY;
    const boxes = []; // { status: 'sealed'|'opening'|'opened', result? }

    return {
      capacity,
      boxes,

      /* 剩余空格数 */
      emptyCount() {
        return capacity - boxes.length;
      },

      /* 整批推入 n 个 sealed 盒；results 可选，按序绑定到每个新盒子（购买即开奖）。
         空格不足 n 时整批拒绝返回 false（spec §7 兜底，正常由按钮 disabled 拦截）。 */
      addBoxes(n, results) {
        if (n <= 0 || boxes.length + n > capacity) return false;
        for (let i = 0; i < n; i++) {
          boxes.push({ status: 'sealed', result: results ? results[i] : undefined });
        }
        return true;
      },

      /* sealed → opening；其余状态或越界索引返回 false */
      openAt(index) {
        const box = boxes[index];
        if (!box || box.status !== 'sealed') return false;
        box.status = 'opening';
        return true;
      },

      /* opening → opened；其余状态或越界索引返回 false */
      finishAt(index) {
        const box = boxes[index];
        if (!box || box.status !== 'opening') return false;
        box.status = 'opened';
        return true;
      },

      /* 清空全部格子 */
      clearShelf() {
        boxes.length = 0;
      },
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createShelf, CAPACITY };
  } else {
    global.PopMartShelf = { createShelf, CAPACITY };
  }
})(typeof window !== 'undefined' ? window : globalThis);
```

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test tests/shelf.test.mjs`
Expected: PASS（7 个用例全绿）

再跑一次全量回归确认没碰坏别的：

Run: `node --test tests/`
Expected: 全部 PASS（原有 16 用例 + 新 7 用例）

- [ ] **Step 5: 提交**

```bash
git add js/shelf.js tests/shelf.test.mjs
git commit -m "feat: add blind-box shelf state machine (js/shelf.js) with tests

Co-Authored-By: AtomCode (qwen3.8-27b) <noreply@atomgit.com>"
```

---

### Task 2: 拆盒页结构 + 交互 + 动画（index.html / main.js / style.css）

本任务无独立单测（UI 层），验收 = 全量测试仍全绿 + 本地 `python -m http.server 8000` 手动走查 spec 的交互清单（见 Step 5）。

**Files:**
- Modify: `index.html`（全文替换为 Step 1 的版本）
- Modify: `js/main.js`（全文替换为 Step 2 的版本）
- Modify: `css/style.css`（追加货架/动画 CSS，删除 `.blind-box` 相关块）

**Interfaces:**
- Consumes: `PopMartShelf.createShelf()`、`shelf.addBoxes(n, results)`、`shelf.openAt(i)`、`shelf.finishAt(i)`、`shelf.clearShelf()`、`shelf.boxes`、`shelf.emptyCount()`（Task 1）；`PopMartFlow.createFlow(storage)`、`flow.play(series, count)` 返回结果数组（现有）
- Produces: DOM id `#shelf` / `#shelf-count` / `#shelf-hint` / `#btn-one` / `#btn-end` / `#btn-clear-shelf`；全局动画常量 `SHAKE_MS=500 / OPEN_MS=400 / POP_MS=350`（与 CSS keyframes 时长一致）

- [ ] **Step 1: 替换 index.html 拆盒页结构与文案**

`index.html` 全文替换为：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>泡泡马特盲盒模拟拆盒</title>
  <link rel="stylesheet" href="css/style.css" />
</head>
<body>
  <header class="app-header">
    <h1>🎁 泡泡马特盲盒模拟拆盒</h1>
    <p class="subtitle">概率按官方结构还原 · 仅供娱乐</p>
  </header>

  <nav class="tab-bar" id="tab-bar">
    <button class="tab active" data-tab="draw">拆盒</button>
    <button class="tab" data-tab="gallery">图鉴</button>
    <button class="tab" data-tab="records">拆盒记录</button>
  </nav>

  <main>
    <!-- 拆盒页 -->
    <section id="panel-draw" class="panel active">
      <div class="series-picker" id="series-picker"></div>

      <!-- 盒子架 -->
      <div class="shelf-head">
        <span class="shelf-title">盒子架</span>
        <span id="shelf-count">0/24</span>
        <button id="btn-clear-shelf" class="btn btn-ghost">清空盒子架</button>
      </div>
      <div class="shelf" id="shelf"></div>
      <p class="shelf-hint" id="shelf-hint"></p>

      <!-- 购买按钮 -->
      <div class="draw-buttons">
        <button id="btn-one" class="btn btn-primary" disabled>+1 盒</button>
        <button id="btn-end" class="btn btn-primary" disabled>整端 12 盒</button>
      </div>

      <!-- 最近拆出 -->
      <h3 class="results-title">最近拆出</h3>
      <div class="results" id="results"></div>
    </section>

    <!-- 图鉴页 -->
    <section id="panel-gallery" class="panel">
      <div id="gallery-content"></div>
    </section>

    <!-- 记录页 -->
    <section id="panel-records" class="panel">
      <div class="records-head">
        <div id="records-stats"></div>
        <button id="btn-clear-records" class="btn btn-danger">清空记录</button>
      </div>
      <div id="records-list"></div>
    </section>
  </main>

  <div class="modal hidden" id="result-modal">
    <div class="modal-card" id="result-modal-card"></div>
    <button class="btn" id="modal-close">继续拆</button>
  </div>

  <script src="js/storage.js"></script>
  <script src="js/gacha.js"></script>
  <script src="js/flow.js"></script>
  <script src="js/shelf.js"></script>
  <script src="js/gallery.js"></script>
  <script src="js/records.js"></script>
  <script src="js/main.js"></script>
</body>
</html>
```

注意：`<script src="js/shelf.js"></script>` 必须放在 `js/flow.js` 之后、`js/main.js` 之前（main.js 依赖 `PopMartShelf` 全局）。

- [ ] **Step 2: 替换 js/main.js**

`js/main.js` 全文替换为（原 `play(count)` 被 `buy(n)` 购买链路 + `openBox(i)` 拆盒链路取代；`drawOnce` 导出保留以兼容）：

```js
/* 主流程：系列加载、买盒入架、拆盒动画、结果渲染、页签切换。
   依赖 PopMartStorage / PopMartGacha / PopMartFlow / PopMartShelf。 */
(function () {
  'use strict';

  const storage = PopMartStorage.createStorage();
  const flow = PopMartFlow.createFlow(storage);
  const shelf = PopMartShelf.createShelf();
  const seriesIndex = [];       // {id,name,cover,price}
  const seriesCache = {};       // id -> 系列 JSON
  let currentSeriesId = null;

  // 动画阶段时长（ms），与 css/style.css 的 keyframes 保持一致
  const SHAKE_MS = 500, OPEN_MS = 400, POP_MS = 350;

  const $ = (sel) => document.querySelector(sel);

  function fallbackImg(img) {
    img.removeEventListener('error', fallbackImg);
    img.src = img.src.replace(/\.jpg$/i, '.svg');
  }

  async function fetchJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('加载失败: ' + url);
    return res.json();
  }

  async function loadSeriesIndex() {
    const data = await fetchJSON('data/series/index.json');
    seriesIndex.push(...data.series);
    await Promise.all(seriesIndex.map((item) =>
      fetchJSON('data/series/' + item.id + '.json').then((s) => { seriesCache[s.id] = s; })
    ));
    renderSeriesPicker();
    if (seriesIndex.length > 0) await selectSeries(seriesIndex[0].id);
  }

  function renderSeriesPicker() {
    const picker = $('#series-picker');
    picker.innerHTML = '';
    for (const item of seriesIndex) {
      const card = document.createElement('button');
      card.className = 'series-card' + (item.id === currentSeriesId ? ' active' : '');
      card.dataset.seriesId = item.id;
      card.innerHTML =
        '<img src="' + item.cover + '" alt="' + item.name + '" onerror="PopMartApp.fallback(this)">' +
        '<span class="series-name">' + item.name + '</span>' +
        '<span class="series-price">¥' + item.price + '</span>';
      card.addEventListener('click', () => selectSeries(item.id));
      picker.appendChild(card);
    }
  }

  function updateBuyButtons() {
    const price = currentSeriesId && seriesCache[currentSeriesId].price;
    if (!price) {
      $('#btn-one').disabled = true;
      $('#btn-end').disabled = true;
      $('#btn-one').textContent = '+1 盒';
      $('#btn-end').textContent = '整端 12 盒';
      return;
    }
    const empty = shelf.emptyCount();
    $('#btn-one').textContent = '+1 盒 ¥' + price;
    $('#btn-end').textContent = '整端 12 盒 ¥' + price * 12;
    $('#btn-one').disabled = empty < 1;
    $('#btn-end').disabled = empty < 12;
    $('#shelf-hint').textContent =
      empty === 0 ? '架子满了，先拆盒' :
      empty < 12 ? '剩余 ' + empty + ' 格，不够整端 12 盒' : '';
  }

  async function selectSeries(id) {
    currentSeriesId = id;
    if (!seriesCache[id]) seriesCache[id] = await fetchJSON('data/series/' + id + '.json');
    updateBuyButtons();
    renderSeriesPicker();
  }

  /* 购买：flow.play 一次拿 n 个结果（购买即开奖、即入库），整批推入货架 */
  function buy(n) {
    const series = currentSeriesId && seriesCache[currentSeriesId];
    if (!series) return;
    const results = flow.play(series, n);
    if (!shelf.addBoxes(n, results)) return; // 兜底；正常被按钮 disabled 拦截
    renderShelf();
    refreshViews();
    updateBuyButtons();
  }

  const animating = new Set(); // 正在播放拆盒动画的格子索引

  function renderShelf() {
    const grid = $('#shelf');
    const existing = Array.from(grid.children);
    grid.innerHTML = '';
    shelf.boxes.forEach((box, i) => {
      // 该格动画播放中：保留原节点（计时器引用旧节点），避免重渲染打断动画
      if (box.status === 'opening' && animating.has(i) && existing[i]) {
        grid.appendChild(existing[i]);
        return;
      }
      const cell = document.createElement('button');
      cell.className = 'box ' + box.status + (box.status === 'opened' && box.result.isHidden ? ' is-hidden' : '');
      if (box.status === 'sealed') {
        cell.innerHTML = '<span class="box-lid"></span><span class="box-body">?</span>';
        cell.addEventListener('click', () => openBox(i));
      } else {
        cell.disabled = true;
        cell.innerHTML =
          '<span class="box-body opened-box"></span>' +
          '<img class="box-doll" src="' + box.result.image + '" alt="' + box.result.name + '" onerror="PopMartApp.fallback(this)">' +
          '<span class="box-name">' + box.result.name + '</span>' +
          (box.result.isHidden ? '<span class="hidden-badge">隐藏款 ✨</span>' : '');
      }
      grid.appendChild(cell);
    });
    $('#shelf-count').textContent = shelf.boxes.length + '/' + shelf.capacity;
  }

  /* 拆盒：摇盒(500ms) → 开盖(400ms) → 弹出(350ms)。
     玩偶/文字开盒前就放进格子（CSS 以 scale(0)/opacity:0 隐藏），开盖后揭晓。
     结束后格子转 opened 并追加结果卡片 */
  function openBox(i) {
    if (!shelf.openAt(i)) return; // 状态机拦截重复/非法点击
    const box = shelf.boxes[i];
    const cell = $('#shelf').children[i];
    if (!cell) return;
    cell.className = 'box opening';
    cell.disabled = true;
    cell.innerHTML =
      '<span class="box-lid"></span>' +
      '<span class="box-body">?</span>' +
      '<img class="box-doll" src="' + box.result.image + '" alt="' + box.result.name + '" onerror="PopMartApp.fallback(this)">' +
      '<span class="box-name">' + box.result.name + '</span>' +
      (box.result.isHidden ? '<span class="hidden-badge">隐藏款 ✨</span>' : '');
    animating.add(i);
    setTimeout(() => {
      cell.classList.add('uncover'); // 盒盖飞起，盒底变空
      setTimeout(() => {
        cell.classList.add('pop');   // 玩偶弹出
        setTimeout(() => {
          animating.delete(i);
          shelf.finishAt(i);
          renderShelf();
          appendResult(box.result);
          refreshViews();
          updateBuyButtons();
        }, POP_MS);
      }, OPEN_MS);
    }, SHAKE_MS);
  }

  function refreshViews() {
    if (typeof PopMartGallery !== 'undefined') PopMartGallery.refresh();
    if (typeof PopMartRecords !== 'undefined') PopMartRecords.refresh();
  }

  function appendResult(r) {
    const box = $('#results');
    const card = document.createElement('div');
    card.className = 'result-card' + (r.isHidden ? ' is-hidden' : '');
    card.innerHTML =
      '<img src="' + r.image + '" alt="' + r.name + '" onerror="PopMartApp.fallback(this)">' +
      '<div class="result-name">' + r.name + '</div>' +
      (r.isHidden ? '<div class="hidden-badge">隐藏款 ✨</div>' : '');
    box.prepend(card); // 最新的在最前
    while (box.children.length > 12) box.removeChild(box.lastChild); // 只保留最近 12 张
  }

  function setupTabs() {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        $('#panel-' + tab.dataset.tab).classList.add('active');
        if (tab.dataset.tab === 'gallery' && typeof PopMartGallery !== 'undefined') PopMartGallery.renderAll();
        if (tab.dataset.tab === 'records' && typeof PopMartRecords !== 'undefined') PopMartRecords.renderAll();
      });
    });
  }

  function init() {
    setupTabs();
    document.getElementById('btn-clear-records').addEventListener('click', () => {
      if (confirm('确定清空全部拆盒记录吗？')) {
        storage.clearRecords();
        PopMartRecords.renderAll();
      }
    });
    $('#btn-clear-shelf').addEventListener('click', () => {
      if (shelf.boxes.length === 0) return;
      if (confirm('确定清空盒子架上所有盒子吗？（图鉴/记录不受影响）')) {
        shelf.clearShelf();
        renderShelf();
        updateBuyButtons();
      }
    });
    $('#btn-one').addEventListener('click', () => buy(1));
    $('#btn-end').addEventListener('click', () => buy(12));
    renderShelf();
    updateBuyButtons();
    loadSeriesIndex().catch((e) => console.error(e));
  }

  window.PopMartApp = {
    init,
    fallback: fallbackImg,
    getSeries: () => seriesCache,
    drawOnce: (id) => {
      const s = seriesCache[id];
      return s ? PopMartGacha.draw(s) : null;
    },
  };

  document.addEventListener('DOMContentLoaded', init);
})();
```

实现要点（reviewer 对照）：
- 购买按钮点击 → `buy(n)`：`flow.play` 先执行（入库），`addBoxes` 失败则丢弃该批结果（兜底，正常不会发生——按钮已按空格数 disabled）。**注意**：若 `addBoxes` 失败，结果已入库但没有盒子，这是可接受的降级（spec §7 兜底行）；UI 上通过 disabled 保证不触发。
- `openBox` 用三层 `setTimeout`（500/400/350ms 累计推进）编排 CSS class；每格独立计时器，并行拆盒互不干扰。
- 动画播放中若发生购买/重渲染，`animating` Set 保证该格保留原 DOM 节点，不打断正在播放的动画。
- 拆盒动画期间格子 `disabled`，杜绝重复点击。
- `appendResult` 用 `prepend` 并把结果区限制在 12 张，避免无限增长。

- [ ] **Step 3: 修改 css/style.css**

3a. 删除现有 `.blind-box` 相关块（从 `.blind-box {` 到 `@keyframes shake` 结束，**保留 `@keyframes shake`**——拆盒动画复用它）。即删除：

```css
.blind-box {
  width: 120px; height: 120px; margin: 0 auto; border-radius: 18px;
  background: linear-gradient(135deg, #ff9a9e, #e63946);
  color: #fff; font-size: 2.6rem; display: flex; align-items: center;
  justify-content: center; cursor: pointer; user-select: none;
  box-shadow: 0 10px 24px rgba(230, 57, 70, .35);
}
.blind-box.shaking { animation: shake .5s ease-in-out infinite; }
```

3b. 在「抽卡区」注释块内（`.draw-buttons` 之前）追加货架与格子样式：

```css
/* 盒子架 */
.shelf-head {
  display: flex; align-items: center; gap: 10px;
  margin: 18px 0 8px; font-size: .9rem;
}
.shelf-title { font-weight: 700; }
#shelf-count { color: #888; }
.shelf-head .btn-ghost { margin-left: auto; min-height: 30px; padding: 4px 12px; font-size: .8rem; }
.btn-ghost {
  background: transparent; border: 1px solid #ddd; color: #999;
  border-radius: 999px; cursor: pointer; font-size: .8rem;
}
.shelf {
  display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px;
  min-height: 96px; padding: 10px; background: #efe7dd;
  border-radius: var(--radius);
}
.shelf-hint { color: #c0392b; font-size: .8rem; min-height: 1.2em; margin: 6px 2px 0; }
.results-title { font-size: .95rem; margin: 20px 0 8px; }

/* 格子三态 */
.box {
  position: relative; border: none; background: var(--card);
  border-radius: 10px; padding: 6px 4px; cursor: pointer;
  min-height: 96px; display: flex; flex-direction: column;
  align-items: center; justify-content: flex-end; overflow: hidden;
  font-family: inherit;
}
.box.sealed:hover { transform: translateY(-3px); box-shadow: 0 6px 14px rgba(0,0,0,.12); }
.box-lid {
  position: absolute; top: 6px; left: 6px; right: 6px; height: 14px;
  background: linear-gradient(135deg, #ff9a9e, #e63946); border-radius: 5px;
}
.box-body {
  width: 56px; height: 56px; margin-top: 14px; border-radius: 10px;
  background: linear-gradient(135deg, #ff9a9e, #e63946); color: #fff;
  font-size: 1.6rem; display: flex; align-items: center; justify-content: center;
  box-shadow: 0 4px 10px rgba(230, 57, 70, .3);
}
.box.opening .box-body { animation: shake .5s ease-in-out; }
.box.opening.uncover .box-lid { animation: lid-fly .4s ease-in forwards; }
.box.opening.uncover .box-body { animation: box-open .4s ease-in forwards; }
@keyframes lid-fly {
  to { transform: translateY(-46px) rotate(-24deg); opacity: 0; }
}
@keyframes box-open {
  to { background: #fff; box-shadow: none; border: 1px dashed #d9c9b8; }
}
/* 玩偶：绝对定位叠在盒底上。opening 期间隐藏（scale 0 / opacity 0），pop 后揭晓；opened 态默认可见 */
.box-doll {
  position: absolute; left: 50%; bottom: 20px;
  width: 52px; height: 52px; object-fit: contain;
  transform: translateX(-50%) scale(1);
}
.box.opening .box-doll { transform: translateX(-50%) scale(0); }
.box.opening .box-name, .box.opening .hidden-badge { opacity: 0; }
.box.opening.pop .box-doll { animation: doll-pop .35s cubic-bezier(.34,1.56,.64,1) forwards; }
.box.opening.pop .box-name, .box.opening.pop .hidden-badge { opacity: 1; }
@keyframes doll-pop {
  from { transform: translateX(-50%) scale(0); }
  60% { transform: translateX(-50%) scale(1.2); }
  to { transform: translateX(-50%) scale(1); }
}
/* opened 态：虚线空盒底 */
.box-body.opened-box { background: #fff; box-shadow: none; border: 1px dashed #d9c9b8; }
.box-name { font-size: .68rem; margin-top: 2px; line-height: 1.2; }
.box.opened { cursor: default; }
.box.opened.is-hidden { outline: 2px solid var(--gold); }
.box .hidden-badge { margin-top: 2px; }
```

3c. 移动端断点（文件底部 `@media (max-width: 480px)` 块内）追加：

```css
  .shelf { grid-template-columns: repeat(4, 1fr); }
```

- [ ] **Step 4: 全量测试回归**

Run: `node --test tests/`
Expected: 全部 PASS（23 用例：原 16 + shelf 7）

- [ ] **Step 5: 本地手动走查（spec 交互清单）**

启动：`python -m http.server 8000`，浏览器打开 `http://localhost:8000`，逐项确认：

1. 页面标题/页签为「模拟拆盒」「拆盒」「拆盒记录」
2. 初始货架空、计数 0/24，两个购买按钮显示所选系列价格
3. 点「+1 盒」→ 入架 1 个 sealed 盒（计数 1/24），图鉴/记录已 +1（购买即入库）
4. 连点若干次「+1 盒」可连点囤货；点「整端 12 盒」一次入架 12 个
5. 点任一 sealed 盒 → 摇盒(0.5s)→开盖(0.4s)→玩偶弹出(0.35s)→ 格子变已拆（破盒虚线底 + 玩偶 + 款名），动画期间该格不可再点
6. 隐藏款格子金边光效 + 「隐藏款 ✨」
7. 连续点 3 个盒子 → 三格并行播放动画互不阻塞
8. 结果区「最近拆出」最新卡片在最前，最多 12 张
9. 囤到 24/24 → 两按钮 disabled + 提示「架子满了，先拆盒」；拆 1 个后「+1 盒」恢复
10. 空格 1~11 时「整端 12 盒」disabled + 提示剩余格数
11. 「清空盒子架」有 confirm，确认后货架清空、计数 0/24，图鉴/记录不变
12. 刷新页面 → 货架清空（预期行为），图鉴/记录保留
13. 手机宽度（≤480px）货架 4 列不溢出

任一不符 → 修复后重新走查全部项目。

- [ ] **Step 6: 提交**

```bash
git add index.html js/main.js css/style.css
git commit -m "feat: replace gacha buttons with buy-then-unblind-box shelf interaction

Co-Authored-By: AtomCode (qwen3.8-27b) <noreply@atomgit.com>"
```

---

### Task 3: README 去抽卡化 + 拆盒体验说明 + 最终验收

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: 无
- Produces: 无（文档）

- [ ] **Step 1: 改 README 标题与首段**

将标题 `# 泡泡马特盲盒模拟抽卡站` 改为 `# 泡泡马特盲盒模拟拆盒站`。

将首段
```
纯前端静态站：单抽/十连、真实概率还原（隐藏款按系列配置）、图鉴收集、本地抽卡记录。零后端、零构建、零依赖，免费部署到 Cloudflare Pages，国内直连。
```
改为
```
纯前端静态站：买盒囤架、点击拆盒（摇盒→开盖→弹出动画）、真实概率还原（隐藏款按系列配置）、图鉴收集、本地拆盒记录。零后端、零构建、零依赖，免费部署到 Cloudflare Pages，国内直连。
```

- [ ] **Step 2: 补拆盒体验说明小节**

在「## 本地运行」小节之后、原「## 运行测试」之前，插入：

```markdown
## 拆盒玩法

1. 在「拆盒」页选一个系列，点「+1 盒」或「整端 12 盒」买盒，盒子会进入 24 格的盒子架（买即开奖并计入图鉴/记录）。
2. 点架子上任意一个未拆的盒子，播放「摇盒→开盖→玩偶弹出」动画后揭晓内容；已拆的盒子留在架上。
3. 盒子架是纯内存状态：刷新页面未拆的盒子会清空，但已计入的图鉴和拆盒记录保留。
```

- [ ] **Step 3: 最终全量测试**

Run: `node --test tests/`
Expected: 全部 PASS（23 用例）

- [ ] **Step 4: 提交**

```bash
git add README.md
git commit -m "docs: update README for unblind-box shelf experience

Co-Authored-By: AtomCode (qwen3.8-27b) <noreply@atomgit.com>"
```

---

## Self-Review

**1. Spec coverage（逐节核对）**
- §3.1 购买入架 → Task 2 `buy(n)` ✓
- §3.2 拆盒动画 → Task 2 `openBox(i)` + CSS keyframes ✓
- §3.3 购买即开奖/入库/刷新丢盒 → Task 2 `buy`（flow.play 先行）+ Task 3 README ✓
- §4.1 去抽卡化文案 → Task 2 index.html/main.js 全文 + Task 3 README ✓
- §4.2 布局（系列选择/货架/购买按钮/结果区）→ Task 2 index.html ✓
- §5 动画时长 500/400/350 → Task 2 `SHAKE_MS/OPEN_MS/POP_MS` + CSS ✓
- §6.1 shelf.js API → Task 1 ✓（`finishAt(i)` 与 spec `finishAt(index,result)` 的差异已在接口约定里说明）
- §7 错误处理（满架/空格<12/重复点击/刷新）→ Task 1 `addBoxes` 整批拒绝 + Task 2 `updateBuyButtons`/`openAt` 状态机 ✓
- §8 测试（不动 6 个原测试 + 新增 shelf.test）→ Task 1 + 各 Task 回归 ✓
- §9 YAGNI（不动 gacha/flow/storage/gallery/records）→ Global Constraints + 全文只改 6 个文件 ✓

**2. Placeholder scan**：全文无 TBD/TODO/「类似 Task N」/「适当处理」；每个改代码的步骤都给了完整代码。✓

**3. Type consistency**：`createShelf/capacity/boxes/emptyCount/addBoxes/openAt/finishAt/clearShelf` 在 Task 1 定义、Task 2 消费，签名一致；DOM id（`#shelf/#shelf-count/#shelf-hint/#btn-one/#btn-end/#btn-clear-shelf`）在 Task 2 index.html 定义、main.js 消费，一致；动画时长常量与 CSS 一致。✓

---

## Execution

3 个任务：Task 1（shelf.js + 测试，TDD）→ Task 2（UI 交互 + 动画，手动走查）→ Task 3（README + 最终验收）。
