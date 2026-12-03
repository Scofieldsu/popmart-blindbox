import { defineSeries } from '../define';

export const RAGDOLL = defineSeries(
  { id: 'cat-ragdoll', animalId: 'cat', name: '布偶猫系列', color: '#E58DB0', colorDark: '#B85C82', tape: ['#F7C9DA', '#FBE3EC'], art: 'photo', dir: 'assets/content/cat/ragdoll' },
  [
    [1, '纸箱探头', '这个箱子归我了', 'n', '箱箱'],
    [2, '蓝眼凝视', '看我的眼睛', 'n', '蓝蓝'],
    [3, '毛毛围脖', '天生自带围巾', 'r', '毛毛'],
    [4, '抱抱玩偶', '抱紧就不怕', 'n', '抱抱'],
    [5, '窗边发呆', '在想晚饭吃什么', 'n', '呆呆'],
    [6, '蝴蝶结公主', '今天也是小公主', 'r', '公主'],
    [7, '洗脸脸', '要干干净净', 'n', '洗洗'],
    [8, '云朵床', '软乎乎的一天', 'r', '云云'],
    ['sp', '布偶小天使', '偷偷下凡来看你', 'sp', '小天使'],
  ],
);
