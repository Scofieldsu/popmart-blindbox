import * as THREE from 'three';
import { FRAME_H, FRAME_W, VIEW_WORLD_W, contentSpan, framePoses, type FramePose } from './layout';
import { FRAME, LAMP, LAMP_BULB, LAMP_BULB_OFF, LAMP_DIM, MAT, RAIL, STRIPE_WORLD, WALLPAPER } from './look';
import type { WallSlotDesc } from './types';

export interface WallTextures {
  wallpaper: THREE.Texture | null;
  pool: THREE.Texture | null;
  /** 卡面上半部的暖色光锥。锁着的格子和没有卡面的格子不用 */
  cone: THREE.Texture | null;
}

export interface BuiltWall {
  group: THREE.Group;
  /** 这次为卡面建的贴图。墙纸和光斑是外面传进来的，不在这里释放 */
  cardTextures: THREE.Texture[];
  dispose(): void;
}

function basic(color: number, map?: THREE.Texture | null, transparent = false): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, map: map ?? null, transparent, depthWrite: !transparent });
}

/** 锁着的格子灯不亮。空格、有卡、下一个可解锁的格子都亮 */
function lampLit(kind: WallSlotDesc['kind']): boolean {
  return kind !== 'locked';
}

/**
 * 墙上的小射灯。正对相机时要能看出是罩灯，不是一根横杆：
 * 墙座、短臂、宽罩顶，左右两片罩壁向外撇，罩口里露出灯珠。
 */
function addSpotlight(g: THREE.Group, lit: boolean): void {
  const top = FRAME_H / 2;
  const brass = basic(lit ? LAMP : LAMP_DIM);
  const mount = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.03), brass);
  mount.name = 'mount';
  mount.position.set(0, top + 0.03, 0.02);
  g.add(mount);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.05), brass);
  arm.name = 'arm';
  arm.position.set(0, top + 0.09, 0.055);
  g.add(arm);

  const hoodY = top + 0.16;
  const hoodZ = 0.09;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.13), brass);
  hood.name = 'hood';
  hood.position.set(0, hoodY, hoodZ);
  g.add(hood);

  const cheek = new THREE.BoxGeometry(0.04, 0.08, 0.12);
  const left = new THREE.Mesh(cheek, brass);
  left.name = 'hood-side';
  left.position.set(-0.21, hoodY - 0.035, hoodZ);
  left.rotation.z = 0.4;
  g.add(left);
  const right = new THREE.Mesh(cheek, brass);
  right.name = 'hood-side';
  right.position.set(0.21, hoodY - 0.035, hoodZ);
  right.rotation.z = -0.4;
  g.add(right);

  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(lit ? 0.28 : 0.16, 0.03, 0.04),
    basic(lit ? LAMP_BULB : LAMP_BULB_OFF),
  );
  // 只有亮着的灯珠叫 bulb：减少动态效果时的闪烁不会把锁着的灯点亮
  bulb.name = lit ? 'bulb' : 'bulb-off';
  bulb.position.set(0, hoodY - 0.04, hoodZ + 0.02);
  g.add(bulb);
}

