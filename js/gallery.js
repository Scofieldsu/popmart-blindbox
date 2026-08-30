/* 图鉴：收集状态计算与渲染。浏览器与 Node 通用（UMD）。 */
(function (global) {
  'use strict';

  function buildState(seriesList, collection) {
    return seriesList.map((s) => {
      const got = collection[s.id] || [];
      const styles = s.styles.map((style) => ({ style, got: got.includes(style.id) }));
      const collected = styles.filter((x) => x.got).length;
      return {
        seriesId: s.id,
        name: s.name,
        total: s.styles.length,
        collected,
        progress: s.styles.length ? collected / s.styles.length : 0,
        styles,
      };
    });
  }

  function renderAll() {
    const storage = PopMartStorage.createStorage();
    const seriesList = Object.values(PopMartApp.getSeries());
    if (seriesList.length === 0) return;
    const collection = storage.getCollection();
    const state = buildState(seriesList, collection);
    const el = document.getElementById('gallery-content');
    el.innerHTML = '';
    for (const s of state) {
      const section = document.createElement('section');
      section.className = 'gallery-series';
      const head = document.createElement('h3');
      head.textContent = s.name + '（' + s.collected + '/' + s.total + '）';
      section.appendChild(head);
      const grid = document.createElement('div');
      grid.className = 'gallery-grid';
      for (const { style, got } of s.styles) {
        const cell = document.createElement('div');
        cell.className = 'gallery-cell' + (got ? '' : ' uncollected') +
          (style.rarity === 'hidden' ? ' rarity-hidden' : '');
        cell.innerHTML = got
          ? '<img src="' + style.image + '" alt="' + style.name + '" onerror="PopMartApp.fallback(this)">' +
            '<div class="cell-name">' + style.name + '</div>' +
            (style.rarity === 'hidden' ? '<span class="badge badge-hidden">隐藏</span>' : '')
          : '<div class="silhouette">?</div><div class="cell-name">未收集</div>';
        grid.appendChild(cell);
      }
      section.appendChild(grid);
      el.appendChild(section);
    }
  }

  function refresh() {
    const activeTab = document.querySelector('.tab.active');
    if (activeTab && activeTab.dataset.tab === 'gallery') renderAll();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { buildState };
  } else {
    global.PopMartGallery = { buildState, renderAll, refresh };
  }
})(typeof window !== 'undefined' ? window : globalThis);
