import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SERIES } from '../src/content';
import { BOX_TIERS, type BoxTier } from '../src/content/types';
import { createFxTextures, type CanvasFactory } from '../src/three/opening/boxTextures';
import { SERIES_TEXTURES } from '../src/three/opening/textures';
import { PEDESTAL_H, TIER_DIMS, buildTier, type TierModel } from '../src/three/opening/tiers';
import { AURA_COUNT, auraPoint, basicLid, deluxeOpen, premiumOpen } from '../src/three/opening/tiers/pose';
import type { OpeningSeries } from '../src/three/opening/types';
import { fakeCanvas } from './canvas-fake';

const series = (id: string): OpeningSeries => {
  const s = SERIES.find(x => x.id === id)!;
  return { name: s.name, color: s.color, colorDark: s.colorDark };
};
const ORANGE = series('cat-orange');
const RAGDOLL = series('cat-ragdoll');
const createCanvas: CanvasFactory = (w, h) => fakeCanvas(w, h).canvas;

function build(tier: BoxTier, spark = new THREE.Texture()): TierModel {
  return buildTier(tier, ORANGE, { createCanvas, spark });
}

/** 模型里所有网格的材质（材质数组摊平） */
function materials(root: THREE.Object3D): THREE.Material[] {
  const out = new Set<THREE.Material>();
  root.traverse(o => {
    const m = (o as THREE.Mesh).material;
    if (m) for (const x of Array.isArray(m) ? m : [m]) out.add(x);
  });
  return [...out];
}

function maps(root: THREE.Object3D): Set<THREE.Texture> {
  return new Set(materials(root).map(m => (m as THREE.MeshStandardMaterial).map).filter((t): t is THREE.Texture => !!t));
}

/** 模型自己的几何体（Sprite 共用 three 内部的一份，不归模型管） */
function geometries(root: THREE.Object3D): Set<THREE.BufferGeometry> {
  const out = new Set<THREE.BufferGeometry>();
  root.traverse(o => {
    const g = (o as THREE.Mesh).geometry;
    if (g && !(o as THREE.Sprite).isSprite) out.add(g);
  });
  return out;
}

function watchDispose(items: Iterable<THREE.EventDispatcher<{ dispose: object }>>): Set<unknown> {
  const disposed = new Set<unknown>();
  for (const item of items) item.addEventListener('dispose', () => disposed.add(item));
  return disposed;
}

