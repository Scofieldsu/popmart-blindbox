/** 七只宠物。id 用所属系列的 id（宠物设计文档 §4.1） */
export type BreedId = 'orange' | 'ragdoll' | 'british' | 'siamese' | 'calico' | 'lihua' | 'tuxedo';

export interface PetDef {
  seriesId: string;
  breed: BreedId;
  defaultName: string;
  /** 10 级专属装扮的商品 id，不在商店出售 */
  exclusiveItem: string;
}

export const PETS: readonly PetDef[] = [
  { seriesId: 'cat-orange', breed: 'orange', defaultName: '橘子', exclusiveItem: 'crown' },
  { seriesId: 'cat-ragdoll', breed: 'ragdoll', defaultName: '雪球', exclusiveItem: 'halo' },
  { seriesId: 'cat-british', breed: 'british', defaultName: '蓝莓', exclusiveItem: 'astro-helmet' },
  { seriesId: 'cat-siamese', breed: 'siamese', defaultName: '可可', exclusiveItem: 'top-hat' },
  { seriesId: 'cat-sweets', breed: 'calico', defaultName: '团子', exclusiveItem: 'chef-hat' },
  { seriesId: 'cat-wuxia', breed: 'lihua', defaultName: '阿狸', exclusiveItem: 'bamboo-hat' },
  { seriesId: 'cat-office', breed: 'tuxedo', defaultName: '奥利奥', exclusiveItem: 'tie' },
];

const bySeries = new Map(PETS.map(p => [p.seriesId, p]));

export function getPet(seriesId: string): PetDef | undefined {
  return bySeries.get(seriesId);
}
