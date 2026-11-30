import { describe, expect, it } from 'vitest';
import { backFace, cardFace, faceKey, resolveFace } from '../src/cards/face';

describe('卡面描述', () => {
  it('从卡片实例得到卡面，key 区分款式、变体和编号', () => {
    const gold = cardFace({ styleId: 'cat-orange-02', variant: 'shine_gold', serial: 23 });
    expect(gold).toEqual({ kind: 'card', styleId: 'cat-orange-02', variant: 'shine_gold', serial: 23 });
    expect(faceKey(gold)).toBe('card:cat-orange-02:shine_gold:23');
    expect(faceKey(cardFace({ styleId: 'cat-orange-02', variant: 'shine_gold', serial: 7 }))).toBe('card:cat-orange-02:shine_gold:7');
    expect(faceKey(cardFace({ styleId: 'cat-orange-02', variant: 'shine_silver' }))).toBe('card:cat-orange-02:shine_silver:-');
  });

  it('锁定隐藏款和卡背的 key', () => {
    expect(faceKey({ kind: 'locked', seriesId: 'cat-orange' })).toBe('locked:cat-orange');
    expect(faceKey({ kind: 'back', edition: 'shine', rarity: 'r' })).toBe('back:shine:r:-');
    expect(faceKey({ kind: 'back', edition: 'daily', rarity: 'n', seriesId: 'cat-orange' })).toBe('back:daily:n:cat-orange');
  });

  it('卡背按变体选版本，集齐日常版解锁后换系列限定卡背', () => {
    const c = { styleId: 'cat-orange-03', variant: 'tr_fur' as const };
    expect(backFace(c, [])).toEqual({ kind: 'back', edition: 'treasure', rarity: 'r' });
    expect(backFace(c, ['cat-orange'])).toEqual({ kind: 'back', edition: 'treasure', rarity: 'r', seriesId: 'cat-orange' });
    expect(backFace({ styleId: 'cat-ragdoll-sp', variant: 'daily' }, ['cat-orange'])).toEqual({ kind: 'back', edition: 'daily', rarity: 'sp' });
  });

  it('resolveFace 查出系列、款式和卡框；查不到时抛错', () => {
    const r = resolveFace({ kind: 'card', styleId: 'cat-orange-sp', variant: 'daily' });
    expect(r.kind === 'card' && [r.series.id, r.style.name, r.frame]).toEqual(['cat-orange', '橘猫小国王', 'hidden']);
    const b = resolveFace({ kind: 'back', edition: 'daily', rarity: 'n', seriesId: 'cat-british' });
    expect(b.kind === 'back' && b.series?.name).toBe('英短蓝猫系列');
    expect(() => resolveFace({ kind: 'card', styleId: 'cat-orange-99', variant: 'daily' })).toThrow('unknown style');
    expect(() => resolveFace({ kind: 'locked', seriesId: 'cat-nope' })).toThrow('unknown series');
  });
});
