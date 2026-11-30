import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { DARK_BG, STAGE_LOOK, hslToHex, lightLevels, omenColor, stageBackground } from '../src/three/opening/look';
import {
  CueTracker, FLASH_PEAK, FRAME_TIME, SHAKE_AMP, TAU_DONE, TAU_FLASH,
  beam, boxShake, cardPose, cueSchedule, cuesBetween, easeOutBack, easeOutCubic, flashOpacity, frameTime,
  halo, holoOffset, idleSway, innerLight, sceneDim, seamGlow, smooth, titlePose,
} from '../src/three/opening/timeline';
import type { OpeningCue } from '../src/three/opening/types';

const RARITIES = ['n', 'r', 'sp'] as const;
/** 在 [a, b] 里每 1/240 秒取一个 τ */
const samples = (a: number, b: number): number[] => Array.from({ length: Math.round((b - a) * 240) + 1 }, (_, i) => a + i / 240);
const maxAbs = (values: number[]): number => Math.max(...values.map(Math.abs));

describe('缓动函数', () => {
  it('smooth 同 smoothstep：两端夹住，中点 0.5', () => {
    expect([smooth(0, 1, -1), smooth(0, 1, 0), smooth(0, 1, 0.5), smooth(0, 1, 1), smooth(0, 1, 2)]).toEqual([0, 0, 0.5, 1, 1]);
    expect(smooth(0.15, 0.9, 0.525)).toBeCloseTo(0.5);
  });

  it('easeOutCubic 0 → 1，easeOutBack 先冲过 1 再回到 1', () => {
    expect([easeOutCubic(0), easeOutCubic(1), easeOutCubic(2)]).toEqual([0, 1, 1]);
    expect(easeOutBack(0)).toBeCloseTo(0);
    expect(easeOutBack(1)).toBeCloseTo(1);
    expect(Math.max(...samples(0, 1).map(easeOutBack))).toBeGreaterThan(1.09);
  });
});

