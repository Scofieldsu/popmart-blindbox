/**
 * 卡面缓存：同一 key 并发请求只生成一次；超过容量淘汰最久没用、并且没有被占住的；生成失败不缓存。
 * 正在显示的卡用 retain / release 占住自己的 key，挂载期间不会被淘汰，所以一页挂的卡超过容量时缓存会暂时超出容量
 */
export class FaceCache<T> {
  private readonly entries = new Map<string, Promise<T>>();
  /** 已经生成好的值：peek 同步取 */
  private readonly values = new Map<string, T>();
  /** key → 占住它的次数（retain 次数减 release 次数） */
  private readonly pins = new Map<string, number>();
  private readonly capacity: number;
  private readonly onEvict: ((value: T) => void) | undefined;

  constructor(capacity: number, onEvict?: (value: T) => void) {
    this.capacity = capacity;
    this.onEvict = onEvict;
  }

  get size(): number {
    return this.entries.size;
  }

  get(key: string, make: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit) {
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit;
    }
    const p = make();
    this.entries.set(key, p);
    p.then(
      value => {
        if (this.entries.get(key) === p) this.values.set(key, value);
      },
      () => {
        if (this.entries.get(key) === p) this.entries.delete(key);
      },
    );
    // 刚放进去的这一条先保护住：旧条目全被占住时不能把它立刻淘汰（预载贴图会遇到）
    this.trim(key);
    return p;
  }

  /** 已经生成好的值；还在生成、生成失败或不在缓存里时为 undefined。不改变淘汰顺序 */
  peek(key: string): T | undefined {
    return this.values.get(key);
  }

  /** 占住 key（可以在它进缓存之前占）：被占住的不会被淘汰 */
  retain(key: string): void {
    this.pins.set(key, (this.pins.get(key) ?? 0) + 1);
  }

  /** 放开一次；没人占了以后，超出容量的部分按最久没用的顺序淘汰 */
  release(key: string): void {
    const n = (this.pins.get(key) ?? 0) - 1;
    if (n > 0) this.pins.set(key, n);
    else this.pins.delete(key);
    this.trim();
  }

  /** 全部淘汰（包括被占住的）；占用计数保留，之后再进缓存的同一 key 仍然算被占住 */
  clear(): void {
    for (const key of [...this.entries.keys()]) this.evict(key);
  }

  /**
   * 超出容量时，从最久没用的开始淘汰没被占住的。
   * protect 是这一轮刚插入的 key：旧条目全被占住时，缓存可以暂时超出容量，不能把刚插入的淘汰掉
   */
  private trim(protect?: string): void {
    if (this.entries.size <= this.capacity) return;
    for (const key of [...this.entries.keys()]) {
      if (this.entries.size <= this.capacity) return;
      if (key === protect) continue;
      if (!this.pins.has(key)) this.evict(key);
    }
  }

  private evict(key: string): void {
    const p = this.entries.get(key);
    this.entries.delete(key);
    this.values.delete(key);
    if (p && this.onEvict) p.then(this.onEvict, () => {});
  }
}
