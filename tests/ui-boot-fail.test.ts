import { describe, expect, it, vi } from 'vitest';
import { BOOT_FAIL_TEXT, showBootFailure } from '../src/ui/boot';

describe('启动失败', () => {
  it('写上「启动失败，请重新打开」并打控制台', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const root = { textContent: '原来的字' };
    const err = new Error('画布坏了');
    showBootFailure(root, err);
    expect(root.textContent).toBe('启动失败，请重新打开');
    expect(BOOT_FAIL_TEXT).toBe('启动失败，请重新打开');
    expect(spy).toHaveBeenCalledWith('启动失败', err);
    spy.mockRestore();
  });
});
