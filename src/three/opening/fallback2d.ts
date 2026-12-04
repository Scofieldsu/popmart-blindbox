import * as THREE from 'three';
import type { BoxTier, Rarity } from '../../content/types';
import { rgba } from '../../cards/color';
import { BURST_LIFE, BURST_SIZE, GRAVITY, burstOpacity, burstSpecs, particles, type BurstSpec, type Particles } from './burst';
import { BASE_FOV } from './camera';
import type { FrameInput, ImplRun, StageImpl } from './impl';
import { STAGE_LOOK, omenColor, stageBackground } from './look';
import { FALLBACK_LID, TEXTURE_SIZE, paintFallbackBox } from './textures';
import { PEDESTAL_H, basicLid, deluxeOpen, premiumOpen } from './tiers/pose';
import { CARD_REST, beam, boxShake, cardPose, halo, idleSway, innerLight, sceneDim, seamGlow, smooth } from './timeline';
import type { OpeningSeries, ScreenRect } from './types';

/**
 * 2D 降级的舞台比例（单位 cqh = 舞台高度的 1%）：世界 1 单位 = 26cqh，展台顶面在 74cqh。
 * 盒子图 512×640 画在 44–74cqh，正好立在展台上
 */
export const UNIT = 26;
export const FLOOR = 74;
export const BOX_TOP = 44;
export const BOX_HEIGHT = 30;
const [BOX_PX_W, BOX_PX_H] = TEXTURE_SIZE.fallbackBox;

/** 世界高度 y 在舞台上的位置（cqh，从上往下数） */
export const screenY = (y: number): number => FLOOR - (y - PEDESTAL_H) * UNIT;

/** 靠近镜头的东西画大一点：z = 2.4（卡片停住的地方）时 1.5 倍 */
export const depthScale = (z: number): number => 1 + (0.5 * z) / CARD_REST[2];

/** 盒子图里盒身顶边在舞台上的高度（cqh） */
export function boxTopCqh(tier: BoxTier): number {
  return BOX_TOP + (FALLBACK_LID[tier].split / BOX_PX_H) * BOX_HEIGHT;
}

/** 同一个盒顶的世界高度（卡片、光柱、粒子从这里出来） */
export function boxTopWorld(tier: BoxTier): number {
  return PEDESTAL_H + (FLOOR - boxTopCqh(tier)) / UNIT;
}

const n = (x: number) => +x.toFixed(4);

export interface FallbackFrame {
  background: string;
  /** 盒子和展台跟着场景变暗 */
  brightness: number;
  box: string;
  lid: string;
  glowColor: string;
  seam: { opacity: number; top: number };
  inner: { opacity: number; top: number };
  beam: { opacity: number; bottom: number; height: number; top: number; base: number };
  halo: { opacity: number; top: number };
  card: { opacity: number; transform: string } | null;
}

