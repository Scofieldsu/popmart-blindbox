import { describe, expect, it } from 'vitest';
import { SERIES } from '../src/content';
import { BOX_TIERS, type BoxTier } from '../src/content/types';
import {
  BRAND, BRAND_LATIN, SERIES_TEXTURES, TEXTURE_SIZE, paintBasicFront, paintBasicLidSide, paintFallbackBox, paintTexture,
  type TextureName,
} from '../src/three/opening/textures';
import type { OpeningSeries } from '../src/three/opening/types';
import { expectHygiene, fakeContext, type FakeContext } from './canvas-fake';

const series = (id: string): OpeningSeries => {
  const s = SERIES.find(x => x.id === id)!;
  return { name: s.name, color: s.color, colorDark: s.colorDark };
};
const ORANGE = series('cat-orange');
const RAGDOLL = series('cat-ragdoll');
const ALL = SERIES.map(s => series(s.id));
const NAMES = Object.keys(TEXTURE_SIZE) as TextureName[];

function paint(name: TextureName, tier: BoxTier, s: OpeningSeries): FakeContext {
  const fake = fakeContext();
  paintTexture(fake.ctx, name, tier, s);
  return fake;
}

const joined = (fake: FakeContext) => fake.texts().join('');
const styles = (fake: FakeContext) => fake.calls.filter(c => c.op === 'set:fillStyle' || c.op === 'set:strokeStyle').map(c => c.args[0]);

describe('盒子贴图画家', () => {
  it.each(NAMES)('%s：save / restore 成对，画完绘图状态回到默认，只在自己的尺寸里画', name => {
    for (const tier of BOX_TIERS) {
      const fake = paint(name, tier, ORANGE);
      expectHygiene(fake);
      const [w, h] = TEXTURE_SIZE[name];
      // 开头先裁到自己的尺寸
      expect(fake.calls.slice(0, 4).map(c => c.op)).toEqual(['save', 'beginPath', 'rect', 'clip']);
      expect(fake.calls[2]!.args).toEqual([0, 0, w, h]);
    }
  });

  it('普通盒正面：大问号、「普通盒」、系列名 · 萌爪卡盒；腰封用系列主色，徽章用系列深色', () => {
    for (const s of ALL) {
      const fake = fakeContext();
      paintBasicFront(fake.ctx, s);
      expect(fake.texts()).toEqual(['?', '普通盒', `${s.name} · ${BRAND}`]);
      expect(styles(fake)).toEqual(expect.arrayContaining([s.color, s.colorDark]));
    }
  });

  it('普通盒盖侧：品牌名「萌爪卡盒 · MENGZHUA KAHE」逐字画（带字间距）', () => {
    const fake = fakeContext();
    paintBasicLidSide(fake.ctx, ORANGE);
    expect(joined(fake)).toBe(`${BRAND} · ${BRAND_LATIN}`);
    expect(fake.texts().length).toBe([...`${BRAND} · ${BRAND_LATIN}`].length);
    expect(styles(fake)[0]).toBe(ORANGE.colorDark);
  });

  it('精品盒、豪华盒徽章印「精品盒」「豪华盒」和系列名', () => {
    for (const s of ALL) {
      expect(paint('premiumEmblem', 'premium', s).texts()).toEqual(['?', '精品盒', `${s.name} · ${BRAND}`]);
      expect(paint('deluxeEmblem', 'deluxe', s).texts()).toEqual(['豪华盒', `${s.name} · ${BRAND}`]);
    }
  });

  it('所有贴图都不再出现原型的占位品牌「萌宠盲盒 / PET BOX」', () => {
    for (const name of NAMES) for (const tier of BOX_TIERS) {
      const text = joined(paint(name, tier, ORANGE));
      expect(text).not.toMatch(/萌宠|PET/);
    }
  });

  it('光点、光柱、镭射、精品盒盒身不画字', () => {
    for (const name of ['spark', 'beam', 'holo', 'premiumBody', 'basicSide'] as const) {
      const texts = paint(name, 'basic', ORANGE).texts();
      expect(texts.every(t => t === '?'), name).toBe(true);
    }
    expect(paint('holo', 'basic', ORANGE).texts()).toEqual([]);
  });

  it('镭射的亮点用固定种子：画两次完全一样', () => {
    expect(JSON.stringify(paint('holo', 'basic', ORANGE).calls)).toBe(JSON.stringify(paint('holo', 'basic', RAGDOLL).calls));
    expect(paint('holo', 'basic', ORANGE).calls.filter(c => c.op === 'arc').length).toBe(60);
  });

  it('SERIES_TEXTURES 正好列出随系列变的贴图：换系列时只有它们（和 2D 降级的盒子）画得不一样', () => {
    const bySeries = new Set(Object.values(SERIES_TEXTURES).flat());
    for (const name of NAMES) {
      const calls = (s: OpeningSeries) => JSON.stringify(paint(name, 'basic', s).calls);
      expect(calls(ORANGE) !== calls(RAGDOLL), name).toBe(name === 'fallbackBox' || bySeries.has(name));
    }
    // 每档只列自己的贴图
    expect(SERIES_TEXTURES).toEqual({
      basic: ['basicFront', 'basicSide', 'basicLidTop', 'basicLidSide'],
      premium: ['premiumEmblem'],
      deluxe: ['deluxeEmblem'],
    });
  });

  it('2D 降级的盒子：每档拼出自己的盒面，写着档位名和系列名', () => {
    const TIER_NAME: Record<BoxTier, string> = { basic: '普通盒', premium: '精品盒', deluxe: '豪华盒' };
    for (const tier of BOX_TIERS) {
      for (const s of ALL) {
        const fake = fakeContext();
        paintFallbackBox(fake.ctx, tier, s);
        expectHygiene(fake);
        expect(fake.texts()).toEqual(expect.arrayContaining([TIER_NAME[tier], `${s.name} · ${BRAND}`]));
      }
    }
    // 普通盒的盖侧品牌也在
    expect(joined(paint('fallbackBox', 'basic', ORANGE))).toContain(`${BRAND} · ${BRAND_LATIN}`);
  });
});
