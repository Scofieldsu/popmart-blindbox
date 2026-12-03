import { defineSeries } from '../define';

export const BRITISH = defineSeries(
  { id: 'cat-british', animalId: 'cat', name: '英短蓝猫系列', color: '#6F93C9', colorDark: '#476A9E', tape: ['#C9D8EE', '#E3ECF7'], art: 'photo', dir: 'assets/content/cat/british' },
  [
    [1, '抬头等零食', '有小鱼干吗？', 'n', '零食'],
    [2, '圆脸包子', '我只是脸圆', 'n', '包子'],
    [3, '戴围巾', '冬天也要时髦', 'r', '围巾'],
    [4, '打哈欠', '哈——困了', 'n', '哈欠'],
    [5, '趴桌看书', '学习使我快乐', 'n', '学霸'],
    [6, '舔爪子', '认真保养中', 'r', '爪爪'],
    [7, '罐头守卫', '罐头由我守护', 'n', '守卫'],
    [8, '胖胖坐', '坐得很稳', 'r', '胖胖'],
    ['sp', '蓝猫宇航员', '下一站是猫星', 'sp', '宇航员'],
  ],
);
