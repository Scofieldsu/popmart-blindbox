import { getSeries, seriesOfAnimal } from '../../content';
import type { Series } from '../../content/types';
import { useServices, useSnapshot } from '../hooks';
import { seriesShortName } from '../model/format';

interface Props {
  animalId?: string;
  /** 标签角上的小字（第 6 阶段的 Q 版系列传「Q版」） */
  badgeOf?: (series: Series) => string | null;
}

/** 系列标签行：横向滑动，按 7 个以上系列设计；开盒页和图鉴共用选中的系列 */
export function SeriesTabs({ animalId, badgeOf }: Props) {
  const { store } = useServices();
  const { seriesId } = useSnapshot();
  const selectedAnimal = animalId ?? getSeries(seriesId)?.animalId ?? 'cat';
  return (
    <div class="mz-series" role="tablist" aria-label="系列">
      {seriesOfAnimal(selectedAnimal).map(s => {
        const badge = badgeOf?.(s);
        return (
          <button
            key={s.id}
            role="tab"
            aria-selected={s.id === seriesId}
            class={s.id === seriesId ? 'on' : ''}
            style={{ '--c': s.color }}
            data-series={s.id}
            onClick={() => store.selectSeries(s.id)}
          >
            {seriesShortName(s)}
            {badge && <span class="badge">{badge}</span>}
          </button>
        );
      })}
    </div>
  );
}
