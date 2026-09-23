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
    $('#shelf-count').textContent = (shelf.capacity - shelf.emptyCount()) + '/' + shelf.capacity;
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
