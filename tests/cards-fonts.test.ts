import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CARD_FONT_TIMEOUT_MS, FONT_FILES, FONT_STACK, canvasFont, waitForCardFonts } from '../src/cards/fonts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('卡面字体', () => {
  it('canvasFont 拼出 canvas 字体串，楷体和毛笔字把第 7 阶段的子集字体排在最前', () => {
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

  it('登记楷体 Regular / Medium 和毛笔，文件都在', () => {
    expect(FONT_FILES).toEqual([
      { family: 'LXGW WenKai', url: 'assets/fonts/lxgw-wenkai-regular.woff2', weight: '400' },
      { family: 'LXGW WenKai', url: 'assets/fonts/lxgw-wenkai-medium.woff2', weight: '700' },
      { family: 'Ma Shan Zheng', url: 'assets/fonts/ma-shan-zheng.woff2', weight: '400' },
      { family: 'Ma Shan Zheng', url: 'assets/fonts/ma-shan-zheng.woff2', weight: '700' },
    ]);
    for (const f of FONT_FILES) expect(existsSync(`public/${f.url}`), f.url).toBe(true);
  });

  it('字体一直加载不完时，到点就继续，不挂起', async () => {
    vi.resetModules();
    vi.useFakeTimers();
    class FontFace {
      load(): Promise<FontFace> {
        return new Promise(() => {});
      }
    }
    vi.stubGlobal('FontFace', FontFace);
    vi.stubGlobal('document', { fonts: { add() {}, load: () => new Promise(() => {}) } });
    const fonts = await import('../src/cards/fonts');
    let settled = false;
    const pending = fonts.waitForCardFonts().then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(fonts.CARD_FONT_TIMEOUT_MS - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(settled).toBe(true);
  });

  it('字体很快就绪时不用等满超时', async () => {
    vi.resetModules();
    class FontFace {
      load(): Promise<FontFace> {
        return Promise.resolve(this);
      }
    }
    vi.stubGlobal('FontFace', FontFace);
    vi.stubGlobal('document', { fonts: { add() {}, load: () => Promise.resolve([]) } });
    const { waitForCardFonts: wait } = await import('../src/cards/fonts');
    await expect(wait()).resolves.toBeUndefined();
    expect(CARD_FONT_TIMEOUT_MS).toBe(4000);
  });
});
