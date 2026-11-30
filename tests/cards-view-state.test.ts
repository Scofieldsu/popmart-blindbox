import { describe, expect, it } from 'vitest';
import { artFor, forgetError, maskFor, needsMask, type StoredArt } from '../src/cards/art-state';
import type { FaceArt } from '../src/cards/render';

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

// 金箔遮罩 URL：挂了流光层才要；结果属于当前卡面才算就绪
describe('金箔遮罩状态', () => {
  const mask = {} as HTMLCanvasElement;
  const shimmer = (goldMask: HTMLCanvasElement | null = mask) =>
    ({ key: 'gold', goldMask, effects: { shimmer: true } }) as unknown as FaceArt;
  const plain = { key: 'plain', goldMask: null, effects: { shimmer: false } } as unknown as FaceArt;

  it('只有画好的、带金箔流光、有遮罩画布、并且挂了效果层的卡面才需要遮罩', () => {
    const gold = shimmer();
    expect(needsMask(gold, true)).toBe(true);
    expect(needsMask(gold, false)).toBe(false);
    expect(needsMask(plain, true)).toBe(false);
    expect(needsMask(shimmer(null), true)).toBe(false);
    expect(needsMask('loading', true)).toBe(false);
    expect(needsMask('error', true)).toBe(false);
    expect(needsMask(null, true)).toBe(false);
  });

  it('不需要遮罩时直接就绪，没有 URL', () => {
    expect(maskFor(null, plain, true)).toEqual({ url: null, settled: true });
    expect(maskFor(null, shimmer(), false)).toEqual({ url: null, settled: true });
    expect(maskFor(null, 'loading', true)).toEqual({ url: null, settled: true });
  });

  it('需要遮罩但还没有结果时没就绪', () => {
    expect(maskFor(null, shimmer(), true)).toEqual({ url: null, settled: false });
  });

  it('结果属于当前卡面时就绪；编码失败（url 为 null）也算就绪', () => {
    const gold = shimmer();
    expect(maskFor({ art: gold, url: 'blob:x' }, gold, true)).toEqual({ url: 'blob:x', settled: true });
    expect(maskFor({ art: gold, url: null }, gold, true)).toEqual({ url: null, settled: true });
  });

  it('换了一张卡面后，旧卡面的遮罩结果不算数', () => {
    const a = shimmer();
    const b = shimmer();
    expect(maskFor({ art: a, url: 'blob:a' }, b, true)).toEqual({ url: null, settled: false });
  });
});
