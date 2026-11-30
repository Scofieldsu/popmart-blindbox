import { describe, expect, it } from 'vitest';
import { FONT_STACK, canvasFont, waitForCardFonts } from '../src/cards/fonts';

describe('卡面字体', () => {
  it('canvasFont 拼出 canvas 字体串，楷体和毛笔字把第 6 阶段的子集字体排在最前', () => {
    expect(canvasFont('kai', 57.5, 700)).toBe(`700 57.5px ${FONT_STACK.kai}`);
    expect(canvasFont('sans', 30)).toBe(`400 30px ${FONT_STACK.sans}`);
    expect(canvasFont('sans', 66, 900, true)).toBe(`italic 900 66px ${FONT_STACK.sans}`);
    expect(canvasFont('brush', 51.04)).toBe(`400 51px ${FONT_STACK.brush}`);
    expect(FONT_STACK.kai.startsWith('"LXGW WenKai"')).toBe(true);
    expect(FONT_STACK.brush.startsWith('"Ma Shan Zheng"')).toBe(true);
    for (const stack of Object.values(FONT_STACK)) expect(stack).toMatch(/(sans-serif|serif)$/);
  });

  it('没有 document（Vitest 的 node 环境）时 waitForCardFonts 直接完成', async () => {
    await expect(waitForCardFonts()).resolves.toBeUndefined();
  });
});
