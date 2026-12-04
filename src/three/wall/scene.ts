import * as THREE from 'three';
import { buildWallContent, type BuiltWall } from './content';
import { CAMERA_Z, cameraFovDeg, cameraY, overlayRects, wallMetrics } from './layout';
import { LAMP_BULB, WALLPAPER } from './look';
import { DemandLoop } from './loop';
import { paintCardGlow, paintLightPool, paintWallpaper } from './paint';
import type { WallLayoutSnapshot, WallScene, WallSceneOptions, WallSlotDesc } from './types';

interface Viewer {
  setSlots(slots: readonly WallSlotDesc[]): void;
  setScroll(scrollTop: number): void;
  setSize(cssW: number, cssH: number): void;
  setMotion(motion: boolean): void;
  render(now: number): void;
  isReady(): boolean;
  layout(): WallLayoutSnapshot | null;
  dispose(): void;
}

function prefersReduced(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function makeTexture(paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('展示墙贴图画布没有 2D 上下文');
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createWallViewer(host: HTMLElement, pixelRatioCap: number, viewWorldW: number | undefined, onLost: () => void): Viewer | null {
  const canvas = document.createElement('canvas');
  canvas.className = 'mzw-gl';
  const dpr = globalThis.devicePixelRatio || 1;
  // 和开盒舞台同一条：DPR ≥ 2 关 MSAA。不从 opening 引入，避免两个按需包互相拽
  const antialias = !(dpr >= 2);
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias, depth: true, stencil: false,
    // 按需渲染只画一帧就停。不保留缓冲时，浏览器合成之后画布会被清掉
    premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'default',
  });
  if (!gl) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias, alpha: false });
  } catch {
    return null;
  }
  host.prepend(canvas);
  renderer.shadowMap.enabled = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(WALLPAPER, 1);

  let lost = false;
  canvas.addEventListener('webglcontextlost', () => {
    if (lost) return;
    lost = true;
    onLost();
  });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(WALLPAPER);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
  const anisotropy = Math.max(1, Math.min(4, renderer.capabilities.getMaxAnisotropy()));
  const wallpaperTex = makeTexture(paintWallpaper, 36, 36);
  const poolTex = makeTexture(paintLightPool, 256, 256);
  const coneTex = makeTexture(paintCardGlow, 64, 128);

  let slots: readonly WallSlotDesc[] = [];
  /** 调用方还没给过格子时不能算画好：空列表也会让 every() 通过，截图会拍到一块空墙纸 */
  let configured = false;
  let scrollTop = 0;
  let cssW = 0;
  let cssH = 0;
  let built: BuiltWall | null = null;
  let bulbMats: THREE.MeshBasicMaterial[] = [];
  let motion = false;
  let drew = false;

  const metrics = () => wallMetrics(slots.length, cssW, cssH, viewWorldW);

  const rebuild = () => {
    built?.dispose();
    built = buildWallContent(slots, { wallpaper: wallpaperTex, pool: poolTex, cone: coneTex }, anisotropy);
    scene.add(built.group);
    bulbMats = [];
    built.group.traverse(obj => {
      if (obj.name !== 'bulb') return;
      const mat = (obj as THREE.Mesh).material;
      if (!Array.isArray(mat)) bulbMats.push(mat as THREE.MeshBasicMaterial);
    });
    drew = false;
  };

  return {
    setSlots(next) {
      configured = true;
      slots = next;
      drew = false;
      rebuild();
    },
    setScroll(y) {
      scrollTop = y;
    },
    setSize(w, h) {
      cssW = w;
      cssH = h;
    },
    setMotion(next) {
      motion = next;
      if (!next) for (const mat of bulbMats) mat.color.setHex(LAMP_BULB);
    },
    render(now) {
      if (lost || !(cssW > 0) || !(cssH > 0)) return;
      const m = metrics();
      if (!m) return;
      renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, pixelRatioCap));
      renderer.setSize(cssW, cssH, false);
      camera.aspect = cssW / cssH;
      camera.fov = cameraFovDeg(m);
      camera.position.set(0, cameraY(m, scrollTop), CAMERA_Z);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, camera.position.y, 0);
      camera.updateProjectionMatrix();
      if (motion) {
        const pulse = 0.85 + 0.15 * Math.sin(now / 700);
        const color = new THREE.Color(LAMP_BULB);
        color.multiplyScalar(pulse);
        for (const mat of bulbMats) mat.color.copy(color);
      }
      renderer.render(scene, camera);
      drew = true;
    },
    isReady() {
      return configured && drew && !lost && cssW > 0 && slots.every(s => s.kind !== 'card' || Boolean(s.canvas));
    },
    layout() {
      const m = metrics();
      if (!m) return null;
      return { scrollHeight: m.scrollHeight, rects: overlayRects(slots.length, m) };
    },
    dispose() {
      if (lost) {
        // 上下文已经丢了：渲染器还是要释放，但不要再触发一次丢失
      }
      lost = true;
      canvas.remove();
      built?.dispose();
      built = null;
      wallpaperTex.dispose();
      poolTex.dispose();
      coneTex.dispose();
      renderer.dispose();
    },
  };
}

