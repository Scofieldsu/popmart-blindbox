import { defineSeries } from '../define';

export const SIAMESE = defineSeries(
  { id: 'cat-siamese', animalId: 'cat', name: '暹罗猫系列', color: '#8C6A54', colorDark: '#5E4434', tape: ['#DCCBBE', '#EEE4DC'], art: 'photo', dir: 'assets/content/cat/siamese' },
  [
    [1, '小煤球脸', '脸黑心不黑', 'n', '煤球'],
    [2, '蓝宝石眼', '眼睛会说话', 'n', '宝石'],
    [3, '傲娇回头', '哼，才没看你', 'r', '傲娇'],
    [4, '钻被窝', '被窝是我的城堡', 'n', '被窝'],
    [5, '踩奶', '踩踩更好睡', 'n', '踩踩'],
    [6, '毛衣小绅士', '请叫我绅士', 'r', '绅士'],
    [7, '好奇伸爪', '这是什么呀', 'n', '好奇'],
    [8, '优雅蹲坐', '优雅，永不过时', 'r', '优雅'],
    ['sp', '暹罗小魔术师', '变出一条小鱼', 'sp', '魔术师'],
  ],
);
