/* 主流程：系列加载、抽卡、结果渲染、页签切换。依赖 PopMartStorage / PopMartGacha / PopMartFlow。 */
(function () {
  'use strict';

  const storage = PopMartStorage.createStorage();
  const flow = PopMartFlow.createFlow(storage);
  const seriesIndex = [];       // {id,name,cover,price}
  const seriesCache = {};       // id -> 系列 JSON
  let currentSeriesId = null;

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

  async function selectSeries(id) {
    currentSeriesId = id;
    if (!seriesCache[id]) seriesCache[id] = await fetchJSON('data/series/' + id + '.json');
    const s = seriesCache[id];
    $('#btn-single').disabled = false;
    $('#btn-ten').disabled = false;
    $('#btn-single').textContent = '单抽 ¥' + s.price;
    $('#btn-ten').textContent = '十连 ¥' + s.price * 10;
    renderSeriesPicker();
  }

  function play(count) {
    const series = seriesCache[currentSeriesId];
    if (!series) return;
    const results = flow.play(series, count);
    renderResults(results);
    if (typeof PopMartGallery !== 'undefined') PopMartGallery.refresh();
    if (typeof PopMartRecords !== 'undefined') PopMartRecords.refresh();
  }

  function renderResults(results) {
    const box = $('#results');
    box.innerHTML = '';
    results.forEach((r, i) => {
      const card = document.createElement('div');
      card.className = 'result-card' + (r.isHidden ? ' is-hidden' : '');
      card.style.animationDelay = (i * 0.15) + 's';
      card.innerHTML =
        '<img src="' + r.image + '" alt="' + r.name + '" onerror="PopMartApp.fallback(this)">' +
        '<div class="result-name">' + r.name + '</div>' +
        (r.isHidden ? '<div class="hidden-badge">隐藏款 ✨</div>' : '');
      box.appendChild(card);
    });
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
      if (confirm('确定清空全部抽卡记录吗？')) {
        storage.clearRecords();
        PopMartRecords.renderAll();
      }
    });
    $('#btn-single').addEventListener('click', () => play(1));
    $('#btn-ten').addEventListener('click', () => play(10));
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
