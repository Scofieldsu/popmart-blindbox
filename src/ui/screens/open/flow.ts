import type { FaceArt } from '../../../cards/render';
import { getSeries } from '../../../content';
import type { BoxTier, Series } from '../../../content/types';
import type { GameEvent } from '../../../engine/actions';
import type { CardInstance } from '../../../engine/state';
import type { Haptics } from '../../../native/haptics';
import type { OpeningRun, OpeningSeries, OpeningStage, ScreenRect } from '../../../three/opening';
import { cueFeedback } from '../../feedback';
import { rarityOf, resultTitle } from '../../model/result';
import type { Store } from '../../store';

export const toOpeningSeries = (s: Series): OpeningSeries => ({ name: s.name, color: s.color, colorDark: s.colorDark });

/** idle 待机 → busy 扣费存档、画卡面 → playing 播动画 → result 结果页 */
export type Phase = 'idle' | 'busy' | 'playing' | 'result';

export interface OpenResult {
  card: CardInstance;
  /** 点亮了新的版本格（结果页「NEW」角标） */
  isNew: boolean;
  /** 保底出的隐藏款 */
  pity: boolean;
  tier: BoxTier;
  seriesId: string;
  /** 没播动画（设置里跳过、系统减少动态效果、舞台没建好、卡面画不出来）：结果页自己做一次翻面 */
  veiled: boolean;
  /** 动画结束时舞台上卡片的矩形（veiled 时为 null） */
  rect: ScreenRect | null;
}

export interface FlowDeps {
  store: Pick<Store, 'dispatch' | 'setImmersive'>;
  stage(): OpeningStage | null;
  /** 卡片正反面；背面用存档里解锁了的限定卡背 */
  faces(card: CardInstance, unlockedBacks: readonly string[]): Promise<{ front: FaceArt; back: FaceArt }>;
  haptics: Haptics;
  /** 这次不播动画：设置里开了「跳过开盒动画」，或系统开了「减少动态效果」 */
  skipAnimation(): boolean;
  /** setTimeout，返回取消函数 */
  later(fn: () => void, ms: number): () => void;
  /** App 切后台 / 回前台（OpenScreen 接 watchAppVisibility），返回取消订阅 */
  onVisibility(cb: (visible: boolean) => void): () => void;
  onChange(): void;
}

/** 结果出来后再画多久（τ 3.4 → 4.6 场景亮度恢复），之后暂停舞台，结果页期间不再 60 帧空转 */
export const SETTLE_MS = 1200;

type Obtained = Extract<GameEvent, { type: 'cardObtained' }>;

/**
 * 开一次盒（设计文档 §5.4）：扣费、抽卡、入库、存档都在 store.dispatch 里做完（存档写完才返回），然后才播动画。
 * 开盒期间界面进入 immersive：藏起导航，集齐庆祝等结果页关掉再弹
 */
export class OpeningFlow {
  phase: Phase = 'idle';
  result: OpenResult | null = null;
  /** 结果页出来后舞台已经暂停 */
  settled = false;
  private run: OpeningRun | null = null;
  private cancelSettle: (() => void) | null = null;
  /** 结果页还没定格时要暂停的舞台 */
  private settleStage: OpeningStage | null = null;
  private readonly deps: FlowDeps;
  private readonly unwatch: () => void;

  constructor(deps: FlowDeps) {
    this.deps = deps;
    // 舞台的钟在后台不走（τ 冻结），定格的 1.2 秒也只在看得见时算：后台取消，回前台重新计满，
    // 不然后台里 setPaused(true) 照样触发，回来时背景定格在半暗的亮度上
    this.unwatch = deps.onVisibility(visible => {
      if (visible) {
        if (this.settleStage) this.armSettle();
      } else {
        this.cancelSettle?.();
        this.cancelSettle = null;
      }
    });
  }

  async open(seriesId: string, tier: BoxTier, useTicket: boolean): Promise<void> {
    if (this.phase !== 'idle') return;
    const { store } = this.deps;
    this.set('busy');
    store.setImmersive(true);
    const r = await store.dispatch({ type: 'openBox', seriesId, tier, useTicket });
    if (!r.ok) {
      store.setImmersive(false);
      this.set('idle');
      return;
    }
    const got = r.events.find((e): e is Obtained => e.type === 'cardObtained')!;
    const base = { card: got.card, isNew: got.isNew, pity: got.pityTriggered, tier, seriesId };
    // 不播动画也先把卡面画好：结果页的大卡直接从缓存里取，翻面时不会翻到一张还在加载的卡
    let faces: { front: FaceArt; back: FaceArt } | null = null;
    try {
      faces = await this.deps.faces(got.card, r.state.cosmetics.cardBacks);
    } catch (err) {
      console.error('卡面画不出来，直接显示结果', err);
    }
    const stage = this.deps.stage();
    const series = getSeries(seriesId);
    if (!faces || !stage || !series || this.deps.skipAnimation()) return this.show({ ...base, veiled: true, rect: null });
    const run = stage.playOpening({
      tier,
      rarity: rarityOf(got.card),
      series: toOpeningSeries(series),
      cardFront: faces.front,
      cardBack: faces.back,
      resultTitle: resultTitle(got.card),
      onCue: cueFeedback(this.deps.haptics, r.state.settings.haptics),
    });
    this.run = run;
    this.set('playing');
    // 播完和被打断（GPU 丢失后舞台会接着在 2D 里播完，这里一般等到的是 completed）都进结果页
    await run.done;
    if (this.run !== run) return;
    this.run = null;
    this.show({ ...base, veiled: false, rect: stage.debugCardRect() });
    this.settleStage = stage;
    this.armSettle();
  }

  /** 播放中点屏幕：直接跳到翻面 */
  skip(): void {
    this.run?.skip();
  }

  /** 关掉结果页回到待机（页面看到 phase 变回 idle 会重新摆好待机的盒子） */
  close(): void {
    if (this.phase !== 'result') return;
    this.cancelSettle?.();
    this.cancelSettle = null;
    this.settleStage = null;
    this.result = null;
    this.settled = false;
    this.deps.store.setImmersive(false);
    this.set('idle');
  }

  /** 页面卸载：退订前后台事件，取消还没触发的定格 */
  dispose(): void {
    this.unwatch();
    this.cancelSettle?.();
    this.cancelSettle = null;
    this.settleStage = null;
  }

  private show(result: OpenResult): void {
    this.result = result;
    this.set('result');
  }

  /** 等亮度恢复（τ 3.4 → 4.6）再暂停舞台，结果页期间不再 60 帧空转 */
  private armSettle(): void {
    this.cancelSettle?.();
    this.cancelSettle = this.deps.later(() => {
      this.cancelSettle = null;
      this.settleStage?.setPaused(true);
      this.settleStage = null;
      this.settled = true;
      this.deps.onChange();
    }, SETTLE_MS);
  }

  private set(phase: Phase): void {
    this.phase = phase;
    this.deps.onChange();
  }
}
