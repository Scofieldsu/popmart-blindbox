import type { CSSProperties, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './effects.css';
import { artFor, cardClass, forgetError, maskFor, needsMask, viewState, type ArtState, type StoredArt, type StoredMask } from './art-state';
import { faceKey, type CardFace } from './face';
import { PX_PER_CQW, STICKER_RADIUS, maskHole, pctRadius, pctRect, type Rect } from './layout';
import { cardFacesSuspended, getCardFace, goldMaskUrl, onCardFacesCleared, onCardFacesResumed, peekCardFace, retainCardFace, type FaceArt } from './render';
import { faceLabel } from './text';
import { idlePoint, motionInputs, phaseOf, pointFromOrientation, recalibrate, tiltFromPoint, tiltVars, type Orientation, type Point } from './tilt';

export interface CardViewProps {
  face: CardFace;
  /** 背面；给了才能翻面（没给背面时 flipped 不起作用） */
  back?: CardFace;
  flipped?: boolean;
  /** 显示宽度（数字是像素）；不给就撑满父元素 */
  width?: number | string;
  /** 动态效果层，默认开；小缩略图可以关掉省性能 */
  effects?: boolean;
  /**
   * 跟随指针倾斜。会给卡片加 touch-action: none（手指在卡上拖动只倾斜、不滚动页面），
   * 所以不要用在可滚动列表里的小卡上
   */
  interactive?: boolean;
  /** 没有指针输入时自动摆动；系统开了「减少动态效果」时不摆 */
  idle?: boolean;
  /** 跟随陀螺仪；系统开了「减少动态效果」时不跟 */
  gyro?: boolean;
  /** 固定光点（截图测试用）；给了就不再响应输入 */
  fixedPoint?: Point;
  onClick?: () => void;
}

const isArt = (s: ArtState | null): s is FaceArt => s !== null && typeof s === 'object';

const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useFaceArt(face: CardFace | undefined): ArtState | null {
  const key = face ? faceKey(face) : null;
  const [stored, setStored] = useState<StoredArt | null>(null);
  const [epoch, setEpoch] = useState(0);
  /** 进后台清过缓存：先丢掉画布，等回到前台再重画，避免在后台把内存马上占回来 */
  const [suspended, setSuspended] = useState(cardFacesSuspended);
  useEffect(() => onCardFacesCleared(() => {
    setStored(null);
    setSuspended(true);
  }), []);
  useEffect(() => {
    const off = onCardFacesResumed(() => {
      setSuspended(false);
      setEpoch(n => n + 1);
    });
    // 渲染到订阅之间可能已经清空或恢复过（后台里 effect 要等很久才跑），错过恢复会一直停在加载
    setSuspended(cardFacesSuspended());
    return off;
  }, []);
  useEffect(() => {
    // 渲染时还在前台、effect 跑到时已进后台：闭包里的 suspended 是旧的，要看模块标志
    if (!face || key === null || suspended || cardFacesSuspended()) return;
    let alive = true;
    // 挂载期间占住这一面：缓存满了也不会把正在显示的卡面（和它的金箔遮罩 URL）淘汰掉
    const release = retainCardFace(face);
    getCardFace(face).then(
      art => {
        // 进后台时 alive 要等 effect 清理才变 false（后台里可能等上好几秒），画好的这张不能拿在手里
        if (alive && !cardFacesSuspended()) setStored({ key, value: art });
      },
      err => {
        console.error('卡面绘制失败', err);
        if (alive) setStored({ key, value: 'error' });
      },
    );
    return () => {
      alive = false;
      release();
      // 失败结果只对本次尝试有效；换键后丢掉，换回来时从 loading 重试
      setStored(forgetError);
    };
  }, [key, epoch, suspended]);
  // 渲染时按当前键派生：换卡的第一帧就是 loading（缓存里已经画好就直接用），不会带着新 data-face 显示旧卡面
  return artFor(stored, key, face && !suspended ? peekCardFace(face) : null);
}

/** 挂流光层时才请求金箔遮罩 URL；settled 表示已经有结果（失败时 url 是 null，只是没有流光） */
function useMaskUrl(art: ArtState | null, effects: boolean): { url: string | null; settled: boolean } {
  const [stored, setStored] = useState<StoredMask | null>(null);
  const wanted = needsMask(art, effects) ? art : null;
  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    void goldMaskUrl(wanted).then(url => {
      if (alive) setStored({ art: wanted, url });
    });
    return () => {
      alive = false;
    };
  }, [wanted]);
  return maskFor(stored, art, effects);
}

