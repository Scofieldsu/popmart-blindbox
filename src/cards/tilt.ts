/** 卡面上的光点位置，0–1，左上为 (0, 0) */
export interface Point {
  x: number;
  y: number;
}

/** 倾斜角（度）和光点位置（百分比） */
export interface Tilt {
  rx: number;
  ry: number;
  mx: number;
  my: number;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** 光点 → 倾斜：上下最多 ±9°，左右最多 ±11°（原型的手感） */
export function tiltFromPoint(p: Point): Tilt {
  const x = clamp01(p.x);
  const y = clamp01(p.y);
  return { rx: (0.5 - y) * 18, ry: (x - 0.5) * 22, mx: x * 100, my: y * 100 };
}

/** 没有指针和陀螺仪时的自动摆动（t 是秒）；phase 让同屏的卡不同步 */
export function idlePoint(t: number, phase: number): Point {
  return { x: 0.5 + Math.sin(t * 0.8 + phase) * 0.25, y: 0.45 + Math.cos(t * 0.6 + phase) * 0.2 };
}

/** 陀螺仪（deviceorientation 的 beta 前后、gamma 左右，单位度）→ 光点；rest 是开始时的手机姿态，偏 ±20° 到边 */
export function pointFromOrientation(beta: number, gamma: number, rest: Orientation): Point {
  return { x: clamp01(0.5 + (gamma - rest.gamma) / 40), y: clamp01(0.5 + (beta - rest.beta) / 40) };
}

export interface Orientation {
  beta: number;
  gamma: number;
}

/** 陀螺仪基准跟着当前姿态慢慢走（时间常数 tau 秒，dt 是距上一次事件的秒数）：换个姿势拿手机后，卡片几秒内回到居中 */
export function recalibrate(rest: Orientation, current: Orientation, dt: number, tau = 4): Orientation {
  const k = 1 - Math.exp(-Math.max(0, dt) / tau);
  return { beta: rest.beta + (current.beta - rest.beta) * k, gamma: rest.gamma + (current.gamma - rest.gamma) * k };
}

/** 系统开了「减少动态效果」时不自动摆动、不跟陀螺仪；手指拖动是用户自己动的，照常 */
export function motionInputs(o: { idle: boolean; gyro: boolean }, reducedMotion: boolean): { idle: boolean; gyro: boolean } {
  return reducedMotion ? { idle: false, gyro: false } : { idle: o.idle, gyro: o.gyro };
}

/** 写到 .mz-card 上的 CSS 变量 */
export function tiltVars(t: Tilt): Record<'--rx' | '--ry' | '--mx' | '--my', string> {
  return { '--rx': `${t.rx.toFixed(2)}deg`, '--ry': `${t.ry.toFixed(2)}deg`, '--mx': `${t.mx.toFixed(1)}%`, '--my': `${t.my.toFixed(1)}%` };
}

/** 由卡面 key 算出固定的摆动相位，范围 [0, 6.28) */
export function phaseOf(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return (h % 628) / 100;
}
