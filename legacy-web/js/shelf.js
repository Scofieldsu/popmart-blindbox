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

      /* 剩余囤货格数：只统计未拆盒（sealed/opening）占格；opened 盒仅展示不占囤货位 */
      emptyCount() {
        const unopened = boxes.filter((b) => b.status !== 'opened').length;
        return capacity - unopened;
      },

      /* 整批推入 n 个 sealed 盒；results 可选，按序绑定到每个新盒子（购买即开奖）。
         空格不足 n 时整批拒绝返回 false（spec §7 兜底，正常由按钮 disabled 拦截）。 */
      addBoxes(n, results) {
        if (n <= 0 || n > this.emptyCount()) return false;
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
