/** 展示墙的颜色。射灯和阴影是画出来的，不用实时灯光和阴影贴图（设计文档 §10.3：阴影只在盒子场景） */

export const WALLPAPER = 0xf6e7d6;
export const STRIPE_A = '#F6E7D6';
export const STRIPE_B = '#F2DFCB';
/** 一条条纹的世界宽度，墙纸贴图按这个重复 */
export const STRIPE_WORLD = 0.18;
export const RAIL = 0x8a5a30;

export const FRAME = {
  card: 0x8a5a30,
  empty: 0xa67c52,
  locked: 0xb79b7a,
  next: 0xf08a38,
} as const;

export const MAT = {
  card: 0xfff8f0,
  empty: 0xfff9f2,
  locked: 0xe4d3c0,
  next: 0xffe3cc,
} as const;

/** 亮着的黄铜灯罩 */
export const LAMP = 0xc6a15b;
/** 锁着的格子：灯还在，但不亮 */
export const LAMP_DIM = 0x6a5438;
export const LAMP_BULB = 0xfff3c4;
export const LAMP_BULB_OFF = 0x4a4036;
