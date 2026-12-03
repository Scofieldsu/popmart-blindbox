import { describe, expect, it } from 'vitest';
import { PETS } from '../src/content/pets';
import { BREEDS } from '../src/pets/breeds';
import { BODY_PATH, POSE_IDS, POSES, poseAnchors } from '../src/pets/poses';

describe('动作模板', () => {
  it('坐、走两帧、趴、睡、吃、玩、翻肚皮、打滚、专属，每个都有三个挂点', () => {
    expect(POSE_IDS).toEqual(['sit', 'walk-a', 'walk-b', 'lie', 'sleep', 'eat', 'play', 'belly', 'roll', 'special']);
    for (const id of POSE_IDS) {
      const anchors = poseAnchors(id);
      for (const n of [anchors.head.x, anchors.head.y, anchors.head.rot, anchors.neck.x, anchors.neck.y, anchors.neck.rot]) {
        expect(Number.isFinite(n), id).toBe(true);
      }
      expect(anchors.body, id).toBe(BODY_PATH);
      expect(anchors.body.length).toBeGreaterThan(20);
      expect(POSES[id].paws).toHaveLength(2);
      expect(POSES[id].eyes).toBeGreaterThan(0);
      expect(POSES[id].eyes).toBeLessThanOrEqual(1);
    }
  });

  it('坐姿的脚在框底附近，头在身体上面', () => {
    const sit = POSES.sit;
    expect(sit.paws[0]!.y).toBeGreaterThan(190);
    expect(sit.head.y).toBeLessThan(sit.body.y);
    expect(sit.neck.y).toBeGreaterThan(sit.head.y);
    expect(sit.neck.y).toBeLessThan(sit.body.y);
  });
});

describe('品种参数', () => {
  it('每只宠物的品种都有画法，颜色齐全', () => {
    expect(PETS.map(p => p.breed).sort()).toEqual(Object.keys(BREEDS).sort());
    for (const look of Object.values(BREEDS)) {
      for (const color of [look.base, look.belly, look.eye, look.innerEar, look.patternColor]) {
        expect(color).toMatch(/^#[0-9A-F]{6}$/);
      }
      expect(['stripes', 'points', 'solid', 'patches', 'tabby', 'tuxedo']).toContain(look.pattern);
    }
    expect(BREEDS.ragdoll.fluff).toBe(true);
    expect(BREEDS.orange.fluff).toBe(false);
  });
});
