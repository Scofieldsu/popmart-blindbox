import { describe, expect, it } from 'vitest';
import { ANIMALS, SERIES, editionOf, getSeries, getStyle, seriesOfAnimal } from '../src/content';

describe('内容数据', () => {
  it('第一季是 4 个猫系列', () => {
    expect(SERIES.map(s => s.id)).toEqual(['cat-orange', 'cat-ragdoll', 'cat-british', 'cat-siamese']);
    expect(seriesOfAnimal('cat')).toHaveLength(4);
    expect(seriesOfAnimal('dog')).toHaveLength(0);
  });

  for (const s of SERIES) {
    it(`${s.id} 是 5 普通 + 3 稀有 + 1 隐藏，编号 1–9`, () => {
      const count = (r: string) => s.styles.filter(x => x.rarity === r).length;
      expect(s.styles).toHaveLength(9);
      expect(count('n')).toBe(5);
      expect(count('r')).toBe(3);
      expect(count('sp')).toBe(1);
      expect(s.styles.map(x => x.no)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(s.styles[8]!.rarity).toBe('sp');
    });

    it(`${s.id} 属于已上线动物，颜色合法`, () => {
      expect(ANIMALS.find(a => a.id === s.animalId)?.status).toBe('live');
      for (const c of [s.color, s.colorDark, ...s.tape]) expect(c).toMatch(/^#[0-9A-F]{6}$/);
    });
  }

  it('款式 id 全局唯一且都能查到', () => {
    const ids = SERIES.flatMap(s => s.styles.map(x => x.id));
    expect(new Set(ids).size).toBe(36);
    for (const id of ids) expect(getStyle(id)?.style.id).toBe(id);
  });

  it('已上线款式 id 快照：改名或下架必须写存档迁移（校验会拒绝未知款式）', () => {
    const expected = ['orange', 'ragdoll', 'british', 'siamese'].flatMap(name =>
      ['01', '02', '03', '04', '05', '06', '07', '08', 'sp'].map(key => `cat-${name}-${key}`));
    expect(expected).toHaveLength(36);
    expect(SERIES.flatMap(s => s.styles.map(x => x.id))).toEqual(expected);
  });

  it('签名名字 1–3 个字，文案非空', () => {
    for (const s of SERIES) for (const x of s.styles) {
      expect([...x.signName].length).toBeGreaterThanOrEqual(1);
      expect([...x.signName].length).toBeLessThanOrEqual(3);
      expect(x.name.length).toBeGreaterThan(0);
      expect(x.quote.length).toBeGreaterThan(0);
    }
  });

  it('图片路径按内容目录规则生成', () => {
    expect(getStyle('cat-orange-01')!.style.image).toBe('assets/content/cat/orange/01.webp');
    expect(getStyle('cat-orange-sp')!.style.image).toBe('assets/content/cat/orange/sp.webp');
    expect(getSeries('cat-orange')!.furImage).toBe('assets/content/cat/orange/fur.webp');
    expect(getStyle('cat-orange-sp')!.series.id).toBe('cat-orange');
  });

  it('变体换算成版本', () => {
    expect(editionOf('daily')).toBe('daily');
    expect(editionOf('shine_silver')).toBe('shine');
    expect(editionOf('shine_gold')).toBe('shine');
    expect(editionOf('tr_base')).toBe('treasure');
    expect(editionOf('tr_one')).toBe('treasure');
  });

  it('查不到的 id 返回 undefined', () => {
    expect(getSeries('cat-nope')).toBeUndefined();
    expect(getStyle('cat-orange-99')).toBeUndefined();
  });
});
