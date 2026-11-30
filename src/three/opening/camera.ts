/** 原型舞台（约 400×440）的相机：竖直视角 28°，从斜上方看展台 */
export const BASE_FOV = 28;
export const CAMERA_POSITION: readonly [number, number, number] = [0, 2.6, 7.0];
export const CAMERA_TARGET: readonly [number, number, number] = [0, 0.95, 0];

/**
 * 水平方向至少要看到的半宽（视角一半的正切）。原型舞台在这个值以上；竖屏手机（宽高比 0.46–0.75）
 * 按它加大竖直视角，盒子和翻面后的卡片左右都不出画
 */
export const MIN_HALF_WIDTH_TAN = 0.165;

export interface CameraFit {
  /** 竖直视角（度） */
  fov: number;
  position: readonly [number, number, number];
  target: readonly [number, number, number];
}

/** 按舞台宽高比定相机：宽舞台用原型视角，窄舞台加大竖直视角保住水平视野 */
export function fitCamera(aspect: number): CameraFit {
  const needed = (2 * Math.atan(MIN_HALF_WIDTH_TAN / Math.max(aspect, 0.01)) * 180) / Math.PI;
  return { fov: Math.max(BASE_FOV, needed), position: CAMERA_POSITION, target: CAMERA_TARGET };
}
