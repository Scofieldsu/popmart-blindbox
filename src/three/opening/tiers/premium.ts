import * as THREE from 'three';
import { TierTextures } from '../boxTextures';
import type { OpeningSeries } from '../types';
import { Disposables, at, decalMaterial, mesh, named, shadowed, type TierDeps, type TierModel } from './common';
import { TIER_DIMS, premiumOpen } from './pose';

/** 精品盒：薄荷色亮面礼盒，缎带十字绑好、顶上一个蝴蝶结，正面金色徽章；开盒时蝴蝶结转着缩没，盖子飘走 */
export function buildPremium(series: OpeningSeries, deps: TierDeps): TierModel {
  const W = 1.05;
  const H = 0.95;
  const D = 1.05;
  const LH = 0.28;
  const LO = 0.16;
  const LW = W + 0.05;
  const LD = D + 0.05;
  const rw = 0.14;
  const bag = new Disposables();
  const tex = new TierTextures('premium', series, deps.createCanvas);
  const group = new THREE.Group();

  const gloss = tex.use('premiumBody', bag.add(new THREE.MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.25 })));
  const glossLid = tex.use('premiumBody', bag.add(new THREE.MeshPhysicalMaterial({ color: '#E2F1EE', roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.25 })));
  const satin = bag.add(new THREE.MeshPhysicalMaterial({ color: '#F6A9BD', roughness: 0.32, sheen: 1, sheenColor: new THREE.Color('#FFFFFF'), sheenRoughness: 0.3, clearcoat: 0.3 }));
  const box = (w: number, h: number, d: number) => mesh(bag, new THREE.BoxGeometry(w, h, d), satin);

  group.add(shadowed(at(mesh(bag, new THREE.BoxGeometry(W, H, D), gloss), 0, H / 2, 0)));
  const emblem = tex.use('premiumEmblem', decalMaterial(bag));
  group.add(at(mesh(bag, new THREE.PlaneGeometry(0.66, 0.66), emblem), 0, (H - LO) / 2 + 0.02, D / 2 + 0.002));

  const lid = named(new THREE.Group(), 'lid');
  lid.position.y = H - LO;
  group.add(lid);
  lid.add(shadowed(at(mesh(bag, new THREE.BoxGeometry(LW, LH, LD), glossLid), 0, LH / 2, 0)));
  lid.add(at(box(LW + 0.012, 0.008, rw), 0, LH + 0.002, 0));
  lid.add(at(box(rw, 0.008, LD + 0.012), 0, LH + 0.002, 0));
  for (const s of [-1, 1]) {
    lid.add(at(box(rw, LH, 0.008), 0, LH / 2, s * (LD / 2 + 0.004)));
    lid.add(at(box(0.008, LH, rw), s * (LW / 2 + 0.004), LH / 2, 0));
  }

  const bow = named(new THREE.Group(), 'bow');
  bow.position.y = LH + 0.006;
  lid.add(bow);
  for (const s of [-1, 1]) {
    const loop = shadowed(mesh(bag, new THREE.TorusGeometry(0.15, 0.045, 16, 40), satin));
    loop.scale.set(1, 0.62, 0.5);
    loop.position.set(s * 0.15, 0.1, 0);
    loop.rotation.set(0, s * 0.35, -s * 0.35);
    bow.add(loop);
    const tail = box(0.09, 0.008, 0.34);
    tail.position.set(s * 0.1, 0.004, 0.17);
    tail.rotation.y = s * 0.45;
    bow.add(tail);
  }
  const knot = shadowed(mesh(bag, new THREE.SphereGeometry(0.07, 24, 16), satin));
  knot.scale.set(1, 0.8, 0.8);
  knot.position.y = 0.07;
  bow.add(knot);

  return {
    tier: 'premium',
    group,
    dims: TIER_DIMS.premium,
    pose(tau) {
      const p = premiumOpen(tau);
      bow.scale.setScalar(p.bowScale);
      bow.rotation.y = p.bowSpin;
      lid.position.set(p.lid.x, H - LO + p.lid.y, p.lid.z);
      lid.rotation.set(p.lid.rx, p.lid.ry, p.lid.rz);
    },
    setSeries: s => tex.setSeries(s),
    dispose() {
      bag.dispose();
      tex.dispose();
    },
  };
}
