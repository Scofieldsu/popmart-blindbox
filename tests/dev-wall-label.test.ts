import { describe, expect, it } from 'vitest';
import { labLockText } from '../dev/wallLabel';

describe('展示墙实验室的锁格文案', () => {
  it('有价格就写解锁，没有这一格就留空', () => {
    expect(labLockText(6)).toBe('解锁\n2,000');
    expect(labLockText(11)).toBe('解锁\n80,000');
    expect(labLockText(12)).toBe('');
    expect(labLockText(0)).toBe('');
  });
});
