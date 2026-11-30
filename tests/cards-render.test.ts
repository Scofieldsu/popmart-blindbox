import { beforeEach, describe, expect, it } from 'vitest';
import type { CardImage } from '../src/cards/assets';
import { backLayout, layoutOf } from '../src/cards/layout';
import { paintBack, paintLocked } from '../src/cards/paint';
import { clearCardFaces, getCardFace, renderCardFace, type RenderDeps } from '../src/cards/render';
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

function fakeDeps(images: Record<string, CardImage> = {}) {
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

    const treasure = fakeDeps();
    const b = await renderCardFace({ kind: 'back', edition: 'treasure', rarity: 'n' }, treasure.deps);
    expect([b.layout.radius, b.effects.thick]).toEqual([31, true]);
    expect(joined(treasure.canvases[0]!)).toContain('珍藏版');

    const limited = fakeDeps();
    const c = await renderCardFace({ kind: 'back', edition: 'shine', rarity: 'n', seriesId: 'cat-orange' }, limited.deps);
    expect(c.layout.radius).toBe(37);
    for (const t of ['橘猫系列', '限定卡背', '闪耀版']) expect(joined(limited.canvases[0]!)).toContain(t);
  });

  it('锁定隐藏款：不加载图片，画问号和系列名，带问号光晕', async () => {
    const { deps, canvases, asked } = fakeDeps(ORANGE);
    const art = await renderCardFace({ kind: 'locked', seriesId: 'cat-ragdoll' }, deps);
    expect(asked).toEqual([]);
    expect([art.frame, art.placeholder, art.effects.pulse]).toEqual([null, false, true]);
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

describe('锁定卡和卡背的画布卫生', () => {
  /** 卡背版式只有日常版按稀有度分圆角，闪耀版、珍藏版各一种 */
  const BACKS: [string, [Edition, Rarity]][] = [
    ['日常版 n', ['daily', 'n']], ['日常版 r', ['daily', 'r']], ['日常版 sp', ['daily', 'sp']],
    ['闪耀版', ['shine', 'n']], ['珍藏版', ['treasure', 'n']],
  ];

  /** save/restore 成对、状态回到默认；金箔遮罩画布若有调用也要干净（它可以一次 save 都没有） */
  function expectClean(face: FakeContext, gold: FakeContext): void {
    expectHygiene(face);
    if (gold.calls.length > 0) expectHygiene(gold, { requireSave: false });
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
