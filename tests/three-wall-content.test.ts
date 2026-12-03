import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildWallContent } from '../src/three/wall/content';
import { COL_PITCH } from '../src/three/wall/layout';
import { FRAME, LAMP, LAMP_BULB, LAMP_BULB_OFF, LAMP_DIM } from '../src/three/wall/look';
import type { WallSlotDesc } from '../src/three/wall/types';

function slots(kinds: WallSlotDesc['kind'][]): WallSlotDesc[] {
  return kinds.map((kind, index) => ({ index, kind }));
}

describe('展示墙场景图', () => {
  it('12 格：墙纸、挂镜线、相框和射灯，下一个可解锁的框是橘色', () => {
    const kinds: WallSlotDesc['kind'][] = [
      'card', 'card', 'card', 'card', 'card', 'card', 'empty', 'next', 'locked', 'locked', 'locked', 'locked',
    ];
    const pool = new THREE.Texture();
    const built = buildWallContent(slots(kinds), { wallpaper: null, pool, cone: null });
    expect(built.group.getObjectByName('wallpaper')).toBeTruthy();
    expect(built.group.getObjectByName('rail')).toBeTruthy();
    expect(built.group.getObjectByName('frame-0')!.position.x).toBeCloseTo(-COL_PITCH);
    expect(built.group.getObjectByName('frame-11')).toBeTruthy();
    const lit = built.group.getObjectByName('frame-0')!;
    expect(lit.getObjectByName('hood')).toBeTruthy();
    expect(lit.getObjectByName('arm')).toBeTruthy();
    expect(Math.abs((lit.getObjectByName('hood-side') as THREE.Mesh).rotation.z)).toBeGreaterThan(0);
    expect(((lit.getObjectByName('bulb') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex()).toBe(LAMP_BULB);
    expect(((lit.getObjectByName('hood') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex()).toBe(LAMP);
    expect(lit.getObjectByName('pool')).toBeTruthy();
    expect(lit.getObjectByName('shadow')).toBeTruthy();
    // 空格照常亮；锁着的格子没有亮灯珠，也没有墙纸光斑
    const empty = built.group.getObjectByName('frame-6')!;
    expect(empty.getObjectByName('bulb')).toBeTruthy();
    expect(empty.getObjectByName('pool')).toBeTruthy();
    const lockedLamp = built.group.getObjectByName('frame-8')!;
    expect(lockedLamp.getObjectByName('bulb')).toBeUndefined();
    expect(lockedLamp.getObjectByName('pool')).toBeUndefined();
    expect(((lockedLamp.getObjectByName('bulb-off') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex()).toBe(LAMP_BULB_OFF);
    expect(((lockedLamp.getObjectByName('hood') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex()).toBe(LAMP_DIM);
    // 没有画布就不建卡面（贴图在浏览器里测）
    expect(built.group.getObjectByName('frame-0')!.getObjectByName('card')).toBeUndefined();
    const bar = built.group.getObjectByName('frame-7')!.getObjectByName('bar') as THREE.Mesh;
    expect((bar.material as THREE.MeshBasicMaterial).color.getHex()).toBe(FRAME.next);
    const locked = built.group.getObjectByName('frame-8')!.getObjectByName('bar') as THREE.Mesh;
    expect((locked.material as THREE.MeshBasicMaterial).color.getHex()).toBe(FRAME.locked);
    const types: string[] = [];
    built.group.traverse(obj => {
      types.push(obj.type);
      expect(obj.castShadow, obj.name).toBe(false);
      expect(obj.receiveShadow, obj.name).toBe(false);
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material;
      if (mat && !Array.isArray(mat)) expect(mat.type).toBe('MeshBasicMaterial');
    });
    expect(types.some(t => t.endsWith('Light'))).toBe(false);
    built.dispose();
    built.dispose();
  });

  it('没有格子时不放挂镜线，dispose 可以重复调用', () => {
    const built = buildWallContent([]);
    expect(built.group.getObjectByName('wallpaper')).toBeTruthy();
    expect(built.group.getObjectByName('rail')).toBeUndefined();
    expect(built.group.getObjectByName('frames')!.children).toHaveLength(0);
    built.dispose();
  });
});
