import type { ComponentChildren } from 'preact';
import { CardView } from '../../cards/CardView';
import { getSeries } from '../../content';
import { getPet } from '../../content/pets';
import { PetView } from '../../pets/PetView';
import type { PoseId } from '../../pets/poses';
import { useServices, useSnapshot } from '../hooks';
import { fmt, TIER_NAME } from '../model/format';
import { giftLabel } from '../model/pets';
import type { Celebration } from '../store';
import { Paw } from './icons';

interface ModalProps {
  art: ComponentChildren;
  title: string;
  sub?: string;
  rewards: readonly string[];
  button?: string;
  secondary?: { label: string; onClick(): void };
  onClose(): void;
}

/** 通用庆祝弹窗：一张图、标题、奖励列表、一个按钮（集齐奖励用；宠物升级以后也用它） */
export function CelebrationModal({ art, title, sub, rewards, button = '好的', secondary, onClose }: ModalProps) {
  return (
    <div class="mz-veil" data-testid="celebration">
      <div class="mz-celebrate" role="dialog" aria-modal="true" aria-label={title}>
        <div class="mz-celebrate-art">{art}</div>
        <h2>{title}</h2>
        {sub && <p class="sub">{sub}</p>}
        <ul class="mz-rewards">
          {rewards.map(r => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <div class="mz-btns">
          {secondary && (
            <button class="mz-btn" onClick={secondary.onClick}>
              {secondary.label}
            </button>
          )}
          <button class="mz-btn pri" onClick={onClose}>
            {button}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 集齐奖励的内容：日常版集齐给限定卡背，全版本集齐给金色徽章 */
function SetCompleteModal({ c, onClose }: { c: Extract<Celebration, { kind: 'daily' | 'full' }>; onClose(): void }) {
  const { store } = useServices();
  const { game } = useSnapshot();
  const series = getSeries(c.seriesId);
  const pet = getPet(c.seriesId);
  const canAdopt = c.kind === 'daily' && pet !== undefined && !game.pets.adopted.some(p => p.seriesId === c.seriesId);
  const name = series?.name ?? '系列';
  const count = series?.styles.length ?? 9;
  if (c.kind === 'daily') {
    return (
      <CelebrationModal
        art={<CardView face={{ kind: 'back', edition: 'daily', rarity: 'n', seriesId: c.seriesId }} width={108} />}
        title={`集齐${name}日常版！`}
        rewards={[`+${fmt(c.coins)} 爪爪币`, `解锁限定卡背：${name}`]}
        sub={canAdopt ? `${count} 款日常版全部到手，可以领养${pet?.defaultName}了` : `${count} 款日常版全部到手`}
        secondary={canAdopt ? { label: `领养${pet?.defaultName}`, onClick: () => { onClose(); store.go({ name: 'adopt', seriesId: c.seriesId }); } } : undefined}
        onClose={onClose}
      />
    );
  }
  return (
    <CelebrationModal
      art={
        <div class="mz-badge">
          <div>
            <Paw />
            全版本
          </div>
        </div>
      }
      title={`${name}全版本集齐！`}
      sub={`${count} 款 × 3 个版本全部到手`}
      rewards={[`+${fmt(c.coins)} 爪爪币`]}
      onClose={onClose}
    />
  );
}

function levelPose(level: number): PoseId {
  if (level >= 10) return 'special';
  if (level >= 7) return 'roll';
  if (level >= 5) return 'belly';
  return 'sit';
}

function LevelModal({ c, onClose }: { c: Extract<Celebration, { kind: 'level' }>; onClose(): void }) {
  const pet = getPet(c.seriesId);
  const rewards = c.level === 5 || c.level === 7 || c.level === 10
    ? [giftLabel(c.level)]
    : [
      c.coins !== undefined ? `+${fmt(c.coins)} 爪爪币` : '',
      c.ticket !== undefined ? `${TIER_NAME[c.ticket]}免费券 ×1` : '',
    ].filter(line => line.length > 0);
  return (
    <CelebrationModal
      art={pet ? <PetView breed={pet.breed} pose={levelPose(c.level)} title={pet.defaultName} /> : null}
      title={`${pet?.defaultName ?? '宠物'}升到 ${c.level} 级！`}
      rewards={rewards}
      onClose={onClose}
    />
  );
}

/** 庆祝排队，一次一个；开盒动画和结果页（immersive）期间、有对话框时先不弹 */
export function CelebrationHost() {
  const { store } = useServices();
  const { celebrations, immersive, dialogs } = useSnapshot();
  const first = celebrations[0];
  if (!first || immersive || dialogs.length > 0) return null;
  const close = () => store.dismissCelebration(first.id);
  if (first.kind === 'level') return <LevelModal key={first.id} c={first} onClose={close} />;
  return <SetCompleteModal key={first.id} c={first} onClose={close} />;
}
