import { afterEach, describe, expect, it } from 'vitest';
import { defaultResolve, loadCardAssets, memoLoader, resolveAsset, setAssetResolver, type CardImage, type ImageLoader } from '../src/cards/assets';
import { getStyle } from '../src/content';

const img = (w = 768, h = 1024): CardImage => ({ source: {} as CanvasImageSource, width: w, height: h });
const { series, style } = getStyle('cat-orange-01')!;

afterEach(() => setAssetResolver(null));

describe('卡面资源', () => {
  it('内容路径按 BASE_URL 解析，可以换成别的解析方式', () => {
    expect(defaultResolve('assets/content/cat/orange/01.webp')).toBe('/assets/content/cat/orange/01.webp');
    expect(resolveAsset('assets/content/cat/orange/01.webp')).toBe('/assets/content/cat/orange/01.webp');
    setAssetResolver(p => `https://cdn.test/${p}`);
    expect(resolveAsset('a.webp')).toBe('https://cdn.test/a.webp');
    setAssetResolver(null);
    expect(resolveAsset('a.webp')).toBe('/a.webp');
  });

  it('图片都加载失败时返回 null（走系列色占位），不抛错', async () => {
    const asked: string[] = [];
    const fail: ImageLoader = async url => { asked.push(url); return null; };
    expect(await loadCardAssets(series, style, true, fail)).toEqual({ photo: null, fur: null, furUrl: null });
    expect(asked).toEqual(['/assets/content/cat/orange/01.webp', '/assets/content/cat/orange/fur.webp']);
  });

  it('只有需要毛发窗时才加载毛发图，加载成功才给出毛发图 URL', async () => {
    const asked: string[] = [];
    const ok: ImageLoader = async url => { asked.push(url); return img(); };
    const noFur = await loadCardAssets(series, style, false, ok);
    expect(noFur.fur).toBeNull();
    expect(noFur.furUrl).toBeNull();
    expect(asked).toEqual(['/assets/content/cat/orange/01.webp']);
    const withFur = await loadCardAssets(series, style, true, ok);
    expect(withFur.photo).not.toBeNull();
    expect(withFur.furUrl).toBe('/assets/content/cat/orange/fur.webp');
  });

  it('memoLoader：同一 URL 只加载一次，加载抛错当作失败', async () => {
    let calls = 0;
    const flaky = memoLoader(async url => { calls++; if (url === 'bad') throw new Error('boom'); return img(); });
    const [a, b] = await Promise.all([flaky('x'), flaky('x')]);
    expect(a).toBe(b);
    expect(calls).toBe(1);
    expect(await flaky('bad')).toBeNull();
    expect(await flaky('bad')).toBeNull();
    expect(calls).toBe(2);
  });
});