/** 2D 降级这一帧的样子：只由 (tier, rarity, time, phase, τ) 决定；rarity 为 null 或 τ 为 null 是待机 */
export function fallbackFrame(tier: BoxTier, rarity: Rarity | null, { time, phase, tau }: FrameInput): FallbackFrame {
  const sway = idleSway(time, phase);
  const top = boxTopCqh(tier);
  if (tau === null || rarity === null) {
    return {
      background: stageBackground(tier, 0),
      brightness: 1,
      box: `translateY(${n(-sway.bob * UNIT)}cqh) rotateY(${n(sway.yaw * 0.5)}rad)`,
      lid: 'none',
      glowColor: omenColor('n', time),
      seam: { opacity: 0, top },
      inner: { opacity: 0, top },
      beam: { opacity: 0, bottom: top + 2, height: 0, top: 0, base: 0 },
      halo: { opacity: 0, top },
      card: null,
    };
  }
  const dim = sceneDim(tau);
  const shake = boxShake(tau, rarity);
  const glow = seamGlow(tau);
  const b = beam(tau, rarity);
  const h = halo(tau, b.opacity, glow);
  const pose = cardPose(tau, boxTopWorld(tier));
  return {
    background: stageBackground(tier, dim),
    brightness: n(1 - 0.45 * dim),
    box: `translateY(${n(-shake.lift * UNIT)}cqh) rotate(${n(-shake.roll)}rad) rotateY(${n(sway.yaw * shake.idleYaw * 0.5)}rad)`,
    lid: lidTransform(tier, tau, time),
    glowColor: omenColor(rarity, time),
    seam: { opacity: n(glow), top },
    inner: { opacity: n((innerLight(tau) / 8) * 0.9), top },
    beam: { opacity: n(b.opacity), bottom: top + 2, height: n(2.8 * UNIT * b.height), top: n(2 * 0.78 * b.radius * UNIT), base: n(2 * 0.3 * b.radius * UNIT) },
    halo: { opacity: n(h.opacity), top: n(top - 0.1 * UNIT * h.rise) },
    card: pose.visible
      ? {
          opacity: n(smooth(1.45, 1.75, tau)),
          transform:
            `translate(-50%, -50%) translate(${n(pose.x * UNIT)}cqh, ${n(screenY(pose.y))}cqh) scale(${n(pose.scale * depthScale(pose.z))}) ` +
            `rotateX(${n(-pose.rx)}rad) rotateY(${n(pose.ry)}rad) rotateZ(${n(-pose.rz)}rad)`,
        }
      : null,
  };
}

/** 盖子：普通盒、精品盒向左上方飞走（3D 的位移投到画面上），豪华盒绕后沿翻开 */
function lidTransform(tier: BoxTier, tau: number, time: number): string {
  if (tier === 'deluxe') return `rotateX(${n(deluxeOpen(tau, time).lidAngle)}rad)`;
  const p = tier === 'basic' ? basicLid(tau) : premiumOpen(tau).lid;
  return `translate(${n(p.x * UNIT)}cqh, ${n(-p.y * UNIT)}cqh) rotate(${n(-p.rz)}rad)`;
}

export interface Dot {
  /** 相对舞台中线的横向位置、纵向位置、半径（cqh） */
  x: number;
  y: number;
  r: number;
  color: string;
  alpha: number;
}

/**
 * 粒子点在 2D 里的直径（世界单位）= 3D 点大小 × POINT_SCALE × SPARK_CORE：
 * three 的点大小按视口高度算，换成世界尺寸约乘 tan(视角 / 2)（28° 时 0.25）；
 * 光点贴图只有中间一块是亮的，2D 画实心点时只画这一块（画满会叠成一片白）
 */
export const POINT_SCALE = Math.tan((BASE_FOV / 2) * (Math.PI / 180));
export const SPARK_CORE = 0.6;

/** 一团粒子在 τ 时画成哪些点（z 只用来放大近处的点） */
export function burstDots(spec: BurstSpec, data: Particles, colors: readonly string[], rarity: Rarity, tau: number): Dot[] {
  const dt = tau - spec.at;
  if (spec.count === 0 || dt < 0 || dt >= BURST_LIFE) return [];
  const alpha = burstOpacity(dt);
  const size = (rarity === 'sp' ? 0.085 : 0.065) * POINT_SCALE * SPARK_CORE;
  const out: Dot[] = [];
  for (let i = 0; i < Math.min(spec.count, BURST_SIZE); i++) {
    const k = i * 3;
    const x = data.p0[k]! + data.v[k]! * dt;
    const y = data.p0[k + 1]! + data.v[k + 1]! * dt - GRAVITY * dt * dt;
    const z = data.p0[k + 2]! + data.v[k + 2]! * dt;
    out.push({ x: x * UNIT, y: screenY(y), r: (size / 2) * UNIT * depthScale(z), color: colors[i]!, alpha });
  }
  return out;
}

/** 粒子颜色是线性的，画到 2D 画布要转回 sRGB */
export function dotColors(data: Particles): string[] {
  const c = new THREE.Color();
  return Array.from({ length: BURST_SIZE }, (_, i) => c.setRGB(data.colors[i * 3]!, data.colors[i * 3 + 1]!, data.colors[i * 3 + 2]!, THREE.LinearSRGBColorSpace).getStyle());
}

