import { describe, expect, it } from 'vitest';
import type { SaveState } from '../src/engine/state';
import { SaveQueue } from '../src/ui/saveQueue';
import { freshState } from './helpers';

/** 写入要手动放行：记下每次写的是哪一份，release(ok) 结束最早那次 */
function gatedWriter() {
  const writes: number[] = [];
  const gates: ((ok: boolean) => void)[] = [];
  let active = 0;
  let maxActive = 0;
  const write = (state: SaveState) => {
    writes.push(state.coins);
    active++;
    maxActive = Math.max(maxActive, active);
    return new Promise<void>((resolve, reject) => {
      gates.push(ok => {
        active--;
        if (ok) resolve();
        else reject(new Error('disk full'));
      });
    });
  };
  const release = async (ok = true) => {
    gates.shift()!(ok);
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  return { write, writes, release, maxActive: () => maxActive };
}

const state = (coins: number) => freshState({ coins });

describe('存档写入队列', () => {
  it('同一时间只写一份；写的时候来的几份只写最新那份，等着的都拿到那次的结果', async () => {
    const w = gatedWriter();
    const q = new SaveQueue(w.write);
    const results: boolean[] = [];
    const track = (p: Promise<boolean>) => void p.then(ok => results.push(ok));
    track(q.save(state(1)));
    track(q.save(state(2)));
    track(q.save(state(3)));
    expect(w.writes).toEqual([1]);
    await w.release();
    expect(results).toEqual([true]);
    expect(w.writes).toEqual([1, 3]);
    await w.release();
    expect(results).toEqual([true, true, true]);
    expect(w.maxActive()).toBe(1);
  });

  it('写失败返回 false、交给 onError，不 reject；之后的写入照常', async () => {
    const w = gatedWriter();
    const errors: unknown[] = [];
    const q = new SaveQueue(w.write, e => errors.push(e));
    const first = q.save(state(1));
    await w.release(false);
    expect(await first).toBe(false);
    expect(errors).toHaveLength(1);
    const second = q.save(state(2));
    await w.release();
    expect(await second).toBe(true);
  });

  it('idle 等排着的写入全部结束；空闲时立刻完成', async () => {
    const w = gatedWriter();
    const q = new SaveQueue(w.write);
    let idle = false;
    await q.idle();
    void q.save(state(1));
    void q.save(state(2));
    void q.idle().then(() => (idle = true));
    await w.release();
    expect(idle).toBe(false);
    await w.release();
    expect(idle).toBe(true);
  });

  it('写入同步抛错也算写失败', async () => {
    const q = new SaveQueue(() => {
      throw new Error('sync');
    });
    expect(await q.save(state(1))).toBe(false);
  });
});
