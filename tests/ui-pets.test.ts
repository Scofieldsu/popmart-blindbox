import { describe, expect, it } from 'vitest';
import { adoptablePets, coinShortfall, giftLabel, levelEnds, petPanel, shopRows } from '../src/ui/model/pets';
import { feedbackFor } from '../src/ui/store';
import { T0, days, freshState } from './helpers';
import { adoptPet } from '../src/engine/actions';

const ctx = { now: T0, rng: () => 0 };

function home() {
  const ready = freshState({ coins: 5000, rewards: { dailySet: ['cat-orange', 'cat-sweets'], fullSet: [] } });
  const adopted = adoptPet(ready, { seriesId: 'cat-orange', name: '橘子' }, ctx);
  if (!adopted.ok) throw new Error(adopted.error);
  adopted.state.pets.items = ['bow', 'yarn', 'wand'];
  adopted.state.pets.snacks = { fish: 2 };
  return adopted.state;
}

describe('宠物面板', () => {
  it('等级进度、今天的次数、还能玩的玩具', () => {
    const s = home();
    s.pets.adopted[0]!.affinity = 40;
    s.pets.adopted[0]!.giftedLevel = 2;
    s.pets.today.perPet['cat-orange'] = { pats: 2, snacks: 1, toys: ['yarn'] };
    const panel = petPanel(s, 'cat-orange', T0)!;
    expect(panel).toMatchObject({
      name: '橘子', level: 2, prev: 40, next: 120, nextGift: '普通盒免费券',
      pats: 2, patMax: 3, snacks: 1, toyPlays: 1, toyMax: 2, patEnabled: true,
    });
    expect(panel.toysLeft.map(t => t.id)).toEqual(['wand']);
    expect(panel.snacksOwned).toEqual([{ id: 'fish', name: '小鱼干', count: 2 }]);
    expect(petPanel(s, 'cat-orange', T0 + days(1))!.pats).toBe(0);
    expect(levelEnds(10)).toEqual({ prev: 2000, next: null });
    expect(giftLabel(10)).toBe('专属装扮和专属动作');
    expect(giftLabel(5)).toContain('翻肚皮');
  });

  it('可领养的是集齐了还没领的；商店行标出已拥有和还差多少', () => {
    const s = home();
    expect(adoptablePets(s).map(p => p.seriesId)).toEqual(['cat-sweets']);
    const wear = shopRows(s, 'wear');
    expect(wear.find(row => row.id === 'bow')).toMatchObject({ owned: true, shortfall: 0 });
    expect(shopRows({ ...s, coins: 100 }, 'wear').find(row => row.id === 'cape')!.shortfall).toBe(1900);
    expect(shopRows(s, 'snack').find(row => row.id === 'fish')).toMatchObject({ stock: 2, effect: '+5 亲密度' });
    expect(coinShortfall(100, 180, 2)).toBe(260);
    expect(coinShortfall(500, 180, 2)).toBe(0);
  });
});

describe('升级庆祝', () => {
  it('升级排进庆祝弹窗，加亲密度本身不弹提示', () => {
    const fb = feedbackFor([
      { type: 'affinityGained', seriesId: 'cat-orange', amount: 5, source: 'pat' },
      { type: 'petLevelUp', seriesId: 'cat-orange', level: 2, coins: 100 },
      { type: 'petLevelUp', seriesId: 'cat-orange', level: 3, ticket: 'basic' },
    ]);
    expect(fb.toasts).toEqual([]);
    expect(fb.celebrations).toEqual([
      { kind: 'level', seriesId: 'cat-orange', level: 2, coins: 100 },
      { kind: 'level', seriesId: 'cat-orange', level: 3, ticket: 'basic' },
    ]);
  });
});
