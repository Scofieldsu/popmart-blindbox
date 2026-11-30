import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { CardImage } from '../src/cards/assets';
import { backLayout, layoutOf } from '../src/cards/layout';
import { paintBack, paintLocked } from '../src/cards/paint';
import type { CardFace } from '../src/cards/face';
import { FACE_CACHE_CAPACITY, clearCardFaces, getCardFace, renderCardFace, type RenderDeps } from '../src/cards/render';
import { SERIES } from '../src/content';
import { EDITIONS, VARIANTS, type Edition, type Rarity, type Variant } from '../src/content/types';
import { expectHygiene, fakeCanvas, fakeImage, fakeTarget, type FakeContext } from './canvas-fake';

const ORANGE: Record<string, CardImage> = {
  '/assets/content/cat/orange/01.webp': fakeImage(),
  '/assets/content/cat/orange/03.webp': fakeImage(),
  '/assets/content/cat/orange/sp.webp': fakeImage(),
  '/assets/content/cat/orange/fur.webp': fakeImage(768, 768),
};
const SERIAL: Partial<Record<Variant, number>> = { shine_gold: 23, tr_fur: 12, tr_auto: 8, tr_one: 1 };
const photoUrl = (styleId: string) => `/assets/content/cat/orange/${styleId.split('-').pop()}.webp`;
const joined = (fake: FakeContext) => fake.texts().join('');

function fakeDeps(images: Record<string, CardImage> = {}, overrides: Partial<RenderDeps> = {}) {
  const canvases: FakeContext[] = [];
  const asked: string[] = [];
  const deps: RenderDeps = {
    createCanvas: (width, height) => {
      const { canvas, fake } = fakeCanvas(width, height);
      canvases.push(fake);
      return canvas;
    },
    loadImage: async url => {
      asked.push(url);
      return images[url] ?? null;
    },
    waitFonts: async () => {},
    toUrl: async () => 'blob:gold-mask',
    ...overrides,
  };
  return { deps, canvases, asked };
}

beforeEach(() => clearCardFaces());

