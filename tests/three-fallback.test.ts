import { describe, expect, it } from 'vitest';
import { burstSpecs, particles } from '../src/three/opening/burst';
import { BOX_TOP, FLOOR, UNIT, boxTopCqh, boxTopWorld, burstDots, createFallbackImpl, depthScale, dotColors, fallbackFrame, screenY } from '../src/three/opening/fallback2d';
import type { ImplRun } from '../src/three/opening/impl';
import { stageBackground } from '../src/three/opening/look';
import { overlayStyle } from '../src/three/opening/overlay';
import { CARD_REST, FRAME_TIME, flashOpacity, sceneDim, titlePose } from '../src/three/opening/timeline';
import { BOX_TIERS } from '../src/content/types';

const at = (tau: number | null, time = FRAME_TIME + (tau ?? 0)) => ({ time, phase: 0, tau });

describe('2D 降级的舞台比例', () => {
  it('展台顶面在 74cqh，世界 1 单位 26cqh；卡片停住时放大 1.5 倍', () => {
    expect(screenY(0.14)).toBe(FLOOR);
    expect(screenY(1.14)).toBe(FLOOR - UNIT);
    expect(depthScale(0)).toBe(1);
    expect(depthScale(CARD_REST[2])).toBe(1.5);
  });

  it('盒顶取盒子图里盖子的下沿：普通盒最高，豪华盒最低；世界高度和舞台位置一一对应', () => {
    const tops = BOX_TIERS.map(boxTopCqh);
    expect(tops[0]).toBeGreaterThan(BOX_TOP);
    expect(tops[0]!).toBeLessThan(tops[1]!);
    expect(tops[1]!).toBeLessThan(tops[2]!);
    for (const tier of BOX_TIERS) expect(screenY(boxTopWorld(tier))).toBeCloseTo(boxTopCqh(tier), 10);
  });
});

describe('2D 降级的一帧', () => {
  it('待机：只有盒子摆动，没有光、没有卡片，背景不变暗', () => {
    const f = fallbackFrame('basic', null, at(null));
    expect(f.background).toBe(stageBackground('basic', 0));
    expect(f.lid).toBe('none');
    expect([f.seam.opacity, f.inner.opacity, f.beam.opacity, f.halo.opacity]).toEqual([0, 0, 0, 0]);
    expect(f.card).toBeNull();
    expect(f.box).toMatch(/^translateY\(-?[\d.]+cqh\) rotateY\(-?[\d.]+rad\)$/);
  });

  it('同一组输入画出同一帧；τ 为 null 时 rarity 不起作用', () => {
    expect(fallbackFrame('deluxe', 'sp', at(1.9))).toEqual(fallbackFrame('deluxe', 'sp', at(1.9)));
    expect(fallbackFrame('deluxe', 'sp', at(null))).toEqual(fallbackFrame('deluxe', null, at(null)));
  });

  it('0.6：摇晃、盒缝发光、场景变暗，盖子还没动', () => {
    const f = fallbackFrame('premium', 'r', at(0.6));
    expect(f.seam.opacity).toBeGreaterThan(0.4);
    expect(f.brightness).toBeLessThan(1);
    expect(f.background).toBe(stageBackground('premium', sceneDim(0.6)));
    expect(f.lid).toBe('translate(0cqh, 0cqh) rotate(0rad)');
    expect(f.card).toBeNull();
  });

  it('1.2：普通盒、精品盒盖子往上飞，豪华盒箱盖向后翻；光柱亮起', () => {
    const basic = fallbackFrame('basic', 'sp', at(1.2));
    expect(basic.lid).toMatch(/^translate\(-[\d.]+cqh, -[\d.]+cqh\) rotate\(-[\d.]+rad\)$/);
    expect(fallbackFrame('deluxe', 'sp', at(1.2)).lid).toMatch(/^rotateX\(-[\d.]+rad\)$/);
    expect(basic.beam.opacity).toBeGreaterThan(0);
    expect(basic.beam.height).toBeGreaterThan(0);
    expect(basic.beam.top).toBeGreaterThan(basic.beam.base);
  });

  it('3.6：卡片正面朝前停在镜头前，完全不透明；场景开始恢复', () => {
    const f = fallbackFrame('deluxe', 'sp', at(3.6));
    expect(f.card!.opacity).toBe(1);
    const ry = Number(/rotateY\((-?[\d.]+)rad\)/.exec(f.card!.transform)![1]);
    expect(Math.cos(ry)).toBeGreaterThan(0.95);
    const scale = Number(/scale\(([\d.]+)\)/.exec(f.card!.transform)![1]);
    expect(scale).toBeCloseTo(1.5, 1);
  });

  it('1.5：卡片背面朝前刚升起，半透明', () => {
    const f = fallbackFrame('basic', 'n', at(1.5));
    expect(f.card!.opacity).toBeGreaterThan(0);
    expect(f.card!.opacity).toBeLessThan(0.2);
    const ry = Number(/rotateY\((-?[\d.]+)rad\)/.exec(f.card!.transform)![1]);
    expect(ry).toBeCloseTo(Math.PI, 3);
  });
});

