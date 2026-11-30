import * as THREE from 'three';
import { TierTextures } from '../boxTextures';
import type { OpeningSeries } from '../types';
import { Disposables, matte, mesh, named, shadowed, type TierDeps, type TierModel } from './common';
import { TIER_DIMS, basicLid } from './pose';

/** 普通盒：米白纸盒，下半截系列色波浪腰封，正面大问号，盖侧印品牌名；开盒时盖子弹飞 */
export function buildBasic(series: OpeningSeries, deps: TierDeps): TierModel {
  const W = 1.0;
  const H = 1.1;
  const D = 1.0;
  const LH = 0.2;
  const LO = 0.14;
  const bag = new Disposables();
  const tex = new TierTextures('basic', series, deps.createCanvas);
  const group = new THREE.Group();

  const side = tex.use('basicSide', matte(bag));
  const front = tex.use('basicFront', matte(bag));
  const cream = matte(bag, { color: '#FBF6EE' });
  // BoxGeometry 的材质顺序：+x、-x、+y、-y、+z（正面）、-z
  const body = shadowed(mesh(bag, new THREE.BoxGeometry(W, H, D), [side, side, cream, cream, front, side]));
  body.position.y = H / 2;
  group.add(body);

  const lidSide = tex.use('basicLidSide', matte(bag));
  const lidTop = tex.use('basicLidTop', matte(bag));
  const lid = named(shadowed(mesh(bag, new THREE.BoxGeometry(W + 0.03, LH, D + 0.03), [lidSide, lidSide, lidTop, cream, lidSide, lidSide])), 'lid');
  const lidY = H - LO + LH / 2;
  lid.position.y = lidY;
  group.add(lid);

  return {
    tier: 'basic',
    group,
    dims: TIER_DIMS.basic,
    pose(tau) {
      const p = basicLid(tau);
      lid.position.set(p.x, lidY + p.y, p.z);
      lid.rotation.set(p.rx, p.ry, p.rz);
    },
    setSeries: s => tex.setSeries(s),
    dispose() {
      bag.dispose();
      tex.dispose();
    },
  };
}
