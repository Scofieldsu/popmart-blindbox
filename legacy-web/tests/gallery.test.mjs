import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { buildState } = require('../js/gallery.js');

const seriesList = [
  {
    id: 'labubu-the-monsters',
    name: 'LABUBU 搪胶脸系列',
    styles: [
      { id: '01', name: 'A', rarity: 'common', image: 'x/01.jpg' },
      { id: '02', name: 'B', rarity: 'common', image: 'x/02.jpg' },
      { id: 'H1', name: 'H', rarity: 'hidden', image: 'x/H1.jpg' },
    ],
  },
];

test('图鉴状态：收集进度与未收集标记', () => {
  const state = buildState(seriesList, { 'labubu-the-monsters': ['01'] });
  assert.equal(state.length, 1);
  const s = state[0];
  assert.equal(s.total, 3);
  assert.equal(s.collected, 1);
  assert.equal(s.progress, 1 / 3);
  assert.equal(s.styles[0].got, true);
  assert.equal(s.styles[1].got, false);
  assert.equal(s.styles[2].got, false);
  assert.equal(s.styles[2].style.rarity, 'hidden');
});

test('图鉴状态：空收集', () => {
  const state = buildState(seriesList, {});
  assert.equal(state[0].collected, 0);
});
