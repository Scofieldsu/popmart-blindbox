import { expect } from 'vitest';
import type { CardImage } from '../src/cards/assets';
import { resolveFace } from '../src/cards/face';
import { layoutOf } from '../src/cards/layout';
import type { CardPaintInput, PaintTarget } from '../src/cards/paint/common';
import type { Variant } from '../src/content/types';

/** Node 里没有 Path2D：装一个只记住路径字符串的替身 */
class FakePath2D {
  readonly d: string | undefined;
  constructor(d?: string) {
    this.d = d;
  }
}
if (typeof globalThis.Path2D === 'undefined') (globalThis as { Path2D?: unknown }).Path2D = FakePath2D;

export interface Call {
  op: string;
  args: unknown[];
}

/** 矩阵 [a, b, c, d, e, f]，同 canvas 的 setTransform 参数顺序 */
export type Matrix = [number, number, number, number, number, number];

/** 会被 save / restore 保存的那部分绘图状态（测试用来和默认值比较） */
export interface DrawingState {
  globalAlpha: number;
  globalCompositeOperation: string;
  filter: string;
  shadowBlur: number;
  shadowColor: string;
  shadowOffsetX: number;
  shadowOffsetY: number;
  /** 当前变换矩阵；假 context 只跟踪 translate / rotate / scale / transform / setTransform / resetTransform */
  transform: Matrix;
}

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** 新建 canvas 时的绘图状态 */
export const DEFAULT_DRAWING_STATE: Readonly<DrawingState> = {
  globalAlpha: 1, globalCompositeOperation: 'source-over', filter: 'none',
  shadowBlur: 0, shadowColor: 'rgba(0, 0, 0, 0)', shadowOffsetX: 0, shadowOffsetY: 0,
  transform: IDENTITY,
};

export interface FakeContext {
  ctx: CanvasRenderingContext2D;
  calls: Call[];
  /** 当前 save 栈深度（save 没配 restore 就大于 0） */
  depth(): number;
  /** 当前绘图状态的快照 */
  drawState(): DrawingState;
  /** fillText 画过的文字（按顺序） */
  texts(): string[];
  /** drawImage 画过的图片源（按顺序） */
  images(): unknown[];
}

const DEFAULTS: Record<string, unknown> = {
  fillStyle: '#000000', strokeStyle: '#000000', globalAlpha: 1, globalCompositeOperation: 'source-over',
  lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic',
  shadowColor: 'rgba(0, 0, 0, 0)', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, filter: 'none',
  imageSmoothingEnabled: true, imageSmoothingQuality: 'low',
  miterLimit: 10, lineDashOffset: 0, direction: 'inherit',
};

/**
 * 画家允许用的 2D 方法。不在名单里的一律抛错：Node 里没有真 canvas，名单外的新 API 也能"通过"测试，
 * 却可能在 Android WebView 上不存在；要用新 API 先确认 WebView 下限再加进来
 */
const METHODS: ReadonlySet<string> = new Set([
  'save', 'restore', 'translate', 'scale', 'rotate', 'transform', 'setTransform', 'resetTransform',
  'beginPath', 'closePath', 'moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo', 'arc', 'arcTo', 'ellipse', 'rect',
  'fill', 'stroke', 'clip', 'fillRect', 'strokeRect', 'clearRect',
  'fillText', 'strokeText', 'measureText',
  'drawImage', 'setLineDash', 'getLineDash',
  'createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern',
]);

/** 测试框架打印、比较对象时会探测的名字，返回 undefined 即可 */
const PROBES: ReadonlySet<string> = new Set(['then', 'toJSON', 'asymmetricMatch', 'nodeType', 'constructor']);

function unknownMember(prop: string, action: string): never {
  throw new Error(`假 canvas context 没有登记的成员 "${prop}"（${action}）：确认它在 Android WebView 上可用后，加进 tests/canvas-fake.ts 的 METHODS 或 DEFAULTS`);
}

