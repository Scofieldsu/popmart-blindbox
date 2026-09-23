import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createShelf, CAPACITY } = require('../js/shelf.js');

test('容量常量为 24', () => {
  assert.equal(CAPACITY, 24);
  const shelf = createShelf();
  assert.equal(shelf.capacity, 24);
});

test('addBoxes：整批入架并按序绑定结果', () => {
  const shelf = createShelf();
  assert.equal(shelf.emptyCount(), 24);
  assert.equal(shelf.addBoxes(2, [{ name: 'A' }, { name: 'B' }]), true);
  assert.equal(shelf.boxes.length, 2);
  assert.equal(shelf.boxes[0].status, 'sealed');
  assert.equal(shelf.boxes[1].status, 'sealed');
  assert.equal(shelf.boxes[0].result.name, 'A');
  assert.equal(shelf.boxes[1].result.name, 'B');
});

test('addBoxes：空格不足整批拒绝', () => {
  const shelf = createShelf(4);
  assert.equal(shelf.addBoxes(3), true);
  assert.equal(shelf.addBoxes(2), false, '只剩 1 格，2 盒整批拒绝');
  assert.equal(shelf.boxes.length, 3, '不允许部分入架');
});

test('addBoxes：恰好填满成功，再多一盒拒绝', () => {
  const shelf = createShelf(3);
  assert.equal(shelf.addBoxes(3), true);
  assert.equal(shelf.emptyCount(), 0);
  assert.equal(shelf.addBoxes(1), false);
});

test('状态机：sealed → opening → opened', () => {
  const shelf = createShelf();
  shelf.addBoxes(1, [{ name: 'X' }]);
  assert.equal(shelf.openAt(0), true);
  assert.equal(shelf.boxes[0].status, 'opening');
  assert.equal(shelf.openAt(0), false, '重复点击被忽略');
  assert.equal(shelf.finishAt(0), true);
  assert.equal(shelf.boxes[0].status, 'opened');
  assert.equal(shelf.boxes[0].result.name, 'X');
});

test('状态机：非法转移全部拦截', () => {
  const shelf = createShelf();
  assert.equal(shelf.openAt(0), false, '空架越界索引');
  shelf.addBoxes(1);
  assert.equal(shelf.finishAt(0), false, 'sealed 不能直接 finish');
  shelf.openAt(0);
  assert.equal(shelf.openAt(0), false, 'opening 不能重复 open');
  assert.equal(shelf.finishAt(0), true);
  assert.equal(shelf.finishAt(0), false, 'opened 不能重复 finish');
});

test('拆盒腾位：opened 盒不占囤货格，拆完可继续买', () => {
  const shelf = createShelf(2);
  assert.equal(shelf.addBoxes(2), true);
  assert.equal(shelf.emptyCount(), 0);
  shelf.openAt(0);
  shelf.finishAt(0);
  assert.equal(shelf.emptyCount(), 1, 'opened 盒不占囤货格');
  assert.equal(shelf.addBoxes(1), true, '腾出的格可立即再入架');
  assert.equal(shelf.boxes.length, 3, '架上保留已拆盒展示');
  assert.equal(shelf.emptyCount(), 0);
});

test('clearShelf：清空全部格子', () => {
  const shelf = createShelf();
  shelf.addBoxes(5);
  shelf.openAt(0);
  shelf.clearShelf();
  assert.equal(shelf.boxes.length, 0);
  assert.equal(shelf.emptyCount(), 24);
});