interface TiltOptions {
  key: string;
  interactive: boolean;
  idle: boolean;
  gyro: boolean;
  fixedPoint?: Point;
}

/** 把倾斜写成根元素上的 CSS 变量：固定光点 > 指针 > 陀螺仪 > 自动摆动 > 居中；光点没变的帧不写 */
function useTilt(ref: { current: HTMLDivElement | null }, o: TiltOptions): void {
  const fx = o.fixedPoint?.x;
  const fy = o.fixedPoint?.y;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let last: Point | null = null;
    const apply = (p: Point) => {
      if (last !== null && last.x === p.x && last.y === p.y) return;
      last = p;
      for (const [name, value] of Object.entries(tiltVars(tiltFromPoint(p)))) el.style.setProperty(name, value);
    };
    if (fx !== undefined && fy !== undefined) {
      apply({ x: fx, y: fy });
      return;
    }
    const { idle, gyro } = motionInputs(o, prefersReducedMotion());
    if (!o.interactive && !idle && !gyro) {
      apply({ x: 0.5, y: 0.5 });
      return;
    }
    let pointer: Point | null = null;
    let tilted: Point | null = null;
    let rest: Orientation | null = null;
    let lastOrient = 0;
    const phase = phaseOf(o.key);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number): void => {
      apply(pointer ?? tilted ?? (idle ? idlePoint((now - start) / 1000, phase) : { x: 0.5, y: 0.5 }));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    };
    const leave = () => {
      pointer = null;
    };
    const orient = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      const now = performance.now();
      const current = { beta: e.beta, gamma: e.gamma };
      // 基准慢慢跟上手机现在的姿态：一直斜着拿，卡片也会回到居中
      rest = rest === null ? current : recalibrate(rest, current, (now - lastOrient) / 1000);
      lastOrient = now;
      tilted = pointFromOrientation(e.beta, e.gamma, rest);
    };
    if (o.interactive) {
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerdown', move);
      el.addEventListener('pointerleave', leave);
      el.addEventListener('pointercancel', leave);
    }
    if (gyro) window.addEventListener('deviceorientation', orient);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointercancel', leave);
      window.removeEventListener('deviceorientation', orient);
    };
  }, [o.key, o.interactive, o.idle, o.gyro, fx, fy]);
}

/** 缓存里的卡面画布可能同时用在好几处，所以按显示尺寸 × 设备像素比复制一份；不超过卡面本身的分辨率，更大的部分由 CSS 放大 */
function ArtCanvas({ art }: { art: FaceArt }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let size = '';
    const draw = () => {
      const w = Math.max(1, Math.min(art.canvas.width, Math.round(canvas.clientWidth * devicePixelRatio)));
      const h = Math.max(1, Math.min(art.canvas.height, Math.round(canvas.clientHeight * devicePixelRatio)));
      if (`${w}x${h}` === size) return;
      size = `${w}x${h}`;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(art.canvas, 0, 0, w, h);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [art]);
  return <canvas ref={ref} class="mz-art" />;
}

function box(r: Rect, radius: number, extra: CSSProperties = {}): CSSProperties {
  return { ...pctRect(r), borderRadius: pctRadius(radius, r), ...extra };
}