describe('卡面渲染', () => {
  it('每个变体的普通、稀有、隐藏款都画成 600×840，照片贴上，毛发图 URL 只给有毛发窗的卡', async () => {
    for (const v of VARIANTS) {
      for (const id of ['cat-orange-01', 'cat-orange-03', 'cat-orange-sp']) {
        const { deps, canvases } = fakeDeps(ORANGE);
        const art = await renderCardFace({ kind: 'card', styleId: id, variant: v, serial: SERIAL[v] }, deps);
        expect([art.canvas.width, art.canvas.height]).toEqual([600, 840]);
        expect(art.placeholder).toBe(false);
        expect(canvases[0]!.images()).toContain(ORANGE[photoUrl(id)]!.source);
        expect(art.furUrl).toBe(art.layout.fur ? '/assets/content/cat/orange/fur.webp' : null);
      }
    }
  });

  it('照片和毛发图都缺失时画占位，不报错', async () => {
    const { deps, canvases, asked } = fakeDeps();
    const art = await renderCardFace({ kind: 'card', styleId: 'cat-siamese-03', variant: 'tr_fur', serial: 5 }, deps);
    expect(art.placeholder).toBe(true);
    expect(art.furUrl).toBeNull();
    expect(asked).toEqual(['/assets/content/cat/siamese/03.webp', '/assets/content/cat/siamese/fur.webp']);
    expect(canvases[0]!.images()).toEqual([]);
    expect(canvases[0]!.texts()).toContain('傲娇回头');
  });

  it('只有带金箔流光的卡才另画金箔遮罩并生成 URL', async () => {
    for (const v of VARIANTS) {
      const { deps, canvases } = fakeDeps(ORANGE);
      const art = await renderCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: v, serial: SERIAL[v] }, deps);
      expect(art.goldMaskUrl).toBe(art.effects.shimmer ? 'blob:gold-mask' : null);
      expect(canvases.length).toBe(art.effects.shimmer ? 2 : 1);
      if (art.effects.shimmer) expect(canvases[1]!.texts().length).toBeGreaterThan(0);
    }
  });

  it('收藏编号画在卡面上，没有编号的变体不画', async () => {
    const cases: [string, Variant, number | undefined, string][] = [
      ['cat-orange-02', 'shine_gold', 23, '23/50'],
      ['cat-orange-03', 'tr_auto', 8, '08/25'],
      ['cat-orange-sp', 'tr_one', 1, '1 / 1'],
    ];
    for (const [styleId, variant, serial, text] of cases) {
      const { deps, canvases } = fakeDeps(ORANGE);
      await renderCardFace({ kind: 'card', styleId, variant, serial }, deps);
      expect(canvases[0]!.texts()).toContain(text);
    }
    const { deps, canvases } = fakeDeps(ORANGE);
    await renderCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: 'tr_base' }, deps);
    expect(joined(canvases[0]!)).not.toMatch(/\d\s?\/\s?\d/);
  });

  it('卡背：通用卡背按版本，限定卡背写系列名，圆角和正面一致', async () => {
    const daily = fakeDeps();
    const a = await renderCardFace({ kind: 'back', edition: 'daily', rarity: 'r' }, daily.deps);
    expect([a.frame, a.layout.radius, a.effects.thick]).toEqual([null, 40, false]);
    expect(joined(daily.canvases[0]!)).toContain('萌爪卡盒');
    expect(joined(daily.canvases[0]!)).toContain('日常版');
    expect(daily.asked).toEqual([]);
    // 卡背没有金箔遮罩：不生成 URL，只建一张画布
    expect([a.goldMaskUrl, daily.canvases.length]).toEqual([null, 1]);

    const treasure = fakeDeps();
    const b = await renderCardFace({ kind: 'back', edition: 'treasure', rarity: 'n' }, treasure.deps);
    expect([b.layout.radius, b.effects.thick]).toEqual([31, true]);
    expect(joined(treasure.canvases[0]!)).toContain('珍藏版');

    const limited = fakeDeps();
    const c = await renderCardFace({ kind: 'back', edition: 'shine', rarity: 'n', seriesId: 'cat-orange' }, limited.deps);
    expect(c.layout.radius).toBe(37);
    for (const t of ['橘猫系列', '限定卡背', '闪耀版']) expect(joined(limited.canvases[0]!)).toContain(t);
    expect([b.goldMaskUrl, treasure.canvases.length, c.goldMaskUrl, limited.canvases.length]).toEqual([null, 1, null, 1]);
  });

  it('锁定隐藏款：不加载图片，画问号和系列名，带问号光晕', async () => {
    const { deps, canvases, asked } = fakeDeps(ORANGE);
    const art = await renderCardFace({ kind: 'locked', seriesId: 'cat-ragdoll' }, deps);
    expect(asked).toEqual([]);
    expect([art.frame, art.placeholder, art.effects.pulse]).toEqual([null, false, true]);
    // 锁定卡没有金箔遮罩：不生成 URL，只建一张画布
    expect([art.goldMaskUrl, canvases.length]).toEqual([null, 1]);
    expect(canvases[0]!.texts()).toEqual(expect.arrayContaining(['?', '？？？', '开出后才会揭晓', '布偶猫系列', '隐藏款']));
  });

  it('款式不存在时 reject', async () => {
    await expect(renderCardFace({ kind: 'card', styleId: 'cat-orange-99', variant: 'daily' }, fakeDeps().deps)).rejects.toThrow('unknown style');
  });

  it('getCardFace 按卡面 key 缓存，并发请求只画一次', async () => {
    const { deps, canvases } = fakeDeps(ORANGE);
    const [a, b] = await Promise.all([
      getCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily' }, deps),
      getCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily' }, deps),
    ]);
    expect(a).toBe(b);
    expect(canvases.length).toBe(1);
    const c = await getCardFace({ kind: 'card', styleId: 'cat-orange-01', variant: 'shine_silver' }, deps);
    expect(c).not.toBe(a);
    expect(canvases.length).toBe(2);
  });
});

