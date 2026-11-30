import { describe, expect, it } from 'vitest';
import { getSeries } from '../src/content';
import { paintHidden, paintPolaroid, paintRare } from '../src/cards/paint/daily';
import { paintFur, placeholderPalette } from '../src/cards/paint/photo';
import { DEFAULT_DRAWING_STATE, fakeContext, fakeImage, fakeTarget, paintInput, type Call, type FakeContext } from './canvas-fake';

const count = (list: string[], text: string) => list.filter(t => t === text).length;

/** 满足条件的调用在 calls 里的下标（按顺序） */
const indicesOf = (calls: Call[], pred: (c: Call) => boolean): number[] => calls.flatMap((c, i) => (pred(c) ? [i] : []));
const textIndices = (calls: Call[], text: string) => indicesOf(calls, c => c.op === 'fillText' && c.args[0] === text);
const setIndices = (calls: Call[], prop: string, value: unknown) => indicesOf(calls, c => c.op === 'set:' + prop && c.args[0] === value);

/** 画完之后：save / restore 成对、栈回到 0、绘图状态回到新画布的默认值 */
function expectHygiene(fake: FakeContext): void {
  const saves = fake.calls.filter(c => c.op === 'save').length;
  const restores = fake.calls.filter(c => c.op === 'restore').length;
  expect(saves).toBeGreaterThan(0);
  expect(restores).toBe(saves);
  expect(fake.depth()).toBe(0);
  expect(fake.drawState()).toEqual(DEFAULT_DRAWING_STATE);
}

/** 照片（或缺图占位）在名字、台词之前画好 */
function expectPhotoBeforeCaption(face: FakeContext, name: string, quote: string, withPhoto: boolean): void {
  const nameAt = textIndices(face.calls, name);
  const quoteAt = textIndices(face.calls, quote);
  expect(quoteAt).toHaveLength(1);
  if (withPhoto) {
    const imageAt = indicesOf(face.calls, c => c.op === 'drawImage')[0]!;
    expect(imageAt).toBeLessThan(nameAt[0]!);
    expect(imageAt).toBeLessThan(quoteAt[0]!);
  } else {
    // 缺图：占位里的款式名（第一次出现）之前先铺了爪印（隐藏款的毛玻璃底会再画一份占位，所以只看最早的爪印）；卡面上的名字在它之后、台词在最后
    const pawAt = indicesOf(face.calls, c => c.op === 'fill' && c.args[0] instanceof Path2D);
    expect(pawAt.length).toBeGreaterThan(0);
    expect(Math.min(...pawAt)).toBeLessThan(nameAt[0]!);
    expect(nameAt[0]!).toBeLessThan(nameAt[nameAt.length - 1]!);
    expect(nameAt[nameAt.length - 1]!).toBeLessThan(quoteAt[0]!);
  }
}

const FRAMES = [
  { label: '拍立得', paint: paintPolaroid, id: 'cat-orange-01', missingId: 'cat-siamese-01' },
  { label: '收藏闪卡', paint: paintRare, id: 'cat-orange-03', missingId: 'cat-siamese-03' },
  { label: '隐藏款', paint: paintHidden, id: 'cat-orange-sp', missingId: 'cat-siamese-sp' },
] as const;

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

