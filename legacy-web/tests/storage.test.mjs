import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createStorage } = require('../js/storage.js');

function makeFakeStore() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  };
}

test('图鉴：添加与去重', () => {
  const s = createStorage(makeFakeStore());
  s.addToCollection('labubu-the-monsters', '01');
  s.addToCollection('labubu-the-monsters', '01');
  s.addToCollection('labubu-the-monsters', 'H1');
  const c = s.getCollection();
  assert.deepEqual(c['labubu-the-monsters'], ['01', 'H1']);
});

test('记录：追加、倒序与上限 500', () => {
  const s = createStorage(makeFakeStore());
  for (let i = 0; i < 510; i++) {
    s.addRecord({ time: i, seriesId: 'molly-campus', styleId: '01', isHidden: false });
  }
  const records = s.getRecords();
  assert.equal(records.length, 500);
  assert.equal(records[0].time, 509, '最新在前');
  assert.equal(records[499].time, 10, '最旧被丢弃');
});

test('clearRecords 清空', () => {
  const s = createStorage(makeFakeStore());
  s.addRecord({ time: 1, seriesId: 'x', styleId: '01', isHidden: false });
  s.clearRecords();
  assert.deepEqual(s.getRecords(), []);
});
