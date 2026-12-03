import type { PoseId } from './poses';

/** 地板区域，单位是房间宽高的百分比（宠物设计文档 §7.5） */
export const FLOOR = { x0: 12, x1: 88, y0: 58, y1: 86 };

export const SPOTS = [
  { id: 's0', x: 18, y: 60 },
  { id: 's1', x: 34, y: 66 },
  { id: 's2', x: 50, y: 70 },
  { id: 's3', x: 66, y: 64 },
  { id: 's4', x: 22, y: 78 },
  { id: 's5', x: 42, y: 84 },
  { id: 's6', x: 62, y: 80 },
  { id: 's7', x: 80, y: 74 },
] as const;

/** 摆在房间里的玩具。激光笔不占位置 */
export const TOY_ANCHORS: Record<string, { x: number; y: number }> = {
  tower: { x: 16, y: 62 },
  box: { x: 80, y: 72 },
  yarn: { x: 40, y: 84 },
  wand: { x: 64, y: 60 },
};

const FLOOR_TOYS = ['tower', 'box', 'yarn', 'wand'] as const;
const IDLE = ['sit', 'lie', 'sleep', 'walk'] as const;

export interface PetMoment {
  index: number;
  action: PoseId;
  x: number;
  y: number;
  facing: 1 | -1;
  scale: number;
  spotId: string;
  /** 正在玩的玩具；激光笔不改位置 */
  prop: string | null;
}

function mix(n: number): number {
  let x = n >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function walkFrame(intoMs: number): 'walk-a' | 'walk-b' {
  return intoMs % 800 < 400 ? 'walk-a' : 'walk-b';
}

function segmentAt(seed: number, timeMs: number): { index: number; into: number } {
  let t = 0;
  const time = Math.max(0, Math.floor(timeMs));
  for (let i = 0; i < 100000; i++) {
    const dur = 4000 + Math.floor(mix(seed + i * 997) * 8001);
    if (t + dur > time) return { index: i, into: time - t };
    t += dur;
  }
  return { index: 0, into: 0 };
}

function shuffleSpots(seed: number, seg: number): number[] {
  const order = SPOTS.map((_, i) => i);
  let s = (seed + seg * 131) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }
  return order;
}

export function scaleAt(y: number): number {
  const t = (y - FLOOR.y0) / (FLOOR.y1 - FLOOR.y0);
  return 0.8 + 0.2 * Math.min(1, Math.max(0, t));
}

export function insideFloor(x: number, y: number): boolean {
  return x >= FLOOR.x0 && x <= FLOOR.x1 && y >= FLOOR.y0 && y <= FLOOR.y1;
}

/**
 * 这一帧所有宠物的动作和位置。同一段时间内站位不重复。
 * 每段 4–12 秒。petCount 不能超过站位数量（家里最多 7 只，站位 8 个）。
 */
export function herdBehavior(seed: number, petCount: number, timeMs: number, toyIds: readonly string[]): PetMoment[] {
  if (petCount <= 0) return [];
  if (petCount > SPOTS.length) throw new Error('宠物比站位多');
  const seg = segmentAt(seed, timeMs);
  const order = shuffleSpots(seed, seg.index);
  const toys = FLOOR_TOYS.filter(id => toyIds.includes(id));
  const playIndex = toys.length > 0 ? seg.index % petCount : -1;
  const moments: PetMoment[] = [];
  for (let index = 0; index < petCount; index++) {
    const spot = SPOTS[order[index]!]!;
    let action: PoseId = 'sit';
    let x: number = spot.x;
    let y: number = spot.y;
    let prop: string | null = null;
    if (index === playIndex) {
      const toy = toys[seg.index % toys.length]!;
      action = 'play';
      x = TOY_ANCHORS[toy]!.x;
      y = TOY_ANCHORS[toy]!.y;
      prop = toy;
    } else if (toyIds.includes('laser') && index === (seg.index + 1) % petCount) {
      action = 'play';
      prop = 'laser';
    } else {
      const pick = IDLE[Math.floor(mix(seed + seg.index * 13 + index * 17) * IDLE.length)]!;
      action = pick === 'walk' ? walkFrame(seg.into) : pick;
    }
    const facing: 1 | -1 = mix(seed + seg.index * 3 + index * 9) < 0.5 ? -1 : 1;
    moments.push({ index, action, x, y, facing, scale: scaleAt(y), spotId: spot.id, prop });
  }
  return moments;
}

/** 单只宠物。petCount 要传，这样它才能躲开其他宠物的站位 */
export function petBehavior(seed: number, index: number, timeMs: number, toyIds: readonly string[], petCount: number): PetMoment {
  const found = herdBehavior(seed, petCount, timeMs, toyIds)[index];
  if (!found) throw new Error('宠物序号超出这一帧的数量');
  return found;
}

/** 减少动态效果：每只宠物坐在各自的固定站位，不走动 */
export function stillMoments(petCount: number): PetMoment[] {
  return Array.from({ length: Math.min(petCount, SPOTS.length) }, (_, index) => {
    const spot = SPOTS[index]!;
    return { index, action: 'sit', x: spot.x, y: spot.y, facing: 1, scale: scaleAt(spot.y), spotId: spot.id, prop: null };
  });
}
