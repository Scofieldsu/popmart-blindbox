import { describe, expect, it } from 'vitest';
import { ITEMS, PETS } from '../src/content';
import { herdBehavior, insideFloor, petBehavior, stillMoments, walkFrame } from '../src/pets/behavior';
import { BREEDS } from '../src/pets/breeds';
import { iconMark, wearLayer, wearMark } from '../src/pets/outfits';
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

describe('衣服和商品图标', () => {
  it('每件衣服对每个动作都有画法，位置跟着挂点走', () => {
    const wears = ITEMS.filter(item => item.kind === 'wear');
    expect(wears.length).toBeGreaterThanOrEqual(13);
    for (const item of wears) {
      const sit = wearMark(item.id, POSES.sit);
      const lie = wearMark(item.id, POSES.lie);
      expect(sit).not.toBe(lie);
      for (const id of POSE_IDS) expect(wearMark(item.id, POSES[id])).toContain(item.id);
    }
  });

  it('披风画在身体后面', () => {
    expect(wearLayer('cape')).toBe('behind');
  });

  it('每件商品都有图标', () => {
    for (const item of ITEMS) expect(iconMark(item.id)).toContain(item.id);
  });
});

describe('房间行为', () => {
  it('同一种子和时间结果一致，站位不出地板，同一时刻不重叠', () => {
    const toys = ['yarn', 'box', 'tower', 'laser'];
    const a = herdBehavior(1, 7, 12_000, toys);
    const b = herdBehavior(1, 7, 12_000, toys);
    expect(a).toEqual(b);
    expect(a).toHaveLength(7);
    expect(new Set(a.map(m => m.spotId)).size).toBe(7);
    expect(new Set(a.map(m => `${m.x},${m.y}`)).size).toBe(7);
    for (const m of a) {
      expect(insideFloor(m.x, m.y)).toBe(true);
      expect(m.scale).toBeGreaterThanOrEqual(0.8);
      expect(m.scale).toBeLessThanOrEqual(1);
    }
    expect(petBehavior(1, 0, 12_000, toys, 7)).toEqual(a[0]);
    expect(walkFrame(0)).toBe('walk-a');
    expect(walkFrame(400)).toBe('walk-b');
  });

  it('减少动态效果时大家坐在固定站位', () => {
    const still = stillMoments(3);
    expect(still.map(m => m.action)).toEqual(['sit', 'sit', 'sit']);
    expect(new Set(still.map(m => m.spotId)).size).toBe(3);
    expect(stillMoments(0)).toEqual([]);
  });
});