describe('日常版卡框的画笔状态与绘制顺序', () => {
  for (const { label, paint, id, missingId } of FRAMES) {
    for (const withPhoto of [true, false]) {
      const input = () => paintInput(withPhoto ? id : missingId, 'daily', undefined, withPhoto ? { photo: fakeImage() } : {});

      it(label + (withPhoto ? '' : '缺图') + '：save/restore 成对，画完状态回到默认', () => {
        const { target, face } = fakeTarget();
        paint(target, input());
        expectHygiene(face);
      });

      it(label + (withPhoto ? '' : '缺图') + '：照片（占位）先于名字和台词', () => {
        const c = input();
        const { target, face } = fakeTarget();
        paint(target, c);
        expectPhotoBeforeCaption(face, c.style.name, c.style.quote, withPhoto);
      });
    }
  }

  it('收藏闪卡：RARE 斜带画在照片窗之后（有图）', () => {
    const { target, face } = fakeTarget();
    paintRare(target, paintInput('cat-orange-03', 'daily', undefined, { photo: fakeImage() }));
    const ribbonAt = indicesOf(face.calls, c => c.op === 'translate' && c.args[0] === 546 && c.args[1] === 148.5);
    expect(ribbonAt).toHaveLength(1);
    expect(indicesOf(face.calls, c => c.op === 'drawImage')[0]!).toBeLessThan(ribbonAt[0]!);
    expect(textIndices(face.calls, 'R')[0]!).toBeGreaterThan(ribbonAt[0]!);
  });

  it('收藏闪卡：RARE 斜带画在照片窗之后（缺图占位）', () => {
    const c = paintInput('cat-siamese-03', 'daily');
    const { target, face } = fakeTarget();
    paintRare(target, c);
    const ribbonAt = indicesOf(face.calls, x => x.op === 'translate' && x.args[0] === 546 && x.args[1] === 148.5);
    expect(ribbonAt).toHaveLength(1);
    // 占位里的款式名是第一次出现，之后才轮到斜带
    expect(textIndices(face.calls, c.style.name)[0]!).toBeLessThan(ribbonAt[0]!);
    expect(indicesOf(face.calls, x => x.op === 'drawImage')).toEqual([]);
  });

  it('隐藏款（有图）：毛玻璃名牌按 模糊 → 再画一次照片 → 关模糊 → 白色蒙层 的顺序', () => {
    const photo = fakeImage();
    const { target, face } = fakeTarget();
    paintHidden(target, paintInput('cat-orange-sp', 'daily', undefined, { photo }));
    const blurOn = setIndices(face.calls, 'filter', 'blur(24px)');
    expect(blurOn).toHaveLength(1);
    const blurOff = setIndices(face.calls, 'filter', 'none').filter(i => i > blurOn[0]!);
    expect(blurOff).toHaveLength(1);
    const images = indicesOf(face.calls, c => c.op === 'drawImage');
    expect(images).toHaveLength(2);
    // 第二次画照片发生在模糊开着的时候；第一次（清晰的）在模糊之前
    expect(images[0]!).toBeLessThan(blurOn[0]!);
    expect(images[1]!).toBeGreaterThan(blurOn[0]!);
    expect(images[1]!).toBeLessThan(blurOff[0]!);
    // 模糊关掉之后才画白色蒙层
    const overlayStyle = setIndices(face.calls, 'fillStyle', 'rgba(255, 255, 255, 0.66)');
    expect(overlayStyle).toHaveLength(1);
    expect(overlayStyle[0]!).toBeGreaterThan(blurOff[0]!);
    expect(indicesOf(face.calls, c => c.op === 'fillRect').some(i => i > overlayStyle[0]!)).toBe(true);
    // 模糊期间只画照片：不画蒙层、不写字
    expect(indicesOf(face.calls, c => c.op === 'fillText' || c.op === 'fillRect').filter(i => i > blurOn[0]! && i < blurOff[0]!)).toEqual([]);
  });

  it('隐藏款（缺图）：占位在模糊开着时再画一次，关模糊后才盖白色蒙层', () => {
    const c = paintInput('cat-siamese-sp', 'daily');
    const { target, face } = fakeTarget();
    paintHidden(target, c);
    const blurOn = setIndices(face.calls, 'filter', 'blur(24px)')[0]!;
    const blurOff = setIndices(face.calls, 'filter', 'none').find(i => i > blurOn)!;
    const names = textIndices(face.calls, c.style.name);
    expect(names).toHaveLength(3);
    // 第一份占位在模糊之前，第二份在模糊里，名牌上的名字在最后
    expect(names[0]!).toBeLessThan(blurOn);
    expect(names[1]!).toBeGreaterThan(blurOn);
    expect(names[1]!).toBeLessThan(blurOff);
    expect(names[2]!).toBeGreaterThan(blurOff);
    const overlayStyle = setIndices(face.calls, 'fillStyle', 'rgba(255, 255, 255, 0.66)')[0]!;
    expect(overlayStyle).toBeGreaterThan(blurOff);
    expect(face.images()).toEqual([]);
  });
});

describe('毛发窗', () => {
  const rect = { x: 50, y: 100, w: 400, h: 200 };

  it('有毛发图：放大 2.4 倍取中间一块，画在裁剪之后、内阴影之前', () => {
    const fur = fakeImage(768, 768);
    const { ctx, calls, images } = fakeContext();
    paintFur(ctx, paintInput('cat-orange-02', 'tr_fur', 12, { fur }), rect, 20);
    expect(images()).toEqual([fur.source]);
    const draws = calls.filter(c => c.op === 'drawImage');
    // sw = 768 / 2.4 = 320；sh = 320 × 200 / 400 = 160；居中取块
    expect(draws[0]!.args).toEqual([fur.source, 224, 304, 320, 160, 50, 100, 400, 200]);
    const drawAt = indicesOf(calls, c => c.op === 'drawImage')[0]!;
    expect(indicesOf(calls, c => c.op === 'clip')[0]!).toBeLessThan(drawAt);
    // 内阴影 set:shadowBlur 26 在贴图之后
    expect(indicesOf(calls, c => c.op === 'set:shadowBlur' && c.args[0] === 26)[0]!).toBeGreaterThan(drawAt);
    // 有图时不画缺图的斜线
    expect(calls.some(c => c.op === 'lineTo')).toBe(false);
  });

  it('毛发图太扁时取块高度不越出图片上沿（sy 不小于 0）', () => {
    const fur = fakeImage(768, 100);
    const fake = fakeContext();
    paintFur(fake.ctx, paintInput('cat-orange-02', 'tr_fur', 12, { fur }), rect, 20);
    const args = fake.calls.find(c => c.op === 'drawImage')!.args;
    expect(args.slice(1, 5)).toEqual([224, 0, 320, 160]);
  });

  it('有毛发图：save/restore 成对，画完状态回到默认', () => {
    const fake = fakeContext();
    paintFur(fake.ctx, paintInput('cat-orange-02', 'tr_fur', 12, { fur: fakeImage(768, 768) }), rect, 20);
    expectHygiene(fake);
  });

  it('缺毛发图（fur: null）：不画图片、不抛错，改画系列色斜线', () => {
    const fake = fakeContext();
    expect(() => paintFur(fake.ctx, paintInput('cat-orange-02', 'tr_fur', 12), rect, 20)).not.toThrow();
    expect(fake.images()).toEqual([]);
    expect(fake.calls.filter(c => c.op === 'lineTo').length).toBeGreaterThan(20);
    expect(fake.calls.some(c => c.op === 'stroke')).toBe(true);
  });

  it('缺毛发图：save/restore 成对，画完状态回到默认', () => {
    const fake = fakeContext();
    paintFur(fake.ctx, paintInput('cat-orange-02', 'tr_fur', 12), rect, 20);
    expectHygiene(fake);
  });
});
