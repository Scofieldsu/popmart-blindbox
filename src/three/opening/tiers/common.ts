import * as THREE from 'three';
import type { BoxTier } from '../../../content/types';
import type { CanvasFactory } from '../boxTextures';
import type { OpeningSeries } from '../types';
import type { TierDims } from './pose';

/** 一个盒子模型：立在展台上的一组网格，开盖姿态由 τ 决定 */
export interface TierModel {
  readonly tier: BoxTier;
  /** 盒子的根节点；舞台把它放到展台顶面上，并在上面加摇晃 */
  readonly group: THREE.Group;
  readonly dims: TierDims;
  /** τ 时刻的开盖姿态（τ = 0 是合着的待机盒子）；time 是舞台时钟 */
  pose(tau: number, time: number): void;
  /** 换系列：重画随系列变的贴图，释放旧贴图 */
  setSeries(series: OpeningSeries): void;
  /** 释放这个模型自己建的几何体、材质、贴图（共用的特效贴图不动） */
  dispose(): void;
}

export interface TierDeps {
  createCanvas: CanvasFactory;
  /** 舞台共用的光点贴图（豪华盒的宝石闪光和金粉用） */
  spark: THREE.Texture;
}

/** 记下模型建的几何体和材质，dispose 时一起释放 */
export class Disposables {
  private readonly items = new Set<{ dispose(): void }>();

  add<T extends { dispose(): void }>(item: T): T {
    this.items.add(item);
    return item;
  }

  dispose(): void {
    for (const item of this.items) item.dispose();
    this.items.clear();
  }
}

/** 投影子的网格 */
export function shadowed<T extends THREE.Object3D>(o: T): T {
  o.castShadow = true;
  return o;
}

export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

export function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 纸质、哑光的材质（原型 paper / flat） */
export function matte(bag: Disposables, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return bag.add(new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...o }));
}

/** 网格：几何体登记到 bag，材质由调用方登记 */
export function mesh(bag: Disposables, geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]): THREE.Mesh {
  return new THREE.Mesh(bag.add(geometry), material);
}

/** 圆角盒（原型 roundedBox）：底面在 -h/2，倒角半径 r */
export function roundedBox(w: number, h: number, d: number, r: number): THREE.ExtrudeGeometry {
  const b = r * 0.8;
  const rc = r * 0.25;
  const W = w - 2 * b;
  const D = d - 2 * b;
  const s = new THREE.Shape();
  s.moveTo(-W / 2 + rc, -D / 2);
  s.lineTo(W / 2 - rc, -D / 2);
  s.quadraticCurveTo(W / 2, -D / 2, W / 2, -D / 2 + rc);
  s.lineTo(W / 2, D / 2 - rc);
  s.quadraticCurveTo(W / 2, D / 2, W / 2 - rc, D / 2);
  s.lineTo(-W / 2 + rc, D / 2);
  s.quadraticCurveTo(-W / 2, D / 2, -W / 2, D / 2 - rc);
  s.lineTo(-W / 2, -D / 2 + rc);
  s.quadraticCurveTo(-W / 2, -D / 2, -W / 2 + rc, -D / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, b - h / 2, 0);
  return g;
}

/** 贴花（徽章）：透明贴图贴在平面上，略带金属感 */
export function decalMaterial(bag: Disposables): THREE.MeshStandardMaterial {
  return bag.add(new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.02, depthWrite: false, roughness: 0.3, metalness: 0.45 }));
}
