/** 每个系列一只宠物。id 用所属系列的 id（宠物设计文档 §4.1） */
export type BreedId = 'orange' | 'ragdoll' | 'british' | 'siamese' | 'calico' | 'lihua' | 'tuxedo'
  | 'maine' | 'abyssinian' | 'devon' | 'shiba' | 'corgi' | 'golden' | 'husky'
  | 'samoyed' | 'bichon' | 'border' | 'red-panda' | 'penguin' | 'rabbit' | 'hamster';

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
  { seriesId: 'cat-maine', breed: 'maine', defaultName: '大尾巴', exclusiveItem: 'maine-crown' },
  { seriesId: 'cat-abyssinian', breed: 'abyssinian', defaultName: '阿比', exclusiveItem: 'explorer-hat' },
  { seriesId: 'cat-devon', breed: 'devon', defaultName: '卷卷', exclusiveItem: 'moon-hat' },
  { seriesId: 'dog-shiba', breed: 'shiba', defaultName: '柴柴', exclusiveItem: 'shiba-scarf' },
  { seriesId: 'dog-corgi', breed: 'corgi', defaultName: '短短', exclusiveItem: 'corgi-cap' },
  { seriesId: 'dog-golden', breed: 'golden', defaultName: '暖暖', exclusiveItem: 'sun-hat' },
  { seriesId: 'dog-husky', breed: 'husky', defaultName: '雪团', exclusiveItem: 'snow-hat' },
  { seriesId: 'dog-samoyed', breed: 'samoyed', defaultName: '云朵', exclusiveItem: 'cloud-hat' },
  { seriesId: 'dog-bichon', breed: 'bichon', defaultName: '奶油', exclusiveItem: 'biscuit-hat' },
  { seriesId: 'dog-border', breed: 'border', defaultName: '小聪', exclusiveItem: 'disc-hat' },
  { seriesId: 'other-red-panda', breed: 'red-panda', defaultName: '红豆', exclusiveItem: 'bamboo-crown' },
  { seriesId: 'other-penguin', breed: 'penguin', defaultName: '冰冰', exclusiveItem: 'ice-crown' },
  { seriesId: 'other-rabbit', breed: 'rabbit', defaultName: '跳跳', exclusiveItem: 'carrot-hat' },
  { seriesId: 'other-hamster', breed: 'hamster', defaultName: '瓜子', exclusiveItem: 'seed-hat' },
];

const bySeries = new Map(PETS.map(p => [p.seriesId, p]));

export function getPet(seriesId: string): PetDef | undefined {
  return bySeries.get(seriesId);
}
