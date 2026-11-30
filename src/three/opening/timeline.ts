import type { BoxTier, Rarity } from '../../content/types';
import type { OpeningCue } from './types';

/**
 * 开盒时间轴（设计文档 §5.5，数值全部来自原型 box-v2.html）。τ 是开盒后的秒数，time 是舞台时钟（待机摆动、
 * 宝石呼吸、彩虹色相这些一直在动的效果用它）。这里只算数字，3D 场景和 2D 降级都照着用
 */

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** 同 GLSL smoothstep */
export function smooth(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

export const easeOutCubic = (x: number): number => 1 - Math.pow(1 - clamp01(x), 3);

/** 回弹缓动：先冲过 1 再回到 1（两端精确取 0 和 1，翻面前卡片的转角正好是 π） */
export function easeOutBack(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/** 豪华盒开锁（宝石一闪 +「咔哒」） */
export const TAU_UNLOCK = 0.5;
/** 卡片从盒里升起 */
export const TAU_CARD = 1.45;
/** 翻面闪爆、结果标题出现；skip() 跳到这里 */
export const TAU_FLASH = 2.97;
/** 动画结束，界面显示按钮（done 完成） */
export const TAU_DONE = 3.4;
/** 场景亮度恢复完，之后卡片停在最终姿态轻轻浮动 */
export const TAU_SETTLED = 4.6;

/** 开盒时 τ 每帧最多前进这么多秒：卡顿或切回前台时动画从原处继续，不会一下跳到结尾 */
export const MAX_STEP = 0.1;

/** 截图帧的时钟：time = FRAME_TIME + τ（待机帧 τ 按 0 算）；粒子用固定种子 */
export const FRAME_TIME = 1.2;
export const FRAME_SEED = 7;

export function frameTime(tau: number | null, time?: number): number {
  return time ?? FRAME_TIME + Math.max(0, tau ?? 0);
}

/** 摇晃幅度（弧度）随稀有度 */
export const SHAKE_AMP: Record<Rarity, number> = { n: 0.035, r: 0.055, sp: 0.085 };
/** 翻面闪爆的峰值不透明度 */
export const FLASH_PEAK: Record<Rarity, number> = { n: 0.45, r: 0.7, sp: 0.95 };

/** 待机：绕竖轴来回转（弧度）和上下轻浮（世界单位） */
export function idleSway(time: number, phase: number): { yaw: number; bob: number } {
  return { yaw: Math.sin(time * 0.7 + phase) * 0.42, bob: Math.sin(time * 2 + phase) * 0.008 };
}

/** 场景变暗程度 0–1：0.15 起变暗，3.4–4.6 恢复到 45% */
export function sceneDim(tau: number): number {
  return smooth(0.15, 0.9, tau) * (1 - 0.55 * smooth(TAU_DONE, TAU_SETTLED, tau));
}

/** 摇晃：待机转角还保留多少、绕 z 轴的摆角、上跳高度 */
export function boxShake(tau: number, rarity: Rarity): { idleYaw: number; roll: number; lift: number } {
  const env = smooth(0, 0.25, tau) * (1 - smooth(0.78, 0.92, tau));
  return {
    idleYaw: 1 - smooth(0, 0.5, tau),
    roll: Math.sin(tau * 42) * SHAKE_AMP[rarity] * env,
    lift: Math.abs(Math.sin(tau * 21)) * 0.035 * env,
  };
}

/** 盒缝漏光的不透明度：0.05–0.5 亮起、带闪烁，0.95–1.2 熄灭 */
export function seamGlow(tau: number): number {
  return smooth(0.05, 0.5, tau) * (1 - smooth(0.95, 1.2, tau)) * (0.75 + 0.25 * Math.sin(tau * 18));
}

/** 盒内点光源强度 */
export function innerLight(tau: number): number {
  return smooth(0.95, 1.4, tau) * (1 - 0.5 * smooth(3.2, 4, tau)) * 8;
}

/** 光柱：不透明度、半径缩放、高度缩放 */
export function beam(tau: number, rarity: Rarity): { opacity: number; radius: number; height: number } {
  const bk = smooth(1.05, 1.6, tau);
  return { opacity: bk * (1 - 0.55 * smooth(3.1, 3.9, tau)) * (rarity === 'n' ? 0.55 : 0.85), radius: 0.6 + 0.4 * bk, height: bk };
}

/** 光柱转速（弧度） */
export const beamSpin = (time: number): number => time * 0.8;

/** 光晕：rise 是从盒缝升到盒顶上方的进度，亮度跟光柱和漏光走 */
export function halo(tau: number, beamOpacity: number, glowOpacity: number): { rise: number; opacity: number } {
  return { rise: smooth(0.9, 1.3, tau), opacity: Math.max(beamOpacity * 0.9, glowOpacity * 0.45) };
}

export interface CardPose {
  visible: boolean;
  /** 升起进度 0–1（2D 降级用） */
  rise: number;
  /** 翻面进度：0 背面朝前，1 正面朝前；回弹时会略超过 1 */
  flip: number;
  /** 世界坐标位置、欧拉角（XYZ 顺序）、缩放 */
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
}

/** 卡片升起后停在镜头前的位置（世界坐标）；翻面的那团粒子也在这里炸开 */
export const CARD_REST: readonly [number, number, number] = [0, 1.45, 2.4];

/**
 * 卡片：1.45 起背面朝前从盒里升起（只在卡面内旋转 3 圈半，不提前露出正面）、飞到镜头前；
 * 2.75–3.2 回弹翻面；3.2 以后轻轻浮动。boxTop 是盒顶的世界高度
 */
export function cardPose(tau: number, boxTop: number): CardPose {
  const k = easeOutCubic((tau - TAU_CARD) / 1.15);
  const fl = smooth(3.2, 3.7, tau);
  const start = boxTop - 0.4;
  const flip = easeOutBack((tau - 2.75) / 0.45);
  return {
    visible: tau >= TAU_CARD,
    rise: k,
    flip,
    x: CARD_REST[0],
    y: start + (CARD_REST[1] - start) * k + Math.sin((tau - 3.2) * 2) * 0.03 * fl,
    z: CARD_REST[2] * k,
    rx: -0.2 + Math.sin((tau - 3.2) * 1.1) * 0.05 * fl,
    ry: Math.PI + flip * Math.PI + Math.sin((tau - 3.2) * 1.3) * 0.2 * fl,
    rz: (1 - k) * 3 * Math.PI,
    scale: 0.55 + 0.45 * k,
  };
}

/** 镭射贴图的偏移：跟着卡片转角和时钟慢慢流动 */
export function holoOffset(cardRotY: number, time: number): [number, number] {
  return [cardRotY * 0.25 + time * 0.05, time * 0.03];
}

/** 翻面闪爆：2.97 前后 0.22 秒线性亮起又熄灭 */
export function flashOpacity(tau: number, rarity: Rarity): number {
  return Math.max(0, 1 - Math.abs(tau - TAU_FLASH) / 0.22) * FLASH_PEAK[rarity];
}

/** 结果标题：2.97 之后 0.3 秒淡入、0.35 秒从 0.6 倍回弹放大到 1 倍 */
export function titlePose(tau: number): { visible: boolean; opacity: number; scale: number } {
  if (tau <= TAU_FLASH) return { visible: false, opacity: 0, scale: 0.6 };
  return { visible: true, opacity: clamp01((tau - TAU_FLASH) / 0.3), scale: 0.6 + 0.4 * easeOutBack((tau - TAU_FLASH) / 0.35) };
}

/** 每一档的触感时刻：摇晃开始、豪华盒开锁、翻面闪爆 */
export function cueSchedule(tier: BoxTier): readonly { cue: OpeningCue; tau: number }[] {
  return [
    { cue: 'shake', tau: 0 },
    ...(tier === 'deluxe' ? [{ cue: 'unlock' as const, tau: TAU_UNLOCK }] : []),
    { cue: 'flash', tau: TAU_FLASH },
  ];
}

/** (from, to] 区间里经过的时刻 */
export function cuesBetween(from: number, to: number, tier: BoxTier): OpeningCue[] {
  return cueSchedule(tier).filter(c => c.tau > from && c.tau <= to).map(c => c.cue);
}

/** 一次开盒的触感时刻：每个只发一次；跳过时中间的时刻不补发，只补翻面闪爆 */
export class CueTracker {
  private last = -Infinity;
  private readonly fired = new Set<OpeningCue>();
  private readonly tier: BoxTier;

  constructor(tier: BoxTier) {
    this.tier = tier;
  }

  /** τ 前进到 tau：返回这次该发的时刻 */
  advance(tau: number): OpeningCue[] {
    if (tau <= this.last) return [];
    const due = cuesBetween(this.last, tau, this.tier).filter(c => !this.fired.has(c));
    for (const c of due) this.fired.add(c);
    this.last = tau;
    return due;
  }

  /** 跳到 tau：tau 之前没发的时刻作废，正好在 tau 的照常发 */
  skipTo(tau: number): OpeningCue[] {
    for (const c of cueSchedule(this.tier)) if (c.tau < tau) this.fired.add(c.cue);
    return this.advance(tau);
  }
}
