import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import { paintHidden, paintPolaroid, paintRare } from '../src/cards/paint/daily';
import { placeholderPalette } from '../src/cards/paint/photo';
import { fakeImage, fakeTarget, paintInput } from './canvas-fake';

const count = (list: string[], text: string) => list.filter(t => t === text).length;

describe('日常版卡框', () => {
  it('缺图占位配色：系列色渐变底、白字', () => {
    expect(placeholderPalette(getSeries('cat-orange')!)).toEqual({
      top: '#F8C496', bottom: '#F29340', text: '#FFFFFF', paw: 'rgba(255, 255, 255, 0.18)', shadow: 'rgba(184, 98, 31, 0.55)',
    });
  });

  it('拍立得：画照片、名字、台词、系列编号和稀有度贴纸', () => {
    const photo = fakeImage();
    const { target, face } = fakeTarget();
    paintPolaroid(target, paintInput('cat-orange-01', 'daily', undefined, { photo }));
    expect(face.images()).toEqual([photo.source]);
    expect(face.texts()).toEqual(expect.arrayContaining(['揣手面包', '今天也不想动', '橘猫系列 · No.01', '★ 普通']));
    expect(count(face.texts(), '揣手面包')).toBe(1);
  });

  it('拍立得缺图：照片窗画系列色占位和款式名，不画图片', () => {
    const { target, face } = fakeTarget();
    paintPolaroid(target, paintInput('cat-siamese-01', 'daily'));
    expect(face.images()).toEqual([]);
    expect(count(face.texts(), '小煤球脸')).toBe(2);
  });

  it('收藏闪卡：顶栏系列名和编号、白色名牌、RARE 斜带', () => {
    const photo = fakeImage();
    const { target, face } = fakeTarget();
    paintRare(target, paintInput('cat-orange-03', 'daily', undefined, { photo }));
    expect(face.images()).toEqual([photo.source]);
    expect(face.texts()).toEqual(expect.arrayContaining(['橘猫系列', 'No.03', '粉肉垫击掌', '给你摸一下下', '★★ 稀有']));
    expect(face.texts().join('')).toContain('RARE');
  });

  it('隐藏款：两枚小标签、毛玻璃名牌（照片再画一次做模糊底）', () => {
    const photo = fakeImage();
    const { target, face } = fakeTarget();
    paintHidden(target, paintInput('cat-orange-sp', 'daily', undefined, { photo }));
    expect(face.images()).toEqual([photo.source, photo.source]);
    expect(face.texts()).toEqual(expect.arrayContaining(['橘猫系列', '隐藏款', '橘猫小国王', '整个猫窝都是朕的', '✦ 隐藏']));
    expect(face.calls).toContainEqual({ op: 'set:filter', args: ['blur(24px)'] });
  });

  it('隐藏款缺图也能画，名牌下面是模糊的占位底', () => {
    const { target, face } = fakeTarget();
    paintHidden(target, paintInput('cat-siamese-sp', 'daily'));
    expect(face.images()).toEqual([]);
    expect(count(face.texts(), '暹罗小魔术师')).toBe(3);
  });
});
