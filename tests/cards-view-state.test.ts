import { describe, expect, it } from 'vitest';
import { artFor, forgetError, type StoredArt } from '../src/cards/art-state';

// 只测纯派生逻辑：不需要 DOM，也不引入 CSS
const art = { key: 'a' } as never;
const other = { key: 'b' } as never;

describe('artFor', () => {
  it('键一致时返回已存的结果', () => {
    expect(artFor({ key: 'a', value: art }, 'a')).toBe(art);
  });

  it('键不一致时视为加载中，不能把旧卡面当成新卡面', () => {
    expect(artFor({ key: 'a', value: art }, 'b')).toBe('loading');
    expect(artFor({ key: 'b', value: other }, 'a')).toBe('loading');
  });

  it('没有卡面时返回 null', () => {
    expect(artFor({ key: 'a', value: art }, null)).toBeNull();
    expect(artFor(null, null)).toBeNull();
  });

  it('还没有任何结果时是加载中', () => {
    expect(artFor(null, 'a')).toBe('loading');
  });

  it('当前键的失败结果显示为 error', () => {
    expect(artFor({ key: 'a', value: 'error' }, 'a')).toBe('error');
  });

  it('旧键的失败结果不影响当前卡面', () => {
    expect(artFor({ key: 'a', value: 'error' }, 'b')).toBe('loading');
  });
});

// 模拟 hook：结果到达 = 写入；换键时 effect 清理 = forgetError
describe('换卡序列', () => {
  it('forgetError 只丢弃失败结果，成功的卡面保留', () => {
    expect(forgetError(null)).toBeNull();
    expect(forgetError({ key: 'a', value: 'error' })).toBeNull();
    const ok: StoredArt = { key: 'a', value: art };
    expect(forgetError(ok)).toBe(ok);
  });

  it('A 失败 → 换到 B（未返回）→ 换回 A：从 loading 开始，不复用旧错误', () => {
    let stored: StoredArt | null = { key: 'a', value: 'error' };
    expect(artFor(stored, 'a')).toBe('error');
    expect(artFor(stored, 'b')).toBe('loading'); // 切到 B 的第一帧
    stored = forgetError(stored); // A 的 effect 清理
    expect(artFor(stored, 'a')).toBe('loading'); // 换回 A
  });

  it('A 的成功结果换回 A 时可以复用', () => {
    let stored: StoredArt | null = { key: 'a', value: art };
    expect(artFor(stored, 'b')).toBe('loading');
    stored = forgetError(stored);
    expect(artFor(stored, 'a')).toBe(art);
  });

  it('A 的迟到结果在已切到 B 时不会显示在 B 上', () => {
    const late: StoredArt = { key: 'a', value: art };
    expect(artFor(late, 'b')).toBe('loading');
    expect(artFor({ key: 'a', value: 'error' }, 'b')).toBe('loading');
  });
});
