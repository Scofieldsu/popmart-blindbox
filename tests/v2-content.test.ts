import { describe, expect, it } from 'vitest';
import { ANIMALS, SERIES, V2_SERIES } from '../src/content';

describe('第二版系列清单', () => {
  it('包含已选定的 14 个系列，分类和画风正确', () => {
    expect(V2_SERIES.map(s => s.id)).toEqual([
      'cat-maine', 'cat-abyssinian', 'cat-devon',
      'dog-shiba', 'dog-corgi', 'dog-golden', 'dog-husky',
      'dog-samoyed', 'dog-bichon', 'dog-border',
      'other-red-panda', 'other-penguin', 'other-rabbit', 'other-hamster',
    ]);
    expect(V2_SERIES.filter(s => s.animalId === 'cat')).toHaveLength(3);
    expect(V2_SERIES.filter(s => s.animalId === 'dog')).toHaveLength(7);
    expect(V2_SERIES.filter(s => s.animalId === 'other')).toHaveLength(4);
    expect(V2_SERIES.filter(s => s.art === 'chibi').map(s => s.id)).toEqual(['dog-samoyed', 'dog-bichon', 'dog-border']);
    expect(ANIMALS.find(a => a.id === 'other')?.name).toBe('其他宠物');
  });

  it('每个系列预留九款且不占用第一版存档 ID', () => {
    const firstIds = new Set(SERIES.slice(0, 7).flatMap(s => s.styles.map(st => st.id)));
    for (const series of V2_SERIES) {
      expect(series.styles).toHaveLength(9);
      expect(series.styles.filter(st => st.rarity === 'n')).toHaveLength(5);
      expect(series.styles.filter(st => st.rarity === 'r')).toHaveLength(3);
      expect(series.styles.filter(st => st.rarity === 'sp')).toHaveLength(1);
      for (const style of series.styles) expect(firstIds.has(style.id)).toBe(false);
    }
  });
});