describe('开盖姿态（原型 open / tick）', () => {
  it('普通盒：0.9 前盖子不动，1.5 弹到最终位置', () => {
    for (const tau of [0, 0.5, 0.9]) expect(basicLid(tau)).toEqual({ x: -0, y: 0, z: -0, rx: -0, ry: 0, rz: 0 });
    expect(basicLid(1.5)).toEqual({ x: -0.8, y: 3.2, z: -1.4, rx: -1.6, ry: 0, rz: 0.7 });
    expect(basicLid(3)).toEqual(basicLid(1.5));
    let last = 0;
    for (let tau = 0.9; tau <= 1.5; tau += 0.05) {
      expect(basicLid(tau).y).toBeGreaterThanOrEqual(last);
      last = basicLid(tau).y;
    }
  });

  it('精品盒：0.8–1.1 蝴蝶结转三弧度缩没，1.0–1.7 盖子飘走', () => {
    expect(premiumOpen(0.8)).toMatchObject({ bowScale: 1, bowSpin: 0 });
    expect(premiumOpen(1.1)).toMatchObject({ bowScale: 0.001, bowSpin: 3 });
    expect(premiumOpen(1.0).lid.y).toBe(0);
    expect(premiumOpen(1.7).lid).toEqual({ x: -0.6, y: 3.2, z: -1.2, rx: -1.3, ry: 0, rz: 0.5 });
  });

  it('豪华盒：0.9 前箱盖合着，翻开时转过头再回到 -1.85', () => {
    expect(deluxeOpen(0.9, 0).lidAngle).toBe(-0);
    expect(deluxeOpen(1.8, 0).lidAngle).toBe(-1.85);
    let min = 0;
    for (let tau = 0.9; tau <= 1.8; tau += 0.01) min = Math.min(min, deluxeOpen(tau, 0).lidAngle);
    expect(min).toBeLessThan(-1.9);
  });

  it('豪华盒开锁：0.5 前和 0.95 后锁片不动、没有闪光；0.62–0.66 锁片放大 12%、宝石最亮', () => {
    for (const tau of [0, 0.5, 0.95, 2]) {
      const p = deluxeOpen(tau, 0);
      expect(p.plateScale).toBe(1);
      expect(p.flare.opacity).toBe(0);
      expect(p.gemGlow).toBeCloseTo(0.4, 10);
    }
    const peak = deluxeOpen(0.64, 0);
    expect(peak.plateScale).toBeCloseTo(1.12, 10);
    expect(peak.gemGlow).toBeCloseTo(6.4, 10);
    expect(peak.flare.opacity).toBe(1);
    expect(peak.flare.scale).toBeCloseTo(0.6, 10);
    expect(peak.flare.rotation).toBeCloseTo(1.2, 10);
  });

  it('豪华盒的宝石一直呼吸，金粉 1.0–1.6 消失', () => {
    expect(deluxeOpen(0, Math.PI / 6).gemGlow).toBeCloseTo(0.7, 10);
    expect(deluxeOpen(0, Math.PI / 2).gemGlow).toBeCloseTo(0.1, 10);
    expect(deluxeOpen(1.0, 0).auraOpacity).toBe(0.9);
    expect(deluxeOpen(1.6, 0).auraOpacity).toBe(0);
  });

  it('金粉绕着盒子转：半径 0.8–1.1，高度 0.09–1.46，只由 time 决定', () => {
    for (let i = 0; i < AURA_COUNT; i++) {
      for (const time of [0, 1.2, 7.7, 40]) {
        const [x, y, z] = auraPoint(i, time);
        expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(0.8 - 1e-9);
        expect(Math.hypot(x, z)).toBeLessThanOrEqual(1.1 + 1e-9);
        expect(y).toBeGreaterThanOrEqual(0.09 - 1e-9);
        expect(y).toBeLessThanOrEqual(1.46 + 1e-9);
        expect(auraPoint(i, time)).toEqual([x, y, z]);
      }
    }
  });

  it('盒缝漏光在盒顶附近，盒内光在盒顶以下', () => {
    for (const tier of BOX_TIERS) {
      const d = TIER_DIMS[tier];
      expect(d.seam[3]).toBeGreaterThan(d.topY - 0.2);
      expect(d.seam[3]).toBeLessThanOrEqual(d.topY + 0.01);
      expect(d.lightY).toBeLessThan(d.topY);
    }
  });
});

