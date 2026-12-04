import { afterEach, describe, expect, it } from 'vitest';
import { perfEnabled, resetPerfForTests, tapVersion } from '../src/ui/perf';

afterEach(() => resetPerfForTests());

describe('帧率浮层', () => {
  it('连点版本五行才打开，再点五行关掉', () => {
    expect(perfEnabled()).toBe(false);
    for (let i = 0; i < 4; i++) tapVersion();
    expect(perfEnabled()).toBe(false);
    expect(tapVersion()).toBe(true);
    for (let i = 0; i < 4; i++) tapVersion();
    expect(tapVersion()).toBe(false);
  });
});
