import * as THREE from 'three';
import type { FaceArt } from '../../cards/render';
import type { Rarity } from '../../content/types';
import { ANISOTROPY } from './boxTextures';
import { holoOffset, type CardPose } from './timeline';

/** 卡片的世界尺寸（同原型） */
export const CARD_SIZE = { w: 0.9, h: 1.26 } as const;
/** 卡面排版的宽度（cards/layout 的 CARD_W，圆角半径用这个单位） */
export const FACE_LAYOUT_W = 600;
/** 镭射罩的不透明度：普通款没有 */
export const HOLO_OPACITY: Record<Rarity, number> = { n: 0, r: 0.09, sp: 0.2 };
/** 珍藏版厚卡的厚度（世界单位）；普通卡正反面只隔 0.008 */
export const THICK_DEPTH = 0.016;

/** 卡片圆角半径（世界单位）：和卡面画布的圆角一致 */
export function cardRadius(art: FaceArt): number {
  return (art.layout.radius / FACE_LAYOUT_W) * CARD_SIZE.w;
}

function roundedShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** 圆角矩形平面（原型 roundedRectGeo）：UV 铺满整张卡面画布 */
export function roundedRectGeometry(w: number, h: number, r: number): THREE.ShapeGeometry {
  const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 8);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
  return g;
}

/** 卡面贴图：直接拿卡面画布当图（只读不画），sRGB */
function faceTexture(art: FaceArt): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(art.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISOTROPY;
  return t;
}

export interface CardParams {
  front: FaceArt;
  back: FaceArt;
  rarity: Rarity;
  /** 舞台共用的镭射贴图；卡片复制一份自己调偏移 */
  holo: THREE.Texture;
}

/** 开盒里的那张卡：正反两面 + 稀有 / 隐藏款的镭射罩 + 珍藏版的金色厚边。几何体、材质、贴图都归这张卡，dispose 时释放 */
export class Card3D {
  readonly group = new THREE.Group();
  /** 这张卡自己的贴图（正反面、镭射罩），开盒前预先传上 GPU 用 */
  readonly textures: THREE.Texture[] = [];
  private readonly owned: { dispose(): void }[] = [];
  private readonly holoTexture: THREE.Texture | null;

  constructor({ front, back, rarity, holo }: CardParams) {
    const own = <T extends { dispose(): void }>(x: T): T => {
      this.owned.push(x);
      return x;
    };
    const texture = <T extends THREE.Texture>(t: T): T => {
      this.textures.push(t);
      return own(t);
    };
    const thick = front.effects.thick;
    const half = (thick ? THICK_DEPTH : 0.008) / 2;
    const r = cardRadius(front);
    const geometry = own(roundedRectGeometry(CARD_SIZE.w, CARD_SIZE.h, r));
    const face = (art: FaceArt) => own(new THREE.MeshBasicMaterial({ map: texture(faceTexture(art)), alphaTest: 0.5, toneMapped: false }));

    const frontMesh = new THREE.Mesh(geometry, face(front));
    frontMesh.name = 'front';
    frontMesh.position.z = half;
    const backMesh = new THREE.Mesh(geometry, face(back));
    backMesh.name = 'back';
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -half;
    this.group.add(frontMesh, backMesh);

    if (thick) {
      // 只露侧面：挤出体的两个端面藏起来，正反面贴图盖在上面
      const edgeGeometry = own(new THREE.ExtrudeGeometry(roundedShape(CARD_SIZE.w - 0.002, CARD_SIZE.h - 0.002, r), { depth: half * 2 - 0.002, bevelEnabled: false, curveSegments: 8 }));
      edgeGeometry.translate(0, 0, -half + 0.001);
      const hidden = own(new THREE.MeshBasicMaterial({ visible: false }));
      const gold = own(new THREE.MeshStandardMaterial({ color: '#E8B64A', metalness: 1, roughness: 0.3 }));
      const edge = new THREE.Mesh(edgeGeometry, [hidden, gold]);
      edge.name = 'edge';
      this.group.add(edge);
    }

    this.holoTexture = null;
    if (HOLO_OPACITY[rarity] > 0) {
      const t = texture(holo.clone());
      t.needsUpdate = true;
      this.holoTexture = t;
      const material = own(new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: HOLO_OPACITY[rarity], blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'holo';
      mesh.position.z = half + 0.002;
      this.group.add(mesh);
    }
    this.group.visible = false;
  }

  pose(p: CardPose, time: number): void {
    this.group.visible = p.visible;
    this.group.position.set(p.x, p.y, p.z);
    this.group.rotation.set(p.rx, p.ry, p.rz);
    this.group.scale.setScalar(p.scale);
    if (this.holoTexture) this.holoTexture.offset.set(...holoOffset(p.ry, time));
  }

  dispose(): void {
    for (const x of this.owned) x.dispose();
    this.owned.length = 0;
  }
}