function buildFrame(pose: FramePose, slot: WallSlotDesc, textures: WallTextures, anisotropy: number, cardTextures: THREE.Texture[]): THREE.Group {
  const g = new THREE.Group();
  g.name = `frame-${pose.index}`;
  g.position.set(pose.x, pose.y, 0.02);

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W - 0.02, FRAME_H - 0.02), basic(MAT[slot.kind]));
  plate.name = 'mat';
  plate.position.z = 0.005;
  g.add(plate);

  const barMat = basic(FRAME[slot.kind]);
  const t = 0.07;
  const depth = 0.045;
  const bars: readonly (readonly [number, number, number, number])[] = [
    [FRAME_W, t, 0, FRAME_H / 2 - t / 2],
    [FRAME_W, t, 0, -FRAME_H / 2 + t / 2],
    [t, FRAME_H - t * 2, -FRAME_W / 2 + t / 2, 0],
    [t, FRAME_H - t * 2, FRAME_W / 2 - t / 2, 0],
  ];
  for (const [w, h, x, y] of bars) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), barMat);
    bar.name = 'bar';
    bar.position.set(x, y, 0.02);
    g.add(bar);
  }

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W * 0.92, 0.08), basic(0x000000, null, true));
  shadow.name = 'shadow';
  (shadow.material as THREE.MeshBasicMaterial).opacity = 0.18;
  shadow.position.set(0, -FRAME_H / 2 - 0.02, 0.001);
  g.add(shadow);

  const lit = lampLit(slot.kind);
  if (textures.pool && lit) {
    const poolMat = basic(0xffffff, textures.pool, true);
    poolMat.depthWrite = false;
    const light = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W * 1.9, 1.05), poolMat);
    light.name = 'pool';
    light.position.set(0, FRAME_H / 2 + 0.06, 0.003);
    g.add(light);
  }

  addSpotlight(g, lit);

  if (slot.canvas) {
    const tex = new THREE.CanvasTexture(slot.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    cardTextures.push(tex);
    const cardW = FRAME_W - t * 2 - 0.04;
    const cardH = cardW * (7 / 5);
    const card = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), basic(0xffffff, tex));
    card.name = 'card';
    card.position.z = 0.03;
    g.add(card);
    if (textures.cone && lit) {
      const glowMat = basic(0xffffff, textures.cone, true);
      glowMat.depthWrite = false;
      glowMat.blending = THREE.NormalBlending;
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), glowMat);
      glow.name = 'cone';
      glow.position.z = 0.036;
      g.add(glow);
    }
  }
  return g;
}

/** 墙纸、挂镜线、相框、射灯和（有画布时的）卡面。没有灯对象，也不开投影 */
export function buildWallContent(slots: readonly WallSlotDesc[], textures: WallTextures = { wallpaper: null, pool: null, cone: null }, anisotropy = 1): BuiltWall {
  const span = contentSpan(slots.length);
  const group = new THREE.Group();
  group.name = 'wall';

  const height = Math.max(span.height, 0.01);
  if (textures.wallpaper) {
    textures.wallpaper.wrapS = THREE.RepeatWrapping;
    textures.wallpaper.wrapT = THREE.RepeatWrapping;
    textures.wallpaper.repeat.set(VIEW_WORLD_W / (STRIPE_WORLD * 2), height / (STRIPE_WORLD * 2));
    textures.wallpaper.needsUpdate = true;
  }
  const wallpaper = new THREE.Mesh(new THREE.PlaneGeometry(VIEW_WORLD_W, height), basic(WALLPAPER, textures.wallpaper));
  wallpaper.name = 'wallpaper';
  wallpaper.position.set(0, span.height === 0 ? 0 : (span.top + span.bottom) / 2, 0);
  group.add(wallpaper);

  if (span.height > 0) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(VIEW_WORLD_W, 0.07, 0.06), basic(RAIL));
    rail.name = 'rail';
    rail.position.set(0, span.top - 0.1, 0.04);
    group.add(rail);
  }

  const cardTextures: THREE.Texture[] = [];
  const frames = new THREE.Group();
  frames.name = 'frames';
  for (const pose of framePoses(slots.length)) frames.add(buildFrame(pose, slots[pose.index]!, textures, anisotropy, cardTextures));
  group.add(frames);

  group.traverse(obj => {
    obj.castShadow = false;
    obj.receiveShadow = false;
  });

  return {
    group,
    cardTextures,
    dispose() {
      const mats = new Set<THREE.Material>();
      const geos = new Set<THREE.BufferGeometry>();
      group.traverse(obj => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) geos.add(mesh.geometry);
        const mat = mesh.material;
        if (Array.isArray(mat)) for (const m of mat) mats.add(m);
        else if (mat) mats.add(mat);
      });
      for (const geo of geos) geo.dispose();
      for (const mat of mats) mat.dispose();
      for (const tex of cardTextures) tex.dispose();
      group.removeFromParent();
    },
  };
}
