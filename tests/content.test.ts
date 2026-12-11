import { describe, expect, it } from 'vitest';
import { ANIMALS, ITEMS, PETS, SERIES, editionOf, getItem, getPet, getSeries, getStyle, sellableItems, seriesOfAnimal } from '../src/content';
import { ECONOMY } from '../src/config/economy';

describe('内容数据', () => {
  it('第一季是 4 个写实猫系列加 3 个 Q 版系列，Q 版排在后面', () => {
    expect(SERIES.slice(0, 7).map(s => s.id)).toEqual(['cat-orange', 'cat-ragdoll', 'cat-british', 'cat-siamese', 'cat-sweets', 'cat-wuxia', 'cat-office']);
    expect(seriesOfAnimal('cat')).toHaveLength(10);
    expect(seriesOfAnimal('dog')).toHaveLength(7);
    expect(seriesOfAnimal('other')).toHaveLength(4);
    expect(SERIES.slice(0, 7).filter(s => s.art === 'photo').map(s => s.id)).toEqual(['cat-orange', 'cat-ragdoll', 'cat-british', 'cat-siamese']);
    expect(SERIES.slice(0, 7).filter(s => s.art === 'chibi').map(s => s.id)).toEqual(['cat-sweets', 'cat-wuxia', 'cat-office']);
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
    expect(new Set(ids).size).toBe(189);
    for (const id of ids) expect(getStyle(id)?.style.id).toBe(id);
  });

  it('已上线款式 id 快照：改名或下架必须写存档迁移（校验会拒绝未知款式）', () => {
    const expected = ['orange', 'ragdoll', 'british', 'siamese', 'sweets', 'wuxia', 'office'].flatMap(name =>
      ['01', '02', '03', '04', '05', '06', '07', '08', 'sp'].map(key => `cat-${name}-${key}`));
    expect(expected).toHaveLength(63);
    expect(SERIES.slice(0, 7).flatMap(s => s.styles.map(x => x.id))).toEqual(expected);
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

  it('Q 版系列的图片路径按目录规则生成（还没画的记在 content-src/pending.json）', () => {
    expect(getStyle('cat-sweets-01')!.style.image).toBe('assets/content/cat/sweets/01.webp');
    expect(getSeries('cat-wuxia')!.furImage).toBe('assets/content/cat/wuxia/fur.webp');
    expect(getSeries('cat-office')!.art).toBe('chibi');
  });
});

describe('宠物和商店数据', () => {
  it('每个系列一只宠物，品种不重复，默认名和专属装扮对得上', () => {
    expect(PETS.map(p => p.seriesId)).toEqual(SERIES.map(s => s.id));
    expect(new Set(PETS.map(p => p.breed)).size).toBe(PETS.length);
    for (const pet of PETS) {
      expect(getPet(pet.seriesId)).toBe(pet);
      expect(pet.defaultName.length).toBeGreaterThan(0);
      const item = getItem(pet.exclusiveItem);
      expect(item?.exclusiveFor).toBe(pet.seriesId);
      expect(item?.kind).toBe('wear');
    }
  });

  it('商品 id 不重复；衣服都有部位；专属装扮不标价', () => {
    expect(new Set(ITEMS.map(item => item.id)).size).toBe(ITEMS.length);
    for (const item of ITEMS) {
      if (item.kind === 'wear') expect(['head', 'neck', 'body']).toContain(item.slot);
      else expect(item.slot).toBeUndefined();
    }
    for (const item of ITEMS.filter(item => item.exclusiveFor)) {
      expect(ECONOMY.shop.price[item.id]).toBeUndefined();
      expect(getPet(item.exclusiveFor!)).toBeTruthy();
    }
  });

  it('每件可出售的商品都有价格；玩具和零食都有亲密度', () => {
    for (const item of sellableItems()) {
      expect(ECONOMY.shop.price[item.id]).toBeGreaterThan(0);
      if (item.kind === 'toy') expect(ECONOMY.shop.toyAffinity[item.id]).toBeGreaterThan(0);
      if (item.kind === 'snack') expect(ECONOMY.shop.snackAffinity[item.id]).toBeGreaterThan(0);
    }
    expect(ECONOMY.shop.maxPerPurchase).toBe(99);
    expect(ECONOMY.shop.maxSnackStock).toBe(999);
    expect(ECONOMY.pets.levelThresholds).toEqual([40, 120, 240, 400, 600, 850, 1150, 1500, 2000]);
  });
});
