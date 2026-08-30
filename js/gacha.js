/* 概率引擎：先判隐藏款，未中则在非隐藏款间均分。浏览器与 Node 通用（UMD）。 */
(function (global) {
  'use strict';

  function pickOne(list, rng) {
    return list[Math.floor(rng() * list.length)];
  }

  function draw(series, rng) {
    rng = rng || Math.random;
    const p = series.hidden_probability;
    const hidden = series.styles.filter(s => s.rarity === 'hidden');
    const regular = series.styles.filter(s => s.rarity !== 'hidden');

    let style;
    if (rng() < p && hidden.length > 0) {
      style = pickOne(hidden, rng);
    } else {
      style = pickOne(regular, rng);
    }
    return {
      seriesId: series.id,
      styleId: style.id,
      name: style.name,
      rarity: style.rarity,
      image: style.image,
      isHidden: style.rarity === 'hidden',
    };
  }

  function drawMany(series, n, rng) {
    rng = rng || Math.random;
    const results = [];
    for (let i = 0; i < n; i++) results.push(draw(series, rng));
    return results;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { draw, drawMany };
  } else {
    global.PopMartGacha = { draw, drawMany };
  }
})(typeof window !== 'undefined' ? window : globalThis);
