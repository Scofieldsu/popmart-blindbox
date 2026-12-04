import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BoxTier } from '../../content/types';
import { antialiasForDpr } from './antialias';
import { browserCanvas, createFxTextures } from './boxTextures';
import { Burst, burstSpecs } from './burst';
import { fitCamera } from './camera';
import { CARD_SIZE, Card3D } from './card3d';
import type { FrameInput, ImplRun, StageImpl } from './impl';
import { STAGE_LOOK, lightLevels, omenColor, stageBackground } from './look';
import { TierShelf } from './shelf';
import { PEDESTAL_H, buildTier, type TierModel } from './tiers';
import { CARD_REST, beam, beamSpin, boxShake, cardPose, halo, idleSway, innerLight, sceneDim, seamGlow } from './timeline';
import type { OpeningSeries, ScreenRect } from './types';

/**
 * WebGL 舞台（原型 BoxViewer）：展台、三档盒子、盒缝漏光、盒内光、光柱、光晕、两团粒子和卡片。
 * 拿不到 WebGL2 上下文时返回 null（不打日志），舞台改用 2D；上下文丢失时调用 onLost。
 * three 默认 alpha: true，这里用 alpha: false（舞台背景不透明）。DPR ≥ 2 关抗锯齿，见 antialias.ts
 */
