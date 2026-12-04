import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { FaceArt } from '../src/cards/render';
import type { Rarity } from '../src/content/types';
import { BURST_LIFE, BURST_SIZE, Burst, GRAVITY, burstOpacity, burstSpecs, particles } from '../src/three/opening/burst';
import { CARD_W } from '../src/cards/layout';
import { CARD_SIZE, Card3D, FACE_LAYOUT_W, HOLO_OPACITY, cardRadius, roundedRectGeometry } from '../src/three/opening/card3d';
import { cardPose, holoOffset } from '../src/three/opening/timeline';

/** 假卡面：画布一被拿去画就报错（开盒只能读卡面画布，不能在上面画） */
function art(radius: number, thick = false): FaceArt {
  const canvas = { width: 600, height: 840, getContext: () => { throw new Error('不许在卡面画布上画'); } } as unknown as HTMLCanvasElement;
  return { key: `face-${radius}-${thick}`, canvas, layout: { radius }, effects: { thick }, goldMask: null } as unknown as FaceArt;
}

const holo = () => new THREE.Texture();

function card(rarity: Rarity, front = art(13), back = art(13), shared = holo()): Card3D {
  return new Card3D({ front, back, rarity, holo: shared });
}

describe('两团粒子', () => {
  it('1.35 从盒口冒出、2.97 在卡片前炸开；颗数按稀有度，普通款没有第二团', () => {
    const [a, b] = burstSpecs('n', 1.24, [0, 1.45, 2.4], 100);
    expect(a).toEqual({ at: 1.35, origin: [0, 1.24, 0], count: 90, speed: 1, seed: 100 });
    expect(b).toEqual({ at: 2.97, origin: [0, 1.45, 2.4], count: 0, speed: 0.8, seed: 101 });
    expect(burstSpecs('r', 1, [0, 0, 0], 0).map(s => s.count)).toEqual([160, 120]);
    expect(burstSpecs('sp', 1, [0, 0, 0], 0).map(s => s.count)).toEqual([260, 260]);
  });

  it('同一个种子撒出同样的粒子，换种子就不同', () => {
    const spec = burstSpecs('r', 1, [0, 0, 0], 42)[0];
    expect(particles(spec, 'r')).toEqual(particles(spec, 'r'));
    expect(particles({ ...spec, seed: 43 }, 'r').v).not.toEqual(particles(spec, 'r').v);
  });

  it('粒子向上向外飞：起点在中心 ±0.15 内，向上速度 0.96–2.24 × speed', () => {
    const spec = { ...burstSpecs('sp', 1, [0, 1, 0], 9)[0], speed: 0.8 };
    const p = particles(spec, 'sp');
    for (let i = 0; i < BURST_SIZE; i++) {
      expect(Math.abs(p.p0[i * 3]!)).toBeLessThanOrEqual(0.15);
      expect(p.p0[i * 3 + 1]).toBe(1);
      expect(p.v[i * 3 + 1]!).toBeGreaterThanOrEqual(0.96 * 0.8 - 1e-6);
      expect(p.v[i * 3 + 1]!).toBeLessThanOrEqual(2.24 * 0.8 + 1e-6);
    }
  });

  it('颜色：普通款奶油色，稀有金色，隐藏款彩虹', () => {
    const linear = (hex: string) => new THREE.Color(hex).toArray().map(v => +v.toFixed(4)).join();
    const colorsOf = (r: Rarity) => {
      const c = particles(burstSpecs(r, 1, [0, 0, 0], 5)[0], r).colors;
      return new Set(Array.from({ length: BURST_SIZE }, (_, i) => [...c.slice(i * 3, i * 3 + 3)].map(v => +v.toFixed(4)).join()));
    };
    expect([...colorsOf('n')].every(c => ['#FFF5DD', '#FFE2B0', '#FFFFFF'].map(linear).includes(c))).toBe(true);
    expect([...colorsOf('r')].every(c => ['#FFD34D', '#FFE9A0', '#FFB830'].map(linear).includes(c))).toBe(true);
    expect(colorsOf('sp').size).toBeGreaterThan(200);
  });

  it('炸开前和 2.2 秒后看不见；0.9 秒后开始变淡，2 秒时完全透明', () => {
    const b = new Burst(new THREE.Texture());
    b.setup(burstSpecs('r', 1, [0, 0, 0], 1)[0], 'r');
    for (const [tau, visible] of [[1.34, false], [1.35, true], [1.35 + BURST_LIFE - 0.01, true], [1.35 + BURST_LIFE, false]] as const) {
      b.update(tau);
      expect(b.points.visible, String(tau)).toBe(visible);
    }
    expect(burstOpacity(0.9)).toBe(1);
    expect(burstOpacity(2)).toBe(0);
    b.clear();
    b.update(2);
    expect(b.points.visible).toBe(false);
  });

  it('位置 = 起点 + 速度 × dt − 重力；用不到的粒子不画', () => {
    const spec = burstSpecs('r', 1, [0, 1, 0], 3)[0];
    const b = new Burst(new THREE.Texture());
    b.setup(spec, 'r');
    b.update(spec.at + 0.5);
    const p = particles(spec, 'r');
    const pos = b.points.geometry.getAttribute('position');
    expect(pos.getY(0)).toBeCloseTo(p.p0[1]! + p.v[1]! * 0.5 - GRAVITY * 0.25, 5);
    expect(b.points.geometry.drawRange).toEqual({ start: 0, count: spec.count });
    b.update(spec.at - 1);
    expect(b.points.geometry.drawRange).toEqual({ start: 0, count: 0 });
  });

  it('普通款的第二团一颗也不显示', () => {
    const b = new Burst(new THREE.Texture());
    b.setup(burstSpecs('n', 1, [0, 0, 0], 1)[1], 'n');
    b.update(3);
    expect(b.points.visible).toBe(false);
  });

  it('dispose 释放自己的几何体和材质；共用的火花贴图不动', () => {
    const spark = new THREE.Texture();
    const b = new Burst(spark);
    const disposed = new Set<unknown>();
    const watch = (x: THREE.EventDispatcher<{ dispose: object }>) => x.addEventListener('dispose', () => disposed.add(x));
    watch(b.points.geometry);
    watch(b.points.material as THREE.Material);
    watch(spark);
    b.dispose();
    expect(disposed.has(b.points.geometry)).toBe(true);
    expect(disposed.has(b.points.material)).toBe(true);
    expect(disposed.has(spark)).toBe(false);
  });
});

