import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const seriesDir = join(root, 'data', 'series');

function loadSeriesFiles() {
  const files = readdirSync(seriesDir).filter(f => f.endsWith('.json') && f !== 'index.json');
  return files.map(f => JSON.parse(readFileSync(join(seriesDir, f), 'utf8')));
}

test('系列 JSON 字段完整且合法', () => {
  const seriesList = loadSeriesFiles();
  assert.ok(seriesList.length >= 2, '至少 2 个系列');
  for (const s of seriesList) {
    assert.ok(s.id && typeof s.id === 'string', `id 必填: ${s.name}`);
    assert.ok(s.name && s.brand === '泡泡马特', `brand 固定: ${s.id}`);
    assert.ok(typeof s.hidden_probability === 'number' && s.hidden_probability > 0 && s.hidden_probability < 1,
      `hidden_probability 需在 (0,1): ${s.id}`);
    assert.ok(Array.isArray(s.styles) && s.styles.length >= 12, `styles 至少 12 款: ${s.id}`);
    const ids = new Set();
    for (const st of s.styles) {
      assert.ok(st.id && !ids.has(st.id), `款式 id 唯一: ${s.id}`);
      ids.add(st.id);
      assert.ok(['common', 'rare', 'hidden'].includes(st.rarity), `rarity 合法: ${s.id}/${st.id}`);
      assert.ok(st.image.endsWith('.jpg'), `image 用 .jpg: ${s.id}/${st.id}`);
    }
    assert.ok(s.styles.some(st => st.rarity === 'hidden'), `含隐藏款: ${s.id}`);
    assert.ok(s.styles.filter(st => st.rarity !== 'hidden').length >= 12, `普通款 ≥ 12: ${s.id}`);
  }
});

test('index.json 清单与系列文件一致', () => {
  const idx = JSON.parse(readFileSync(join(seriesDir, 'index.json'), 'utf8'));
  const seriesList = loadSeriesFiles();
  assert.ok(Array.isArray(idx.series) && idx.series.length === seriesList.length, '清单数量一致');
  const fileIds = new Set(seriesList.map(s => s.id));
  for (const item of idx.series) {
    assert.ok(fileIds.has(item.id), `清单项存在对应文件: ${item.id}`);
    assert.ok(item.name && item.cover && typeof item.price === 'number', `清单字段完整: ${item.id}`);
  }
});
