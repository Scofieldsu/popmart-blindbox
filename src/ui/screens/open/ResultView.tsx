import { useEffect, useState } from 'preact/hooks';
import { CardView } from '../../../cards/CardView';
import { backFace, cardFace } from '../../../cards/face';
import { getSeries, getStyle } from '../../../content';
import { useSnapshot } from '../../hooks';
import { rarityOf, resultCardRect, resultTitle, variantLine } from '../../model/result';
import type { OpenResult } from './flow';

interface Props {
  result: OpenResult;
  /** 舞台已经暂停（截图测试等它） */
  settled: boolean;
  stageSize: { width: number; height: number };
  reduced: boolean;
  /** 还能用同一档再开一次（有券或币够） */
  canAgain: boolean;
  /** 放上展示墙的派发还在路上：按钮先置灰防连点 */
  placing: boolean;
  onAgain(): void;
  onPlace(): void;
  onDex(): void;
  onClose(): void;
}

/** 开盒结果页（设计文档 §5.4）：大卡盖在舞台卡片的位置上，下面是款式名、版本和三个按钮 */
export function ResultView({ result, settled, stageSize, reduced, canAgain, placing, onAgain, onPlace, onDex, onClose }: Props) {
  const { game } = useSnapshot();
  const { card } = result;
  const style = getStyle(card.styleId)?.style;
  const series = getSeries(result.seriesId);
  const rect = resultCardRect(result.rect, stageSize);
  // 没播动画时大卡自己翻一次面（系统减少动态效果时直接显示正面）
  const [flipped, setFlipped] = useState(result.veiled && !reduced);
  useEffect(() => {
    if (!flipped) return;
    const id = setTimeout(() => setFlipped(false), 80);
    return () => clearTimeout(id);
  }, []);
  const onWall = game.wall.slots.includes(card.id);
  return (
    <div class="mz-result" data-testid="result" data-veiled={String(result.veiled)} data-settled={String(settled)}>
      {result.veiled && <div class={`mz-result-title ${rarityOf(card)}`}>{resultTitle(card)}</div>}
      <button class="mz-result-close" aria-label="关闭" onClick={onClose}>
        ×
      </button>
      <div class="mz-result-card" style={{ left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px` }}>
        <CardView face={cardFace(card)} back={backFace(card, game.cosmetics.cardBacks)} flipped={flipped} interactive gyro />
        {result.isNew && <span class="mz-new">NEW</span>}
      </div>
      <div class="mz-result-info" style={{ top: `${rect.y + rect.height + 14}px` }}>
        <b>
          {style?.name}
          {result.pity && <span class="mz-pity-tag">保底必出</span>}
        </b>
        <span>
          {variantLine(card)} · {series?.name}
        </span>
      </div>
      <div class="mz-result-foot mz-btns">
        <button class="mz-btn pri" disabled={!canAgain} onClick={onAgain}>
          再开一次
        </button>
        <button class="mz-btn" disabled={onWall || placing} onClick={onPlace}>
          {onWall ? '已在展示墙' : '放上展示墙'}
        </button>
        <button class="mz-btn" onClick={onDex}>
          看图鉴
        </button>
      </div>
    </div>
  );
}