/** 在 host 里建展示墙。没有 WebGL（或 forceFallback）时 mode 是 css，调用方改画 CSS 网格 */
export function createWallScene(host: HTMLElement, options: WallSceneOptions = {}): WallScene {
  const cap = options.pixelRatioCap ?? 2;
  let mode: 'webgl' | 'css' = 'css';
  let disposed = false;
  let onLayout: (() => void) | null = null;
  let onReady: (() => void) | null = null;
  let wasReady = false;
  let loop: DemandLoop | null = null;

  let dead = false;
  const fail = () => {
    dead = true;
    mode = 'css';
    host.dataset.mode = 'css';
    delete host.dataset.ready;
    wasReady = false;
    loop?.noteLost();
    loop?.setPaused(true);
    options.onLost?.();
  };

  const viewer = options.forceFallback || typeof document === 'undefined'
    ? null
    : createWallViewer(host, cap, options.viewWorldW, fail);
  if (viewer) mode = 'webgl';
  host.dataset.mode = mode;

  const publish = () => {
    const ready = viewer?.isReady() ?? false;
    if (ready) host.dataset.ready = 'true';
    else delete host.dataset.ready;
    if (ready && !wasReady) onReady?.();
    wasReady = ready;
  };

  loop = viewer
    ? new DemandLoop(host, now => {
        viewer.render(now);
        publish();
      })
    : null;
  loop?.setMotion(!(options.reducedMotion ?? prefersReduced()));
  if (dead) loop?.noteLost();

  const applySize = () => {
    if (!viewer || disposed) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!(w > 0) || !(h > 0)) return;
    viewer.setSize(w, h);
    onLayout?.();
    loop?.invalidate();
  };

  let ro: ResizeObserver | null = null;
  if (viewer && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => applySize());
    ro.observe(host);
    applySize();
  }

  return {
    get mode() {
      return mode;
    },
    setSlots(slots) {
      wasReady = false;
      delete host.dataset.ready;
      viewer?.setSlots(slots);
      onLayout?.();
      loop?.invalidate();
    },
    setScroll(scrollTop) {
      viewer?.setScroll(scrollTop);
      loop?.invalidate();
    },
    setPaused(paused) {
      loop?.setPaused(paused);
    },
    setMotion(motion) {
      viewer?.setMotion(motion);
      loop?.setMotion(motion);
      // 从闪烁定格到常亮：按需循环已经把这一帧取消了，补画一帧灯珠才是熄灭的颜色
      if (!motion) loop?.invalidate();
    },
    setOnLayout(cb) {
      onLayout = cb;
    },
    setOnReady(cb) {
      onReady = cb;
    },
    layout() {
      return viewer?.layout() ?? null;
    },
    renderFrame() {
      viewer?.render(typeof performance === 'undefined' ? 0 : performance.now());
      publish();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      ro?.disconnect();
      loop?.dispose();
      viewer?.dispose();
      onLayout = null;
      onReady = null;
      delete host.dataset.ready;
      delete host.dataset.mode;
    },
  };
}