describe('2D 降级的粒子', () => {
  const spec = burstSpecs('sp', boxTopWorld('basic'), CARD_REST, 7)[0];
  const data = particles(spec, 'sp');
  const colors = dotColors(data);

  it('颜色转成 sRGB 的 CSS 颜色', () => {
    expect(colors.length).toBe(260);
    for (const c of colors) expect(c).toMatch(/^rgb\(\d+,\d+,\d+\)$/);
  });

  it('炸开前、熄灭后没有点；炸开时从盒顶出来', () => {
    expect(burstDots(spec, data, colors, 'sp', 1.3)).toEqual([]);
    expect(burstDots(spec, data, colors, 'sp', spec.at + 2.2)).toEqual([]);
    const dots = burstDots(spec, data, colors, 'sp', spec.at);
    expect(dots.length).toBe(260);
    for (const d of dots) expect(d.y).toBeCloseTo(screenY(boxTopWorld('basic')), 6);
  });

  it('普通款的第二团没有点', () => {
    const second = burstSpecs('n', 1, CARD_REST, 7)[1];
    expect(burstDots(second, particles(second, 'n'), colors, 'n', 3)).toEqual([]);
  });
});

describe('2D 画布后备存储', () => {
  it('clearRun 和 dispose 把画布宽高清成 0；待机时的 resize 和待机帧都不分配粒子画布', () => {
    const prev = (globalThis as { document?: unknown }).document;
    const made: { className: string; width: number; height: number }[] = [];
    (globalThis as { document?: unknown }).document = {
      createElement() {
        const node = {
          className: '',
          style: {} as Record<string, string>,
          classList: { toggle() {} },
          append() {},
          remove() {},
          width: 4,
          height: 4,
          getContext() {
            return { clearRect() {}, drawImage() {}, save() {}, restore() {}, beginPath() {}, arc() {}, fill() {} };
          },
        };
        made.push(node);
        return node;
      },
    };
    try {
      const impl = createFallbackImpl({ prepend() {} } as unknown as HTMLElement, 2);
      const fx = made.find(n => n.className === 'mzo-2d-fx')!;
      impl.resize(100, 200);
      expect([fx.width, fx.height]).toEqual([4, 4]);
      const face = { canvas: { width: 6, height: 8 } } as unknown as ImplRun['cardFront'];
      impl.startRun({ tier: 'basic', rarity: 'sp', series: { name: '橘猫', color: '#f0a040', colorDark: '#a05010' }, cardFront: face, cardBack: face, seed: 7 });
      impl.resize(100, 200);
      expect([fx.width, fx.height]).toEqual([100, 200]);
      impl.clearRun();
      expect(made.find(n => n.className === 'front')!.width).toBe(0);
      expect(made.find(n => n.className === 'back')!.height).toBe(0);
      expect([fx.width, fx.height]).toEqual([0, 0]);
      impl.render(at(null));
      expect([fx.width, fx.height]).toEqual([0, 0]);
      impl.resize(100, 200);
      expect([fx.width, fx.height]).toEqual([0, 0]);
      impl.dispose();
      expect(made.filter(n => n.className === '').every(n => n.width === 0 && n.height === 0)).toBe(true);
    } finally {
      if (prev === undefined) delete (globalThis as { document?: unknown }).document;
      else (globalThis as { document?: unknown }).document = prev;
    }
  });
});

describe('闪爆和标题', () => {
  it('待机什么都不显示；开盒时由 τ 决定', () => {
    expect(overlayStyle(null)).toEqual({ flash: 0, title: { visible: false, opacity: 0, scale: 0.6 } });
    for (const tau of [2.9, 2.97, 3.1, 3.6]) {
      expect(overlayStyle({ tau, rarity: 'r', title: 'x' })).toEqual({ flash: flashOpacity(tau, 'r'), title: titlePose(tau) });
    }
  });
});
