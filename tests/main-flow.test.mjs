import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createStorage } = require('../js/storage.js');
const { createFlow } = require('../js/flow.js');

function makeFakeStore() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  };
}

const series = {
  id: 'molly-campus',
  hidden_probability: 0.00694,
  styles: [
    { id: '01', name: 'A', rarity: 'common', image: 'x/01.jpg' },
    { id: 'H1', name: 'H', rarity: 'hidden', image: 'x/H1.jpg' },
  ],
};

test('抽卡业务流：抽取→入图鉴→记记录', () => {
  const storage = createStorage(makeFakeStore());
  const flow = createFlow(storage);
  const results = flow.play(series, 10, () => 0);   // rng=0 → 全隐藏
  assert.equal(results.length, 10);
  assert.ok(results.every((r) => r.isHidden === true));
  const col = storage.getCollection();
  assert.deepEqual(col['molly-campus'], ['H1'], '图鉴去重');
  const records = storage.getRecords();
  assert.equal(records.length, 10, '逐条记录');
  assert.ok(records.every((r) => r.isHidden === true));
});

test('抽卡业务流：十连普通款', () => {
  const storage = createStorage(makeFakeStore());
  const flow = createFlow(storage);
  const results = flow.play(series, 10, () => 0.9999);
  assert.ok(results.every((r) => r.isHidden === false));
  assert.deepEqual(storage.getCollection()['molly-campus'], ['01']);
  assert.equal(storage.getRecords()[0].seriesId, 'molly-campus');
});
