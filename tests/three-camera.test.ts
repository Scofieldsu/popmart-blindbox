import { Object3D, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BASE_FOV, CAMERA_POSITION, CAMERA_TARGET, fitCamera } from '../src/three/opening/camera';
import { boxShake, cardPose } from '../src/three/opening/timeline';

/** 卡片 0.9 × 1.26（世界单位，同原型） */
const CARD_W = 0.9;
const CARD_H = 1.26;
/** 三档盒子合着时的外框（世界坐标）：豪华盒最宽（金脚低到 0.11、宝石凸到前面 0.57），精品盒的蝴蝶结最高到 1.5 */
const BOX = { halfW: 0.61, halfD: 0.58, bottom: 0.11, top: 1.5 };
/** 待机时盒子左右摆动的最大转角（timeline.idleSway） */
const SWAY = 0.42;

function camera(aspect: number): PerspectiveCamera {
  const fit = fitCamera(aspect);
  const cam = new PerspectiveCamera(fit.fov, aspect, 0.1, 60);
  cam.position.set(...fit.position);
  cam.lookAt(...fit.target);
  cam.updateMatrixWorld();
  return cam;
}

/** 世界坐标点投影到 NDC（-1–1） */
function ndc(cam: PerspectiveCamera, p: Vector3): Vector3 {
  return p.clone().project(cam);
}

function cardCorners(tau: number): Vector3[] {
  const pose = cardPose(tau, BOX.top);
  const card = new Object3D();
  card.position.set(pose.x, pose.y, pose.z);
  card.rotation.set(pose.rx, pose.ry, pose.rz);
  card.scale.setScalar(pose.scale);
  card.updateMatrixWorld();
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => new Vector3((sx! * CARD_W) / 2, (sy! * CARD_H) / 2, 0).applyMatrix4(card.matrixWorld));
}

/** 外框的 8 个角，再按待机摆动转到最左、正中、最右 */
function boxCorners(): Vector3[] {
  const out: Vector3[] = [];
  for (const yaw of [-SWAY, 0, SWAY]) {
    for (const x of [-BOX.halfW, BOX.halfW]) for (const y of [BOX.bottom, BOX.top]) for (const z of [-BOX.halfD, BOX.halfD]) {
      out.push(new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), yaw));
    }
  }
  return out;
}

const ASPECTS = [0.46, 0.55, 0.66, 0.75, 0.9, 1.33];

describe('相机适配舞台宽高比', () => {
  it('宽舞台用原型相机：视角 28°，位置 (0, 2.6, 7)，看向 (0, 0.95, 0)', () => {
    for (const a of [0.9, 1, 1.33, 2]) expect(fitCamera(a)).toEqual({ fov: BASE_FOV, position: CAMERA_POSITION, target: CAMERA_TARGET });
    expect([BASE_FOV, CAMERA_POSITION, CAMERA_TARGET]).toEqual([28, [0, 2.6, 7], [0, 0.95, 0]]);
  });

  it('越窄视角越大，竖屏手机（0.46）约 39°', () => {
    const fovs = [0.46, 0.55, 0.66, 0.75].map(a => fitCamera(a).fov);
    for (let i = 1; i < fovs.length; i++) expect(fovs[i]!).toBeLessThanOrEqual(fovs[i - 1]!);
    expect(fovs[0]).toBeCloseTo(39.4, 0);
  });

  it.each(ASPECTS)('宽高比 %s：盒子摆到哪都完整在画面里，留出边距', aspect => {
    const cam = camera(aspect);
    for (const p of boxCorners()) {
      const q = ndc(cam, p);
      expect(Math.abs(q.x)).toBeLessThan(0.75);
      expect(Math.abs(q.y)).toBeLessThan(0.75);
    }
  });

  it.each(ASPECTS)('宽高比 %s：翻面后的卡片完整在画面里，宽和高都不超过画面 70%', aspect => {
    const cam = camera(aspect);
    for (const tau of [3.2, 3.6, 4.6]) {
      const qs = cardCorners(tau).map(p => ndc(cam, p));
      for (const q of qs) {
        expect(Math.abs(q.x)).toBeLessThan(0.9);
        expect(Math.abs(q.y)).toBeLessThan(0.9);
      }
      expect((Math.max(...qs.map(q => q.x)) - Math.min(...qs.map(q => q.x))) / 2).toBeLessThan(0.7);
      expect((Math.max(...qs.map(q => q.y)) - Math.min(...qs.map(q => q.y))) / 2).toBeLessThan(0.7);
    }
  });

  it.each([0.46, 0.55, 0.66, 0.75, 0.9])('竖屏 %s：翻面后的卡片宽度至少占画面 40%', aspect => {
    const qs = cardCorners(3.6).map(p => ndc(camera(aspect), p));
    expect((Math.max(...qs.map(q => q.x)) - Math.min(...qs.map(q => q.x))) / 2).toBeGreaterThan(0.4);
  });
});

/** 开盒页：舞台铺满 390×844 的手机屏，界面浮在上面（src/ui/screens/open/open.css） */
const PHONE = { width: 390, height: 844 };
/** 顶栏、系列标签、档位标签的下沿和保底进度的上沿（像素，截图 app-open-new.png 量的） */
const OPEN_UI = { top: 152, foot: 636 };
const toPxY = (q: Vector3) => ((1 - q.y) / 2) * PHONE.height;

describe('开盒页的手机全屏舞台', () => {
  const cam = camera(PHONE.width / PHONE.height);

  it('待机的盒子摆到哪都在档位标签和开盒按钮之间，不被界面挡住', () => {
    const ys = boxCorners().map(p => toPxY(ndc(cam, p)));
    expect(Math.min(...ys)).toBeGreaterThan(OPEN_UI.top);
    expect(Math.max(...ys)).toBeLessThan(OPEN_UI.foot);
  });

  it('卡片从盒子里升起、飞到镜头前的途中（τ 1.45–3.4）一直完整在画面里', () => {
    for (let tau = 1.45; tau <= 3.4; tau += 0.05) {
      for (const q of cardCorners(tau).map(p => ndc(cam, p))) {
        expect(Math.abs(q.x), `τ ${tau.toFixed(2)}`).toBeLessThan(1);
        expect(Math.abs(q.y), `τ ${tau.toFixed(2)}`).toBeLessThan(1);
      }
    }
  });

  it('摇晃（隐藏款幅度最大）时盒子也在档位标签和开盒按钮之间', () => {
    for (let tau = 0; tau <= 0.9; tau += 0.05) {
      const s = boxShake(tau, 'sp');
      const ys = boxCorners().map(p => {
        const q = p.clone().applyAxisAngle(new Vector3(0, 0, 1), s.roll).add(new Vector3(0, s.lift, 0));
        return toPxY(ndc(cam, q));
      });
      expect(Math.min(...ys)).toBeGreaterThan(OPEN_UI.top);
      expect(Math.max(...ys)).toBeLessThan(OPEN_UI.foot);
    }
  });
});