describe('开盒时间轴（设计文档 §5.5）', () => {
  it('场景 0.15 起变暗，0.9 全暗，3.4–4.6 恢复到 45%', () => {
    expect(sceneDim(0)).toBe(0);
    expect(sceneDim(0.15)).toBe(0);
    expect(sceneDim(0.9)).toBe(1);
    expect(sceneDim(TAU_DONE)).toBe(1);
    expect(sceneDim(4.6)).toBeCloseTo(0.45);
    expect(sceneDim(6)).toBeCloseTo(0.45);
  });

  it('0–0.9 摇晃，幅度随稀有度（0.035 / 0.055 / 0.085），0.92 以后不再晃', () => {
    for (const r of RARITIES) {
      expect(maxAbs(samples(0.25, 0.78).map(t => boxShake(t, r).roll))).toBeCloseTo(SHAKE_AMP[r], 2);
      expect(maxAbs(samples(0.92, 4).map(t => boxShake(t, r).roll))).toBe(0);
      expect(maxAbs(samples(0.92, 4).map(t => boxShake(t, r).lift))).toBe(0);
    }
    expect(SHAKE_AMP).toEqual({ n: 0.035, r: 0.055, sp: 0.085 });
    expect(boxShake(0, 'sp')).toEqual({ idleYaw: 1, roll: 0, lift: 0 });
    // 待机转角 0.5 秒内收回
    expect(boxShake(0.5, 'n').idleYaw).toBe(0);
    expect(maxAbs(samples(0, 1).map(t => boxShake(t, 'n').lift))).toBeLessThanOrEqual(0.035);
  });

  it('盒缝漏光 0.05 起亮，1.2 熄灭', () => {
    expect(seamGlow(0.05)).toBe(0);
    expect(seamGlow(0.5)).toBeGreaterThan(0.5);
    expect(seamGlow(1.2)).toBe(0);
    expect(seamGlow(3)).toBe(0);
  });

  it('盒内光 0.95 起亮到 8，3.2–4 降到一半', () => {
    expect(innerLight(0.95)).toBe(0);
    expect(innerLight(1.4)).toBe(8);
    expect(innerLight(3.2)).toBe(8);
    expect(innerLight(4)).toBe(4);
  });

  it('光柱 1.05 起升起（普通款 0.55，稀有和隐藏 0.85），3.1–3.9 减弱到 45%', () => {
    expect(beam(1.05, 'r')).toEqual({ opacity: 0, radius: 0.6, height: 0 });
    expect(beam(1.6, 'n')).toEqual({ opacity: 0.55, radius: 1, height: 1 });
    expect(beam(3.1, 'r').opacity).toBeCloseTo(0.85);
    expect(beam(3.1, 'sp').opacity).toBeCloseTo(0.85);
    expect(beam(3.9, 'sp').opacity).toBeCloseTo(0.85 * 0.45);
  });

  it('光晕 0.9–1.3 从盒缝升到盒顶上方，亮度取光柱和漏光里较亮的', () => {
    expect(halo(0.9, 0, 0).rise).toBe(0);
    expect(halo(1.3, 0, 0).rise).toBe(1);
    expect(halo(1, 0.5, 0.2).opacity).toBeCloseTo(0.45);
    expect(halo(1, 0.1, 0.8).opacity).toBeCloseTo(0.36);
  });

  it('卡片 1.45 起背面朝前从盒顶升起、在卡面内旋转，2.6 飞到镜头前', () => {
    const boxTop = 1.24;
    expect(cardPose(1.44, boxTop).visible).toBe(false);
    const start = cardPose(1.45, boxTop);
    expect(start.visible).toBe(true);
    expect([start.y, start.z, start.scale, start.rise]).toEqual([boxTop - 0.4, 0, 0.55, 0]);
    expect(start.rz).toBeCloseTo(3 * Math.PI);
    const front = cardPose(2.6, boxTop);
    expect(front.y).toBeCloseTo(1.45);
    expect([front.z, front.scale, front.rz]).toEqual([2.4, 1, 0]);
  });

  it('2.75 之前一直背面朝前（ry = π），不提前露出正面', () => {
    for (const t of samples(1.45, 2.75)) {
      expect(cardPose(t, 1.24).ry).toBe(Math.PI);
      expect(cardPose(t, 1.24).flip).toBe(0);
    }
  });

  it('2.75–3.2 回弹翻面：先转过头再回到正面，3.2 正好转完一圈半到 2π', () => {
    const flips = samples(2.75, 3.2).map(t => cardPose(t, 1.24).flip);
    expect(flips[0]).toBe(0);
    expect(Math.max(...flips)).toBeGreaterThan(1.05);
    expect(cardPose(3.2, 1.24).flip).toBeCloseTo(1);
    expect(cardPose(3.2, 1.24).ry).toBeCloseTo(2 * Math.PI);
  });

  it('3.2 以后轻轻浮动，偏离最终姿态不超过一点点', () => {
    for (const t of samples(3.2, 6)) {
      const p = cardPose(t, 1.24);
      expect(Math.abs(p.y - 1.45)).toBeLessThanOrEqual(0.03);
      expect(Math.abs(p.ry - 2 * Math.PI)).toBeLessThanOrEqual(0.2);
      expect(Math.abs(p.rx + 0.2)).toBeLessThanOrEqual(0.05);
    }
  });

  it('翻面闪爆 2.97 达到峰值（0.45 / 0.7 / 0.95），前后 0.22 秒内亮灭', () => {
    expect(FLASH_PEAK).toEqual({ n: 0.45, r: 0.7, sp: 0.95 });
    for (const r of RARITIES) {
      expect(flashOpacity(TAU_FLASH, r)).toBeCloseTo(FLASH_PEAK[r]);
      expect(flashOpacity(2.74, r)).toBe(0);
      expect(flashOpacity(2.86, r)).toBeCloseTo(FLASH_PEAK[r] / 2);
      expect(flashOpacity(3.2, r)).toBe(0);
      expect(flashOpacity(3.6, r)).toBe(0);
    }
  });

  it('结果标题 2.97 之后出现，0.3 秒淡入，回弹放大到 1 倍', () => {
    expect(titlePose(TAU_FLASH)).toEqual({ visible: false, opacity: 0, scale: 0.6 });
    expect(titlePose(2.98).visible).toBe(true);
    expect(titlePose(3.27).opacity).toBeCloseTo(1);
    expect(titlePose(3.6)).toEqual({ visible: true, opacity: 1, scale: 1 });
    expect(Math.max(...samples(2.98, 3.32).map(t => titlePose(t).scale))).toBeGreaterThan(1);
  });

  it('待机摆动和镭射偏移只由时钟决定', () => {
    expect(idleSway(FRAME_TIME, 0).yaw).toBeCloseTo(Math.sin(0.84) * 0.42);
    expect(idleSway(0, Math.PI / 2)).toEqual({ yaw: 0.42, bob: Math.sin(Math.PI / 2) * 0.008 });
    expect(holoOffset(Math.PI, 2)).toEqual([Math.PI * 0.25 + 0.1, 0.06]);
  });

  it('截图帧时钟：time = 1.2 + τ，待机帧按 τ = 0；给了 time 就用它', () => {
    expect(frameTime(null)).toBe(FRAME_TIME);
    expect(frameTime(0.6)).toBeCloseTo(1.8);
    expect(frameTime(2, 5)).toBe(5);
  });
});

