import * as THREE from 'three';
import { TierTextures } from '../boxTextures';
import type { OpeningSeries } from '../types';
import { Disposables, at, decalMaterial, mesh, named, roundedBox, shadowed, type TierDeps, type TierModel } from './common';
import { AURA_COUNT, TIER_DIMS, auraPoint, deluxeOpen } from './pose';

/** 豪华盒：靛蓝皮革宝箱，金边金脚、盾形金锁嵌粉宝石，箱盖印徽章，周围飘金粉；开盒时先开锁一闪，再向后翻开箱盖 */
export function buildDeluxe(series: OpeningSeries, deps: TierDeps): TierModel {
  const W = 1.15;
  const H = 0.78;
  const D = 0.95;
  const LH = 0.3;
  const LW = 1.19;
  const LD = 0.99;
  const FT = 0.07;
  const bag = new Disposables();
  const tex = new TierTextures('deluxe', series, deps.createCanvas);
  const root = new THREE.Group();
  const g = new THREE.Group();
  g.position.y = FT;
  root.add(g);

  const leather = bag.add(new THREE.MeshPhysicalMaterial({ color: '#2A2462', roughness: 0.5, clearcoat: 0.7, clearcoatRoughness: 0.3 }));
  const gold = bag.add(new THREE.MeshStandardMaterial({ color: '#F2C14E', metalness: 1, roughness: 0.26 }));
  const velvet = bag.add(new THREE.MeshPhysicalMaterial({ color: '#7A1E46', roughness: 1, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#FF9AC8') }));
  const gem = bag.add(new THREE.MeshPhysicalMaterial({ color: '#FF4FA3', emissive: '#FF4FA3', emissiveIntensity: 0.4, roughness: 0.08, clearcoat: 1, flatShading: true }));
  const goldBox = (w: number, h: number, d: number, r: number) => mesh(bag, roundedBox(w, h, d, r), gold);
  const goldStrap = (w: number, h: number, d: number) => mesh(bag, new THREE.BoxGeometry(w, h, d), gold);

  // 箱身：皮革、丝绒内衬、上下金边、四条金带
  g.add(shadowed(at(mesh(bag, roundedBox(W, H, D, 0.06), leather), 0, H / 2, 0)));
  const vel = mesh(bag, new THREE.PlaneGeometry(W - 0.1, D - 0.1), velvet);
  vel.rotation.x = -Math.PI / 2;
  vel.position.y = H + 0.002;
  g.add(vel);
  g.add(at(goldBox(W + 0.02, 0.045, D + 0.02, 0.02), 0, H - 0.035, 0));
  g.add(at(goldBox(W + 0.02, 0.05, D + 0.02, 0.02), 0, 0.03, 0));
  for (const s of [-1, 1]) for (const z of [1, -1]) g.add(at(goldStrap(0.06, H - 0.1, 0.012), s * (W / 2 - 0.13), H / 2, z * (D / 2 + 0.004)));

  // 盾形金锁片和宝石
  const shield = new THREE.Shape();
  shield.moveTo(-0.1, 0.1);
  shield.lineTo(0.1, 0.1);
  shield.lineTo(0.1, -0.02);
  shield.quadraticCurveTo(0.1, -0.1, 0, -0.15);
  shield.quadraticCurveTo(-0.1, -0.1, -0.1, -0.02);
  shield.closePath();
  const plate = named(shadowed(mesh(bag, new THREE.ExtrudeGeometry(shield, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3 }), gold)), 'lockPlate');
  plate.position.set(0, H - 0.16, D / 2 + 0.004);
  g.add(plate);
  const jewel = named(mesh(bag, new THREE.OctahedronGeometry(0.075), gem), 'gem');
  jewel.scale.set(1, 1.25, 0.55);
  jewel.position.set(0, H - 0.19, D / 2 + 0.056);
  g.add(jewel);
  const flareMaterial = bag.add(new THREE.SpriteMaterial({ map: deps.spark, color: '#FFD6F0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const flare = named(new THREE.Sprite(flareMaterial), 'flare');
  flare.position.set(0, H - 0.19, D / 2 + 0.1);
  g.add(flare);

  // 金球脚和金护角
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    root.add(shadowed(at(mesh(bag, new THREE.SphereGeometry(0.065, 20, 14), gold), sx * (W / 2 - 0.1), FT * 0.6, sz * (D / 2 - 0.1))));
    g.add(at(goldBox(0.12, 0.17, 0.12, 0.03), sx * (W / 2 - 0.045), 0.085, sz * (D / 2 - 0.045)));
  }

  // 箱盖：绕后沿翻开
  const pv = named(new THREE.Group(), 'lid');
  pv.position.set(0, H, -LD / 2);
  g.add(pv);
  pv.add(shadowed(at(mesh(bag, roundedBox(LW, LH, LD, 0.07), leather), 0, LH / 2, LD / 2)));
  pv.add(at(goldBox(LW + 0.02, 0.045, LD + 0.02, 0.02), 0, 0.03, LD / 2));
  for (const s of [-1, 1]) pv.add(at(goldStrap(0.06, LH - 0.08, 0.012), s * (LW / 2 - 0.13), LH / 2 + 0.01, LD + 0.004));
  for (const sx of [-1, 1]) for (const sz of [0, 1]) pv.add(at(goldBox(0.12, 0.13, 0.12, 0.03), sx * (LW / 2 - 0.045), LH - 0.065, 0.045 + sz * (LD - 0.09)));
  const emblem = mesh(bag, new THREE.PlaneGeometry(0.56, 0.56), tex.use('deluxeEmblem', decalMaterial(bag)));
  emblem.rotation.x = -Math.PI / 2;
  emblem.position.set(0, LH + 0.003, LD / 2);
  pv.add(emblem);
  const under = mesh(bag, new THREE.PlaneGeometry(LW - 0.1, LD - 0.1), velvet);
  under.rotation.x = Math.PI / 2;
  under.position.set(0, -0.002, LD / 2);
  pv.add(under);

  // 周围的金粉
  const auraGeometry = bag.add(new THREE.BufferGeometry());
  const positions = new THREE.BufferAttribute(new Float32Array(AURA_COUNT * 3), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  auraGeometry.setAttribute('position', positions);
  const auraMaterial = bag.add(new THREE.PointsMaterial({ size: 0.045, map: deps.spark, color: '#FFD873', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const aura = named(new THREE.Points(auraGeometry, auraMaterial), 'aura');
  aura.frustumCulled = false;
  g.add(aura);

  return {
    tier: 'deluxe',
    group: root,
    dims: TIER_DIMS.deluxe,
    pose(tau, time) {
      const p = deluxeOpen(tau, time);
      pv.rotation.x = p.lidAngle;
      plate.scale.setScalar(p.plateScale);
      gem.emissiveIntensity = p.gemGlow;
      flareMaterial.opacity = p.flare.opacity;
      flareMaterial.rotation = p.flare.rotation;
      flare.scale.setScalar(p.flare.scale);
      const showAura = p.auraOpacity > 0;
      aura.visible = showAura;
      if (showAura) {
        for (let i = 0; i < AURA_COUNT; i++) {
          const [x, y, z] = auraPoint(i, time);
          positions.setXYZ(i, x, y, z);
        }
        positions.needsUpdate = true;
      }
      auraMaterial.opacity = p.auraOpacity;
    },
    setSeries: s => tex.setSeries(s),
    dispose() {
      bag.dispose();
      tex.dispose();
    },
  };
}