describe('盒子模型', () => {
  it.each(BOX_TIERS)('%s：有投影的网格和可以动的盖子；τ 推进时盖子离开', tier => {
    const model = build(tier);
    expect(model.tier).toBe(tier);
    expect(model.dims).toBe(TIER_DIMS[tier]);
    let casters = 0;
    model.group.traverse(o => { if ((o as THREE.Mesh).isMesh && o.castShadow) casters++; });
    expect(casters).toBeGreaterThan(0);
    const lid = model.group.getObjectByName('lid')!;
    model.pose(0, 1.2);
    const closed = lid.matrix.clone().compose(lid.position, lid.quaternion, lid.scale);
    model.pose(2.5, 3.7);
    const open = lid.matrix.clone().compose(lid.position, lid.quaternion, lid.scale);
    expect(open.equals(closed)).toBe(false);
    if (tier === 'deluxe') expect(lid.rotation.x).toBeCloseTo(-1.85, 10);
    else expect(lid.position.y).toBeGreaterThan(3);
  });

  it('精品盒：开盒后蝴蝶结缩没；豪华盒：开锁时宝石发亮、闪光出现，金粉跟着 time 动', () => {
    const premium = build('premium');
    premium.pose(1.2, 0);
    expect(premium.group.getObjectByName('bow')!.scale.x).toBe(0.001);

    const deluxe = build('deluxe');
    const gem = deluxe.group.getObjectByName('gem') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
    const flare = deluxe.group.getObjectByName('flare') as THREE.Sprite;
    const aura = deluxe.group.getObjectByName('aura') as THREE.Points;
    deluxe.pose(0.64, 0);
    expect(gem.material.emissiveIntensity).toBeCloseTo(6.4, 10);
    expect(flare.material.opacity).toBe(1);
    const pos = aura.geometry.getAttribute('position');
    expect([pos.getX(5), pos.getY(5), pos.getZ(5)].map(v => +v.toFixed(5))).toEqual(auraPoint(5, 0).map(v => +v.toFixed(5)));
    deluxe.pose(0.64, 2);
    expect(pos.getX(5)).toBeCloseTo(auraPoint(5, 2)[0], 5);
    expect((pos as THREE.BufferAttribute).usage).toBe(THREE.DynamicDrawUsage);
    const held = pos.getX(5);
    deluxe.pose(1.6, 9);
    expect(aura.visible).toBe(false);
    expect(pos.getX(5)).toBe(held);
  });

  it.each(BOX_TIERS)('%s：合着时（摆到哪）都在相机测试用的外框里（和 three-camera.test.ts 的 BOX 一致）', tier => {
    const model = build(tier);
    model.group.position.y = PEDESTAL_H;
    model.pose(0, 1.2);
    model.group.updateMatrixWorld(true);
    const box = new THREE.Box3();
    model.group.traverse(o => { if ((o as THREE.Mesh).isMesh) box.expandByObject(o); });
    expect(box.max.x).toBeLessThanOrEqual(0.61 + 1e-3);
    expect(box.max.z).toBeLessThanOrEqual(0.58 + 1e-3);
    expect(-box.min.z).toBeLessThanOrEqual(0.58 + 1e-3);
    expect(box.min.y).toBeGreaterThanOrEqual(0.11 - 1e-3);
    expect(box.max.y).toBeLessThanOrEqual(1.5 + 1e-3);
  });

  it.each(BOX_TIERS)('%s：换系列只重画随系列变的贴图，旧贴图释放，材质换上新的', tier => {
    const model = build(tier);
    const before = maps(model.group);
    const disposed = watchDispose(before);
    model.setSeries(RAGDOLL);
    const after = maps(model.group);
    const replaced = [...before].filter(t => !after.has(t));
    expect(replaced.length).toBe(SERIES_TEXTURES[tier].length);
    expect([...disposed]).toEqual(expect.arrayContaining(replaced));
    expect(disposed.size).toBe(replaced.length);
    expect(after.size).toBe(before.size);
  });

  it.each(BOX_TIERS)('%s：dispose 释放模型自己的几何体、材质、贴图，共用的光点贴图不动', tier => {
    const spark = new THREE.Texture();
    const model = build(tier, spark);
    const own = [...geometries(model.group), ...materials(model.group), ...[...maps(model.group)].filter(t => t !== spark)];
    const disposed = watchDispose([...own, spark]);
    model.dispose();
    for (const item of own) expect(disposed.has(item)).toBe(true);
    expect(disposed.has(spark)).toBe(false);
  });
});

describe('共用特效贴图', () => {
  it('光点、光柱、镭射都是 sRGB；镭射平铺 1.4 倍；dispose 一起释放', () => {
    const fx = createFxTextures(createCanvas);
    for (const t of [fx.spark, fx.beam, fx.holo]) expect(t.colorSpace).toBe(THREE.SRGBColorSpace);
    expect([fx.holo.wrapS, fx.holo.wrapT]).toEqual([THREE.RepeatWrapping, THREE.RepeatWrapping]);
    expect(fx.holo.repeat.toArray()).toEqual([1.4, 1.4]);
    const disposed = watchDispose([fx.spark, fx.beam, fx.holo]);
    fx.dispose();
    expect(disposed.size).toBe(3);
  });
});
