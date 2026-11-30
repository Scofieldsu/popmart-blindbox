import { describe, expect, it } from 'vitest';
import { artFor } from '../src/cards/art-state';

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
