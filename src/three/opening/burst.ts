import * as THREE from 'three';
import type { Rarity } from '../../content/types';
import { mulberry32 } from '../../engine/rng';
import { TAU_FLASH, smooth } from './timeline';

/** 一团粒子最多几颗 */
export const BURST_SIZE = 260;
/** 粒子下落的系数：下落距离 = GRAVITY · dt²（没有 ½），所以等效加速度是 2 × GRAVITY；不是以 世界单位 / 秒² 为单位的加速度 */
export const GRAVITY = 1.9;
/** 一团粒子从炸开到消失的时长 */
export const BURST_LIFE = 2.2;

export interface BurstSpec {
  /** 炸开的 τ */
  at: number;
  origin: readonly [number, number, number];
  /** 这次用几颗（其余藏起来） */
  count: number;
  speed: number;
  seed: number;
}

/** 一次开盒的两团粒子：1.35 从盒口冒出，2.97 翻面时在卡片前炸开（普通款没有第二团）；cardAt 是卡片停住的位置 */
export function burstSpecs(rarity: Rarity, boxTop: number, cardAt: readonly [number, number, number], seed: number): [BurstSpec, BurstSpec] {
  return [
    { at: 1.35, origin: [0, boxTop, 0], count: { n: 90, r: 160, sp: 260 }[rarity], speed: 1, seed },
    { at: TAU_FLASH, origin: cardAt, count: { n: 0, r: 120, sp: 260 }[rarity], speed: 0.8, seed: seed + 1 },
  ];
}

const GOLDS = ['#FFD34D', '#FFE9A0', '#FFB830'];
const CREAMS = ['#FFF5DD', '#FFE2B0', '#FFFFFF'];

export interface Particles {
  /** 起点 xyz */
  p0: Float32Array;
  /** 初速度 xyz */
  v: Float32Array;
  /** 颜色 rgb（线性） */
  colors: Float32Array;
}

/** 按种子撒粒子：起点在 origin 周围 ±0.15，向上向外飞；稀有金色、隐藏彩虹、普通奶油色 */
export function particles(spec: BurstSpec, rarity: Rarity): Particles {
  const rnd = mulberry32(spec.seed);
  const out: Particles = { p0: new Float32Array(BURST_SIZE * 3), v: new Float32Array(BURST_SIZE * 3), colors: new Float32Array(BURST_SIZE * 3) };
  const c = new THREE.Color();
  const [ox, oy, oz] = spec.origin;
  for (let i = 0; i < BURST_SIZE; i++) {
    const a = rnd() * Math.PI * 2;
    const up = 0.6 + rnd() * 0.8;
    const outward = 0.4 + rnd() * 0.9;
    out.p0.set([ox + (rnd() - 0.5) * 0.3, oy, oz + (rnd() - 0.5) * 0.3], i * 3);
    out.v.set([Math.cos(a) * outward * spec.speed, up * spec.speed * 1.6, Math.sin(a) * outward * spec.speed], i * 3);
    if (rarity === 'sp') c.setHSL(rnd(), 1, 0.65);
    else c.set((rarity === 'r' ? GOLDS : CREAMS)[Math.floor(rnd() * 3)]!);
    out.colors.set([c.r, c.g, c.b], i * 3);
  }
  return out;
}

/** 炸开 dt 秒后的不透明度 */
export function burstOpacity(dt: number): number {
  return 1 - smooth(0.9, 2.0, dt);
}

/** 一团粒子（原型 Burst）：位置只由 τ 决定 */
export class Burst {
  readonly points: THREE.Points;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material: THREE.PointsMaterial;
  private readonly position = new THREE.BufferAttribute(new Float32Array(BURST_SIZE * 3), 3);
  private readonly color = new THREE.BufferAttribute(new Float32Array(BURST_SIZE * 3), 3);
  private spec: BurstSpec | null = null;
  private data: Particles | null = null;

  constructor(spark: THREE.Texture) {
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('color', this.color);
    this.material = new THREE.PointsMaterial({ size: 0.07, map: spark, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  setup(spec: BurstSpec, rarity: Rarity): void {
    this.spec = spec;
    this.data = particles(spec, rarity);
    this.color.copyArray(this.data.colors);
    this.color.needsUpdate = true;
    this.material.size = rarity === 'sp' ? 0.085 : 0.065;
  }

  /** 收起来（待机、重置时） */
  clear(): void {
    this.spec = null;
    this.data = null;
    this.points.visible = false;
  }

  update(tau: number): void {
    const { spec, data } = this;
    const dt = spec ? tau - spec.at : -1;
    this.points.visible = !!spec && spec.count > 0 && dt >= 0 && dt < BURST_LIFE;
    if (!this.points.visible || !spec || !data) {
      this.geometry.setDrawRange(0, 0);
      return;
    }
    const n = Math.min(spec.count, BURST_SIZE);
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      this.position.setXYZ(i, data.p0[k]! + data.v[k]! * dt, data.p0[k + 1]! + data.v[k + 1]! * dt - GRAVITY * dt * dt, data.p0[k + 2]! + data.v[k + 2]! * dt);
    }
    this.geometry.setDrawRange(0, n);
    this.position.needsUpdate = true;
    this.material.opacity = burstOpacity(dt);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