export function createWebGLImpl(host: HTMLElement, pixelRatioCap: number, onLost: () => void): StageImpl | null {
  const canvas = document.createElement('canvas');
  canvas.className = 'mzo-gl';
  const dpr = globalThis.devicePixelRatio || 1;
  // DPR ≥ 2 时关掉 MSAA，少占一块缓冲。截图是 DPR 1，仍然开着
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: antialiasForDpr(dpr), depth: true, stencil: false,
    premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default',
  });
  if (!gl) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  } catch {
    return null;
  }
  host.prepend(canvas);
  let lost = false;
  const handleLost = () => {
    lost = true;
    onLost();
  };
  canvas.addEventListener('webglcontextlost', handleLost);

  const pixelRatio = () => Math.min(globalThis.devicePixelRatio || 1, pixelRatioCap);
  renderer.setPixelRatio(pixelRatio());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const background = new THREE.Color();
  scene.background = background;
  // 房间环境光照只生成一次
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  const ambient = new THREE.AmbientLight(0xffffff, 0.5);
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -1.5, near: 1, far: 15 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(ambient, sun);

  const fx = createFxTextures(browserCanvas);
  const owned: { dispose(): void }[] = [fx, environment];
  const own = <T extends { dispose(): void }>(x: T): T => {
    owned.push(x);
    return x;
  };

  // 展台（豪华盒加一圈金边）
  const pedestalMaterial = own(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }));
  const pedestal = new THREE.Mesh(own(new THREE.CylinderGeometry(1.5, 1.56, PEDESTAL_H, 72)), pedestalMaterial);
  pedestal.position.y = PEDESTAL_H / 2;
  pedestal.receiveShadow = true;
  const ring = new THREE.Mesh(own(new THREE.TorusGeometry(1.53, 0.028, 12, 120)), own(new THREE.MeshStandardMaterial({ color: '#F2C14E', metalness: 1, roughness: 0.3 })));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = PEDESTAL_H;
  scene.add(pedestal, ring);

  const additive = { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false } as const;
  const glowMaterial = own(new THREE.MeshBasicMaterial({ ...additive }));
  const inner = new THREE.PointLight(0xffffff, 0, 5, 1.2);
  const beamGeometry = own(new THREE.CylinderGeometry(0.78, 0.3, 2.8, 48, 1, true));
  beamGeometry.translate(0, 1.4, 0);
  const beamMaterial = own(new THREE.MeshBasicMaterial({ ...additive, map: fx.beam, side: THREE.DoubleSide }));
  const beamMesh = new THREE.Mesh(beamGeometry, beamMaterial);
  const haloMaterial = own(new THREE.SpriteMaterial({ ...additive, map: fx.spark }));
  const haloSprite = new THREE.Sprite(haloMaterial);
  haloSprite.scale.set(2.6, 2.6, 1);
  const bursts = [new Burst(fx.spark), new Burst(fx.spark)];
  for (const b of bursts) own(b);
  scene.add(inner, beamMesh, haloSprite, ...bursts.map(b => b.points));

  // 三档盒子各建一次，切档只换显示；每个模型带一块自己尺寸的盒缝漏光
  const shelf = new TierShelf<TierModel>({
    build(tier, series) {
      const m = buildTier(tier, series, { createCanvas: browserCanvas, spark: fx.spark });
      m.group.position.y = PEDESTAL_H;
      const [gw, gh, gd, gy] = m.dims.seam;
      const glow = new THREE.Mesh(own(new THREE.BoxGeometry(gw, gh, gd)), glowMaterial);
      glow.position.y = gy;
      m.group.add(glow);
      m.group.visible = false;
      scene.add(m.group);
      return m;
    },
    show(m) {
      m.group.visible = true;
      inner.position.y = PEDESTAL_H + m.dims.lightY;
      beamMesh.position.y = PEDESTAL_H + m.dims.topY - 0.08;
    },
    hide(m) {
      m.group.visible = false;
    },
  });
  let card: Card3D | null = null;
  let run: ImplRun | null = null;
  let size = { width: 0, height: 0 };
  const color = new THREE.Color();

  function dropCard(): void {
    if (!card) return;
    scene.remove(card.group);
    card.dispose();
    card = null;
  }

  /**
   * 开盒前把卡片和粒子的着色器编好、卡面贴图传上 GPU。three 只在物体第一次可见地画出来时才编译、上传，
   * 不预热的话第一次开盒正好卡在卡片出盒（τ≈1.4）那一下；compile 只看可见物体，所以先临时显示出来
   */
  function warmUp(c: Card3D): void {
    if (lost) return;
    const hidden = [c.group, ...bursts.map(b => b.points)].filter(o => !o.visible);
    for (const o of hidden) o.visible = true;
    try {
      renderer.compile(scene, camera);
      for (const t of c.textures) renderer.initTexture(t);
    } finally {
      for (const o of hidden) o.visible = false;
    }
  }

  function dim(k: number): void {
    const l = lightLevels(k);
    sun.intensity = l.sun;
    ambient.intensity = l.ambient;
    scene.environmentIntensity = l.environment;
  }

  function setTier(tier: BoxTier): void {
    const look = STAGE_LOOK[tier];
    pedestalMaterial.color.set(look.pedestal);
    ring.visible = look.ring;
  }

  return {
    mode: 'webgl',
    setBox(tier, series: OpeningSeries) {
      shelf.put(tier, series);
      setTier(tier);
    },
    startRun(r) {
      dropCard();
      run = r;
      card = new Card3D({ front: r.cardFront, back: r.cardBack, rarity: r.rarity, holo: fx.holo });
      scene.add(card.group);
      const top = PEDESTAL_H + (shelf.current?.dims.topY ?? 1);
      burstSpecs(r.rarity, top, CARD_REST, r.seed).forEach((spec, i) => bursts[i]!.setup(spec, r.rarity));
      warmUp(card);
    },
    clearRun() {
      dropCard();
      run = null;
      for (const b of bursts) b.clear();
    },
    render({ time, phase, tau }: FrameInput) {
      const B = shelf.current;
      if (!B || lost || !size.width || !size.height) return;
      const sway = idleSway(time, phase);
      if (!run || tau === null) {
        background.set(stageBackground(B.tier, 0));
        dim(0);
        B.group.rotation.set(0, sway.yaw, 0);
        B.group.position.y = PEDESTAL_H + sway.bob;
        B.pose(0, time);
        glowMaterial.opacity = 0;
        inner.intensity = 0;
        beamMaterial.opacity = 0;
        haloMaterial.opacity = 0;
        for (const b of bursts) b.update(-1);
      } else {
        const k = sceneDim(tau);
        background.set(stageBackground(B.tier, k));
        dim(k);
        color.set(omenColor(run.rarity, time));
        const shake = boxShake(tau, run.rarity);
        B.group.rotation.set(0, sway.yaw * shake.idleYaw, shake.roll);
        B.group.position.y = PEDESTAL_H + shake.lift;
        B.pose(tau, time);
        glowMaterial.color.copy(color);
        glowMaterial.opacity = seamGlow(tau);
        inner.color.copy(color);
        inner.intensity = innerLight(tau);
        const b = beam(tau, run.rarity);
        beamMaterial.color.copy(color);
        beamMaterial.opacity = b.opacity;
        beamMesh.scale.set(b.radius, b.height, b.radius);
        beamMesh.rotation.y = beamSpin(time);
        const h = halo(tau, b.opacity, glowMaterial.opacity);
        const seamY = B.dims.seam[3];
        haloMaterial.color.copy(color);
        haloMaterial.opacity = h.opacity;
        haloSprite.position.y = PEDESTAL_H + seamY + (B.dims.topY + 0.1 - seamY) * h.rise;
        for (const p of bursts) p.update(tau);
        card?.pose(cardPose(tau, PEDESTAL_H + B.dims.topY), time);
      }
      renderer.render(scene, camera);
    },
    resize(width, height) {
      size = { width, height };
      if (!width || !height) return;
      // 窗口挪到另一块屏幕、浏览器缩放都会改设备像素比
      renderer.setPixelRatio(pixelRatio());
      renderer.setSize(width, height, false);
      const fit = fitCamera(width / height);
      camera.aspect = width / height;
      camera.fov = fit.fov;
      camera.position.set(...fit.position);
      camera.lookAt(...fit.target);
      camera.updateProjectionMatrix();
    },
    cardRect(): ScreenRect | null {
      if (!card || !card.group.visible || !size.width) return null;
      // 还没渲染过新相机位置（比如刚 resize）时，相机的世界矩阵是旧的
      camera.updateMatrixWorld();
      card.group.updateMatrixWorld();
      const xs: number[] = [];
      const ys: number[] = [];
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const p = new THREE.Vector3((sx * CARD_SIZE.w) / 2, (sy * CARD_SIZE.h) / 2, 0).applyMatrix4(card.group.matrixWorld).project(camera);
        xs.push(((p.x + 1) / 2) * size.width);
        ys.push(((1 - p.y) / 2) * size.height);
      }
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', handleLost);
      dropCard();
      shelf.dispose();
      for (const x of owned) x.dispose();
      renderer.dispose();
      if (!lost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
