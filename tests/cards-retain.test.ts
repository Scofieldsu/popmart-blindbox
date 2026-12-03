import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FaceCache } from '../src/cards/cache';
import { artFor } from '../src/cards/art-state';
import type { CardFace } from '../src/cards/face';
import { FACE_CACHE_CAPACITY, clearCardFaces, getCardFace, goldMaskUrl, peekCardFace, retainCardFace, type RenderDeps } from '../src/cards/render';
import { fakeCanvas } from './canvas-fake';

const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0));

describe('卡面缓存：占住与同步取', () => {
  const make = (v: string) => async () => v;

  it('被占住的项不淘汰，缓存可以暂时超出容量；放开后再按最久没用的顺序淘汰', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(2, v => evicted.push(v));
    cache.retain('a');
    await cache.get('a', make('A'));
    await cache.get('b', make('B'));
    await cache.get('c', make('C')); // a 被占住，淘汰的是 b
    await flush();
    expect(evicted).toEqual(['B']);
    cache.retain('c');
    cache.retain('d');
    await cache.get('d', make('D')); // a、c、d 都被占住：暂时 3 项
    await flush();
    expect(evicted).toEqual(['B']);
    expect(cache.size).toBe(3);
    cache.release('a');
    await flush();
    expect(evicted).toEqual(['B', 'A']);
    expect(cache.size).toBe(2);
  });

  it('同一 key 占两次要放开两次', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(1, v => evicted.push(v));
    cache.retain('a');
    cache.retain('a');
    await cache.get('a', make('A'));
    cache.release('a'); // 还占着一次
    await cache.get('b', make('B')); // 旧条目都被占住：不淘汰刚插入的 b，缓存暂时超出容量
    await flush();
    expect(evicted).toEqual([]);
    expect(cache.peek('b')).toBe('B');
    expect(cache.size).toBe(2);
    cache.release('a'); // 放开最后一次，最久的 a 可以被淘汰
    await flush();
    expect(evicted).toEqual(['A']);
    await cache.get('c', make('C'));
    await flush();
    expect(evicted).toEqual(['A', 'B']);
  });

  it('peek 只给已经生成好的值，不改变淘汰顺序', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(2, v => evicted.push(v));
    let finish: (v: string) => void = () => {};
    const pending = cache.get('a', () => new Promise<string>(resolve => { finish = resolve; }));
    expect(cache.peek('a')).toBeUndefined();
    finish('A');
    await pending;
    expect(cache.peek('a')).toBe('A');
    await cache.get('b', make('B'));
    cache.peek('a');
    await cache.get('c', make('C')); // peek 没把 a 移到最新，淘汰的仍然是 a
    await flush();
    expect(evicted).toEqual(['A']);
    expect(cache.peek('a')).toBeUndefined();
  });

  it('生成失败后 peek 仍然是 undefined', async () => {
    const cache = new FaceCache<string>(2);
    await expect(cache.get('k', async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    await flush();
    expect(cache.peek('k')).toBeUndefined();
  });

  it('clear 连被占住的也清掉，但占用计数还在', async () => {
    const evicted: string[] = [];
    const cache = new FaceCache<string>(1, v => evicted.push(v));
    cache.retain('a');
    await cache.get('a', make('A'));
    cache.clear();
    await flush();
    expect(evicted).toEqual(['A']);
    await cache.get('a', make('A2')); // a 的占用还在，不会被淘汰
    await cache.get('b', make('B')); // 旧条目都被占住，刚插入的 b 留着
    await flush();
    expect(evicted).toEqual(['A']);
    expect(cache.peek('b')).toBe('B');
    expect(cache.size).toBe(2);
    cache.release('a');
    await flush();
    expect(evicted).toEqual(['A', 'A2']);
    expect(cache.peek('b')).toBe('B');
  });
});

describe('retainCardFace / peekCardFace', () => {
  const foil = (serial: number): CardFace => ({ kind: 'card', styleId: 'cat-orange-01', variant: 'shine_gold', serial });
  const plain = (serial: number): CardFace => ({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily', serial });
  let urls = 0;
  const deps: RenderDeps = {
    createCanvas: (width, height) => fakeCanvas(width, height).canvas,
    loadImage: async () => null,
    waitFonts: async () => {},
    toUrl: async () => `blob:mask-${++urls}`,
  };
  let revoke: MockInstance<(url: string) => void>;

  beforeEach(() => {
    urls = 0;
    clearCardFaces();
    revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });
  afterEach(async () => {
    clearCardFaces();
    await flush();
    revoke.mockRestore();
  });

  it(`占住的金箔卡面再请求 ${FACE_CACHE_CAPACITY} 多张别的卡面也不淘汰，遮罩 URL 一直有效；放开后轮到它才释放`, async () => {
    const release = retainCardFace(foil(1));
    const gold = await getCardFace(foil(1), deps); // 最老的一张
    expect(await goldMaskUrl(gold)).toBe('blob:mask-1');
    for (let i = 0; i < FACE_CACHE_CAPACITY + 5; i++) await getCardFace(plain(100 + i), deps);
    await flush();
    expect(revoke).not.toHaveBeenCalled();
    expect(peekCardFace(foil(1))).toBe(gold);
    expect(await goldMaskUrl(gold)).toBe('blob:mask-1');
    release();
    release(); // 多调一次不会多放开
    await flush();
    expect(revoke).not.toHaveBeenCalled(); // 占住的也算在容量里，放开时没有超出，不用淘汰
    await getCardFace(plain(999), deps); // 再来一张：最老的金箔卡面被淘汰
    await flush();
    expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:mask-1']);
    expect(peekCardFace(foil(1))).toBeNull();
  });

  it('peekCardFace：画好之前是 null，画好之后同步拿到同一张', async () => {
    expect(peekCardFace(plain(1))).toBeNull();
    const pending = getCardFace(plain(1), deps);
    expect(peekCardFace(plain(1))).toBeNull();
    const art = await pending;
    expect(peekCardFace(plain(1))).toBe(art);
  });

  it('artFor：存的结果对不上键时，用缓存里同一键已经画好的卡面（不闪骨架）', async () => {
    const art = await getCardFace(plain(1), deps);
    const other = await getCardFace(plain(2), deps);
    expect(artFor(null, art.key, peekCardFace(plain(1)))).toBe(art);
    expect(artFor({ key: other.key, value: other }, art.key, art)).toBe(art);
    expect(artFor(null, art.key, other)).toBe('loading'); // 键不一致的缓存值不算
    expect(artFor({ key: art.key, value: 'error' }, art.key, art)).toBe('error'); // 本次尝试的结果优先
    expect(artFor(null, null, art)).toBeNull();
  });
});
