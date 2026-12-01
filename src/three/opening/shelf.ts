import type { BoxTier } from '../../content/types';
import type { OpeningSeries } from './types';

/** 货架上的一个盒子模型：知道自己是哪一档，能换系列，能释放 */
export interface ShelfModel {
  readonly tier: BoxTier;
  setSeries(series: OpeningSeries): void;
  dispose(): void;
}

export interface ShelfHooks<M extends ShelfModel> {
  /** 建一档的模型；抛错时货架和当前显示的模型都不变 */
  build(tier: BoxTier, series: OpeningSeries): M;
  /** 换上来显示 */
  show(model: M): void;
  /** 换下去藏起来（模型留着，下次切回来不用重建） */
  hide(model: M): void;
}

const sameSeries = (a: OpeningSeries, b: OpeningSeries) => a.name === b.name && a.color === b.color && a.colorDark === b.colorDark;

/**
 * 三档盒子模型的缓存（设计文档 §5.3 左右滑切档）：每档第一次用到时才建，之后切档只换显示，不重画贴图、不重新编译着色器。
 * 先建好再换下旧的，建失败时原来的盒子照常显示；同一档换系列时才重画系列贴图
 */
export class TierShelf<M extends ShelfModel> {
  private readonly models = new Map<BoxTier, { model: M; series: OpeningSeries }>();
  private shown: M | null = null;
  private readonly hooks: ShelfHooks<M>;

  constructor(hooks: ShelfHooks<M>) {
    this.hooks = hooks;
  }

  /** 当前显示的模型；还没放过盒子时为 null */
  get current(): M | null {
    return this.shown;
  }

  /** 显示某一档、某个系列的盒子 */
  put(tier: BoxTier, series: OpeningSeries): M {
    let entry = this.models.get(tier);
    if (!entry) {
      entry = { model: this.hooks.build(tier, series), series };
      this.models.set(tier, entry);
    } else if (!sameSeries(entry.series, series)) {
      entry.model.setSeries(series);
      entry.series = series;
    }
    const model = entry.model;
    if (this.shown !== model) {
      if (this.shown) this.hooks.hide(this.shown);
      this.hooks.show(model);
      this.shown = model;
    }
    return model;
  }

  dispose(): void {
    for (const { model } of this.models.values()) model.dispose();
    this.models.clear();
    this.shown = null;
  }
}
