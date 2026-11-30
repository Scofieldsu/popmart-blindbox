import { describe, expect, it } from 'vitest';
import { paintShine } from '../src/cards/paint/shine';
import { paintTreasure } from '../src/cards/paint/treasure';
import { RARITY_BADGE } from '../src/cards/text';
import { VARIANTS, type Variant } from '../src/content/types';
import { expectHygiene, fakeImage, fakeTarget, paintInput } from './canvas-fake';

const joined = (texts: string[]) => texts.join('');

describe('闪耀版', () => {
  it('银色折射：金属底 + 静态折射纹、标题、深色名牌，没有编号', () => {
    const { target, face } = fakeTarget();
    paintShine(target, paintInput('cat-orange-01', 'shine_silver', undefined, { photo: fakeImage() }));
    const all = joined(face.texts());
    for (const t of ['闪耀版', 'SHINE', 'No.01', '揣手面包', '★ 普通', '橘猫系列 · 今天也不想动']) expect(all).toContain(t);
    expect(all).not.toContain('/50');
    expect(face.calls.some(c => c.op === 'createConicGradient')).toBe(true);
    expect(face.calls).toContainEqual({ op: 'set:globalCompositeOperation', args: ['overlay'] });
  });

  it('金色限量：编号小牌用金箔字，同时画进金箔遮罩', () => {
    const { target, face, gold } = fakeTarget();
    paintShine(target, paintInput('cat-orange-02', 'shine_gold', 23, { photo: fakeImage() }));
    expect(face.texts()).toContain('23/50');
    expect(gold.texts()).toEqual(['23/50']);
  });
});

describe('珍藏版', () => {
  it('烫金厚卡：金箔标题和名字、楷体台词、底部系列编号和稀有度', () => {
    const { target, face, gold } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-01', 'tr_base', undefined, { photo: fakeImage() }));
    const all = joined(face.texts());
    for (const t of ['珍藏版', 'TREASURE EDITION', '揣手面包', '今天也不想动', '橘猫系列 · No.01 · ★ 普通']) expect(all).toContain(t);
    const goldAll = joined(gold.texts());
    for (const t of ['珍藏版', 'TREASURE EDITION', '揣手面包']) expect(goldAll).toContain(t);
    expect(gold.calls.some(c => c.op === 'fillRect' || c.op === 'stroke')).toBe(true);
  });

  it('毛毛卡：毛发窗画毛发图，标签、名字、系列稀有度和编号', () => {
    const photo = fakeImage();
    const fur = fakeImage(768, 768);
    const { target, face } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-02', 'tr_fur', 12, { photo, fur }));
    expect(face.images()).toEqual([photo.source, fur.source]);
    const all = joined(face.texts());
    for (const t of ['毛发质感', 'FUR PATCH', '歪头杀', '12/25', '橘猫系列 · ★ 普通']) expect(all).toContain(t);
  });

  it('毛毛卡缺毛发图：毛发窗画系列色细斜线占位', () => {
    const photo = fakeImage();
    const { target, face } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-02', 'tr_fur', 12, { photo }));
    expect(face.images()).toEqual([photo.source]);
    expect(face.calls.filter(c => c.op === 'lineTo').length).toBeGreaterThan(20);
  });

  it('爪印签名卡：签名贴纸（爪印、手写签名、认证小字）和编号', () => {
    const { target, face } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-03', 'tr_auto', 8, { photo: fakeImage() }));
    expect(face.texts()).toEqual(expect.arrayContaining(['粉肉垫', '粉肉垫击掌', '08/25']));
    const all = joined(face.texts());
    for (const t of ['爪印认证 · PAW AUTOGRAPH', '橘猫系列 · ★★ 稀有']) expect(all).toContain(t);
    expect(face.calls.some(c => c.op === 'fill' && c.args[0] instanceof Path2D)).toBe(true);
  });

  it('至尊 1/1：1/1 印章、稀有度胶囊、毛发窗 + 签名贴纸、底栏编号', () => {
    const photo = fakeImage();
    const fur = fakeImage(768, 768);
    const { target, face } = fakeTarget();
    paintTreasure(target, paintInput('cat-orange-sp', 'tr_one', 1, { photo, fur }));
    expect(face.images()).toEqual([photo.source, fur.source]);
    expect(face.texts()).toEqual(expect.arrayContaining(['1/1', '1 / 1', '小国王', '橘猫小国王', '✦ 隐藏']));
    const all = joined(face.texts());
    expect(all).toContain('珍藏版 · 至尊');
    expect(all).toContain('ONE OF ONE');
  });

  it('闪耀版和珍藏版都用文字徽标标出款式稀有度', () => {
    const serial: Partial<Record<Variant, number>> = { shine_gold: 23, tr_fur: 12, tr_auto: 8, tr_one: 1 };
    for (const v of VARIANTS.filter(x => x !== 'daily')) {
      for (const id of ['cat-orange-01', 'cat-orange-03', 'cat-orange-sp']) {
        const { target, face } = fakeTarget();
        const input = paintInput(id, v, serial[v], { photo: fakeImage(), fur: fakeImage(768, 768) });
        (v.startsWith('shine') ? paintShine : paintTreasure)(target, input);
        expect(joined(face.texts())).toContain(RARITY_BADGE[input.style.rarity]);
      }
    }
  });
});

describe('闪耀版和珍藏版的画笔状态', () => {
  const CASES = [
    { variant: 'shine_silver', id: 'cat-orange-01', serial: undefined, furWindow: false },
    { variant: 'shine_gold', id: 'cat-orange-02', serial: 23, furWindow: false },
    { variant: 'tr_base', id: 'cat-orange-01', serial: undefined, furWindow: false },
    { variant: 'tr_fur', id: 'cat-orange-02', serial: 12, furWindow: true },
    { variant: 'tr_auto', id: 'cat-orange-03', serial: 8, furWindow: false },
    { variant: 'tr_one', id: 'cat-orange-sp', serial: 1, furWindow: true },
  ] as const satisfies readonly { variant: Variant; id: string; serial: number | undefined; furWindow: boolean }[];

  // 每种款式：有图；缺图；（有毛发窗的）有图缺毛发图；缺图缺毛发图
  const ROWS = CASES.flatMap(c => {
    const rows = [
      { ...c, label: '有图', photo: true, fur: true },
      { ...c, label: '缺图', photo: false, fur: true },
    ];
    if (c.furWindow) rows.push({ ...c, label: '缺毛发图', photo: true, fur: false }, { ...c, label: '缺图缺毛发图', photo: false, fur: false });
    return rows;
  }).map(r => ({ ...r, name: `${r.variant} ${r.label}` }));

  it.each(ROWS)('$name：卡面和金箔遮罩 save/restore 成对，画完状态回到默认', ({ variant, id, serial, photo, fur }) => {
    const { target, face, gold } = fakeTarget();
    const input = paintInput(id, variant, serial, {
      photo: photo ? fakeImage() : null,
      fur: fur ? fakeImage(768, 768) : null,
    });
    (variant.startsWith('shine') ? paintShine : paintTreasure)(target, input);
    expectHygiene(face);
    if (gold.calls.length > 0) expectHygiene(gold, { requireSave: false });
  });
});
