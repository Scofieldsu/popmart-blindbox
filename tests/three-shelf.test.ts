import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { FaceArt } from '../src/cards/render';
import type { BoxTier } from '../src/content/types';
import { Card3D } from '../src/three/opening/card3d';
import { TierShelf, type ShelfModel } from '../src/three/opening/shelf';
import type { OpeningSeries } from '../src/three/opening/types';

const ORANGE: OpeningSeries = { name: '橘猫系列', color: '#F29340', colorDark: '#B8621F' };
const RAGDOLL: OpeningSeries = { name: '布偶猫系列', color: '#E58DB0', colorDark: '#B85C82' };

class FakeModel implements ShelfModel {
  series: string[] = [];
  disposed = false;
  constructor(readonly tier: BoxTier, series: OpeningSeries) {
    this.series.push(series.name);
  }
  setSeries(s: OpeningSeries) { this.series.push(s.name); }
  dispose() { this.disposed = true; }
}

function shelf(failOn: BoxTier[] = []) {
  const log: string[] = [];
  const built: FakeModel[] = [];
  const s = new TierShelf<FakeModel>({
    build(tier, series) {
      log.push(`build ${tier}`);
      if (failOn.includes(tier)) throw new Error(`build ${tier}`);
      const m = new FakeModel(tier, series);
      built.push(m);
      return m;
    },
    show: m => log.push(`show ${m.tier}`),
    hide: m => log.push(`hide ${m.tier}`),
  });
  return { s, log, built };
}

describe('三档盒子的货架', () => {
  it('每档第一次用到才建；切回来只换显示，不重建', () => {
    const { s, log, built } = shelf();
    s.put('basic', ORANGE);
    s.put('premium', ORANGE);
    s.put('basic', ORANGE);
    expect(log).toEqual(['build basic', 'show basic', 'build premium', 'hide basic', 'show premium', 'hide premium', 'show basic']);
    expect(built.map(m => m.tier)).toEqual(['basic', 'premium']);
    expect(s.current).toBe(built[0]);
  });

  it('同一档同一系列什么都不做；换系列只重画这一档', () => {
    const { s, log, built } = shelf();
    s.put('basic', ORANGE);
    s.put('basic', { ...ORANGE });
    expect(log).toEqual(['build basic', 'show basic']);
    s.put('basic', RAGDOLL);
    s.put('premium', RAGDOLL);
    s.put('basic', RAGDOLL); // basic 已经是布偶猫，不再重画
    expect(built[0]!.series).toEqual(['橘猫系列', '布偶猫系列']);
    expect(built[1]!.series).toEqual(['布偶猫系列']);
  });

  it('建失败时抛错，原来的盒子照常显示；下次再试', () => {
    const { s, log } = shelf(['deluxe']);
    const basic = s.put('basic', ORANGE);
    expect(() => s.put('deluxe', ORANGE)).toThrow('build deluxe');
    expect(s.current).toBe(basic);
    expect(log).toEqual(['build basic', 'show basic', 'build deluxe']);
    expect(() => s.put('deluxe', ORANGE)).toThrow('build deluxe');
    expect(log.filter(l => l === 'build deluxe').length).toBe(2);
  });

  it('dispose 释放所有建过的模型', () => {
    const { s, built } = shelf();
    s.put('basic', ORANGE);
    s.put('deluxe', ORANGE);
    s.dispose();
    expect(built.map(m => m.disposed)).toEqual([true, true]);
    expect(s.current).toBeNull();
  });
});

describe('开盒卡片的贴图清单', () => {
  const art = (key: string) =>
    ({ key, canvas: { width: 600, height: 840 }, layout: { radius: 13 }, effects: { thick: false }, goldMask: null }) as unknown as FaceArt;

  it('textures 列出正反面贴图（稀有和隐藏款再加镭射罩），预热时逐张传上 GPU', () => {
    const shared = new THREE.Texture();
    const n = new Card3D({ front: art('f'), back: art('b'), rarity: 'n', holo: shared });
    expect(n.textures.map(t => (t.image as { width: number }).width)).toEqual([600, 600]);
    const sp = new Card3D({ front: art('f'), back: art('b'), rarity: 'sp', holo: shared });
    expect(sp.textures.length).toBe(3);
    expect(sp.textures).not.toContain(shared);
  });
});
