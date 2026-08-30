import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { draw, drawMany } = require('../js/gacha.js');

const series = {
  id: 'labubu-the-monsters',
  hidden_probability: 0.00694,
  styles: [
    { id: '01', name: 'A', rarity: 'common', image: 'x/01.jpg' },
    { id: '02', name: 'B', rarity: 'common', image: 'x/02.jpg' },
    { id: '03', name: 'C', rarity: 'rare', image: 'x/03.jpg' },
    { id: 'H1', name: 'H', rarity: 'hidden', image: 'x/H1.jpg' },
  ],
};

test('rng=0 必中隐藏款', () => {
  const r = draw(series, () => 0);
  assert.equal(r.rarity, 'hidden');
  assert.equal(r.isHidden, true);
  assert.equal(r.styleId, 'H1');
});

test('rng=1 必不中隐藏款', () => {
  const r = draw(series, () => 0.9999);
  assert.equal(r.isHidden, false);
  assert.notEqual(r.rarity, 'hidden');
});

test('普通款在非隐藏款间均分（含 rare）', () => {
  // rng 落在 [p, 1)：id = floor((rng-p)/(1-p) * 3)
  const r = draw(series, () => 0.00694 + (1 - 0.00694) * (2 / 3 + 0.001));
  assert.equal(r.styleId, '03');
});

test('十连 = 10 次独立结果', () => {
  const results = drawMany(series, 10, () => 0.5);
  assert.equal(results.length, 10);
  for (const r of results) {
    assert.ok(['01', '02', '03'].includes(r.styleId));
    assert.equal(r.isHidden, false);
  }
});

test('十万次模拟：隐藏率接近官方 1/144', () => {
  const N = 100000;
  let hidden = 0;
  const commonCount = { '01': 0, '02': 0, '03': 0 };
  for (let i = 0; i < N; i++) {
    const r = draw(series, Math.random);
    if (r.isHidden) hidden++;
    else commonCount[r.styleId]++;
  }
  const rate = hidden / N;
  assert.ok(rate > 0.003 && rate < 0.011, `隐藏率 ${rate} 应在 0.003~0.011`);
  const expected = N * (1 - series.hidden_probability) / 3;
  for (const k of Object.keys(commonCount)) {
    assert.ok(Math.abs(commonCount[k] - expected) / expected < 0.1, `${k} 分布偏差过大`);
  }
});