describe('开盒里的卡片', () => {
  it('圆角和卡面画布一致：拍立得 13、珍藏版 31（卡面 600 宽对应卡片 0.9）', () => {
    expect(cardRadius(art(13))).toBeCloseTo(0.0195, 10);
    expect(cardRadius(art(31))).toBeCloseTo(0.0465, 10);
  });

  it('圆角矩形的 UV 铺满整张卡面', () => {
    const g = roundedRectGeometry(CARD_SIZE.w, CARD_SIZE.h, 0.05);
    const uv = g.getAttribute('uv');
    const us = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
    const vs = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
    expect([Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)].map(v => +v.toFixed(6))).toEqual([0, 1, 0, 1]);
  });

  it('正反面用卡面画布当 sRGB 贴图，只读不画；背面转 180°', () => {
    const front = art(13);
    const back = art(13);
    const c = card('n', front, back);
    const f = c.group.getObjectByName('front') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    const b = c.group.getObjectByName('back') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    expect(f.material.map!.image).toBe(front.canvas);
    expect(b.material.map!.image).toBe(back.canvas);
    expect(f.material.map!.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(f.material.toneMapped).toBe(false);
    expect(b.rotation.y).toBe(Math.PI);
    expect(f.position.z).toBeGreaterThan(b.position.z);
  });

  it('镭射罩只有稀有和隐藏款：不透明度 0.09 / 0.2，自己复制一份镭射贴图', () => {
    const shared = holo();
    expect(card('n', art(13), art(13), shared).group.getObjectByName('holo')).toBeUndefined();
    for (const r of ['r', 'sp'] as const) {
      const m = card(r, art(40), art(13), shared).group.getObjectByName('holo') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      expect(m.material.opacity).toBe(HOLO_OPACITY[r]);
      expect(m.material.map).not.toBe(shared);
      expect(m.material.blending).toBe(THREE.AdditiveBlending);
    }
  });

  it('珍藏版厚卡有金色侧边，正反面隔得更开；别的卡没有', () => {
    expect(card('n').group.getObjectByName('edge')).toBeUndefined();
    const thick = card('r', art(31, true), art(31, true));
    const edge = thick.group.getObjectByName('edge') as THREE.Mesh<THREE.BufferGeometry, THREE.Material[]>;
    expect(edge.material[0]!.visible).toBe(false);
    expect((edge.material[1] as THREE.MeshStandardMaterial).metalness).toBe(1);
    expect((thick.group.getObjectByName('front') as THREE.Mesh).position.z).toBeCloseTo(0.008, 10);
    expect((card('n').group.getObjectByName('front') as THREE.Mesh).position.z).toBeCloseTo(0.004, 10);
  });

  it('卡面材质 alphaTest 0.5（圆角外透明）；镭射罩透明且不写深度', () => {
    const c = card('sp', art(31), art(31), holo());
    for (const name of ['front', 'back']) {
      const m = (c.group.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material;
      expect(m.alphaTest, name).toBe(0.5);
    }
    const h = (c.group.getObjectByName('holo') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material;
    expect(h.transparent).toBe(true);
    expect(h.depthWrite).toBe(false);
  });

  it('厚边几何体的材质分组：端面 → 0 号（隐藏），侧面 → 1 号（金色）', () => {
    const edge = card('r', art(31, true), art(31, true)).group.getObjectByName('edge') as THREE.Mesh<THREE.ExtrudeGeometry, THREE.Material[]>;
    const { groups } = edge.geometry;
    expect(groups).toHaveLength(2);
    const [caps, sides] = groups;
    expect(caps!.materialIndex).toBe(0);
    expect(sides!.materialIndex).toBe(1);
    expect(caps!.start).toBe(0);
    expect(sides!.start).toBe(caps!.start + caps!.count);
    expect(edge.material[0]!.visible).toBe(false);
    expect(edge.material[1]!.visible).toBe(true);
    expect((edge.material[1] as THREE.MeshStandardMaterial).color.getHexString()).toBe(new THREE.Color('#E8B64A').getHexString());
  });

  it('卡面排版宽度和 cards/layout 的 CARD_W 一致（src/three 不能 import cards/layout，这里守住）', () => {
    expect(FACE_LAYOUT_W).toBe(CARD_W);
  });

  it('pose 摆上时间轴的姿态，镭射罩跟着卡片转角和时钟流动', () => {
    const c = card('sp');
    expect(c.group.visible).toBe(false);
    const pose = cardPose(3.6, 1.24);
    c.pose(pose, 4.8);
    expect(c.group.visible).toBe(true);
    expect(c.group.position.toArray()).toEqual([pose.x, pose.y, pose.z]);
    expect(c.group.rotation.y).toBeCloseTo(pose.ry, 10);
    expect(c.group.scale.x).toBe(pose.scale);
    const m = c.group.getObjectByName('holo') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    const [u, v] = holoOffset(pose.ry, 4.8);
    expect(m.material.map!.offset.x).toBeCloseTo(u, 5);
    expect(m.material.map!.offset.y).toBeCloseTo(v, 5);
  });

  it('dispose 释放卡片自己的几何体、材质、贴图；共用的镭射贴图不动', () => {
    const shared = holo();
    const c = card('sp', art(31, true), art(31, true), shared);
    const own = new Set<THREE.EventDispatcher<{ dispose: object }>>();
    c.group.traverse(o => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      own.add(mesh.geometry);
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        own.add(m);
        const map = (m as THREE.MeshBasicMaterial).map;
        if (map) own.add(map);
      }
    });
    const disposed = new Set<unknown>();
    for (const x of [...own, shared]) x.addEventListener('dispose', () => disposed.add(x));
    c.dispose();
    for (const x of own) expect(disposed.has(x)).toBe(true);
    expect(disposed.has(shared)).toBe(false);
  });
});
