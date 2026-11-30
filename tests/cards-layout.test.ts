import { describe, expect, it } from 'vitest';
import { EDITIONS, VARIANTS, type Rarity } from '../src/content/types';
import {
  CARD_H, CARD_W, FRAMES, LOCKED_EFFECTS, backEffects, backLayout, coverCrop, effectsOf, frameOf, gradientLine,
  layoutOf, maskHole, pctRadius, pctRect, type Rect,
} from '../src/cards/layout';

const RARITIES: Rarity[] = ['n', 'r', 'sp'];
const inside = (r: Rect) => r.x >= 0 && r.y >= 0 && r.x + r.w <= CARD_W + 1e-9 && r.y + r.h <= CARD_H + 1e-9;
const expectLine = (l: { x0: number; y0: number; x1: number; y1: number }, e: [number, number, number, number]) => {
  [l.x0, l.y0, l.x1, l.y1].forEach((v, i) => expect(v).toBeCloseTo(e[i]!));
};

describe('卡框', () => {
  it('日常版按稀有度选卡框，其他变体各用自己的卡框', () => {
    expect(RARITIES.map(r => frameOf('daily', r))).toEqual(['polaroid', 'rare', 'hidden']);
    for (const v of VARIANTS.filter(x => x !== 'daily')) {
      for (const r of RARITIES) expect(frameOf(v, r)).toBe(v);
    }
  });

  it('卡面 600×840（5:7），各窗口都在卡内，照片窗左右居中', () => {
    expect(CARD_W / CARD_H).toBeCloseTo(5 / 7);
    for (const f of FRAMES) {
      const l = layoutOf(f);
      for (const r of [l.photo, l.plate, l.fur, l.sticker]) if (r) expect(inside(r)).toBe(true);
      expect(l.photo!.x + l.photo!.w / 2).toBeCloseTo(CARD_W / 2);
      expect(l.radius).toBeGreaterThan(0);
    }
  });

  it('只有毛毛卡和至尊有毛发窗，只有签名卡和至尊有签名贴纸，都在照片下方', () => {
    const withFur = FRAMES.filter(f => layoutOf(f).fur);
    const withSticker = FRAMES.filter(f => layoutOf(f).sticker);
    expect(withFur).toEqual(['tr_fur', 'tr_one']);
    expect(withSticker).toEqual(['tr_auto', 'tr_one']);
    for (const f of new Set([...withFur, ...withSticker])) {
      const l = layoutOf(f);
      for (const r of [l.fur, l.sticker]) if (r) expect(r.y).toBeGreaterThanOrEqual(l.photo!.y + l.photo!.h);
    }
  });

  it('卡背圆角和同版本同稀有度的正面一致，卡背没有照片窗', () => {
    expect(backLayout('daily', 'n').radius).toBe(layoutOf('polaroid').radius);
    expect(backLayout('daily', 'r').radius).toBe(layoutOf('rare').radius);
    expect(backLayout('daily', 'sp').radius).toBe(layoutOf('hidden').radius);
    expect(backLayout('shine', 'sp').radius).toBe(layoutOf('shine_gold').radius);
    expect(backLayout('treasure', 'n').radius).toBe(layoutOf('tr_one').radius);
    expect(backLayout('treasure', 'n').photo).toBeNull();
  });
});

describe('效果层', () => {
  it('按设计文档 4.5 节分配效果层', () => {
    for (const f of FRAMES) expect(effectsOf(f).glare).toBe(true);
    expect(FRAMES.filter(f => effectsOf(f).holo > 0)).toEqual(['rare', 'hidden', 'tr_one']);
    expect(effectsOf('rare').holo).toBeLessThan(effectsOf('hidden').holo);
    expect(FRAMES.filter(f => effectsOf(f).prizm > 0)).toEqual(['shine_silver', 'shine_gold']);
    expect(FRAMES.filter(f => effectsOf(f).fur)).toEqual(['tr_fur', 'tr_one']);
    expect(FRAMES.filter(f => effectsOf(f).sticker)).toEqual(['tr_auto', 'tr_one']);
    expect(FRAMES.filter(f => effectsOf(f).shimmer)).toEqual(['shine_gold', 'tr_base', 'tr_fur', 'tr_auto', 'tr_one']);
    expect(FRAMES.filter(f => effectsOf(f).thick)).toEqual(['tr_base', 'tr_fur', 'tr_auto', 'tr_one']);
    expect(FRAMES.filter(f => effectsOf(f).edge)).toEqual(['hidden', 'tr_one']);
    expect(LOCKED_EFFECTS.pulse).toBe(true);
    expect(LOCKED_EFFECTS.edge?.palette).toBe('rainbow');
    expect(EDITIONS.map(e => backEffects(e).thick)).toEqual([false, false, true]);
  });
});

describe('几何换算', () => {
  it('gradientLine 同 CSS linear-gradient 的角度（0deg 朝上，顺时针）', () => {
    expectLine(gradientLine(180, { x: 0, y: 0, w: 100, h: 200 }), [50, 0, 50, 200]);
    expectLine(gradientLine(90, { x: 0, y: 0, w: 100, h: 200 }), [0, 100, 100, 100]);
    expectLine(gradientLine(135, { x: 0, y: 0, w: 100, h: 100 }), [0, 0, 100, 100]);
  });

  it('coverCrop 同 object-fit: cover，居中裁切', () => {
    const c = coverCrop(768, 1024, 516, 588);
    expect(c.sx).toBeCloseTo(0);
    expect(c.sw).toBeCloseTo(768);
    expect(c.sh).toBeCloseTo(875.163, 2);
    expect(c.sy).toBeCloseTo(74.419, 2);
    expect(coverCrop(800, 400, 200, 200)).toEqual({ sx: 200, sy: 0, sw: 400, sh: 400 });
  });

  it('pctRect / pctRadius 把卡面像素换成 CSS 百分比', () => {
    expect(pctRect({ x: 42, y: 84, w: 516, h: 420 })).toEqual({ left: '7%', top: '10%', width: '86%', height: '50%' });
    expect(pctRadius(30)).toBe('5% / 3.571%');
    expect(pctRadius(16, { x: 0, y: 0, w: 200, h: 100 })).toBe('8% / 16%');
  });

  it('maskHole 算出在整卡遮罩上挖洞用的 mask-size / mask-position', () => {
    expect(maskHole({ x: 42, y: 84, w: 516, h: 420 })).toEqual({ size: '86% 50%', position: '50% 20%' });
    expect(maskHole({ x: 0, y: 0, w: 600, h: 840 })).toEqual({ size: '100% 100%', position: '0% 0%' });
  });
});
