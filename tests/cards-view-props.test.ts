import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardClass, viewState, type ArtState } from '../src/cards/art-state';
import { loadImageElement } from '../src/cards/assets';
import { faceLabel } from '../src/cards/text';
import { motionInputs, recalibrate } from '../src/cards/tilt';

const art = { key: 'a' } as unknown as ArtState;
const side = (a: ArtState | null, maskSettled = true) => ({ art: a, maskSettled });

describe('卡片状态 data-state', () => {
  it('正面画好、遮罩有结果 → ready；没有背面时只看正面', () => {
    expect(viewState(side(art), null)).toBe('ready');
    expect(viewState(side(art, false), null)).toBe('loading');
    expect(viewState(side('loading'), null)).toBe('loading');
  });

  it('给了背面时两面都好才 ready', () => {
    expect(viewState(side(art), side('loading'))).toBe('loading');
    expect(viewState(side(art), side(art, false))).toBe('loading');
    expect(viewState(side(art), side(art))).toBe('ready');
  });

  it('任何一面画失败 → error', () => {
    expect(viewState(side('error'), null)).toBe('error');
    expect(viewState(side(art), side('error'))).toBe('error');
    expect(viewState(side('loading'), side('error'))).toBe('error');
  });
});

describe('卡片 class', () => {
  it('有背面才翻面，没给背面时 flipped 不起作用', () => {
    expect(cardClass({ interactive: false, flipped: true, hasBack: true })).toBe('mz-card mz-flipped');
    expect(cardClass({ interactive: false, flipped: true, hasBack: false })).toBe('mz-card');
    expect(cardClass({ interactive: true, flipped: false, hasBack: true })).toBe('mz-card mz-interactive');
  });
});

describe('读屏说明 faceLabel', () => {
  it('卡片写款式名、变体名和收藏编号', () => {
    expect(faceLabel({ kind: 'card', styleId: 'cat-orange-02', variant: 'shine_gold', serial: 23 })).toBe('歪头杀 · 闪耀版 · 金色限量 23/50');
    expect(faceLabel({ kind: 'card', styleId: 'cat-orange-01', variant: 'daily' })).toBe('揣手面包 · 日常版');
  });

  it('锁定隐藏款和卡背', () => {
    expect(faceLabel({ kind: 'locked', seriesId: 'cat-orange' })).toBe('橘猫系列隐藏款 · 还没开出');
    expect(faceLabel({ kind: 'back', edition: 'shine', rarity: 'n' })).toBe('卡背 · 闪耀版');
    expect(faceLabel({ kind: 'back', edition: 'daily', rarity: 'n', seriesId: 'cat-british' })).toBe('卡背 · 英短蓝猫系列限定 · 日常版');
  });

  it('查不到内容时不抛错', () => {
    expect(faceLabel({ kind: 'card', styleId: 'cat-orange-99', variant: 'daily' })).toBe('卡片');
  });
});

describe('动效输入', () => {
  it('减少动态效果时关掉自动摆动和陀螺仪', () => {
    expect(motionInputs({ idle: true, gyro: true }, true)).toEqual({ idle: false, gyro: false });
    expect(motionInputs({ idle: true, gyro: false }, false)).toEqual({ idle: true, gyro: false });
  });

  it('陀螺仪基准按时间常数慢慢跟上当前姿态', () => {
    const rest = { beta: 40, gamma: 0 };
    const now = { beta: 60, gamma: 10 };
    expect(recalibrate(rest, now, 0)).toEqual(rest);
    const one = recalibrate(rest, now, 4, 4); // 一个时间常数走完约 63%
    expect(one.beta).toBeCloseTo(40 + 20 * (1 - Math.exp(-1)), 6);
    expect(one.gamma).toBeCloseTo(10 * (1 - Math.exp(-1)), 6);
    let r = rest;
    for (let i = 0; i < 60 * 30; i++) r = recalibrate(r, now, 1 / 60); // 30 秒后基本追上
    expect(r.beta).toBeCloseTo(60, 1);
    expect(recalibrate(rest, now, -1)).toEqual(rest); // 时间倒退时不动
  });
});

describe('loadImageElement', () => {
  class FakeImage {
    static decodeResult: 'ok' | 'fail' | 'none' = 'ok';
    static decoded = 0;
    decoding = '';
    naturalWidth = 768;
    naturalHeight = 1024;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    decode?: () => Promise<void>;
    constructor() {
      if (FakeImage.decodeResult !== 'none') {
        this.decode = () => {
          FakeImage.decoded++;
          return FakeImage.decodeResult === 'ok' ? Promise.resolve() : Promise.reject(new Error('decode'));
        };
      }
    }
    set src(url: string) {
      setTimeout(() => (url === 'bad' ? this.onerror?.() : this.onload?.()), 0);
    }
  }

  afterEach(() => vi.unstubAllGlobals());

  it.each(['ok', 'fail', 'none'] as const)('加载完先解码再交出图片（解码结果：%s）', async result => {
    FakeImage.decodeResult = result;
    FakeImage.decoded = 0;
    vi.stubGlobal('Image', FakeImage);
    const img = await loadImageElement('a.webp');
    expect(img).toMatchObject({ width: 768, height: 1024 });
    expect(FakeImage.decoded).toBe(result === 'none' ? 0 : 1);
  });

  it('加载失败返回 null', async () => {
    vi.stubGlobal('Image', FakeImage);
    expect(await loadImageElement('bad')).toBeNull();
  });
});
