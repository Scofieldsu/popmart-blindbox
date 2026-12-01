import type { OpeningOptions, OpeningStage } from '../../../three/opening';

/** 按需加载开盒舞台：three 和舞台代码打在单独的包里，开盒页第一次要用时才加载，主包里没有 three */
export async function createStage(host: HTMLElement, options: OpeningOptions): Promise<OpeningStage> {
  const { createOpeningStage } = await import('../../../three/opening');
  return createOpeningStage(host, options);
}
