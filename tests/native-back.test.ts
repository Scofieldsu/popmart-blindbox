import { describe, expect, it } from 'vitest';
import { EXIT_HINT, createBackPress, parentRoute, type BackHost } from '../src/native/back';

function host(over: Partial<BackHost> = {}): BackHost & { log: string[] } {
  const log: string[] = [];
  return {
    log,
    dialogs: [],
    celebrations: [],
    immersive: false,
    route: { name: 'open' },
    answer: (id, value) => log.push(`answer ${id} ${value}`),
    dismissCelebration: id => log.push(`celebration ${id}`),
    leaveImmersive: () => log.push('leave'),
    go: route => log.push(`go ${route.name}`),
    toast: text => log.push(`toast ${text}`),
    exit: () => log.push('exit'),
    now: () => 0,
    ...over,
  };
}

describe('返回键', () => {
  it('先关对话框（当取消），再关庆祝，再退出沉浸，再回到上一页', () => {
    const press = createBackPress();
    const dialog = host({ dialogs: [{ id: 3, actions: [{ value: 'cancel' }, { value: 'ok', primary: true }] }] });
    press(dialog);
    expect(dialog.log).toEqual(['answer 3 cancel']);

    const party = host({ celebrations: [{ id: 8 }] });
    press(party);
    expect(party.log).toEqual(['celebration 8']);

    const immersed = host({ immersive: true, route: { name: 'open' } });
    press(immersed);
    expect(immersed.log).toEqual(['leave']);

    expect(parentRoute({ name: 'settings', back: { name: 'dex' } })).toEqual({ name: 'dex' });
    expect(parentRoute({ name: 'style', back: 'wall' })).toEqual({ name: 'wall' });
    expect(parentRoute({ name: 'shop' })).toEqual({ name: 'home' });
    expect(parentRoute({ name: 'open' })).toBeNull();
  });

  it('根页第一次提示再按一次，两秒内第二次退出；超过两秒重新提示', () => {
    let now = 1000;
    const press = createBackPress();
    const page = host({ now: () => now });
    press(page);
    press(page);
    expect(page.log).toEqual([`toast ${EXIT_HINT}`, 'exit']);

    const again = createBackPress();
    const late = host({ now: () => now });
    again(late);
    now = 1000 + 2000;
    again(late);
    expect(late.log).toEqual([`toast ${EXIT_HINT}`, `toast ${EXIT_HINT}`]);
  });
});
