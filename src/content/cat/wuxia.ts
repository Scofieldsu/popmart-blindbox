import { defineSeries } from '../define';

/** 喵侠传：国风水墨 Q 版。图片第 7 阶段才有，缺图时走系列色占位 */
export const WUXIA = defineSeries(
  { id: 'cat-wuxia', animalId: 'cat', name: '喵侠传', color: '#C8553D', colorDark: '#8F3424', tape: ['#EFC4BA', '#F7E1DC'], art: 'chibi', dir: 'assets/content/cat/wuxia' },
  [
    [1, '竹林打坐', '心静自然喵', 'n', '竹林'],
    [2, '抱剑小侠', '剑比我还高', 'n', '小侠'],
    [3, '轻功踏荷', '叶子别沉', 'r', '踏荷'],
    [4, '啃包子', '走江湖也要吃饭', 'n', '包子'],
    [5, '斗笠少侠', '风大，帽先戴好', 'n', '斗笠'],
    [6, '醉拳', '没醉，是招式', 'r', '醉拳'],
    [7, '偷鱼大盗', '鱼是自己跳上来的', 'n', '偷鱼'],
    [8, '月下舞剑', '月亮看我表演', 'r', '舞剑'],
    ['sp', '狸花掌门', '掌门今天也想午睡', 'sp', '掌门'],
  ],
);
