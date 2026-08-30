/* 抽卡记录：统计与列表渲染。浏览器与 Node 通用（UMD）。 */
(function (global) {
  'use strict';

  function buildStats(records) {
    return {
      total: records.length,
      hiddenCount: records.filter((r) => r.isHidden).length,
    };
  }

  function styleName(seriesId, styleId) {
    const series = PopMartApp.getSeries()[seriesId];
    if (!series) return styleId;
    const style = series.styles.find((s) => s.id === styleId);
    return style ? style.name : styleId;
  }

  function renderAll() {
    const storage = PopMartStorage.createStorage();
    const records = storage.getRecords();
    const stats = buildStats(records);
    document.getElementById('records-stats').textContent =
      '共 ' + stats.total + ' 抽 · 隐藏款 ' + stats.hiddenCount + ' 次' +
      (stats.hiddenCount > 0 ? ' 🎉 欧皇时刻 ' + stats.hiddenCount + ' 次' : '');

    const list = document.getElementById('records-list');
    list.innerHTML = '';
    if (records.length === 0) {
      list.textContent = '还没有抽卡记录，快去抽一发！';
      return;
    }
    for (const r of records) {
      const row = document.createElement('div');
      row.className = 'record-row' + (r.isHidden ? ' record-hidden' : '');
      row.textContent =
        new Date(r.time).toLocaleString('zh-CN') +
        ' · ' + styleName(r.seriesId, r.styleId) +
        (r.isHidden ? ' ✨隐藏款' : '');
      list.appendChild(row);
    }
  }

  function refresh() {
    const activeTab = document.querySelector('.tab.active');
    if (activeTab && activeTab.dataset.tab === 'records') renderAll();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { buildStats };
  } else {
    global.PopMartRecords = { buildStats, renderAll, refresh };
  }
})(typeof window !== 'undefined' ? window : globalThis);
