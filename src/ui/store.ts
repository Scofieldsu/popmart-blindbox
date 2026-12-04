import { SERIES } from '../content';
import type { BoxTier } from '../content/types';
import { ECONOMY } from '../config/economy';
import * as actions from '../engine/actions';
import type { ActionResult, Ctx, GameError, GameEvent } from '../engine/actions';
import type { Rng } from '../engine/rng';
import type { SaveState } from '../engine/state';
import { TIER_NAME } from './model/format';

/** 界面能派发的动作（设计文档 §8.5：界面只通过这里改存档） */
export type Action =
  | { type: 'openBox'; seriesId: string; tier: BoxTier; useTicket: boolean }
  | { type: 'placeOnWall'; slot: number; cardId: string }
  | { type: 'removeFromWall'; slot: number }
  | { type: 'unlockWallSlot' }
  | { type: 'collectWall' }
  | { type: 'settleWall' }
  /** 一次分解几张（详情页「分解重复」）；其中一张不能分解时整批都不做 */
  | { type: 'breakDown'; cardIds: string[] }
  | { type: 'checkin' }
  | { type: 'claimDailyTask'; taskId: string }
  | { type: 'claimDailyAllBonus' }
  | { type: 'updateSettings'; patch: Partial<SaveState['settings']> }
  | { type: 'adoptPet'; seriesId: string; name: string }
  | { type: 'renamePet'; seriesId: string; name: string }
  | { type: 'patPet'; seriesId: string }
  | { type: 'feedPet'; seriesId: string; snackId: string }
  | { type: 'playWithPet'; seriesId: string; toyId: string }
  | { type: 'setOutfit'; seriesId: string; slot: 'head' | 'neck' | 'body'; itemId: string | null }
  | { type: 'buyItem'; itemId: string; quantity: number };

export type Dispatched =
  | { ok: true; state: SaveState; events: GameEvent[]; saved: boolean }
  | { ok: false; error: GameError };

/** 底部导航的五个入口（宠物设计文档 §6.1） */
export type Tab = 'open' | 'dex' | 'wall' | 'home' | 'tasks';

export type Route =
  | { name: Tab }
  | { name: 'style'; styleId: string; back: Tab }
  /** 设置页记着从哪一页进来的（完整路由，含款式详情），返回就回到那一页 */
  | { name: 'dress'; seriesId: string }
  | { name: 'shop'; tab: 'wear' | 'toy' | 'snack'; seriesId: string | null; focus: string | null }
  | { name: 'adopt'; seriesId: string }
  | { name: 'settings'; back: Route };

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error';
}

/** 还没编号的庆祝内容。分开写是因为 Omit 联合类型会丢掉只在某一支上的字段 */
export type CelebrationInput =
  | { kind: 'daily' | 'full'; seriesId: string; coins: number }
  | { kind: 'level'; seriesId: string; level: number; coins?: number; ticket?: BoxTier };

/** 集齐奖励和宠物升级共用的庆祝弹窗 */
export type Celebration = CelebrationInput & { id: number };

export interface DialogAction {
  label: string;
  value: string;
  primary?: boolean;
}

export interface Dialog {
  id: number;
  title: string;
  body: string;
  actions: DialogAction[];
}

export interface Snapshot {
  game: SaveState;
  route: Route;
  /** 开盒页和图鉴当前选的系列（两页共用） */
  seriesId: string;
  toasts: Toast[];
  celebrations: Celebration[];
  dialogs: Dialog[];
  /** 开盒动画和结果页：藏起顶栏和底部导航，庆祝弹窗等结果页关掉再弹 */
  immersive: boolean;
}

export interface StoreDeps {
  now(): number;
  rng: Rng;
  /** 写存档：写成功 true、失败 false，不 reject（SaveQueue.save） */
  save(state: SaveState): Promise<boolean>;
}

export const ERROR_TEXT: Record<GameError, string> = {
  unknown_series: '这个系列还没上架',
  insufficient_coins: '爪爪币不够',
  no_ticket: '没有免费券了',
  card_not_found: '找不到这张卡',
  card_on_wall: '这张卡在展示墙上，先取下来',
  last_copy: '最后一张不能分解',
  slot_locked: '这个格子还没解锁',
  max_slots: '格子已经全部解锁',
  already_checked_in: '今天已经签到过了',
  unknown_task: '没有这个任务',
  task_not_done: '任务还没完成',
  already_claimed: '已经领过了',
  not_adoptable: '还没集齐这个系列',
  already_adopted: '已经领养过了',
  bad_name: '名字要 1 到 8 个字',
  unknown_pet: '还没有这只宠物',
  daily_limit: '今天已经够了',
  no_snack: '零食不够了',
  unknown_item: '没有这件商品',
  not_owned: '还没买这件',
  wrong_slot: '这个部位穿不了',
  item_locked: '这件还不能穿',
  already_owned: '已经拥有了',
  bad_quantity: '数量不对',
};