function el(tag: 'div' | 'canvas', className: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = className;
  return e;
}

interface FallbackRun {
  rarity: Rarity;
  bursts: { spec: BurstSpec; data: Particles; colors: string[] }[];
}

/** 2D 降级：没有 WebGL 或 WebGL 上下文丢了时用。DOM + CSS 3D 变换，粒子画在一张 2D 画布上 */
export function createFallbackImpl(host: HTMLElement, pixelRatioCap: number): StageImpl {
  const root = el('div', 'mzo-2d');
  const pedestal = el('div', 'mzo-2d-pedestal');
  const beamEl = el('div', 'mzo-2d-beam');
  const haloEl = el('div', 'mzo-2d-glow');
  const box = el('div', 'mzo-2d-box');
  const body = el('canvas', '') as HTMLCanvasElement;
  const lid = el('canvas', '') as HTMLCanvasElement;
  const seam = el('div', 'mzo-2d-glow');
  const inner = el('div', 'mzo-2d-glow');
  const fx = el('canvas', 'mzo-2d-fx') as HTMLCanvasElement;
  const card = el('div', 'mzo-2d-card');
  const front = el('canvas', 'front') as HTMLCanvasElement;
  const back = el('canvas', 'back') as HTMLCanvasElement;
  /** 第一次 render 摆好位置之前不显示，免得露出没变换过的卡面 */
  card.style.display = 'none';
  box.append(body, lid);
  card.append(back, front);
  root.append(pedestal, beamEl, haloEl, box, seam, inner, card, fx);
  host.prepend(root);

  let tier: BoxTier = 'basic';
  let run: FallbackRun | null = null;
  let size = { width: 0, height: 0, ratio: 1 };

  function paintBox(series: OpeningSeries): void {
    for (const c of [body, lid]) {
      c.width = BOX_PX_W;
      c.height = BOX_PX_H;
    }
    const ctx = lid.getContext('2d');
    if (!ctx) return;
    paintFallbackBox(ctx, tier, series);
    body.getContext('2d')?.drawImage(lid, 0, 0);
    const split = (FALLBACK_LID[tier].split / BOX_PX_H) * 100;
    body.style.clipPath = `inset(${split}% 0 0 0)`;
    lid.style.clipPath = `inset(0 0 ${100 - split}% 0)`;
    lid.style.transformOrigin = `50% ${(FALLBACK_LID[tier].origin / BOX_PX_H) * 100}%`;
    const look = STAGE_LOOK[tier];
    pedestal.style.background = look.pedestal;
    pedestal.classList.toggle('ring', look.ring);
  }

  /** 复制一份卡面（开盒不在卡面缓存的画布上画） */
  function copyFace(art: ImplRun['cardFront'], target: HTMLCanvasElement): void {
    target.width = art.canvas.width;
    target.height = art.canvas.height;
    target.getContext('2d')?.drawImage(art.canvas, 0, 0);
  }

  /** 宽高设成 0 会丢掉画布后备存储（一张 600×840 的卡面大约 2 MB） */
  function releaseBitmap(c: HTMLCanvasElement): void {
    c.width = 0;
    c.height = 0;
  }

  function ensureFx(): void {
    const w = Math.max(1, Math.round(size.width * size.ratio));
    const h = Math.max(1, Math.round(size.height * size.ratio));
    if (fx.width !== w || fx.height !== h) {
      fx.width = w;
      fx.height = h;
    }
  }

  /** 没开盒时不碰粒子画布：clearRun 把它清成 0×0，待机帧和 resize 都不能再把整块舞台大小的画布分配回来 */
  function drawDots(tau: number | null): void {
    if (!run || tau === null) return;
    ensureFx();
    const ctx = fx.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, fx.width, fx.height);
    const px = (size.height / 100) * size.ratio;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of run.bursts) {
      for (const d of burstDots(b.spec, b.data, b.colors, run.rarity, tau)) {
        ctx.globalAlpha = d.alpha;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc((size.width / 2) * size.ratio + d.x * px, d.y * px, Math.max(0.5, d.r * px), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  const glowStyle = (e: HTMLElement, color: string, opacity: number, top: number, w: number, h: number) => {
    e.style.opacity = String(opacity);
    e.style.top = `${top - h / 2}cqh`;
    e.style.width = `${w}cqh`;
    e.style.height = `${h}cqh`;
    e.style.marginLeft = `${-w / 2}cqh`;
    e.style.background = `radial-gradient(closest-side, ${color}, ${rgba(color, 0.45)} 45%, ${rgba(color, 0)})`;
  };

  return {
    mode: '2d',
    setBox(t, series) {
      tier = t;
      paintBox(series);
    },
    startRun(r) {
      copyFace(r.cardFront, front);
      copyFace(r.cardBack, back);
      const specs = burstSpecs(r.rarity, boxTopWorld(r.tier), CARD_REST, r.seed);
      run = {
        rarity: r.rarity,
        bursts: specs.map(spec => {
          const data = particles(spec, r.rarity);
          return { spec, data, colors: dotColors(data) };
        }),
      };
    },
    clearRun() {
      run = null;
      releaseBitmap(front);
      releaseBitmap(back);
      releaseBitmap(fx);
    },
    render(frame) {
      const f = fallbackFrame(tier, run?.rarity ?? null, run ? frame : { ...frame, tau: null });
      root.style.background = f.background;
      box.style.transform = f.box;
      // 亮度滤镜放在叶子元素上：filter 会让所在元素的 preserve-3d 变成扁平，盒子容器上不能有
      body.style.filter = lid.style.filter = pedestal.style.filter = `brightness(${f.brightness})`;
      lid.style.transform = f.lid;
      glowStyle(seam, f.glowColor, f.seam.opacity, f.seam.top, 27, 4);
      glowStyle(inner, f.glowColor, f.inner.opacity, f.inner.top, 30, 14);
      glowStyle(haloEl, f.glowColor, f.halo.opacity, f.halo.top, 67.6, 67.6);
      beamEl.style.opacity = String(f.beam.opacity);
      beamEl.style.top = `${f.beam.bottom - f.beam.height}cqh`;
      beamEl.style.height = `${f.beam.height}cqh`;
      beamEl.style.width = `${f.beam.top}cqh`;
      beamEl.style.marginLeft = `${-f.beam.top / 2}cqh`;
      const inset = f.beam.top > 0 ? ((f.beam.top - f.beam.base) / 2 / f.beam.top) * 100 : 0;
      beamEl.style.clipPath = `polygon(0 0, 100% 0, ${100 - inset}% 100%, ${inset}% 100%)`;
      beamEl.style.background = `linear-gradient(to top, ${f.glowColor}, ${rgba(f.glowColor, 0.35)} 45%, ${rgba(f.glowColor, 0)})`;
      card.style.display = f.card ? '' : 'none';
      if (f.card) {
        // 淡入的透明度放在两个面上：opacity < 1 会让所在元素的 preserve-3d 变成扁平，卡片容器上不能有
        front.style.opacity = back.style.opacity = String(f.card.opacity);
        card.style.transform = f.card.transform;
      }
      drawDots(run ? frame.tau : null);
    },
    resize(width, height) {
      const ratio = Math.min(globalThis.devicePixelRatio || 1, pixelRatioCap);
      size = { width, height, ratio };
      if (run) ensureFx();
    },
    cardRect(): ScreenRect | null {
      if (!run || card.style.display === 'none') return null;
      const a = card.getBoundingClientRect();
      const h = host.getBoundingClientRect();
      return { x: a.x - h.x, y: a.y - h.y, width: a.width, height: a.height };
    },
    dispose() {
      for (const c of [front, back, fx, body, lid]) releaseBitmap(c);
      root.remove();
      run = null;
    },
  };
}