/** 按 EffectSpec 叠动态效果层（顺序就是叠放顺序）；maskUrl 是金箔遮罩，还没生成或生成失败时为 null */
function Layers({ art, maskUrl }: { art: FaceArt; maskUrl: string | null }) {
  const { effects: fx, layout } = art;
  const prizm: CSSProperties = { opacity: fx.prizm };
  [layout.photo, layout.plate].filter((r): r is Rect => r !== null).forEach((r, i) => {
    const hole = maskHole(r);
    prizm[`--mz-hole${i + 1}-size`] = hole.size;
    prizm[`--mz-hole${i + 1}-pos`] = hole.position;
  });
  return (
    <>
      {fx.photoHolo > 0 && layout.photo && <div class="mz-rect mz-holo" style={box(layout.photo, layout.photoRadius, { opacity: fx.photoHolo })} />}
      {fx.prizm > 0 && <div class="mz-full mz-prizm" style={prizm} />}
      {fx.fur && layout.fur && art.furUrl && (
        <div class="mz-rect mz-fur" style={box(layout.fur, layout.photoRadius, { backgroundImage: `url("${art.furUrl}")` })} />
      )}
      {fx.fur && layout.fur && <div class="mz-rect mz-fur-sheen" style={box(layout.fur, layout.photoRadius)} />}
      {fx.sticker && layout.sticker && <div class="mz-rect mz-sticker" style={box(layout.sticker, STICKER_RADIUS)} />}
      {fx.shimmer && maskUrl && <div class="mz-full mz-shimmer" style={{ '--mz-gold-mask': `url("${maskUrl}")` }} />}
      {fx.holo > 0 && <div class="mz-full mz-holo" style={{ opacity: fx.holo }} />}
      {fx.edge && <div class={`mz-full mz-edge mz-edge-${fx.edge.palette}`} style={{ '--mz-edge': `${+(fx.edge.width / PX_PER_CQW).toFixed(3)}cqw` }} />}
      {fx.pulse && <div class="mz-full mz-pulse" />}
      {fx.glare && <div class="mz-full mz-glare" />}
    </>
  );
}

interface FaceSideProps {
  art: ArtState | null;
  effects: boolean;
  maskUrl: string | null;
  back?: boolean;
}

function FaceSide({ art, effects, maskUrl, back = false }: FaceSideProps) {
  const side = back ? ' mz-back' : '';
  if (!isArt(art)) {
    return (
      <div class={`mz-face${side}`} style={{ borderRadius: pctRadius(31) }}>
        {art === 'error' ? <div class="mz-error">卡面加载失败</div> : <div class="mz-loading" />}
      </div>
    );
  }
  return (
    <div class={`mz-face${side}${art.effects.thick ? ' mz-thick' : ''}`} style={{ borderRadius: pctRadius(art.layout.radius) }} data-face={art.key}>
      <ArtCanvas art={art} />
      {effects && <Layers art={art} maskUrl={maskUrl} />}
    </div>
  );
}

/** 一张卡：静态卡面画布 + 动态效果层 + 3D 倾斜 + 翻面 */
export function CardView(props: CardViewProps): JSX.Element {
  const { face, back, flipped = false, width, effects = true, interactive = false, idle = false, gyro = false, fixedPoint, onClick } = props;
  const key = faceKey(face);
  const front = useFaceArt(face);
  const rear = useFaceArt(back);
  const frontMask = useMaskUrl(front, effects);
  const rearMask = useMaskUrl(rear, effects);
  const root = useRef<HTMLDivElement>(null);
  useTilt(root, { key, interactive, idle, gyro, fixedPoint });
  // 带流光的卡要等遮罩 URL 有了结果才算画好，截图不会拍到还没有流光层的一帧
  const state = viewState({ art: front, maskSettled: frontMask.settled }, back === undefined ? null : { art: rear, maskSettled: rearMask.settled });
  return (
    <div
      ref={root}
      class={cardClass({ interactive, flipped, hasBack: back !== undefined })}
      style={width === undefined ? undefined : { width: typeof width === 'number' ? `${width}px` : width }}
      role="img"
      aria-label={faceLabel(face)}
      data-face={key}
      data-ready={String(state === 'ready')}
      data-state={state}
      onClick={onClick}
    >
      <div class="mz-tilt">
        <div class="mz-flip">
          <FaceSide art={front} effects={effects} maskUrl={frontMask.url} />
          {back && <FaceSide art={rear} effects={effects} maskUrl={rearMask.url} back />}
        </div>
      </div>
    </div>
  );
}
