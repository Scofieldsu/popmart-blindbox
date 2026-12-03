/** 动作模板。头、耳、身体、尾巴的路径在局部坐标，挂点决定放到 200×230 框里的哪里（宠物设计文档 §7.2） */

export const VIEW_W = 200;
export const VIEW_H = 230;
export const STROKE = '#5A4036';

/** 头，中心在 (0, 0)，对应示意稿坐姿的头 */
export const HEAD_PATH = 'M-68 2 C-68 -38 -38 -55 0 -55 C38 -55 68 -38 68 2 C68 37 40 55 0 55 C-40 55 -68 37 -68 2 Z';
export const EAR_L = 'M-56 -21 L-52 -69 Q-50 -78 -42 -73 L-12 -47 Z';
export const EAR_R = 'M56 -21 L52 -69 Q50 -78 42 -73 L12 -47 Z';
export const INNER_L = 'M-48 -28 L-50 -58 L-28 -42 Z';
export const INNER_R = 'M48 -28 L50 -58 L28 -42 Z';
/** 身体，中心在 (0, 0) */
export const BODY_PATH = 'M-40 -34 C-52 -2 -48 32 -20 34 L20 34 C48 32 52 -2 40 -34 Z';
/** 尾巴从根部 (0, 0) 画出去 */
export const TAIL_PATH = 'M0 0 C40 6 54 -28 36 -52';

export const POSE_IDS = ['sit', 'walk-a', 'walk-b', 'lie', 'sleep', 'eat', 'play', 'belly', 'roll', 'special'] as const;
export type PoseId = (typeof POSE_IDS)[number];

export interface Anchor {
  x: number;
  y: number;
  rot: number;
}

export interface Pose {
  id: PoseId;
  body: Anchor & { sx: number; sy: number };
  head: Anchor;
  neck: Anchor;
  tail: Anchor;
  paws: [Anchor, Anchor];
  /** 眼睛睁开的程度，1 是全睁，睡觉接近 0 */
  eyes: number;
}

const a = (x: number, y: number, rot = 0): Anchor => ({ x, y, rot });
const body = (x: number, y: number, rot: number, sx = 1, sy = 1) => ({ x, y, rot, sx, sy });

export const POSES: Record<PoseId, Pose> = {
  sit: {
    id: 'sit',
    body: body(100, 174, 0),
    head: a(100, 93),
    neck: a(100, 140),
    tail: a(136, 198),
    paws: [a(84, 206), a(116, 206)],
    eyes: 1,
  },
  'walk-a': {
    id: 'walk-a',
    body: body(96, 176, -8),
    head: a(112, 88, -10),
    neck: a(104, 138, -8),
    tail: a(128, 198, 18),
    paws: [a(68, 208), a(126, 202)],
    eyes: 1,
  },
  'walk-b': {
    id: 'walk-b',
    body: body(104, 176, 8),
    head: a(90, 88, 10),
    neck: a(98, 138, 8),
    tail: a(142, 196, -16),
    paws: [a(78, 202), a(134, 208)],
    eyes: 1,
  },
  lie: {
    id: 'lie',
    body: body(108, 188, -8, 1.4, 0.62),
    head: a(58, 166, -16),
    neck: a(78, 176, -10),
    tail: a(158, 196, 8),
    paws: [a(86, 206), a(124, 208)],
    eyes: 1,
  },
  sleep: {
    id: 'sleep',
    body: body(112, 186, 18, 1.15, 0.78),
    head: a(74, 174, 26),
    neck: a(90, 180, 18),
    tail: a(148, 190, 36),
    paws: [a(96, 202), a(118, 204)],
    eyes: 0.18,
  },
  eat: {
    id: 'eat',
    body: body(96, 178, 6, 1, 0.96),
    head: a(124, 132, 22),
    neck: a(110, 156, 12),
    tail: a(132, 198, -12),
    paws: [a(84, 206), a(118, 206)],
    eyes: 0.72,
  },
  play: {
    id: 'play',
    body: body(100, 170, -12, 1, 1.04),
    head: a(88, 76, -14),
    neck: a(94, 128, -10),
    tail: a(140, 186, -48),
    paws: [a(76, 204), a(122, 198)],
    eyes: 1,
  },
  belly: {
    id: 'belly',
    body: body(100, 176, 0, 1.2, 0.72),
    head: a(100, 132, 4),
    neck: a(100, 154),
    tail: a(148, 186, 20),
    paws: [a(78, 148), a(122, 146)],
    eyes: 0.55,
  },
  roll: {
    id: 'roll',
    body: body(104, 172, 48, 1.05, 0.86),
    head: a(68, 138, 36),
    neck: a(84, 156, 28),
    tail: a(146, 168, 24),
    paws: [a(92, 196), a(124, 154)],
    eyes: 1,
  },
  special: {
    id: 'special',
    body: body(100, 168, 0, 0.92, 1.16),
    head: a(100, 68, -6),
    neck: a(100, 118, -4),
    tail: a(136, 190, -18),
    paws: [a(84, 208), a(136, 118)],
    eyes: 1,
  },
};

export function getPose(id: PoseId): Pose {
  return POSES[id];
}

/** 三个挂点：头、脖子，身体挂点是身体轮廓路径本身 */
export function poseAnchors(id: PoseId): { head: Anchor; neck: Anchor; body: string } {
  const pose = POSES[id];
  return { head: pose.head, neck: pose.neck, body: BODY_PATH };
}
