import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { buildStats } = require('../js/records.js');

test('统计：总抽数与隐藏数', () => {
  const records = [
    { time: 3, seriesId: 'a', styleId: '01', isHidden: false },
    { time: 2, seriesId: 'a', styleId: 'H1', isHidden: true },
    { time: 1, seriesId: 'b', styleId: '02', isHidden: false },
  ];
  const stats = buildStats(records);
  assert.equal(stats.total, 3);
  assert.equal(stats.hiddenCount, 1);
});

test('统计：空记录', () => {
  const stats = buildStats([]);
  assert.equal(stats.total, 0);
  assert.equal(stats.hiddenCount, 0);
});