describe('金箔遮罩 blob URL 的生命周期', () => {
  const CAPACITY = FACE_CACHE_CAPACITY;
  const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0));
  const foil = (serial: number): CardFace => ({ kind: 'card', styleId: 'cat-orange-01', variant: 'shine_gold', serial });
  /** 没有金箔的日常款；serial 不同 key 就不同，用来填满缓存 */
  const plain = (serial: number): CardFace => ({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily', serial });

  /** 每次 toUrl 返回不同的 URL，并记下发出过哪些 */
  function urlDeps(overrides: Partial<RenderDeps> = {}) {
    const made: string[] = [];
    const d = fakeDeps(ORANGE, {
      toUrl: async () => {
        const url = `blob:gold-mask-${made.length + 1}`;
        made.push(url);
        return url;
      },
      ...overrides,
    });
    return { ...d, made };
  }

  let revoke: MockInstance<(url: string) => void>;
  beforeEach(() => {
    revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });
  afterEach(async () => {
    clearCardFaces();
    await flush();
    revoke.mockRestore();
  });

  it('clearCardFaces 只释放带遮罩的金箔卡面的 URL，日常款、卡背、锁定卡没有 URL 可释放', async () => {
    const { deps, made } = urlDeps();
    const gold1 = await getCardFace(foil(1), deps);
    const gold2 = await getCardFace(foil(2), deps);
    const daily = await getCardFace(plain(3), deps);
    const back = await getCardFace({ kind: 'back', edition: 'treasure', rarity: 'n' }, deps);
    const locked = await getCardFace({ kind: 'locked', seriesId: 'cat-ragdoll' }, deps);
    expect([gold1.goldMaskUrl, gold2.goldMaskUrl]).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);
    expect([daily.goldMaskUrl, back.goldMaskUrl, locked.goldMaskUrl]).toEqual([null, null, null]);
    expect(made).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);
    expect(revoke).not.toHaveBeenCalled();

    clearCardFaces();
    await flush();
    expect(revoke).toHaveBeenCalledTimes(2);
    expect(revoke.mock.calls.map(c => c[0]).sort()).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);

    // 缓存已清空：再清一次不会重复释放
    clearCardFaces();
    await flush();
    expect(revoke).toHaveBeenCalledTimes(2);
  });

  it('只有没带遮罩的卡面时，clearCardFaces 不释放任何 URL', async () => {
    const { deps } = urlDeps();
    await getCardFace(plain(1), deps);
    await getCardFace({ kind: 'back', edition: 'daily', rarity: 'r' }, deps);
    await getCardFace({ kind: 'locked', seriesId: 'cat-ragdoll' }, deps);
    clearCardFaces();
    await flush();
    expect(revoke).not.toHaveBeenCalled();
  });

  it(`缓存超过 ${CAPACITY} 张时淘汰最久没用的，只释放被淘汰那张的 URL`, async () => {
    const { deps, made } = urlDeps();
    await getCardFace(foil(1), deps); // 最老，blob:gold-mask-1
    await getCardFace(foil(2), deps); // blob:gold-mask-2
    for (let i = 0; i < CAPACITY - 3; i++) await getCardFace(plain(100 + i), deps);
    // 此时缓存里 CAPACITY - 1 张，再放一张刚好凑满，还没有淘汰
    await getCardFace(plain(999), deps);
    await flush();
    expect(made).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);
    expect(revoke).not.toHaveBeenCalled();

    await getCardFace(plain(1000), deps); // 第 65 张：淘汰最老的 foil(1)
    await flush();
    expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1']);

    // 用过一次的 foil(2) 移到最新，下一次淘汰轮到别的卡面，而不是它
    await getCardFace(foil(2), deps);
    await getCardFace(plain(1001), deps);
    await flush();
    expect(made).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);
    expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1']);

    // 一直把 foil(2) 挤到最老再淘汰它，它的 URL 才被释放
    for (let i = 0; i < CAPACITY; i++) await getCardFace(plain(2000 + i), deps);
    await flush();
    expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1', 'blob:gold-mask-2']);
  });

  describe('渲染失败：不缓存，不生成也不释放 URL', () => {
    const failures: [string, () => Partial<RenderDeps>][] = [
      ['照片加载器 reject', () => ({ loadImage: async () => { throw new Error('load boom'); } })],
      ['等字体 reject', () => ({ waitFonts: async () => { throw new Error('fonts boom'); } })],
      ['画布拿不到 2d context（画家画不了）', () => ({
        createCanvas: (width, height) => ({ width, height, getContext: () => null }) as unknown as HTMLCanvasElement,
      })],
    ];

    it.each(failures)('%s', async (_name, make) => {
      const broken = urlDeps(make());
      await expect(getCardFace(foil(1), broken.deps)).rejects.toThrow();
      expect(broken.made).toEqual([]); // 失败发生在 toUrl 之前，没有 URL 产生

      // 失败没有进缓存：用好的依赖再请求会重新画，并且只生成这一次的 URL
      const good = urlDeps();
      const art = await getCardFace(foil(1), good.deps);
      expect(good.made).toEqual(['blob:gold-mask-1']);
      expect(art.goldMaskUrl).toBe('blob:gold-mask-1');
      expect(good.canvases.length).toBe(2);

      clearCardFaces();
      await flush();
      expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1']);
    });

    it('toUrl 自己 reject 不算渲染失败：卡面照常返回，只是没有遮罩 URL，会进缓存，清空时没有东西可释放', async () => {
      const broken = urlDeps({ toUrl: async () => { throw new Error('toBlob failed'); } });
      const art = await getCardFace(foil(1), broken.deps);
      expect(art.goldMaskUrl).toBeNull();
      expect([art.canvas.width, art.canvas.height]).toEqual([600, 840]);
      expect(art.effects.shimmer).toBe(true);

      // 已缓存：换成好的依赖也直接命中，不会重画
      const good = urlDeps();
      expect(await getCardFace(foil(1), good.deps)).toBe(art);
      expect([good.canvases.length, good.made]).toEqual([0, []]);

      clearCardFaces();
      await flush();
      expect(revoke).not.toHaveBeenCalled();
    });

    it('一张失败不影响别的金箔卡面的释放', async () => {
      const { deps, made } = urlDeps();
      await getCardFace(foil(1), deps);
      const broken = urlDeps({ waitFonts: async () => { throw new Error('fonts boom'); } });
      await expect(getCardFace(foil(2), broken.deps)).rejects.toThrow();
      clearCardFaces();
      await flush();
      expect(made).toEqual(['blob:gold-mask-1']);
      expect(revoke.mock.calls.map(c => c[0])).toEqual(['blob:gold-mask-1']);
    });
  });
});

