import { describe, expect, it, vi } from 'vitest';
import { fixtureNow } from '../dev/fixtures';
import { onCardFacesCleared, onCardFacesResumed } from '../src/cards/render';
import { mulberry32 } from '../src/engine/rng';
import type { VisibilitySource } from '../src/native/lifecycle';
import { memoryKV } from '../src/save/storage';
import { startApp } from '../src/ui/boot';

// 整个界面要 DOM；这里只看 startApp 接的前后台，换成什么都不渲染的组件，Preact 不会碰宿主节点
vi.mock('../src/ui/app', () => ({ App: () => null }));

describe('启动：前后台', () => {
  it('切到后台先清卡面缓存、再结算展示墙；回到前台通知卡面重画；dispose 后不再响应', async () => {
    const listeners = new Set<() => void>();
    const doc = {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: (_: 'visibilitychange', l: () => void) => listeners.add(l),
      removeEventListener: (_: 'visibilitychange', l: () => void) => listeners.delete(l),
    };
    const set = (state: DocumentVisibilityState) => {
      doc.visibilityState = state;
      for (const l of [...listeners]) l();
    };
    const root = { nodeType: 1, namespaceURI: null, firstChild: null, childNodes: [] } as unknown as HTMLElement;
    const handle = await startApp(root, {
      kv: memoryKV(),
      now: fixtureNow,
      rng: mulberry32(1),
      haptics: { impact() {} },
      probe: { supports: () => true, registerProperty: true, conicGradient: true },
      visibility: doc as VisibilitySource,
    });
    const events: string[] = [];
    const offClear = onCardFacesCleared(() => events.push('clearCardFaces'));
    const offResume = onCardFacesResumed(() => events.push('resumeCardFaces'));
    const dispatch = handle.store.dispatch.bind(handle.store);
    vi.spyOn(handle.store, 'dispatch').mockImplementation(action => {
      events.push(action.type);
      return dispatch(action);
    });
    try {
      set('hidden');
      expect(events).toEqual(['clearCardFaces', 'settleWall']);
      set('visible');
      expect(events).toEqual(['clearCardFaces', 'settleWall', 'resumeCardFaces']);
      handle.dispose();
      set('hidden');
      expect(events).toEqual(['clearCardFaces', 'settleWall', 'resumeCardFaces']);
      expect(listeners.size).toBe(0);
    } finally {
      offClear();
      offResume();
    }
  });
});
