import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RAINBOW, type Stops } from '../src/cards/paint/common';
import { PRISM_COLORS } from '../src/cards/paint/shine';
import { GOLD_EDGE } from '../src/cards/paint/treasure';

// Vitest 对 .css 的 ?raw 导入返回空串（css 处理默认关闭），所以直接读文件
const css = readFileSync(new URL('../src/cards/effects.css', import.meta.url), 'utf8');

const HEX = /#[0-9a-f]{6}/gi;
const colorsOf = (text: string): string[] => (text.match(HEX) ?? []).map(c => c.toUpperCase());

/** 某个选择器块里的 --mz-edge-colors 声明（CSS 里没写位置，浏览器会等距分布） */
function edgeColors(selector: string): string[] {
  const block = new RegExp(`${selector.replace('.', '\\.')}\\s*\\{([^}]*)\\}`).exec(css);
  const decl = block && /--mz-edge-colors:([^;]+);/.exec(block[1]!);
  if (!decl) throw new Error(`effects.css 里找不到 ${selector} 的 --mz-edge-colors`);
  return colorsOf(decl[1]!);
}

/** 画布上的色标：颜色，并确认位置是等距的，这样才和 CSS 省略位置的写法一致 */
function evenStops(stops: Stops): string[] {
  stops.forEach(([at], i) => expect(at).toBeCloseTo(i / (stops.length - 1), 10));
  return stops.map(([, c]) => c.toUpperCase());
}

describe('卡面画布和 effects.css 的配色一致', () => {
  it('读到了 effects.css', () => {
    expect(css).toContain('.mz-edge-rainbow');
  });

  it('隐藏款的彩虹边：.mz-edge-rainbow = RAINBOW', () => {
    expect(edgeColors('.mz-edge-rainbow')).toEqual(evenStops(RAINBOW));
  });

  it('至尊卡的金边：.mz-edge-gold = 画布上的彩虹金外圈', () => {
    expect(edgeColors('.mz-edge-gold')).toEqual(evenStops(GOLD_EDGE));
  });

  it('闪耀版折射纹：.mz-prizm 的锥形色带 = PRISM_COLORS，每条 6°', () => {
    const block = /\.mz-prizm\s*\{([^}]*)\}/.exec(css);
    const conic = block && /repeating-conic-gradient\(([^;]+?)\);/.exec(block[1]!);
    if (!conic) throw new Error('effects.css 里找不到 .mz-prizm 的 repeating-conic-gradient');
    expect(colorsOf(conic[1]!)).toEqual([...PRISM_COLORS].map(c => c.toUpperCase()));
    const bands = [...conic[1]!.matchAll(/#[0-9a-f]{6}\s+(\d+)deg\s+(\d+)deg/gi)].map(m => [Number(m[1]), Number(m[2])]);
    expect(bands).toEqual(PRISM_COLORS.map((_, i) => [i * 6, (i + 1) * 6]));
  });
});
