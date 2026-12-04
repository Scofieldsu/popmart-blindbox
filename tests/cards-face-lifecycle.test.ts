import { describe, expect, it } from 'vitest';
import { clearCardFaces, onCardFacesCleared, onCardFacesResumed, resumeCardFaces } from '../src/cards/render';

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
});
