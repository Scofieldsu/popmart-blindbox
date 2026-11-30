import { describe, expect, it } from 'vitest';
import { FaceCache } from '../src/cards/cache';

const flush = () => new Promise(r => setTimeout(r, 0));

describe('卡面缓存', () => {
  it('同一 key 并发请求只生成一次', async () => {
    const cache = new FaceCache<string>(4);
    let made = 0;
    const make = async () => { made++; return 'art'; };
    const [a, b] = await Promise.all([cache.get('k', make), cache.get('k', make)]);
    expect([a, b, made]).toEqual(['art', 'art', 1]);
  });

  it('超过容量时淘汰最久没用的，并回调 onEvict', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(2, v => evicted.push(v));
    const make = (v: string) => async () => v;
    await cache.get('a', make('A'));
    await cache.get('b', make('B'));
    await cache.get('a', make('A2'));
    await cache.get('c', make('C'));
    await flush();
    expect(evicted).toEqual(['B']);
    expect(cache.size).toBe(2);
    expect(await cache.get('a', make('A3'))).toBe('A');
  });

  it('生成失败不缓存，下次重新生成', async () => {
    const cache = new FaceCache<string>(4);
    await expect(cache.get('k', async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    await flush();
    expect(await cache.get('k', async () => 'ok')).toBe('ok');
  });

  it('clear 清空并对每一项回调 onEvict', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(4, v => evicted.push(v));
    await cache.get('a', async () => 'A');
    await cache.get('b', async () => 'B');
    cache.clear();
    await flush();
    expect(evicted.sort()).toEqual(['A', 'B']);
    expect(cache.size).toBe(0);
  });
});
