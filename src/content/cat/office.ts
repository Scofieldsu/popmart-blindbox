import { defineSeries } from '../define';

/** 喵喵上班族：美式粗描边卡通。图片第 7 阶段才有，缺图时走系列色占位 */
export const OFFICE = defineSeries(
  { id: 'cat-office', animalId: 'cat', name: '喵喵上班族', color: '#8E6CC8', colorDark: '#5F4396', tape: ['#D6C8EE', '#EBE3F7'], art: 'chibi', dir: 'assets/content/cat/office' },
  [
    [1, '挤地铁', '尾巴请往里收', 'n', '地铁'],
    [2, '咖啡续命', '再来一杯', 'n', '咖啡'],
    [3, 'PPT 汇报', '这一页是猫', 'r', '汇报'],
    [4, '摸鱼', '鱼在心里', 'n', '摸鱼'],
    [5, '键盘上睡觉', '键帽很暖和', 'n', '键盘'],
    [6, '加班超人', '披风是工牌', 'r', '超人'],
    [7, '午饭时间', '饭盒先打开', 'n', '午饭'],
    [8, '周五下班', '电梯等等我', 'r', '下班'],
    ['sp', '奶牛总裁', '会议取消，去睡觉', 'sp', '总裁'],
  ],
);