describe('锁定卡和卡背的画布卫生', () => {
  /** 卡背版式只有日常版按稀有度分圆角，闪耀版、珍藏版各一种 */
  const BACKS: [string, [Edition, Rarity]][] = [
    ['日常版 n', ['daily', 'n']], ['日常版 r', ['daily', 'r']], ['日常版 sp', ['daily', 'sp']],
    ['闪耀版', ['shine', 'n']], ['珍藏版', ['treasure', 'n']],
  ];

  /** save/restore 成对、状态回到默认；锁定卡和卡背没有金箔流光（设计文档 4.4/4.5 节），金箔遮罩画布不该有任何调用 */
  function expectClean(face: FakeContext, gold: FakeContext): void {
    expectHygiene(face);
    expect(gold.calls).toEqual([]);
  }

  it.each(SERIES.map(s => [s.name, s] as const))('锁定隐藏款（%s）', (_name, series) => {
    const { target, face, gold } = fakeTarget();
    paintLocked(target, { series, layout: layoutOf('hidden') });
    expect(face.texts()).toEqual(expect.arrayContaining(['?', series.name]));
    expectClean(face, gold);
  });

  it.each(BACKS)('通用卡背（%s）', (_name, [edition, rarity]) => {
    const { target, face, gold } = fakeTarget();
    paintBack(target, { edition, series: null, layout: backLayout(edition, rarity) });
    expect(joined(face)).toContain('萌爪卡盒');
    expectClean(face, gold);
  });

  it.each(SERIES.flatMap(s => EDITIONS.map(e => [`${s.name} ${e}`, s, e] as const)))('限定卡背（%s）', (_name, series, edition) => {
    const { target, face, gold } = fakeTarget();
    paintBack(target, { edition, series, layout: backLayout(edition, 'n') });
    expect(joined(face)).toContain(series.name);
    expectClean(face, gold);
  });
});