const SAVE_FAILED_TEXT = '保存失败';

/** 提示条最多同时留几条；再来新的，最老的一条直接丢掉（不会等别的关了再冒出来） */
export const MAX_TOASTS = 3;

const COIN_SOURCE: Record<Extract<GameEvent, { type: 'coinsGained' }>['source'], string> = {
  collect: '收取',
  breakdown: '分解获得',
  checkin: '签到',
  task: '领取',
};

/** 事件该给的反馈：得币、得券弹提示（一次动作里同一来源的得币合成一条，如一次分解好几张）；集齐弹庆祝。抽到卡由开盒页自己显示，不在这里 */
export function feedbackFor(events: readonly GameEvent[]): { toasts: string[]; celebrations: CelebrationInput[] } {
  const toasts: string[] = [];
  const celebrations: CelebrationInput[] = [];
  const coinToast = new Map<keyof typeof COIN_SOURCE, { index: number; amount: number }>();
  for (const e of events) {
    if (e.type === 'coinsGained') {
      const prev = coinToast.get(e.source);
      const index = prev ? prev.index : toasts.push('') - 1;
      const amount = (prev?.amount ?? 0) + e.amount;
      coinToast.set(e.source, { index, amount });
      toasts[index] = `${COIN_SOURCE[e.source]} +${amount} 爪爪币`;
    } else if (e.type === 'ticketGained') toasts.push(`获得${TIER_NAME[e.tier]}免费券 ×1`);
    else if (e.type === 'setCompleted') celebrations.push({ kind: e.kind, seriesId: e.seriesId, coins: e.coins });
    else if (e.type === 'petLevelUp') {
      celebrations.push({
        kind: 'level',
        seriesId: e.seriesId,
        level: e.level,
        ...(e.coins !== undefined ? { coins: e.coins } : {}),
        ...(e.ticket !== undefined ? { ticket: e.ticket } : {}),
      });
    }
  }
  return { toasts, celebrations };
}

function apply(state: SaveState, action: Action, ctx: Ctx): ActionResult {
  switch (action.type) {
    case 'openBox':
      return actions.openBox(state, action, ctx);
    case 'placeOnWall':
      return actions.placeOnWall(state, action, ctx);
    case 'removeFromWall':
      return actions.removeFromWall(state, action, ctx);
    case 'unlockWallSlot':
      return actions.unlockWallSlot(state, ctx);
    case 'collectWall':
      return actions.collectWall(state, ctx);
    case 'settleWall':
      return actions.settleWall(state, ctx);
    case 'breakDown': {
      let s = state;
      const events: GameEvent[] = [];
      for (const cardId of action.cardIds) {
        const r = actions.breakDown(s, { cardId }, ctx);
        if (!r.ok) return r;
        s = r.state;
        events.push(...r.events);
      }
      return { ok: true, state: s, events };
    }
    case 'checkin':
      return actions.checkin(state, ctx);
    case 'claimDailyTask':
      return actions.claimDailyTask(state, action, ctx);
    case 'claimDailyAllBonus':
      return actions.claimDailyAllBonus(state, ctx);
    case 'updateSettings':
      return actions.updateSettings(state, action.patch);
    case 'adoptPet':
      return actions.adoptPet(state, action, ctx);
    case 'renamePet':
      return actions.renamePet(state, action, ctx);
    case 'patPet':
      return actions.patPet(state, action, ctx);
    case 'feedPet':
      return actions.feedPet(state, action, ctx);
    case 'playWithPet':
      return actions.playWithPet(state, action, ctx);
    case 'setOutfit':
      return actions.setOutfit(state, action, ctx);
    case 'buyItem':
      return actions.buyItem(state, action, ctx);
  }
}

/** 同一个错误码，不同动作说人话不一样 */
export function actionErrorText(action: Action, error: GameError, state: SaveState): string {
  if (error === 'daily_limit' && action.type === 'patPet') return '今天已经摸过 3 次啦';
  if (error === 'daily_limit' && action.type === 'feedPet') return '吃饱了';
  if (error === 'daily_limit' && action.type === 'playWithPet') return '今天玩过这个了';
  if (error === 'insufficient_coins' && action.type === 'buyItem') {
    const price = ECONOMY.shop.price[action.itemId] ?? 0;
    return `还差 ${Math.max(0, price * action.quantity - state.coins)} 爪爪币`;
  }
  return ERROR_TEXT[error];
}

/**
 * 界面唯一的状态来源。派发动作的顺序（设计文档 §8.5）：算出新状态 → 等存档写完 → 再刷新界面。
 * 写失败时新状态照样留在内存里（游戏能接着玩，下一次动作会再写），并提示「保存失败」
 */
