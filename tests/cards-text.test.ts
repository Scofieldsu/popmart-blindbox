import { describe, expect, it } from 'vitest';
import { getStyle } from '../src/content';
import { EDITIONS, VARIANTS, editionOf } from '../src/content/types';
import { EDITION_NAME, RARITY_BADGE, VARIANT_NAME, fitText, formatSerial, styleNoLabel, type Measure } from '../src/cards/text';

const measure: Measure = (t, size) => [...t].length * size;

describe('卡面文字', () => {
  it('稀有度徽标、版本名和变体名', () => {
    expect(RARITY_BADGE).toEqual({ n: '★ 普通', r: '★★ 稀有', sp: '✦ 隐藏' });
    expect(EDITIONS.map(e => EDITION_NAME[e])).toEqual(['日常版', '闪耀版', '珍藏版']);
    for (const v of VARIANTS) expect(VARIANT_NAME[v].startsWith(EDITION_NAME[editionOf(v)])).toBe(true);
  });

  it('款式编号：常规款 No.01，隐藏款显示「隐藏款」', () => {
    expect(styleNoLabel(getStyle('cat-orange-01')!.style)).toBe('No.01');
    expect(styleNoLabel(getStyle('cat-ragdoll-08')!.style)).toBe('No.08');
    expect(styleNoLabel(getStyle('cat-orange-sp')!.style)).toBe('隐藏款');
  });

  it('收藏编号按上限补零，至尊固定 1 / 1，没有编号的变体返回 null', () => {
    expect(formatSerial('shine_gold', 23)).toBe('23/50');
    expect(formatSerial('shine_gold', 7)).toBe('07/50');
    expect(formatSerial('tr_fur', 8)).toBe('08/25');
    expect(formatSerial('tr_auto', 25)).toBe('25/25');
    expect(formatSerial('tr_one', 1)).toBe('1 / 1');
    expect(formatSerial('tr_one', undefined)).toBe('1 / 1');
    expect(formatSerial('shine_gold', undefined)).toBeNull();
    expect(formatSerial('shine_silver', undefined)).toBeNull();
    expect(formatSerial('daily', 3)).toBeNull();
    expect(formatSerial('tr_base', undefined)).toBeNull();
  });

  it('放得下时原样返回', () => {
    expect(fitText(measure, '揣手面包', 480, 60, 40)).toEqual({ text: '揣手面包', size: 60 });
  });

  it('放不下时按 1px 缩小字号', () => {
    expect(fitText(measure, '暹罗小魔术师呀', 300, 60, 30)).toEqual({ text: '暹罗小魔术师呀', size: 42 });
  });

  it('缩到最小字号还放不下就截断加省略号', () => {
    expect(fitText(measure, '一二三四五六七八九十', 100, 20, 16)).toEqual({ text: '一二三四五…', size: 16 });
  });
});
