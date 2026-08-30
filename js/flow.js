/* 抽卡业务流：抽取 → 入图鉴 → 记记录。主流程与测试共用，避免逻辑漂移。浏览器与 Node 通用（UMD）。 */
(function (global) {
  'use strict';

  /* 浏览器由 <script> 顺序提供 PopMartGacha 全局；Node 下由 require 注入同一实现，保证测试与主流程共用 */
  if (typeof PopMartGacha === 'undefined' && typeof require === 'function') {
    global.PopMartGacha = require('./gacha.js');
  }

  function createFlow(storage) {
    return {
      /* series: 系列 JSON；count: 抽卡次数；rng 可选，供测试注入 */
      play(series, count, rng) {
        const results = PopMartGacha.drawMany(series, count, rng);
        results.forEach((r) => {
          storage.addToCollection(r.seriesId, r.styleId);
          storage.addRecord({
            time: Date.now(),
            seriesId: r.seriesId,
            styleId: r.styleId,
            isHidden: r.isHidden,
          });
        });
        return results;
      },
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createFlow };
  } else {
    global.PopMartFlow = { createFlow };
  }
})(typeof window !== 'undefined' ? window : globalThis);