export class Store {
  private snap: Snapshot;
  /** 最新算出来的存档（可能还在写）；下一个动作从它算 */
  private latest: SaveState;
  private seq = 0;
  private publishedSeq = 0;
  private nextId = 1;
  private readonly listeners = new Set<() => void>();
  private readonly answers = new Map<number, (value: string) => void>();
  private readonly deps: StoreDeps;

  constructor(game: SaveState, deps: StoreDeps) {
    this.deps = deps;
    this.latest = game;
    this.snap = { game, route: { name: 'open' }, seriesId: SERIES[0]!.id, toasts: [], celebrations: [], dialogs: [], immersive: false };
  }

  get snapshot(): Snapshot {
    return this.snap;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  now(): number {
    return this.deps.now();
  }

  async dispatch(action: Action): Promise<Dispatched> {
    const result = apply(this.latest, action, { now: this.deps.now(), rng: this.deps.rng });
    if (!result.ok) {
      this.toast(actionErrorText(action, result.error, this.latest), 'error');
      return result;
    }
    this.latest = result.state;
    const seq = ++this.seq;
    const saved = await this.deps.save(result.state);
    // 更新的动作已经算进 latest 时，不要把这次自己的旧 result.state 刷上界面
    if (seq > this.publishedSeq) {
      this.publishedSeq = this.seq;
      this.patch({ game: this.latest });
    }
    if (!saved) this.saveFailedToast();
    const { toasts, celebrations } = feedbackFor(result.events);
    for (const text of toasts) this.toast(text);
    for (const c of celebrations) this.celebrate(c);
    return { ok: true, state: result.state, events: result.events, saved };
  }

  /** 不经过动作把当前存档写一次（启动时新开了局或换用了备份，让它成为主存档）；写失败提示「保存失败」 */
  async persist(): Promise<boolean> {
    const saved = await this.deps.save(this.latest);
    if (!saved) this.saveFailedToast();
    return saved;
  }

  go(route: Route): void {
    this.patch({ route });
  }

  selectSeries(seriesId: string): void {
    if (seriesId !== this.snap.seriesId) this.patch({ seriesId });
  }

  setImmersive(immersive: boolean): void {
    if (immersive !== this.snap.immersive) this.patch({ immersive });
  }

  toast(text: string, tone: Toast['tone'] = 'info'): void {
    this.patch({ toasts: [...this.snap.toasts, { id: this.nextId++, text, tone }].slice(-MAX_TOASTS) });
  }

  dismissToast(id: number): void {
    this.patch({ toasts: this.snap.toasts.filter(t => t.id !== id) });
  }

  /** 排一个庆祝弹窗（集齐奖励由 dispatch 自动排；开发页也直接调） */
  celebrate(c: CelebrationInput): void {
    const id = this.nextId++;
    const next: Celebration = c.kind === 'level'
      ? { id, kind: 'level', seriesId: c.seriesId, level: c.level, coins: c.coins, ticket: c.ticket }
      : { id, kind: c.kind, seriesId: c.seriesId, coins: c.coins };
    this.patch({ celebrations: [...this.snap.celebrations, next] });
  }

  dismissCelebration(id: number): void {
    this.patch({ celebrations: this.snap.celebrations.filter(c => c.id !== id) });
  }

  /** 弹一个对话框，等玩家选一个按钮；多个对话框排队，一次显示一个 */
  ask(dialog: Omit<Dialog, 'id'>): Promise<string> {
    const id = this.nextId++;
    this.patch({ dialogs: [...this.snap.dialogs, { ...dialog, id }] });
    return new Promise(resolve => this.answers.set(id, resolve));
  }

  /** 确认框：点「确定」那一个按钮是 true，取消是 false */
  async confirm(title: string, body: string, ok = '确定'): Promise<boolean> {
    return (await this.ask({ title, body, actions: [{ label: '取消', value: 'cancel' }, { label: ok, value: 'ok', primary: true }] })) === 'ok';
  }

  answer(id: number, value: string): void {
    const resolve = this.answers.get(id);
    this.answers.delete(id);
    this.patch({ dialogs: this.snap.dialogs.filter(d => d.id !== id) });
    resolve?.(value);
  }

  /** 几次动作合并成一次写入、一起失败时只提示一次：已经有一条「保存失败」在显示就不再加，关掉之后再失败才会再弹 */
  private saveFailedToast(): void {
    if (!this.snap.toasts.some(t => t.text === SAVE_FAILED_TEXT)) this.toast(SAVE_FAILED_TEXT, 'error');
  }

  private patch(p: Partial<Snapshot>): void {
    this.snap = { ...this.snap, ...p };
    for (const listener of [...this.listeners]) listener();
  }
}
