import type { SaveState } from '../engine/state';

/**
 * 存档写入队列：同一时间只有一次写入在跑（writeSave 先读主存档再写备份和主存档，两次交叠会把备份写乱）。
 * 写的过程中又来了新存档，只记住最新的一份，这次写完接着写它；中间被跳过的那几份，调用方拿到的是最新那次写入的结果
 */
export class SaveQueue {
  private running: Promise<void> | null = null;
  private pending: { state: SaveState; waiters: ((ok: boolean) => void)[] } | null = null;
  private readonly write: (state: SaveState) => Promise<void>;
  private readonly onError: (error: unknown) => void;

  constructor(write: (state: SaveState) => Promise<void>, onError: (error: unknown) => void = () => {}) {
    this.write = write;
    this.onError = onError;
  }

  /** 排队写入；写成功是 true，写失败是 false（不会 reject） */
  save(state: SaveState): Promise<boolean> {
    return new Promise(resolve => {
      if (this.pending) {
        this.pending.state = state;
        this.pending.waiters.push(resolve);
      } else {
        this.pending = { state, waiters: [resolve] };
      }
      this.running ??= this.drain();
    });
  }

  /** 等排着的写入全部结束 */
  idle(): Promise<void> {
    return this.running ?? Promise.resolve();
  }

  private async drain(): Promise<void> {
    while (this.pending) {
      const { state, waiters } = this.pending;
      this.pending = null;
      let ok = true;
      try {
        await this.write(state);
      } catch (e) {
        ok = false;
        this.onError(e);
      }
      for (const resolve of waiters) resolve(ok);
    }
    this.running = null;
  }
}
