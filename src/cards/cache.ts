/** 卡面缓存：同一 key 并发请求只生成一次；超过容量淘汰最久没用的；生成失败不缓存 */
export class FaceCache<T> {
  private readonly entries = new Map<string, Promise<T>>();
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
    p.catch(() => {
      if (this.entries.get(key) === p) this.entries.delete(key);
    });
    while (this.entries.size > this.capacity) this.evict(this.entries.keys().next().value as string);
    return p;
  }

  clear(): void {
    for (const key of [...this.entries.keys()]) this.evict(key);
  }

  private evict(key: string): void {
    const p = this.entries.get(key);
    this.entries.delete(key);
    if (p && this.onEvict) p.then(this.onEvict, () => {});
  }
}
