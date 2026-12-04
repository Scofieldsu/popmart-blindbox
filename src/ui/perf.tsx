import { useEffect, useState } from 'preact/hooks';

/** 连点设置里的版本五行，打开或关掉角落里的帧率。默认关，截图看不到它 */
const TAPS = 5;
/** 两下之间超过这么久就从头数：五下要连着点 */
const TAP_GAP_MS = 1500;
let taps = 0;
let lastTap = -Infinity;
let enabled = false;
const listeners = new Set<(on: boolean) => void>();

export function resetPerfForTests(): void {
  taps = 0;
  lastTap = -Infinity;
  enabled = false;
  for (const listener of listeners) listener(false);
}

export function tapVersion(now = performance.now()): boolean {
  taps = now - lastTap > TAP_GAP_MS ? 1 : taps + 1;
  lastTap = now;
  if (taps < TAPS) return enabled;
  taps = 0;
  enabled = !enabled;
  for (const listener of listeners) listener(enabled);
  return enabled;
}

export function perfEnabled(): boolean {
  return enabled;
}

interface HeapMemory {
  usedJSHeapSize: number;
}

function heapText(): string {
  const memory = (performance as Performance & { memory?: HeapMemory }).memory;
  if (!memory) return 'JS 堆不可用';
  return `JS 堆 ${(memory.usedJSHeapSize / 1048576).toFixed(1)} MB`;
}

/** 右上角：fps、一帧多少毫秒、JS 堆。Chrome 没有 performance.memory 时写「不可用」 */
export function PerfHud() {
  const [on, setOn] = useState(enabled);
  const [text, setText] = useState('');
  useEffect(() => {
    listeners.add(setOn);
    return () => listeners.delete(setOn);
  }, []);
  useEffect(() => {
    if (!on) return;
    let frames = 0;
    let acc = 0;
    let last = performance.now();
    let id = 0;
    const tick = (now: number) => {
      acc += now - last;
      last = now;
      frames += 1;
      if (acc >= 500) {
        const fps = Math.round((frames * 1000) / acc);
        const frame = (acc / frames).toFixed(1);
        setText(`${fps} fps\n${frame} ms\n${heapText()}`);
        frames = 0;
        acc = 0;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [on]);
  if (!on) return null;
  return <div class="mz-perf" data-perf="on">{text}</div>;
}
