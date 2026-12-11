/** 宠物商店商品。价格和亲密度在 config/economy.ts（宠物设计文档 §5） */
export type Slot = 'head' | 'neck' | 'body';
export type ItemKind = 'wear' | 'toy' | 'snack';

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  /** 只有衣服有部位 */
  slot?: Slot;
  /** 专属装扮：主人的 seriesId。有这个字段的不出售 */
  exclusiveFor?: string;
}

export const ITEMS: readonly ItemDef[] = [
  { id: 'bow', name: '蝴蝶结', kind: 'wear', slot: 'head' },
  { id: 'beret', name: '贝雷帽', kind: 'wear', slot: 'head' },
  { id: 'strawberry-hat', name: '草莓帽', kind: 'wear', slot: 'head' },
  { id: 'duck-hat', name: '小黄鸭帽', kind: 'wear', slot: 'head' },
  { id: 'wizard-hat', name: '魔法帽', kind: 'wear', slot: 'head' },
  { id: 'bell-collar', name: '铃铛项圈', kind: 'wear', slot: 'neck' },
  { id: 'scarf', name: '条纹围巾', kind: 'wear', slot: 'neck' },
  { id: 'bowtie', name: '领结', kind: 'wear', slot: 'neck' },
  { id: 'pearls', name: '珍珠项链', kind: 'wear', slot: 'neck' },
  { id: 'sweater', name: '条纹毛衣', kind: 'wear', slot: 'body' },
  { id: 'raincoat', name: '小雨衣', kind: 'wear', slot: 'body' },
  { id: 'overalls', name: '背带裤', kind: 'wear', slot: 'body' },
  { id: 'cape', name: '超人披风', kind: 'wear', slot: 'body' },
  { id: 'yarn', name: '毛线球', kind: 'toy' },
  { id: 'wand', name: '逗猫棒', kind: 'toy' },
  { id: 'box', name: '纸箱', kind: 'toy' },
  { id: 'laser', name: '激光笔', kind: 'toy' },
  { id: 'tower', name: '猫爬架', kind: 'toy' },
  { id: 'fish', name: '小鱼干', kind: 'snack' },
  { id: 'stick', name: '猫条', kind: 'snack' },
  { id: 'freeze-dried', name: '冻干', kind: 'snack' },
  { id: 'can', name: '罐头', kind: 'snack' },
  { id: 'crown', name: '小国王王冠', kind: 'wear', slot: 'head', exclusiveFor: 'cat-orange' },
  { id: 'halo', name: '天使光环', kind: 'wear', slot: 'head', exclusiveFor: 'cat-ragdoll' },
  { id: 'astro-helmet', name: '宇航员头盔', kind: 'wear', slot: 'head', exclusiveFor: 'cat-british' },
  { id: 'top-hat', name: '魔术师礼帽', kind: 'wear', slot: 'head', exclusiveFor: 'cat-siamese' },
  { id: 'chef-hat', name: '主厨帽', kind: 'wear', slot: 'head', exclusiveFor: 'cat-sweets' },
  { id: 'bamboo-hat', name: '掌门斗笠', kind: 'wear', slot: 'head', exclusiveFor: 'cat-wuxia' },
  { id: 'tie', name: '总裁领带', kind: 'wear', slot: 'neck', exclusiveFor: 'cat-office' },
  { id: 'maine-crown', name: '森林王冠', kind: 'wear', slot: 'head', exclusiveFor: 'cat-maine' },
  { id: 'explorer-hat', name: '探险帽', kind: 'wear', slot: 'head', exclusiveFor: 'cat-abyssinian' },
  { id: 'moon-hat', name: '月亮帽', kind: 'wear', slot: 'head', exclusiveFor: 'cat-devon' },
  { id: 'shiba-scarf', name: '柴柴围巾', kind: 'wear', slot: 'neck', exclusiveFor: 'dog-shiba' },
  { id: 'corgi-cap', name: '冲锋帽', kind: 'wear', slot: 'head', exclusiveFor: 'dog-corgi' },
  { id: 'sun-hat', name: '太阳帽', kind: 'wear', slot: 'head', exclusiveFor: 'dog-golden' },
  { id: 'snow-hat', name: '雪花帽', kind: 'wear', slot: 'head', exclusiveFor: 'dog-husky' },
  { id: 'cloud-hat', name: '白云帽', kind: 'wear', slot: 'head', exclusiveFor: 'dog-samoyed' },
  { id: 'biscuit-hat', name: '饼干帽', kind: 'wear', slot: 'head', exclusiveFor: 'dog-bichon' },
  { id: 'disc-hat', name: '飞盘帽', kind: 'wear', slot: 'head', exclusiveFor: 'dog-border' },
  { id: 'bamboo-crown', name: '竹叶冠', kind: 'wear', slot: 'head', exclusiveFor: 'other-red-panda' },
  { id: 'ice-crown', name: '冰晶冠', kind: 'wear', slot: 'head', exclusiveFor: 'other-penguin' },
  { id: 'carrot-hat', name: '胡萝卜帽', kind: 'wear', slot: 'head', exclusiveFor: 'other-rabbit' },
  { id: 'seed-hat', name: '瓜子帽', kind: 'wear', slot: 'head', exclusiveFor: 'other-hamster' },
];

const byId = new Map(ITEMS.map(item => [item.id, item]));

export function getItem(id: string): ItemDef | undefined {
  return byId.get(id);
}

export function itemsOf(kind: ItemKind): ItemDef[] {
  return ITEMS.filter(item => item.kind === kind);
}

/** 能花钱买到的商品（专属装扮不卖） */
export function sellableItems(): ItemDef[] {
  return ITEMS.filter(item => item.exclusiveFor === undefined);
}