describe('触感时刻', () => {
  it('摇晃 0、豪华盒开锁 0.5、翻面闪爆 2.97', () => {
    expect(cueSchedule('basic')).toEqual([{ cue: 'shake', tau: 0 }, { cue: 'flash', tau: 2.97 }]);
    expect(cueSchedule('premium')).toEqual([{ cue: 'shake', tau: 0 }, { cue: 'flash', tau: 2.97 }]);
    expect(cueSchedule('deluxe')).toEqual([{ cue: 'shake', tau: 0 }, { cue: 'unlock', tau: 0.5 }, { cue: 'flash', tau: 2.97 }]);
  });

  it('cuesBetween 取左开右闭区间', () => {
    expect(cuesBetween(-Infinity, 0, 'deluxe')).toEqual(['shake']);
    expect(cuesBetween(0, 0.5, 'deluxe')).toEqual(['unlock']);
    expect(cuesBetween(0.5, 2.97, 'deluxe')).toEqual(['flash']);
    expect(cuesBetween(0, 4, 'basic')).toEqual(['flash']);
    expect(cuesBetween(2.97, 9, 'deluxe')).toEqual([]);
  });

  it('按 60 帧逐帧前进：每个时刻正好发一次，按顺序', () => {
    for (const tier of ['basic', 'premium', 'deluxe'] as const) {
      const tracker = new CueTracker(tier);
      const fired: OpeningCue[] = [];
      for (let f = 0; f <= 300; f++) fired.push(...tracker.advance(f / 60));
      expect(fired).toEqual(cueSchedule(tier).map(c => c.cue));
    }
  });

  it('τ 不前进（暂停、同一帧画两次）不会重复发', () => {
    const tracker = new CueTracker('deluxe');
    expect(tracker.advance(0)).toEqual(['shake']);
    expect(tracker.advance(0)).toEqual([]);
    expect(tracker.advance(0.6)).toEqual(['unlock']);
    expect(tracker.advance(0.4)).toEqual([]);
  });

  it('跳过：中间的开锁不补发，只发翻面闪爆，之后也不再发', () => {
    const tracker = new CueTracker('deluxe');
    expect(tracker.advance(0)).toEqual(['shake']);
    expect(tracker.advance(0.2)).toEqual([]);
    expect(tracker.skipTo(TAU_FLASH)).toEqual(['flash']);
    expect(tracker.advance(3)).toEqual([]);
    expect(tracker.advance(5)).toEqual([]);
    expect(tracker.skipTo(TAU_FLASH)).toEqual([]);
  });
});

describe('舞台配色', () => {
  it('三档舞台底色和展台色同原型，只有豪华盒展台带金圈', () => {
    expect(STAGE_LOOK).toEqual({
      basic: { bg: '#F6F1EA', pedestal: '#E6DCCB', ring: false },
      premium: { bg: '#E6F6F3', pedestal: '#C6E9E3', ring: false },
      deluxe: { bg: '#ECE8F8', pedestal: '#3B356E', ring: true },
    });
  });

  it('变暗时背景在 sRGB 里混向深紫，最多 90%', () => {
    expect(stageBackground('basic', 0)).toBe('#F6F1EA');
    expect(stageBackground('basic', 1)).toBe('#312A3A');
    expect(stageBackground('deluxe', 0)).toBe('#ECE8F8');
    expect(DARK_BG).toBe('#1B1426');
  });

  it('变暗时灯光减弱', () => {
    expect(lightLevels(0)).toEqual({ sun: 1.7, ambient: 0.5, environment: 0.55 });
    const dark = lightLevels(1);
    expect(dark.sun).toBeCloseTo(0.68);
    expect(dark.ambient).toBeCloseTo(0.2);
    expect(dark.environment).toBeCloseTo(0.275);
  });

  it('hslToHex 同 CSS hsl()', () => {
    expect(hslToHex(0, 1, 0.5)).toBe('#FF0000');
    expect(hslToHex(1 / 3, 1, 0.5)).toBe('#00FF00');
    expect(hslToHex(2 / 3, 1, 0.5)).toBe('#0000FF');
    expect(hslToHex(0, 0, 1)).toBe('#FFFFFF');
    expect(hslToHex(1.25, 1, 0.5)).toBe(hslToHex(0.25, 1, 0.5));
  });

  it('预兆色：普通款暖白、稀有款金色、隐藏款彩虹（色相随时钟转）', () => {
    expect(omenColor('n', 3)).toBe('#FFF1D6');
    expect(omenColor('r', 3)).toBe('#FFC53D');
    expect(omenColor('sp', 0)).toBe('#FB9090');
    expect(omenColor('sp', 1)).not.toBe(omenColor('sp', 2));
  });

  it('隐藏款彩虹和原型一样：three 的 setHSL（线性）显示出来的颜色', () => {
    for (const time of [0, 0.7, 1, 2.2, 4.1]) {
      const proto = new Color().setHSL((time * 0.35) % 1, 0.9, 0.62);
      expect(omenColor('sp', time)).toBe(`#${proto.getHexString().toUpperCase()}`);
    }
  });
});