/** 记录所有调用的假 CanvasRenderingContext2D */
export function fakeContext(): FakeContext {
  const calls: Call[] = [];
  let state: Record<string, unknown> = { ...DEFAULTS };
  const stack: { state: Record<string, unknown>; matrix: Matrix }[] = [];
  let matrix: Matrix = [...IDENTITY];
  /** 当前矩阵右乘 m（和 canvas 一致：新变换作用在局部坐标上） */
  const multiply = (m: Matrix) => {
    const [a, b, c, d, e, f] = matrix;
    matrix = [
      a * m[0] + c * m[1], b * m[0] + d * m[1],
      a * m[2] + c * m[3], b * m[2] + d * m[3],
      a * m[4] + c * m[5] + e, b * m[4] + d * m[5] + f,
    ];
  };
  const nums = (args: unknown[]) => args.map(Number);
  const gradient = () => ({
    addColorStop: (offset: number, color: string) => { calls.push({ op: 'addColorStop', args: [offset, color] }); },
  });
  const special: Record<string, (...args: unknown[]) => unknown> = {
    save: () => { stack.push({ state: { ...state }, matrix: [...matrix] }); },
    restore: () => {
      const top = stack.pop();
      if (!top) throw new Error('restore() 没有对应的 save()：save 栈已空');
      state = top.state;
      matrix = top.matrix;
    },
    translate: (x, y) => { multiply([1, 0, 0, 1, Number(x), Number(y)]); },
    scale: (x, y) => { multiply([Number(x), 0, 0, Number(y), 0, 0]); },
    rotate: (angle) => {
      const cos = Math.cos(Number(angle));
      const sin = Math.sin(Number(angle));
      multiply([cos, sin, -sin, cos, 0, 0]);
    },
    transform: (...args) => { multiply(nums(args) as Matrix); },
    setTransform: (...args) => { matrix = nums(args) as Matrix; },
    resetTransform: () => { matrix = [...IDENTITY]; },
    measureText: (t: unknown) => {
      const px = /(\d+(?:\.\d+)?)px/.exec(String(state.font));
      return { width: [...String(t)].length * (px ? Number(px[1]) : 10) };
    },
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    createConicGradient: gradient,
  };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(_, prop) {
      if (typeof prop !== 'string' || PROBES.has(prop)) return undefined;
      if (prop in state) return state[prop];
      if (!METHODS.has(prop)) unknownMember(prop, '读取或调用');
      return (...args: unknown[]) => {
        calls.push({ op: prop, args });
        return special[prop]?.(...args);
      };
    },
    set(_, prop, value) {
      if (typeof prop === 'string') {
        if (!(prop in DEFAULTS)) unknownMember(prop, '赋值');
        state[prop] = value;
        calls.push({ op: `set:${prop}`, args: [value] });
      }
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    calls,
    depth: () => stack.length,
    drawState: () => ({
      globalAlpha: state.globalAlpha as number,
      globalCompositeOperation: state.globalCompositeOperation as string,
      filter: state.filter as string,
      shadowBlur: state.shadowBlur as number,
      shadowColor: state.shadowColor as string,
      shadowOffsetX: state.shadowOffsetX as number,
      shadowOffsetY: state.shadowOffsetY as number,
      transform: [...matrix] as Matrix,
    }),
    texts: () => calls.filter(c => c.op === 'fillText').map(c => String(c.args[0])),
    images: () => calls.filter(c => c.op === 'drawImage').map(c => c.args[0]),
  };
}

/** 卡面 + 金箔遮罩两个假画布 */
export function fakeTarget(): { target: PaintTarget; face: FakeContext; gold: FakeContext } {
  const face = fakeContext();
  const gold = fakeContext();
  return { target: { ctx: face.ctx, gold: gold.ctx }, face, gold };
}

let imageId = 0;

/** 假图片：source 是带编号的普通对象，toEqual 能区分不同的图 */
export function fakeImage(width = 768, height = 1024): CardImage {
  imageId++;
  return { source: { fakeImage: imageId } as unknown as CanvasImageSource, width, height };
}

/** 直接调画家函数用的输入（不经过资源加载） */
export function paintInput(
  styleId: string,
  variant: Variant,
  serial?: number,
  images: { photo?: CardImage | null; fur?: CardImage | null } = {},
): CardPaintInput {
  const r = resolveFace({ kind: 'card', styleId, variant, serial });
  if (r.kind !== 'card') throw new Error('not a card');
  return { series: r.series, style: r.style, variant, serial, frame: r.frame, layout: layoutOf(r.frame), photo: images.photo ?? null, fur: images.fur ?? null };
}

/** 假 canvas 元素：getContext('2d') 返回一个假 context */
export function fakeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; fake: FakeContext } {
  const fake = fakeContext();
  const canvas = { width, height, getContext: (type: string) => (type === '2d' ? fake.ctx : null) } as unknown as HTMLCanvasElement;
  return { canvas, fake };
}

/** 画完之后：save / restore 成对、栈回到 0、绘图状态回到新画布的默认值（requireSave: false 允许一次 save 都没有，如只往遮罩里写一行字的画布） */
export function expectHygiene(fake: FakeContext, { requireSave = true }: { requireSave?: boolean } = {}): void {
  const saves = fake.calls.filter(c => c.op === 'save').length;
  const restores = fake.calls.filter(c => c.op === 'restore').length;
  if (requireSave) expect(saves).toBeGreaterThan(0);
  expect(restores).toBe(saves);
  expect(fake.depth()).toBe(0);
  expect(fake.drawState()).toEqual(DEFAULT_DRAWING_STATE);
}