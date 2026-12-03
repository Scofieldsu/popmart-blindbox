import { defineSeries } from '../define';

export const ORANGE = defineSeries(
  { id: 'cat-orange', animalId: 'cat', name: '橘猫系列', color: '#F29340', colorDark: '#B8621F', tape: ['#FBD3AE', '#FDE7D2'], art: 'photo', dir: 'assets/content/cat/orange' },
  [
    [1, '揣手面包', '今天也不想动', 'n', '面包'],
    [2, '歪头杀', '你在说什么喵？', 'n', '歪歪'],
    [3, '粉肉垫击掌', '给你摸一下下', 'r', '粉肉垫'],
    [4, '伸懒腰', '伸——到天边', 'n', '懒懒'],
    [5, '抱鱼睡', '梦里全是小鱼', 'r', '抱抱'],
    [6, '毛线球', '这个球是我的', 'n', '球球'],
    [7, '晒太阳', '充电中，勿扰', 'n', '暖暖'],
    [8, '翻肚皮', '只许摸一下', 'r', '肚肚'],
    ['sp', '橘猫小国王', '整个猫窝都是朕的', 'sp', '小国王'],
  ],
);
