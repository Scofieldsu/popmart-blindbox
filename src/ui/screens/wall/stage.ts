import type { WallScene, WallSceneOptions } from '../../../three/wall';

/** 按需加载展示墙：three 和开盒舞台打进同一个共享包，展示墙第一次打开才加载 */
export async function createWallStage(host: HTMLElement, options: WallSceneOptions): Promise<WallScene> {
  const { createWallScene } = await import('../../../three/wall');
  return createWallScene(host, options);
}
