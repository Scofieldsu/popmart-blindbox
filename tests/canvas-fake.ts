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

export interface FakeContext {
  ctx: CanvasRenderingContext2D;
  calls: Call[];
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
};

/** 记录所有调用的假 CanvasRenderingContext2D */
export function fakeContext(): FakeContext {
  const calls: Call[] = [];
  let state: Record<string, unknown> = { ...DEFAULTS };
  const stack: Record<string, unknown>[] = [];
  const gradient = () => ({
    addColorStop: (offset: number, color: string) => { calls.push({ op: 'addColorStop', args: [offset, color] }); },
  });
  const special: Record<string, (...args: unknown[]) => unknown> = {
    save: () => { stack.push({ ...state }); },
    restore: () => { state = stack.pop() ?? state; },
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
      if (typeof prop !== 'string' || prop === 'then') return undefined;
      if (prop in state) return state[prop];
      return (...args: unknown[]) => {
        calls.push({ op: prop, args });
        return special[prop]?.(...args);
      };
    },
    set(_, prop, value) {
      if (typeof prop === 'string') {
        state[prop] = value;
        calls.push({ op: `set:${prop}`, args: [value] });
      }
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    calls,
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
