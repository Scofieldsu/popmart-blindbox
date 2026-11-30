import type { BoxTier } from '../../../content/types';
import { easeOutBack, easeOutCubic, smooth } from '../timeline';

/**
 * 三档盒子的尺寸和开盖姿态（原型 buildT1 / buildT2 / buildT3 里的 open / tick），只算数字。
 * 长度是世界单位，盒子立在展台顶面（y = PEDESTAL_H）上
 */

/** 展台高度 */
export const PEDESTAL_H = 0.14;

export interface TierDims {
  /** 盒顶（不含盖子）离展台顶面的高度；卡片从这里升起 */
  topY: number;
  /** 盒缝漏光那一圈：宽、高、深、离展台顶面的高度 */
  seam: readonly [number, number, number, number];
  /** 盒内点光源离展台顶面的高度 */
  lightY: number;
}

export const TIER_DIMS: Record<BoxTier, TierDims> = {
  // 普通盒：盒身 1 × 1.1 × 1，盖子罩住顶上 0.14
  basic: { topY: 1.1, seam: [1.04, 0.03, 1.04, 0.96], lightY: 0.8 },
  // 精品盒：盒身 1.05 × 0.95 × 1.05，盖子 1.1 宽、罩住顶上 0.16
  premium: { topY: 0.95, seam: [1.12, 0.03, 1.12, 0.79], lightY: 0.65 },
  // 豪华盒：箱身 1.15 × 0.78 × 0.95，底下金球脚 0.07
  deluxe: { topY: 0.85, seam: [1.19, 0.035, 0.99, 0.855], lightY: 0.75 },
};

/** 相对合盖时的位移和转角 */
export interface LidOffset {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}

/** 普通盒：0.9–1.5 盖子向左后上方弹飞 */
export function basicLid(tau: number): LidOffset {
  const p = easeOutCubic((tau - 0.9) / 0.6);
  return { x: -p * 0.8, y: p * 3.2, z: -p * 1.4, rx: -p * 1.6, ry: 0, rz: p * 0.7 };
}

/** 精品盒：0.8–1.1 蝴蝶结边转边缩没，1.0–1.7 盖子飘走 */
export function premiumOpen(tau: number): { bowScale: number; bowSpin: number; lid: LidOffset } {
  const u = smooth(0.8, 1.1, tau);
  const q = easeOutCubic((tau - 1.0) / 0.7);
  return {
    bowScale: Math.max(0.001, 1 - u),
    bowSpin: u * 3,
    lid: { x: -q * 0.6, y: q * 3.2, z: -q * 1.2, rx: -q * 1.3, ry: 0, rz: q * 0.5 },
  };
}

export interface DeluxePose {
  /** 箱盖绕后沿的转角（负数是向后翻开），回弹时会转过头 */
  lidAngle: number;
  /** 开锁时锁片弹一下 */
  plateScale: number;
  /** 宝石自发光强度：一直呼吸，开锁时一闪 */
  gemGlow: number;
  /** 宝石前的闪光 */
  flare: { opacity: number; scale: number; rotation: number };
  /** 周围金粉的不透明度：1.0–1.6 消失 */
  auraOpacity: number;
}

/** 豪华盒：0.5–0.95 开锁（锁片弹一下、宝石一闪），0.9–1.8 箱盖向后翻开；time 驱动宝石呼吸 */
export function deluxeOpen(tau: number, time: number): DeluxePose {
  const q = easeOutBack((tau - 0.9) / 0.9);
  const click = smooth(0.5, 0.62, tau) * (1 - smooth(0.66, 0.95, tau));
  return {
    lidAngle: -q * 1.85,
    plateScale: 1 + click * 0.12,
    gemGlow: 0.4 + 0.3 * Math.sin(time * 3) + click * 6,
    flare: { opacity: click, scale: 0.05 + click * 0.55, rotation: click * 1.2 },
    auraOpacity: 0.9 * (1 - smooth(1.0, 1.6, tau)),
  };
}

/** 金粉颗数 */
export const AURA_COUNT = 46;

/** 第 i 颗金粉在 time 时的位置（相对豪华盒的 group g：它比模型根节点高 FT = 0.07）：绕着盒子转、上下浮 */
export function auraPoint(i: number, time: number): [number, number, number] {
  const a = time * (0.35 + (i % 5) * 0.04) + i * 2.399;
  const r = 0.95 + 0.15 * Math.sin(time * 0.7 + i);
  return [Math.cos(a) * r, 0.15 + (i / AURA_COUNT) * 1.25 + 0.06 * Math.sin(time * 1.3 + i), Math.sin(a) * r];
}
