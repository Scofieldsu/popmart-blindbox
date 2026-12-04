import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import type { ArtState } from '../src/cards/art-state';
import { useFaceArt } from '../src/cards/CardView';
import type { CardFace } from '../src/cards/face';
import { cardFacesSuspended, clearCardFaces, getCardFace, onCardFacesCleared, onCardFacesResumed, peekCardFace, resumeCardFaces, type RenderDeps } from '../src/cards/render';
import { fakeCanvas } from './canvas-fake';

describe('卡面缓存的前后台', () => {
  it('清空时通知，恢复时再通知；退订之后不再通知', () => {
    const events: string[] = [];
    const offClear = onCardFacesCleared(() => events.push('clear'));
    const offResume = onCardFacesResumed(() => events.push('resume'));
    clearCardFaces();
    resumeCardFaces();
    offClear();
    offResume();
    clearCardFaces();
    resumeCardFaces();
    expect(events).toEqual(['clear', 'resume']);
  });

  it('cardFacesSuspended：清空后为 true，恢复后为 false', () => {
    expect(cardFacesSuspended()).toBe(false);
    clearCardFaces();
    expect(cardFacesSuspended()).toBe(true);
    clearCardFaces();
    expect(cardFacesSuspended()).toBe(true);
    resumeCardFaces();
    expect(cardFacesSuspended()).toBe(false);
  });
});

describe('CardView 在后台不拿卡面', () => {
  const face: CardFace = { kind: 'card', styleId: 'cat-orange-01', variant: 'daily', serial: 1 };
  /** 字体等到 open() 才就绪，用来让一张卡面停在「正在画」 */
  function slowDeps() {
    let open!: () => void;
    const fonts = new Promise<void>(resolve => (open = resolve));
    const deps: RenderDeps = {
      createCanvas: (width, height) => fakeCanvas(width, height).canvas,
      loadImage: async () => null,
      waitFonts: () => fonts,
      toUrl: async () => 'blob:mask',
    };
    return { deps, open };
  }
  /** Node 里没有 DOM：探针组件只调 useFaceArt、什么都不渲染，Preact 不会碰宿主节点 */
  const hosts: HTMLElement[] = [];
  function probe(target: CardFace) {
    const seen: (ArtState | null)[] = [];
    const host = { nodeType: 1, namespaceURI: null, firstChild: null, childNodes: [] } as unknown as HTMLElement;
    hosts.push(host);
    const Probe = () => {
      seen.push(useFaceArt(target));
      return null;
    };
    return { mount: () => render(h(Probe, null), host), last: () => seen[seen.length - 1] };
  }

  afterEach(() => {
    for (const host of hosts.splice(0)) act(() => render(null, host));
    clearCardFaces();
    resumeCardFaces();
  });

  it('切后台时正在画的那张，画好了也不留着；回到前台再拿', async () => {
    const { deps, open } = slowDeps();
    const pending = getCardFace(face, deps);
    const p = probe(face);
    act(p.mount);
    expect(p.last()).toBe('loading');
    await act(async () => {
      clearCardFaces();
      open();
      await pending;
    });
    expect(p.last()).toBe('loading');
    const art = await getCardFace(face, deps);
    act(resumeCardFaces);
    expect(p.last()).toBe(art);
  });

  it('后台里新挂上的卡不去拿缓存里的卡面，回到前台再拿', async () => {
    const { deps, open } = slowDeps();
    open();
    clearCardFaces();
    const art = await getCardFace(face, deps);
    const p = probe(face);
    act(p.mount);
    expect(p.last()).toBe('loading');
    act(resumeCardFaces);
    expect(p.last()).toBe(art);
  });

  it('后台里挂上、还没订阅就回了前台：订阅时补上这次恢复，不会一直停在加载', async () => {
    const { deps, open } = slowDeps();
    open();
    clearCardFaces();
    const art = await getCardFace(face, deps);
    const p = probe(face);
    act(() => {
      p.mount();
      resumeCardFaces();
    });
    expect(p.last()).toBe(art);
  });

  it('前台挂上、effect 还没跑就进了后台：不在后台开画；回到前台照常画', async () => {
    // 走组件自己的默认依赖：Node 里只缺建画布；图片加载失败当缺图，没有 document.fonts 时不等字体
    const prev = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = { createElement: () => fakeCanvas(1, 1).canvas };
    const tick = () => new Promise(resolve => setTimeout(resolve, 0));
    try {
      const p = probe(face);
      act(() => {
        p.mount();
        clearCardFaces();
      });
      await tick();
      expect(peekCardFace(face)).toBeNull();
      expect(p.last()).toBe('loading');
      act(resumeCardFaces);
      await tick();
      const art = peekCardFace(face);
      expect(art).not.toBeNull();
      expect(p.last()).toBe(art);
    } finally {
      if (prev === undefined) delete (globalThis as { document?: unknown }).document;
      else (globalThis as { document?: unknown }).document = prev;
    }
  });
});
