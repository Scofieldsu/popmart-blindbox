import * as THREE from 'three';
import type { BoxTier } from '../../content/types';
import { SERIES_TEXTURES, TEXTURE_SIZE, paintTexture, type TextureName } from './textures';
import type { OpeningSeries } from './types';

/** 建一张 2D 画布；测试时换成假画布 */
export type CanvasFactory = (width: number, height: number) => HTMLCanvasElement;

export const browserCanvas: CanvasFactory = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

/** 原型所有贴图都开 8 倍各向异性过滤（显卡不支持时 three 自动降到上限） */
export const ANISOTROPY = 8;

/** 画一张贴图并包成 three.js 贴图（sRGB） */
export function makeTexture(name: TextureName, tier: BoxTier, series: OpeningSeries, createCanvas: CanvasFactory): THREE.CanvasTexture {
  const [w, h] = TEXTURE_SIZE[name];
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d unavailable');
  paintTexture(ctx, name, tier, series);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = ANISOTROPY;
  return texture;
}

/** 有贴图的材质 */
type Mapped = THREE.MeshStandardMaterial | THREE.SpriteMaterial | THREE.PointsMaterial | THREE.MeshBasicMaterial;

/** 一个盒子模型的贴图：按名字懒加载，记下哪些材质在用；换系列时只重画随系列变的几张，旧的释放 */
export class TierTextures {
  private readonly textures = new Map<TextureName, THREE.CanvasTexture>();
  private readonly users = new Map<TextureName, Mapped[]>();
  private readonly tier: BoxTier;
  private series: OpeningSeries;
  private readonly createCanvas: CanvasFactory;

  constructor(tier: BoxTier, series: OpeningSeries, createCanvas: CanvasFactory) {
    this.tier = tier;
    this.series = series;
    this.createCanvas = createCanvas;
  }

  get(name: TextureName): THREE.CanvasTexture {
    let t = this.textures.get(name);
    if (!t) {
      t = makeTexture(name, this.tier, this.series, this.createCanvas);
      this.textures.set(name, t);
    }
    return t;
  }

  /** 让材质用这张贴图当 map；换系列时跟着换 */
  use<M extends Mapped>(name: TextureName, material: M): M {
    material.map = this.get(name);
    const list = this.users.get(name) ?? [];
    list.push(material);
    this.users.set(name, list);
    return material;
  }

  setSeries(series: OpeningSeries): void {
    this.series = series;
    for (const name of SERIES_TEXTURES[this.tier]) {
      const old = this.textures.get(name);
      if (!old) continue;
      const next = makeTexture(name, this.tier, series, this.createCanvas);
      this.textures.set(name, next);
      for (const m of this.users.get(name) ?? []) m.map = next;
      old.dispose();
    }
  }

  dispose(): void {
    for (const t of this.textures.values()) t.dispose();
    this.textures.clear();
    this.users.clear();
  }
}

/** 整个舞台共用、不随盒子变的特效贴图：光点、光柱、镭射 */
export interface FxTextures {
  spark: THREE.CanvasTexture;
  beam: THREE.CanvasTexture;
  holo: THREE.CanvasTexture;
  dispose(): void;
}

export function createFxTextures(createCanvas: CanvasFactory): FxTextures {
  // 特效贴图不印系列信息，随便给一个系列即可
  const none: OpeningSeries = { name: '', color: '#000000', colorDark: '#000000' };
  const spark = makeTexture('spark', 'basic', none, createCanvas);
  const beam = makeTexture('beam', 'basic', none, createCanvas);
  const holo = makeTexture('holo', 'basic', none, createCanvas);
  holo.wrapS = THREE.RepeatWrapping;
  holo.wrapT = THREE.RepeatWrapping;
  holo.repeat.set(1.4, 1.4);
  return {
    spark,
    beam,
    holo,
    dispose() {
      spark.dispose();
      beam.dispose();
      holo.dispose();
    },
  };
}
